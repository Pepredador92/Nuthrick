import type { Metadata } from 'next';
import { MetaRegistrationConfirmation } from '@/src/features/marketing/MetaRegistrationConfirmation';

export const metadata: Metadata = {
  title: 'Registro completado | Nuthrick',
  robots: { index: false, follow: false },
  referrer: 'no-referrer',
};

export default function RegistrationConfirmationPage() {
  return <MetaRegistrationConfirmation destination="/app/bienvenida" />;
}
