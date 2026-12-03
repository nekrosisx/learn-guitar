import type { ReactNode } from 'react';
import { ChevronLeft } from 'lucide-react';

/** Standard page title block. `back` renders a small link above the title. */
export function PageHeader({ title, lead, eyebrow, back, actions }: {
  title: ReactNode;
  lead?: ReactNode;
  eyebrow?: ReactNode;
  back?: { href: string; label: string };
  actions?: ReactNode;
}) {
  return (
    <header className="page-header">
      {back ? (
        <a className="eyebrow" href={back.href}><ChevronLeft aria-hidden="true" />{back.label}</a>
      ) : eyebrow ? (
        <div className="eyebrow">{eyebrow}</div>
      ) : null}
      <div className="head-row">
        <h1>{title}</h1>
        {actions && <div className="actions">{actions}</div>}
      </div>
      {lead && <p className="lead">{lead}</p>}
    </header>
  );
}
