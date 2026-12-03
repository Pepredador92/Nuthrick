import { billingReturn } from '@/src/features/billing/returnToPlan';
import { ArrowRight, Check, LoaderCircle } from 'lucide-react';
import { FormEvent, useEffect, useState } from 'react';
import { useNavigate } from 'react-router-dom';
import { Field, Input } from '@/src/components/ui/FormField';
import { Logo } from '@/src/components/ui/Logo';
import { useAuth } from '@/src/features/auth/AuthProvider';
import { usePersistentState } from '@/src/hooks/usePersistentState';
import { trackRegistration } from '@/src/services/siteAnalytics';
import { updateProfile } from '@/src/services/profile';
import { supabase } from '@/src/lib/supabase';

const timezones = ['America/Mexico_City', 'America/Cancun', 'America/Tijuana', 'America/Bogota', 'America/Lima', 'America/Santiago', 'America/Argentina/Buenos_Aires', 'Europe/Madrid'];

export function OnboardingPage({ embedded = false, onBusyChange, registrationPlan }: {
  embedded?: boolean; onBusyChange?: (busy: boolean) => void;
  registrationPlan?: { planId?: string; interval: 'monthly' | 'annual' };
} = {}) {
  const { user, session, profile, refreshProfile } = useAuth();
  const navigate = useNavigate();
  const [draft, setDraft, clearDraft] = usePersistentState(`nuthrick:${user?.id ?? 'anonymous'}:onboarding`, {
    name: profile?.full_name ?? user?.user_metadata.full_name ?? '',
    title: profile?.professional_title ?? 'Nutrióloga/o',
    country: profile?.country ?? 'México',
    timezone: profile?.timezone ?? 'America/Mexico_City',
    accessCode: '',
  });
  const { name, title, country, timezone, accessCode: savedAccessCode } = draft;
  // Drafts created before the optional beta-code field may not have accessCode.
  const accessCode = savedAccessCode ?? '';
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState('');
  const accessToken = session?.access_token;
  useEffect(() => {
    if (!embedded && accessToken) trackRegistration({ kind: 'account_ready' }, accessToken);
  }, [accessToken, embedded]);

  const submit = async (event: FormEvent) => {
    event.preventDefault(); setError(''); setBusy(true);onBusyChange?.(true);
    try {
      if (!user) throw new Error('No encontramos tu sesión. Vuelve a iniciar sesión.');
      await updateProfile(user.id, { full_name: name.trim(), professional_title: title.trim(), country: country.trim(), timezone, onboarding_completed: true });
      if (accessToken) trackRegistration({ kind: 'profile_ready', ...registrationPlan }, accessToken);
      if (!embedded && accessCode.trim()) {
        const { error: codeError } = await supabase.rpc('redeem_access_code', { p_code: accessCode.trim().toUpperCase() });
        if (codeError) {
          const codeMessages: Record<string, string> = {
            code_unavailable: 'El código no está disponible o ya venció.',
            code_already_redeemed: 'Este código ya fue utilizado en esta cuenta.',
            access_already_active: 'Tu cuenta ya tiene un acceso vigente.',
            access_unavailable: 'Este código no puede aplicarse a una cuenta suspendida o cancelada.',
          };
          throw new Error(codeMessages[codeError.message] ?? 'No pudimos aplicar el código de acceso.');
        }
      }
      clearDraft();
      await refreshProfile();
      if(!embedded)navigate(billingReturn() ?? '/app', { replace: true });
    } catch (caught) { setError(caught instanceof Error ? caught.message : 'No fue posible guardar tu perfil.'); } finally { setBusy(false);onBusyChange?.(false); }
  };

  const form = (
<form className="mt-9 grid gap-6 sm:grid-cols-2" onSubmit={submit}>
              <Field label="Nombre" name="name"><Input id="name" required maxLength={120} value={name} onChange={(event) => setDraft((current) => ({ ...current, name: event.target.value }))} /></Field>
              <Field label="Título profesional" name="title"><Input id="title" required maxLength={160} value={title} onChange={(event) => setDraft((current) => ({ ...current, title: event.target.value }))} /></Field>
              <Field label="País" name="country"><Input id="country" required maxLength={80} value={country} onChange={(event) => setDraft((current) => ({ ...current, country: event.target.value }))} /></Field>
              <Field label="Zona horaria" name="timezone"><select id="timezone" className="nuth-input" value={timezone} onChange={(event) => setDraft((current) => ({ ...current, timezone: event.target.value }))}>{timezones.map((zone) => <option key={zone}>{zone}</option>)}</select></Field>
              {!embedded&&<><Field label="Código de acceso (opcional)" name="accessCode"><Input id="accessCode" maxLength={64} autoComplete="off" value={accessCode} onChange={(event) => setDraft((current) => ({ ...current, accessCode: event.target.value.toUpperCase() }))} placeholder="Por ejemplo, BETA5" /></Field>
              <p className="sm:col-span-2 -mt-3 text-sm leading-6 text-[#687672]">Si recibiste un código de Beta, se aplicará al terminar y mostrará la fecha en que termina tu prueba. Si no tienes código, podrás elegir un plan desde tu espacio.</p></>}
              {error && <p role="alert" className="sm:col-span-2 rounded-xl bg-[#fff1ed] p-3 text-sm text-[#934938]">{error}</p>}
              <div className="sm:col-span-2 flex justify-end"><button disabled={busy} onClick={() => trackRegistration({ kind: 'profile_submit', ...registrationPlan })} className="nuth-button px-6 py-3.5">{busy ? <LoaderCircle className="animate-spin" size={17} /> : <>{embedded?'Continuar con mi plan':'Entrar a Nuthrick'} <ArrowRight size={17} /></>}</button></div>
            </form>
  );
  if(embedded)return <section className="plan-registration-profile"><p className="plan-registration-intro">Completa los datos básicos de tu espacio profesional. Podrás editarlos después.</p>{form}</section>;

  return (
    <main className="min-h-screen bg-[#f7f8f4] px-5 py-6 sm:px-8">
      <div className="mx-auto max-w-6xl"><Logo />
        <div className="mt-10 grid overflow-hidden rounded-[32px] border border-[#dfe6e1] bg-white shadow-[0_30px_90px_rgba(25,60,52,.08)] lg:grid-cols-[.78fr_1.22fr]">
          <aside className="bg-[#173d36] p-8 text-white sm:p-12">
            <p className="text-xs font-bold uppercase tracking-[.16em] text-[#efbd6b]">Primer paso</p>
            <h1 className="mt-5 text-4xl font-semibold tracking-[-.04em]">Dale forma a tu espacio profesional</h1>
            <p className="mt-5 leading-7 text-white/65">Sólo necesitamos lo esencial. El resto podrás completarlo con calma desde tu perfil.</p>
            <div className="mt-10 space-y-4">{['Tu cuenta ya está protegida', 'Podrás editar estos datos después', 'No pediremos información clínica'].map((item) => <p key={item} className="flex items-center gap-3 text-sm"><span className="grid h-6 w-6 place-items-center rounded-full bg-white/10"><Check size={14} /></span>{item}</p>)}</div>
          </aside>
          <section className="p-8 sm:p-12">
            <div className="flex items-center justify-between"><div><p className="text-sm font-semibold text-[#507264]">Configuración inicial</p><h2 className="mt-2 text-3xl font-semibold tracking-[-.03em]">Cuéntanos sobre ti</h2></div><span className="rounded-full bg-[#edf4ef] px-3 py-1 text-xs font-semibold text-[#4b7163]">1 de 1</span></div>
            {form}
          </section>
        </div>
      </div>
    </main>
  );
}
