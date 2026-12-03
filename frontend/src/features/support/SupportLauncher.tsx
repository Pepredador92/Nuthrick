import type { ReactNode } from 'react';
import { Headphones } from 'lucide-react';
import './support.css';

export function SupportLauncher({ label, accessibleName = label, onClick, children }: {
  label: string;
  accessibleName?: string;
  onClick: () => void;
  children?: ReactNode;
}) {
  return <button type="button" className="support-launcher" aria-label={accessibleName} aria-haspopup="dialog" onClick={onClick}>
    <Headphones size={21} aria-hidden="true" />
    <span>{label}</span>
    {children}
  </button>;
}
