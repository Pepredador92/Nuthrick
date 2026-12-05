import type { ReactNode, Ref } from 'react';
import { MessageCircle } from 'lucide-react';
import type { Question } from '@/src/features/consultations/questionnaire';
import type { ConsultationSnapshotStructure } from '@/src/types/domain';
import './InterviewWorkspace.css';

export function InterviewWorkspace({ sections, active, busy, onSection, headingRef, children, reviewLabel = 'Revisar y cerrar' }: {
  sections: ConsultationSnapshotStructure['sections'];
  active: number;
  busy: boolean;
  onSection: (index: number) => void;
  headingRef?: Ref<HTMLHeadingElement>;
  children: ReactNode;
  reviewLabel?: string;
}) {
  const reviewing = active === sections.length;
  const current = sections[active];
  return <div className="interview-layout">
    <div className="interview-content">
      <header className="interview-section-header">
        <div className="interview-section-meta">
          <p className="nuth-eyebrow">{reviewing ? 'Antes de cerrar' : `Sección ${active + 1} de ${sections.length}`}</p>
          <span className="interview-fireflies" aria-hidden="true" />
        </div>
        <h2 ref={headingRef} tabIndex={-1}>{reviewing ? 'Revisa lo conversado' : current?.title}</h2>
        <div className="interview-section-picker">
          <label htmlFor="interview-section" className="interview-section-label">Ir a una sección</label>
          <select id="interview-section" className="nuth-input interview-section-select" disabled={busy} value={active} onChange={event => onSection(Number(event.target.value))}>
            {sections.map((section, index) => <option key={section.section_key} value={index}>{index + 1}. {section.title}</option>)}
            <option value={sections.length}>{reviewLabel}</option>
          </select>
        </div>
        {current?.description && current.section_key !== 'nutrition_diagnosis' && <div className="interview-conversation-guide"><MessageCircle size={18} aria-hidden="true" /><div><p>Para acompañar la conversación</p><p>{current.description}</p></div></div>}
      </header>
      {children}
    </div>
  </div>;
}

export function InterviewQuestionCard({ question, children, className = '' }: { question: Question; children: ReactNode; className?: string }) {
  const wide = ['long_text', 'multi_select', 'repeatable_group'].includes(question.question_type) || question.configuration.widget === 'frequency_grid';
  return <div className={`interview-question-card${wide ? ' is-wide' : ''} ${className}`} data-field-type={question.question_type}>{children}</div>;
}
