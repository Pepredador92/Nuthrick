import type { ReactNode } from 'react';
import { Activity, ClipboardList, Pill, Utensils } from 'lucide-react';
import { BrandMark } from '@/src/components/ui/Brand';

const sectionIcons = { menu: Utensils, care: ClipboardList, supplement: Pill };

export function Phone({ title, tone, children }: { title: string; tone: keyof typeof sectionIcons; children: ReactNode }) {
  const Icon = sectionIcons[tone];

  return <div className="landing-phone" data-tone={tone}>
    <div className="landing-phone-screen">
      <span className="landing-phone-camera" aria-hidden="true" />
      <div className="landing-phone-brand"><BrandMark size={17} /><strong>Nuthrick</strong><span>Vista ilustrativa</span></div>
      <div className="landing-phone-welcome">
        <span className="landing-phone-avatar" aria-hidden="true">A</span>
        <div><small>Tu bienestar, paso a paso</small><strong>Hola, Ana</strong></div>
      </div>
      <div className="landing-phone-nav">
        <span data-current={tone === 'menu'}><Utensils size={12} aria-hidden="true" />Mi plan</span>
        <span data-current={tone !== 'menu'}><ClipboardList size={12} aria-hidden="true" />Mi guía</span>
        <span><Activity size={12} aria-hidden="true" />Resultados</span>
      </div>
      <div className="landing-phone-panel">
        <h3><span><Icon size={14} aria-hidden="true" /></span>{title}</h3>
        <div className="landing-phone-content">{children}</div>
      </div>
    </div>
  </div>;
}
