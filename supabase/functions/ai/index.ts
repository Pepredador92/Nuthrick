import { keyPointsInterview } from '../_shared/interview-key-points.ts';
import { buildInterventionContext, hydrateInterventionOutput, type InterventionContext } from './intervention.ts';
import { productOriginAllowed, siteOrigin } from '../_shared/site.ts';
import { createClient } from '@supabase/supabase-js';
import { AIError, type AIStore, type FeatureConfig, type Generation, OpenAIResponsesProvider, parseRequest, runAIRequest } from './core.ts';
import { isObjectivePlan, objectiveFields } from '../_shared/objectives.ts';
import { objectiveBaseline, objectivePlanningReferences } from './objective-proposals.ts';
import { hasUsablePesEtiology } from '../_shared/pes.ts';
import { buildConsultationSupportContext, buildPesClinicalContext, instructionAgreement, redactClinicalText, type ClinicalSource, type ConsultationSupportFact } from './clinical.ts';
import { withConfirmedRecall } from './recall-context.ts';
import { prepareDietSnapshot, prepareDietAlternative, verifyDietSnapshot, validateSnapshot, parseDietDecision, DietRoutingProvider, type DietSnapshot } from './diet.ts';
import {prepareTextDietSnapshot,verifyTextDietSnapshot,validateTextDietOutput,textDietPreflight,type TextDietSnapshot} from './text-diet.ts';
import type {TextDiet} from '../_shared/text-diet.ts';
import {editableTextDiet,prepareTextDietEditSnapshot,textDietEditPreflight,validateTextDietEditOutput,type TextDietEditSnapshot} from './text-diet-edit.ts';
import type {TextDietEditReport} from '../_shared/text-diet-edit.ts';
import { dietPreflight } from './diet-ux.ts';
import { localDietTestMode, SimulatedDietProvider } from './diet-provider-test.ts';
import { SimulatorExampleProvider } from './simulator-provider.ts';
import { clinicalBatchInput, clinicalBatchSource, type BatchStages } from './clinical-batch.ts';
import { buildBatchAssessment, isAssessmentDraft } from './clinical-batch-assessment.ts';
import type { ClinicalBatchFeature } from '../_shared/clinical-batch.ts';

const site = siteOrigin(Deno.env.get('AI_SITE_URL'));
const baseHeaders = { 'Content-Type': 'application/json', 'Cache-Control': 'no-store', 'X-Content-Type-Options': 'nosniff',
  'Access-Control-Allow-Origin': site, 'Access-Control-Allow-Headers': 'authorization, apikey, content-type, x-client-info', 'Access-Control-Allow-Methods': 'POST, OPTIONS' };

const technicalCodes = new Set(['insufficient_credits','feature_disabled','account_disabled','too_many_requests','rate_limited','provider_credit_exhausted',
  'pilot_limit_reached','pilot_daily_limit','pilot_daily_budget','input_too_large','config_changed','context_unavailable','idempotency_conflict','generation_unavailable','invalid_request']);

Deno.serve(async request => {
  const origin = request.headers.get('origin');
  const allowed = productOriginAllowed(origin, site);
  const headers = {...baseHeaders, 'Access-Control-Allow-Origin': allowed ? origin! : site, Vary: 'Origin'};
  const respond = (body: unknown, status = 200) => new Response(JSON.stringify(body),{ status, headers });
  if (request.method === 'OPTIONS') return new Response(null,{ status: allowed ? 204 : 403, headers });
  if (request.method !== 'POST') return respond({ error: 'method_not_allowed' },405);
  try {
    if (origin && !allowed) throw new AIError('unauthorized');
    const url = Deno.env.get('SUPABASE_URL'), serviceKey = Deno.env.get('SUPABASE_SERVICE_ROLE_KEY');
    if (!url || !serviceKey) throw new AIError('configuration_required');
    const db = createClient(url,serviceKey,{ auth: { persistSession: false, autoRefreshToken: false } });
    const token = request.headers.get('authorization')?.match(/^Bearer (.+)$/i)?.[1];
    if (!token) throw new AIError('unauthorized');
    const { data, error } = await db.auth.getUser(token);
    if (error || !data.user || data.user.is_anonymous) throw new AIError('unauthorized');
    const owner = data.user.id;
    const simulationUser = data.user.app_metadata?.nuthrick_simulation === true;
    if(simulationUser){
      const run=await db.rpc('simulator_server',{p_action:'status',p_actor:owner,p_data:{}});
      if(run.error||!run.data?.purchased)throw new AIError('feature_disabled');
    }
    const testMode = localDietTestMode(url,Deno.env.get('NUTHRICK_DIET_TEST_MODE'));
    const dietEnabled = simulationUser || Deno.env.get('NUTHRICK_AI_ENABLED')==='true' && (testMode || Deno.env.get('NUTHRICK_DIET_REAL_PROVIDER_ENABLED')==='true');
    // Bounded streaming read (Content-Length is untrusted/optional).
    const reader = request.body?.getReader();
    if (!reader) throw new AIError('invalid_request');
    const chunks: Uint8Array[] = []; let size = 0;
    while (true) { const { value, done } = await reader.read(); if (done) break;
      size += value.length; if (size > 750000) { await reader.cancel(); throw new AIError('invalid_request'); } chunks.push(value); }
    const bytes = new Uint8Array(size); let offset = 0;
    for (const chunk of chunks) { bytes.set(chunk,offset); offset += chunk.length; }
    let body: unknown;
    try { body = JSON.parse(new TextDecoder().decode(bytes)); } catch { throw new AIError('invalid_request'); }
    if (!body || typeof body !== 'object' || Array.isArray(body)) throw new AIError('invalid_request');
    const decision = body as {action?:string;payload?:string;signature?:string};
    if (decision.action === 'diet_preflight' || decision.action === 'text_diet_preflight' || decision.action === 'text_diet_edit_preflight') {
      const {action: _action, ...fields} = body as Record<string, unknown>;
      const r = parseRequest(fields);
      if (r.feature !== 'diet_draft' || (decision.action==='text_diet_preflight')!==!!r.textGuidance || (decision.action==='text_diet_edit_preflight')!==!!r.textEdit) throw new AIError('invalid_request');
      if (!dietEnabled || (!simulationUser && !Deno.env.get('OPENAI_API_KEY'))) return respond({eligible:false,reasons:[{code:'feature_disabled'}]});
      const config = await db.rpc('ai_server',{p_action:'config',p_owner:owner,p_data:{feature:'diet_draft'}});
      if (config.error || config.data?.enabled !== true) return respond({eligible:false,reasons:[{code:'feature_disabled'}]});
      const {data: loaded, error} = await db.rpc(r.textEdit?'ai_text_diet_edit_source':r.textGuidance?'ai_text_diet_source':'ai_diet_source',{p_owner:owner,p_plan:r.planId,p_revision:r.revision});
      if (error || !loaded || loaded.source.plan.patient_id !== (r.patientId ?? null) || loaded.source.plan.consultation_id !== (r.consultationId ?? null)) throw new AIError('context_unavailable');
      loaded.source.additionalInstructions = r.narrative ?? '';
      if(r.guidance) loaded.source.guidance = r.guidance;
      // Read balance with the caller's JWT; never impersonate an owner in a browser.
      const caller = createClient(url, serviceKey, {global:{headers:{Authorization:`Bearer ${token}`}},auth:{persistSession:false,autoRefreshToken:false}});
      const balance = await caller.rpc('ai_balance');
      if(r.textEdit){if(balance.error||Number(balance.data?.available_credits)<=0)throw new AIError('insufficient_credits');return respond(await textDietEditPreflight(loaded,r.textEdit,r.narrative??''));}
      if(r.textGuidance)return respond(await textDietPreflight(loaded,r.textGuidance,r.narrative??'',config.data?.prompt_version==='diet_draft@4',!balance.error&&Number(balance.data?.available_credits)>0));
      return respond(await dietPreflight(loaded, !config.error && config.data?.enabled === true && dietEnabled && (testMode || !!Deno.env.get('OPENAI_API_KEY')),
        !balance.error && (testMode || Number(balance.data?.available_credits) > 0)));
    }
    async function dietRpc(action: string, payload: Record<string,unknown>, textMode=false) {
      const {data,error}=await db.rpc(textMode?'ai_text_diet_draft':'ai_diet_draft',{p_owner:owner,p_action:action,p_data:payload});
      if(error) throw new AIError(['context_unavailable','context_changed','replacement_confirmation_required','difference_confirmation_required','invalid_request','invalid_output'].includes(error.message)?error.message:action==='apply'?'draft_save_failed':'service_unavailable');
      return data;
    }
    if(['text_diet_result','apply_text_diet','discard_text_diet'].includes(decision.action??'')) {
      const command=parseDietDecision({...body as Record<string,unknown>,action:'apply_diet_draft'});
      const saved=await dietRpc('get',{generationId:command.generationId},true);
      await verifyTextDietSnapshot(saved.snapshot);
      if(saved.status!=='succeeded'||!saved.result?.textDraft)throw new AIError('provider_outcome_unknown');
      if(decision.action==='text_diet_result')return respond({generationId:command.generationId,textDraft:saved.result.textDraft,...(saved.result.adjustment?{adjustment:saved.result.adjustment}:{})});
      return respond(await dietRpc(decision.action==='apply_text_diet'?'apply':'discard',command,true));
    }
    if (decision.action==='diet_result') {
      const command=parseDietDecision({...body as Record<string,unknown>,action:'apply_diet_draft'});
      const saved=await dietRpc('get',{generationId:command.generationId});
      await verifyDietSnapshot(saved.snapshot);
      if(saved.status!=='succeeded'||!saved.result?.validation)throw new AIError('provider_outcome_unknown');
      return respond({generationId:command.generationId,validation:saved.result.validation,hasManualMenu:saved.snapshot.hasManualMenu});
    }
    if (decision.action==='apply_diet_draft' || decision.action==='discard_diet_draft') {
      const command=parseDietDecision(body as Record<string,unknown>);
      const saved=await dietRpc('get',{generationId:command.generationId});
      await verifyDietSnapshot(saved.snapshot);
      return respond(await dietRpc(decision.action==='apply_diet_draft'?'apply':'discard',command));
    }
    if(size>60000) throw new AIError('invalid_request');
    const input = parseRequest(body);
    // Fail before reservation if secret/kill switch isn't ready. No real requests enabled by default.
    const apiKey = Deno.env.get('OPENAI_API_KEY');
    if (!simulationUser && Deno.env.get('NUTHRICK_AI_ENABLED') !== 'true') throw new AIError('feature_disabled');
    if(input.feature==='diet_draft' && !dietEnabled)throw new AIError('feature_disabled');
    const simulated=simulationUser || input.feature==='diet_draft' && testMode;
    if (!apiKey && !simulated) throw new AIError('configuration_required');
    async function rpc<T>(action: string, payload: Record<string, unknown>): Promise<T> {
      // Only safe idempotent database operations retried; never call the model from this retry.
      for (let attempt=0; attempt<2; attempt++) {
        const result = await db.rpc('ai_server',{ p_action: action, p_owner: owner, p_data: payload });
        if (!result.error) return result.data as T;
        if (technicalCodes.has(result.error.message)) throw new AIError(result.error.message);
      }
      throw new AIError('service_unavailable',true);
    }
    let consultationSupportFacts: ConsultationSupportFact[] | null = null;
    let smartObjectives = false;
    let interventionContext: InterventionContext | null = null;
    let textSnapshot:TextDietSnapshot|TextDietEditSnapshot|null=null,textDraft:TextDiet|null=null,textEditBase:TextDiet|null=null,textEditReport:TextDietEditReport|null=null;
    let dietSnapshot: DietSnapshot | null=null;
    let dietValidation: ReturnType<typeof validateSnapshot> | null=null;
    let batchInputGenerations: string[] = [];
    let batchPesProblem: string | undefined;
    function formatClinicalProposal(output: unknown, generationId: string): unknown {
      if (isAssessmentDraft(output)) return output;
      if (input.pesCompletion) return { ...(output as object), completedWithClarifications: true };
      if (input.feature === 'intervention_strategy' && interventionContext) {
        return {
          ...hydrateInterventionOutput(output, interventionContext, generationId),
          ...(input.strategyRevision ? { strategyRevisionId: input.strategyRevision.id } : {}),
        };
      }
      if (!consultationSupportFacts) return output;
      const key=input.feature==='patient_instructions'?'instructions':'objectives';
      const proposals=output as Record<typeof key,{text:string;evidenceFactIds:string[]}[]>;
      return {
        ...(input.batchId && smartObjectives ? { pesProblem: batchPesProblem } : {}),
        [key]:proposals[key].map(objective=>({
          ...(smartObjectives ? { goal: {
            ...Object.fromEntries(objectiveFields.filter(key => key !== 'baseline').map(key => [key, (objective as unknown as Record<string, string>)[key]])),
            baseline: (objective as unknown as { baseline?: string }).baseline ?? objectiveBaseline(consultationSupportFacts!.find(fact => fact.id === (objective as unknown as { baselineFactId: string }).baselineFactId)),
            timeframe: '',
            ...((objective as unknown as { textStyle?: string }).textStyle === 'patient_v1' ? {
              ...(input.objectiveTextStyle === 'patient_v1' ? { textStyle: 'patient_v1' } : {}),
              targetOrigin: (objective as unknown as { targetOrigin: string }).targetOrigin,
            } : {}),
            agreement: 'pending',
          } } : { text:objective.text }),
          ...((objective as unknown as { textStyle?: string }).textStyle === 'patient_v1' ? { references: objectivePlanningReferences } : {}),
          evidence:objective.evidenceFactIds.flatMap(id=>{
            const fact=consultationSupportFacts!.find(candidate=>candidate.id===id);
            return fact?[{source:fact.source,finding:fact.finding}]:[];
          }),
        })),
      };
    }
    const store: AIStore = {
      context: async r => {
        if(r.feature==='diet_draft') {
          const {data:loaded,error}=await db.rpc(r.textEdit?'ai_text_diet_edit_source':r.textGuidance?'ai_text_diet_source':'ai_diet_source',{p_owner:owner,p_plan:r.planId,p_revision:r.revision});
          if(error||!loaded||loaded.source.plan.patient_id!==(r.patientId??null)||loaded.source.plan.consultation_id!==(r.consultationId??null)) throw new AIError('context_unavailable');
          if(r.textEdit){textEditBase=editableTextDiet(loaded);textSnapshot=await prepareTextDietEditSnapshot(loaded,r.textEdit,r.narrative??'');return {stamp:textSnapshot.sourceStamp,context:textSnapshot.payload};}
          if(r.textGuidance){textSnapshot=await prepareTextDietSnapshot(loaded,r.textGuidance,r.narrative??'');return {stamp:textSnapshot.sourceStamp,context:textSnapshot.payload};}
          loaded.source.additionalInstructions = r.narrative ?? '';
      if(r.guidance) loaded.source.guidance = r.guidance;
          if(r.previousProposalId){
            const previous=await dietRpc('get',{generationId:r.previousProposalId});
            if(previous.planId!==r.planId || previous.stamp!==loaded.source.stamp || previous.status!=='succeeded' || !previous.result?.validation?.draft)throw new AIError('context_changed');
            dietSnapshot=await prepareDietAlternative(loaded,previous.snapshot,previous.result.validation.draft,r.rejectedItems);
          }else dietSnapshot=await prepareDietSnapshot(loaded);
          return {stamp:dietSnapshot.sourceStamp,context:dietSnapshot.prepared.payload};
        }
        const { data: source, error } = await db.rpc(r.feature==='patient_instructions' ? 'ai_patient_instructions_source' : 'ai_clinical_source',{p_owner:owner,p_patient:r.patientId,p_consultation:r.consultationId,p_revision:r.revision});
        if (error || !source) throw new AIError('context_unavailable');
        if (r.feature === 'consultation_summary') {
          const snapshot = await db.from('consultation_snapshots').select('structure')
            .eq('professional_id', owner).eq('patient_id', r.patientId!).eq('consultation_id', r.consultationId!)
            .eq('revision', r.revision!).single();
          const [answers, notes] = await Promise.all([
            db.from('consultation_answers').select('question_key,value').eq('professional_id', owner)
              .eq('patient_id', r.patientId!).eq('consultation_id', r.consultationId!).eq('revision', r.revision!),
            db.from('patient_notes').select('content').eq('professional_id', owner)
              .eq('patient_id', r.patientId!).eq('consultation_id', r.consultationId!).is('deleted_at', null)
              .order('updated_at', { ascending: false }).order('id', { ascending: false }).limit(15),
          ]);
          if (snapshot.error || answers.error || notes.error) throw new AIError('context_unavailable');
          const interview = keyPointsInterview(snapshot.data.structure.sections, Object.fromEntries(answers.data.map(answer => [answer.question_key, answer.value])));
          if (!interview.eligible) throw new AIError('context_unavailable');
          const clinical = source as ClinicalSource;
          const redact = (value: string) => redactClinicalText(value, clinical.identifiers);
          const context = {
            interview: interview.answers.map(({ question, value }) => ({ question: redact(question), answer: redact(JSON.stringify(value)) })),
            recall: withConfirmedRecall({ ...clinical, facts: [] }).facts.map(fact => redact(fact.finding)),
            notes: notes.data.map(note => redact(note.content.slice(0, 2000))),
          };
          const digest = await crypto.subtle.digest('SHA-256', new TextEncoder().encode(JSON.stringify(context)));
          const stamp = Array.from(new Uint8Array(digest), byte => byte.toString(16).padStart(2, '0')).join('');
          return { stamp, context };
        }
        let clinical = r.feature==='recall_24h' ? source as ClinicalSource : withConfirmedRecall(source as ClinicalSource);
        if (r.batchId || r.objectiveTextStyle === 'patient_v1') clinical = clinicalBatchSource(clinical);
        let previous: Record<string, unknown> | undefined;
        let savedStages: BatchStages = {};
        let assessment = false;
        if (r.batchId && (r.feature !== 'pes_diagnosis' || r.revisionOf)) {
          const { data: stages, error } = await db.rpc('ai_clinical_batch_stages', {
            p_owner: owner, p_patient: r.patientId, p_consultation: r.consultationId,
            p_revision: r.revision, p_batch: r.batchId,
          });
          if (error || !stages) throw new AIError('context_unavailable');
          savedStages = stages as BatchStages;
          if (r.revisionOf) {
            const stage = savedStages[r.feature as ClinicalBatchFeature];
            if (stage?.generationId !== r.revisionOf) throw new AIError('context_changed');
            previous = stage.output;
          }
          const prepared = clinicalBatchInput(clinical, savedStages, r.feature as ClinicalBatchFeature);
          clinical = prepared.source;
          assessment = prepared.assessment;
          batchInputGenerations = prepared.inputGenerations;
          batchPesProblem = clinical.approvedPes?.problem;
        }
        if (r.feature === 'consultation_support' && !r.batchId && r.clinicalFeedback) {
          const plan = (clinical.planningObjective ?? clinical.approvedObjective)?.smart_plan;
          if (isObjectivePlan(plan) && plan.goals.length) previous = { objectives: plan.goals.map(goal => Object.fromEntries(
            objectiveFields.filter(key => key !== 'timeframe').map(key => [key, redactClinicalText(goal[key], clinical.identifiers)]),
          )) };
        }
        if (r.feature === 'consultation_support' && smartObjectives && !r.batchId &&
          (!hasUsablePesEtiology(clinical.approvedPes?.etiology) || !clinical.approvedPes?.signsSymptoms?.trim())) assessment = true;
        const review = r.clinicalFeedback ? {
          clinicalFeedback: redactClinicalText(r.clinicalFeedback, clinical.identifiers),
          ...(previous ? { previousDraft: previous } : {}),
        } : undefined;
        const batch = r.batchId || assessment ? await (async () => {
          const visit = await db.from('consultations').select('consultation_type')
            .eq('professional_id', owner).eq('patient_id', r.patientId!)
            .eq('id', r.consultationId!).eq('status', 'draft').is('deleted_at', null).maybeSingle();
          const type = visit.data?.consultation_type;
          if (visit.error || (type !== 'initial' && type !== 'follow_up')) throw new AIError('context_unavailable');
          return {
            assessment,
            context: buildBatchAssessment(clinical, type, savedStages),
          };
        })() : undefined;
        if (batch && (assessment || !batch.context.facts.length)) {
          const { consultationType, facts, priorDrafts } = batch.context;
          return { stamp: clinical.stamp, context: { consultationType, facts, priorDrafts, ...review }, inputGenerations: batchInputGenerations, review, batch };
        }
        if (r.feature === 'intervention_strategy') {
          interventionContext = buildInterventionContext(clinical, r.strategyFeedback);
          if (!interventionContext.binding.pesApprovedAt || !interventionContext.approvedGoals.length) throw new AIError('strategy_planning_required');
          const strategyToRevise = r.strategyRevision && {
            title: redactClinicalText(r.strategyRevision.title, clinical.identifiers),
            action: redactClinicalText(r.strategyRevision.action, clinical.identifiers),
            method: redactClinicalText(r.strategyRevision.method, clinical.identifiers),
          };
          return {stamp:clinical.stamp, context:{...interventionContext,...review,...(strategyToRevise ? {strategyToRevise} : {})}, inputGenerations:batchInputGenerations,review,batch};
        }
        const supportContext = ['consultation_support','patient_instructions'].includes(r.feature) ? buildConsultationSupportContext(clinical,r.feature==='patient_instructions',smartObjectives) : null;
        const context=r.feature==='pes_diagnosis' ? buildPesClinicalContext(clinical, r.pesCompletion)
          : supportContext ?? {narrative:redactClinicalText(r.narrative!,clinical.identifiers?.filter((v): v is string => typeof v === 'string'))};
        if(supportContext) consultationSupportFacts=supportContext.facts;
        if (smartObjectives && !supportContext?.approvedPes) throw new AIError('pes_approval_required');
        if(r.feature==='patient_instructions' && supportContext?.strategiesRequired && !supportContext.hasApprovedStrategies && !supportContext.provisionalStrategies) throw new AIError('strategy_approval_required');
        if(r.feature==='patient_instructions' && !consultationSupportFacts?.some(fact=>instructionAgreement(fact.source, supportContext?.provisionalStrategies))) throw new AIError('instruction_agreements_required');
        if ('facts' in context && context.facts.length===0) throw new AIError('context_unavailable');
        return {stamp:clinical.stamp, context:{...context,...review}, inputGenerations:batchInputGenerations,review,batch};
      },
      bindContext: async (id,r,stamp) => {
        if(r.textGuidance||r.textEdit){await dietRpc('bind',{generationId:id,planId:r.planId,revision:r.revision,stamp,snapshot:textSnapshot},true);return;}
        if(r.feature==='diet_draft') {
          await dietRpc('bind',{generationId:id,planId:r.planId,revision:r.revision,stamp,snapshot:dietSnapshot});
          return;
        }
        const {error} = await db.rpc('ai_bind_clinical_context',{p_owner:owner,p_generation:id,p_revision:r.revision,p_stamp:stamp});
        if (error) throw new AIError('context_unavailable');
      },
      config: async feature => {
        const c=await rpc<FeatureConfig>('config',{feature});
        smartObjectives = feature === 'consultation_support' && ['consultation_support@4','consultation_support@5','consultation_support@6'].includes(c.prompt_version);
        if(input.batchId && feature==='consultation_support' && !smartObjectives)throw new AIError('feature_not_implemented');
        if(feature==='diet_draft' && (c.execution_mode==='simulated')!==simulated)throw new AIError('feature_disabled');
        return c;
      },
      reserve: (config,r,hash,inputTokens) => rpc('reserve',{ config, feature: r.feature, idempotency_key: r.idempotencyKey, request_hash: hash, patient_id: r.patientId ?? null, consultation_id: r.consultationId ?? null, counted_input_tokens:inputTokens }),
      claim: async id => (await rpc<{ claimed: boolean }>('claim',{ generation_id: id })).claimed,
      settle: (id,status,usage,responseId) => rpc<Generation>('settle',{ generation_id: id,status,...usage,provider_response_id: responseId }),
      uncertain: async id => { await rpc('uncertain',{ generation_id: id }); },
      refundInvalidPes: async id => {
        for (let attempt=0; attempt<2; attempt++) {
          const {data,error}=await db.rpc('ai_refund_invalid_pes',{p_owner:owner,p_generation:id});
          if (!error && data!==null && data!==undefined && Number.isFinite(Number(data)) && Number(data)>=0) return Number(data);
        }
        console.warn(JSON.stringify({event:'pes_validation_refund_pending',generationId:id}));
        throw new AIError('invalid_output_refund_pending');
      },
      refundInvalidObjectives: async id => {
        for (let attempt=0; attempt<2; attempt++) {
          const {data,error}=await db.rpc('ai_refund_objective_output',{p_owner:owner,p_generation:id});
          if (!error && data!==null && data!==undefined && Number.isFinite(Number(data)) && Number(data)>=0) return Number(data);
        }
        console.warn(JSON.stringify({event:'objective_output_refund_pending',generationId:id}));
        throw new AIError('objective_output_refund_pending');
      },
      validateOutput: output => {
        if(textSnapshot){if('edit' in textSnapshot){const result=textEditBase&&validateTextDietEditOutput(output,textSnapshot,textEditBase);textDraft=result?.textDraft??null;textEditReport=result?.adjustment??null;}else textDraft=validateTextDietOutput(output,textSnapshot);return !!textDraft;}
        if(dietSnapshot) { dietValidation=validateSnapshot(output,dietSnapshot); return dietValidation.status!=='invalid'; }
        return true;
      },
      recordResult: async (id,result,valid) => {
        const metadata=await db.rpc('ai_provider_metadata',{p_owner:owner,p_generation:id,p_request_id:result.requestId??null,p_model:result.model??null,p_latency:result.latencyMs??null});
        if(metadata.error)throw new AIError('result_unavailable');
        if(textSnapshot){await dietRpc('result',{generationId:id,result:{textDraft:valid?textDraft:null,...(valid&&textEditReport?{adjustment:textEditReport}:{}),model:result.model??null,latencyMs:result.latencyMs??null,usage:result.usage}},true);return;}
        if (input.batchId && valid) {
          const proposal = { generationId: id, output: formatClinicalProposal(result.output, id), inputGenerations: batchInputGenerations, ...(input.revisionOf ? { revises: input.revisionOf } : {}) };
          let written = false;
          for (let attempt = 0; attempt < 2; attempt++) {
            const stored = await db.rpc('ai_store_clinical_batch_stage', {
              p_owner: owner, p_generation: id, p_batch: input.batchId, p_result: proposal,
            });
            if (!stored.error) { written = true; break; }
          }
          if (!written) throw new AIError('result_unavailable');
        }
        if(!dietSnapshot) return;
        // No raw malformed output is retained. All values below are scoped,
        // redacted snapshot-derived data or safe provider accounting metadata.
        await dietRpc('result',{generationId:id,result:{validation:valid?dietValidation:{status:'invalid',issues:[{code:'invalid_output',path:'output'}]},
          model:result.model??null,latencyMs:result.latencyMs??null,usage:result.usage}});
      },
    };
    async function respondClinicalResult(result: {generationId:string;status:string;output?:unknown;replay:boolean}) {
      if (result.status==='succeeded' && result.output && ['pes_diagnosis','recall_24h','consultation_support','patient_instructions','intervention_strategy'].includes(input.feature)) {
        let saved=false;
        for(let attempt=0;attempt<2;attempt++) {
          const outcome=await db.rpc('ai_store_consultation_proposal',{p_owner:owner,p_generation:result.generationId,p_result:result});
          if(!outcome.error){saved=true;break;}
        }
        // Deliver a valid proposal even if the recovery checkpoint is down.
        // Hiding it would charge for a response the professional never sees.
        // The browser retains its local draft and can retry the ordinary save.
        if(!saved)return respond({...result,draftSaved:false});
      }
      return respond(result);
    }
    const result=await runAIRequest(input,store,new DietRoutingProvider(simulationUser ? new SimulatorExampleProvider() : simulated ? new SimulatedDietProvider() : new OpenAIResponsesProvider(apiKey!)));
    if((input.textGuidance||input.textEdit)&&result.status==='succeeded'){const saved=await dietRpc('get',{generationId:result.generationId},true);await verifyTextDietSnapshot(saved.snapshot);return respond({...result,output:{textDraft:saved.result.textDraft,...(saved.result.adjustment?{adjustment:saved.result.adjustment}:{})},decision:saved.decision});}
    if(input.feature==='diet_draft' && !input.textGuidance && !input.textEdit && ['succeeded','invalid_output'].includes(result.status)) {
      const saved=await dietRpc('get',{generationId:result.generationId});
      await verifyDietSnapshot(saved.snapshot);
      return respond({...result,output:{validation:saved.result.validation,hasManualMenu:saved.snapshot.hasManualMenu,snapshotHash:saved.snapshot.hash},decision:saved.decision});
    }
    const response = result.output ? { ...result, output: formatClinicalProposal(result.output, result.generationId) } : result;
    return input.batchId ? respond(response) : respondClinicalResult(response);
  } catch (error) {
    // Never log/request-echo raw exceptions, provider body, key, prompt or clinical output.
    const code = error instanceof AIError ? error.code : 'service_unavailable';
    return respond({ error: code }, code === 'unauthorized' ? 401 : code === 'invalid_request' ? 400 : code === 'insufficient_credits' ? 402 : ['draft_save_failed','service_unavailable'].includes(code) ? 503 : 409);
  }
});
