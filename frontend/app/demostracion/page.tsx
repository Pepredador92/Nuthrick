import type { Metadata } from 'next';
import { ConsultationDemonstration } from '@/src/features/demonstration/ConsultationDemonstration';

export const metadata: Metadata = {
  title: 'Consulta de ejemplo | Nuthrick',
  description: 'Explora una consulta de nutrición con datos ficticios, desde la evaluación hasta el seguimiento.',
};

export default function DemonstrationPage() {
  return <ConsultationDemonstration />;
}
