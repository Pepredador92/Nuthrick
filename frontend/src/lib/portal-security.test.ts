// @vitest-environment node
import { describe, it, expect, vi } from "vitest";
import { sanitizePortalContent } from "../../../supabase/functions/agenda/portal-content";
import { portalRequest } from "../../../supabase/functions/agenda/portal";
import {
  secretToken,
  sha256,
  encrypt,
} from "../../../supabase/functions/agenda/security";
const content = {
  goal: "Objetivo",
  instructions: "Visible",
  results: [],
  consultations: [],
};
const owner = "00000000-0000-0000-0000-000000000001";
const patientId = "10000000-0000-0000-0000-000000000001";
const req = new Request("https://example.invalid");
function dependencies() {
  return {
    rpc: vi.fn<
      (data: Record<string, unknown>) => Promise<Record<string, unknown>>
    >(async () => ({})),
    owner: vi.fn(async () => owner),
    limit: vi.fn(async () => {}),
    mail: vi.fn(async () => "sent"),
    key: secretToken(),
  };
}
describe("patient-only portal boundary", () => {
  it('only reads, revises and shares a published version for the authenticated professional',async()=>{
    const d={...dependencies(),planInstructions:vi.fn(async()=> 'Indicaciones de consulta')};
    const actions=['plan_edit_start','revise_plan_version','share_plan_version'];
    for(const action of actions) {
      await expect(portalRequest(req,{op:'portal_patient',session:secretToken(),action,versionId:owner},d)).rejects.toThrow('invalid_action');
    }
    expect(d.rpc).not.toHaveBeenCalled();
    const actor={op:'portal_owner',patientId,versionId:owner,owner:'injected'};
    d.rpc.mockResolvedValueOnce({plan:{versionNumber:1,publishedAt:'2026-12-01T00:00:00Z',snapshot:{
      plan:{title:'Prueba'},calendar:[],prescription:{meal_distribution:{meal_times:[]}},privateDiagnosis:'Privado',
    }}});
    await expect(portalRequest(req,{...actor,action:'plan_edit_start'},d)).resolves.toEqual({days:[],instructions:'Indicaciones de consulta',hasShoppingList:false});
    expect(d.rpc).toHaveBeenLastCalledWith({p_action:'plan_version',p_data:{owner,patientId,versionId:owner}});
    for(const days of [[],{'-1':'no'}, {'0':' '}, {'0':'a'.repeat(12001)}, {'0':'a\x00b'}]) {
      await expect(portalRequest(req,{...actor,action:'revise_plan_version',days,instructions:'',editKey:owner},d)).rejects.toThrow('invalid_input');
    }
    await portalRequest(req,{...actor,action:'revise_plan_version',days:{'0':'Actualizado'},instructions:'',editKey:owner,snapshot:{injected:true}},d);
    expect(d.rpc).toHaveBeenLastCalledWith({p_action:'revise_plan_version',p_data:{owner,patientId,versionId:owner,days:{'0':'Actualizado'},instructions:'',editKey:owner}});
    await portalRequest(req,{...actor,action:'share_plan_version'},d);
    expect(d.rpc).toHaveBeenLastCalledWith({p_action:'share_plan_version',p_data:{owner,patientId,versionId:owner}});
  });
  it('accepts only named PDF designs, without changing the authorized patient or professional',async()=>{
    for(const design of ['current','formal']){
      const d={...dependencies(),document:vi.fn(async()=>({base64:'SAFE'}))};
      d.rpc.mockImplementation(async data=>data.p_action==='view'?{revision:1,shared:{}}:{plan:{versionNumber:2},professional:{fullName:'Authorized professional'}});
      await portalRequest(req,{op:'portal_patient',session:secretToken(),action:'export_plan',format:'pdf',design,professional:{fullName:'Injected'}},d);
      expect(d.document).toHaveBeenCalledWith({versionNumber:2},{fullName:'Authorized professional'},'pdf',design,undefined);
    }
    const d=dependencies();
    await expect(portalRequest(req,{op:'portal_patient',session:secretToken(),action:'export_plan',format:'pdf',design:'https://example.invalid/template'},d)).rejects.toThrow('invalid_input');
    expect(d.rpc).not.toHaveBeenCalled();
  });

  it('exports the authorized version as plain text for either portal role', async () => {
    const document = { filename: 'plan.txt', mime: 'text/plain;charset=utf-8', base64: 'SAFE' };
    for (const actor of [{ op: 'portal_patient', session: secretToken() }, { op: 'portal_owner', patientId, versionId: owner }]) {
      const d = { ...dependencies(), document: vi.fn(async () => document) };
      d.rpc.mockImplementation(async data => data.p_action === 'view'
        ? { revision: 1, shared: {} }
        : { plan: { versionNumber: 2 }, professional: { fullName: 'Authorized professional' } });
      await expect(portalRequest(req, { ...actor, action: 'export_plan', format: 'txt' }, d)).resolves.toEqual(document);
      expect(d.document).toHaveBeenCalledWith({ versionNumber: 2 }, { fullName: 'Authorized professional' }, 'txt', 'current',undefined);
      expect(d.rpc.mock.calls[0][0].p_data).toMatchObject({ format: 'txt' });
    }
  });

  it('lists only section IDs for the authorized published version',async()=>{
    const plan={versionNumber:2},professional={fullName:'Authorized professional'};
    const d={...dependencies(),documentSections:vi.fn(async()=>['meals' as const])};
    d.rpc.mockResolvedValueOnce({plan,professional});
    const query={action:'plan_export_sections',versionId:owner};
    await expect(portalRequest(req,{op:'portal_patient',session:secretToken(),...query},d)).rejects.toThrow('invalid_action');
    expect(d.rpc).not.toHaveBeenCalled();
    await expect(portalRequest(req,{op:'portal_owner',patientId,...query},d)).resolves.toEqual({sections:['meals']});
    expect(d.rpc).toHaveBeenCalledExactlyOnceWith({p_action:'export_plan',p_data:{owner,patientId,versionId:owner,format:'pdf'}});
    expect(d.documentSections).toHaveBeenCalledExactlyOnceWith(plan,professional);
  });

  it('keeps section selection out of authorization and sends only validated IDs to the renderer',async()=>{
    const d={...dependencies(),document:vi.fn(async()=>({base64:'SAFE'}))};
    const query={action:'export_plan',format:'pdf'};
    const actor={op:'portal_owner',patientId,versionId:owner};
    for (const sections of [null,'meals',['meals','meals'],['constructor'],['identity']]) {
      await expect(portalRequest(req,{...actor,...query,sections},d)).rejects.toThrow('invalid_input');
    }
    await expect(portalRequest(req,{op:'portal_patient',session:secretToken(),...query,sections:['meals']},d)).rejects.toThrow('invalid_action');
    expect(d.rpc).not.toHaveBeenCalled();
    const plan={versionNumber:2},professional={fullName:'Authorized professional'},sections=['instructions','meals'];
    d.rpc.mockImplementation(async data=>data.p_action==='view'?{revision:0,shared:{}}:{plan,professional});
    await expect(portalRequest(req,{...actor,...query,sections},d)).resolves.toEqual({base64:'SAFE'});
    expect(d.document).toHaveBeenCalledExactlyOnceWith(plan,professional,'pdf','current',sections);
    expect(d.rpc.mock.calls[0][0].p_data).not.toHaveProperty('sections');
  });

  it('rejects patient version injection and TEX before reading a plan',async()=>{
    for(const data of [{format:'tex'},{format:'pdf',versionId:owner},{format:'txt',planId:owner}]){
      const d=dependencies();await expect(portalRequest(req,{op:'portal_patient',session:secretToken(),action:'export_plan',...data},d)).rejects.toThrow('invalid_action');expect(d.rpc).not.toHaveBeenCalled();
    }
  });
  it('revalidates authorization and the shared version after rendering before returning bytes',async()=>{
    const d={...dependencies(),document:vi.fn(async()=>({base64:'SAFE'}))};
    d.rpc.mockResolvedValueOnce({plan:{versionNumber:2},professional:{}}).mockResolvedValueOnce({revision:1,shared:{}}).mockResolvedValueOnce({error:'portal_unavailable'});
    await expect(portalRequest(req,{op:'portal_patient',session:secretToken(),action:'export_plan',format:'pdf'},d)).rejects.toThrow('portal_unavailable');expect(d.document).toHaveBeenCalledOnce();
    d.rpc.mockResolvedValueOnce({plan:{versionNumber:2},professional:{}}).mockResolvedValueOnce({revision:1,shared:{}}).mockResolvedValueOnce({plan:{versionNumber:3},professional:{}});
    await expect(portalRequest(req,{op:'portal_patient',session:secretToken(),action:'export_plan',format:'pdf'},d)).rejects.toThrow('invalid_plan');
  });
  it('rejects document bytes if shared clinical guidance changes while rendering',async()=>{
    const d={...dependencies(),document:vi.fn(async()=>({base64:'SAFE'}))};let reads=0;
    d.rpc.mockImplementation(async data=>data.p_action==='view'?{revision:++reads,shared:{instructions:'Selected guide'}}:{plan:{versionNumber:2},professional:{}});
    await expect(portalRequest(req,{op:'portal_patient',session:secretToken(),action:'export_plan',format:'pdf'},d)).rejects.toThrow('invalid_plan');
    expect(d.document).toHaveBeenCalledOnce();
  });
  it("issues a random manual code only after verified owner and identity acknowledgement, never emails it", async () => {
    const d = dependencies(),
      link = secretToken();
    d.rpc
      .mockResolvedValueOnce({
        enabled: true,
        encryptedLink: await encrypt(d.key, link),
      })
      .mockResolvedValueOnce({ expiresAt: "2026-09-21T20:00:00Z" });
    const result = await portalRequest(
      req,
      {
        op: "portal_owner",
        action: "issue_code",
        patientId,
        identityConfirmed: true,
        owner: "INJECTED",
      },
      d,
    );
    expect(result.code).toMatch(/^\d{8}$/);
    expect(d.owner).toHaveBeenCalledOnce();
    expect(d.mail).not.toHaveBeenCalled();
    const sent = d.rpc.mock.calls[1][0].p_data as Record<string, unknown>;
    expect(sent.owner).toBe(owner);
    expect(sent).not.toHaveProperty("code");
    expect(sent.linkHash).toBe(await sha256(link));
    const verify = dependencies();
    verify.key = d.key;
    verify.rpc.mockResolvedValue({ verified: true });
    await portalRequest(
      req,
      { op: "portal_verify_professional", link, code: result.code },
      verify,
    );
    const verified = verify.rpc.mock.calls[0][0].p_data as Record<
      string,
      unknown
    >;
    expect(verified.codeHash).toBe(sent.codeHash);
    expect(verified).not.toHaveProperty("email");
    await expect(
      portalRequest(
        req,
        { op: "portal_owner", action: "issue_code", patientId },
        dependencies(),
      ),
    ).rejects.toThrow("identity_confirmation_required");
    await expect(
      portalRequest(
        req,
        {
          op: "portal_patient",
          action: "issue_code",
          session: secretToken(),
          identityConfirmed: true,
        },
        dependencies(),
      ),
    ).rejects.toThrow("invalid_action");
  });
  it("strips clinical metadata at every nested level and preserves methods independently", () => {
    const point = {
      consultationId: patientId,
      date: "2026-09-16",
      value: "23",
      private: "SECRET",
    };
    const sanitized = sanitizePortalContent({
      ...content,
      privateNotes: "SECRET",
      results: ["Siri", "Brozek"].map((method) => ({
        id: method,
        label: "Masa grasa",
        unit: "kg",
        method,
        points: [point],
        inputs: "SECRET",
      })),
      consultations: [
        {
          id: patientId,
          date: "2026-09-16",
          title: "Seguimiento",
          summary: "Visible",
          answers: "SECRET",
        },
      ],
    });
    expect(JSON.stringify(sanitized)).not.toContain("SECRET");
    expect(sanitized.results.map((r) => r.method)).toEqual(["Siri", "Brozek"]);
  });
  it("rejects oversized or malformed data", () => {
    expect(() =>
      sanitizePortalContent({ ...content, instructions: "a".repeat(12001) }),
    ).toThrow();
    expect(() =>
      sanitizePortalContent({ ...content, results: Array(61).fill({}) }),
    ).toThrow();
    expect(() =>
      sanitizePortalContent({
        ...content,
        consultations: [
          { id: "bad", date: "2026-09-16", title: "x", summary: "" },
        ],
      }),
    ).toThrow();
  });
  it("derives the professional from verified authentication, not supplied owner/sender", async () => {
    const d = dependencies();
    await portalRequest(
      req,
      {
        op: "portal_owner",
        action: "message",
        patientId,
        owner: "attacker",
        sender: "patient",
        body: "Hola",
        clientId: patientId,
      },
      d,
    );
    expect(d.owner).toHaveBeenCalledWith(req);
    expect(d.rpc).toHaveBeenCalledWith({
      p_action: "message",
      p_data: { owner, patientId, body: "Hola", clientId: patientId },
    });
  });
  it("a patient cannot inject owner or another patient id into an operation", async () => {
    const d = dependencies(),
      session = secretToken();
    await portalRequest(
      req,
      {
        op: "portal_patient",
        session,
        action: "message",
        owner,
        patientId,
        body: "Hola",
        clientId: patientId,
      },
      d,
    );
    expect(d.rpc).toHaveBeenCalledWith({
      p_action: "message",
      p_data: {
        sessionHash: await sha256(session),
        body: "Hola",
        clientId: patientId,
      },
    });
    expect(d.owner).not.toHaveBeenCalled();
  });
  it("denies patient publishing and professional access to personal notes", async () => {
    const d = dependencies();
    await expect(
      portalRequest(
        req,
        {
          op: "portal_patient",
          session: secretToken(),
          action: "publish",
          shared: content,
        },
        d,
      ),
    ).rejects.toThrow("invalid_action");
    await expect(
      portalRequest(req, { op: "portal_owner", patientId, action: "notes" }, d),
    ).rejects.toThrow("invalid_action");
    expect(d.rpc).not.toHaveBeenCalled();
  });
  it("does not email an invalid challenge, and never returns OTPs or recipient data", async () => {
    const d = dependencies(),
      link = secretToken();
    d.rpc.mockResolvedValueOnce({ error: "portal_unavailable" });
    await expect(
      portalRequest(
        req,
        { op: "portal_code", link, email: "patient@example.invalid" },
        d,
      ),
    ).rejects.toThrow("portal_unavailable");
    expect(d.mail).not.toHaveBeenCalled();
    d.rpc.mockResolvedValueOnce({ email: "patient@example.invalid" });
    const result = await portalRequest(
      req,
      { op: "portal_code", link, email: "patient@example.invalid" },
      d,
    );
    expect(Object.keys(result).sort()).toEqual(["delivery", "id"]);
    expect(d.mail).toHaveBeenCalledOnce();
    const args = d.rpc.mock.calls.at(-1)![0] as {
      p_data: Record<string, unknown>;
    };
    expect(args.p_data.linkHash).toBe(await sha256(link));
    expect(args.p_data).not.toHaveProperty("code");
  });
  it("stores only a hashed session on a successful purpose-specific verification", async () => {
    const d = dependencies();
    d.rpc.mockResolvedValue({ verified: true });
    const result = await portalRequest(
      req,
      {
        op: "portal_verify",
        link: secretToken(),
        id: patientId,
        code: "123456",
      },
      d,
    );
    const sent = d.rpc.mock.calls[0][0] as {
      p_action: string;
      p_data: Record<string, unknown>;
    };
    expect(sent.p_action).toBe("verify");
    expect(sent.p_data.newSessionHash).toBe(
      await sha256(String(result.session)),
    );
    expect(sent.p_data).not.toHaveProperty("session");
  });
});
