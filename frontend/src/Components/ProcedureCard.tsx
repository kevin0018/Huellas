import { useId } from 'react';
import { procedureRecurrenceLabel } from '../features/pets/procedurePresentation';
import { localeByLanguage } from '../i18n/locale';
import { useTranslation } from '../i18n/hooks/hook';
import type { PetProcedure } from '../modules/pet/domain/PetProcedure';
import CareIcon from '../shared/ui/CareIcon';

interface ProcedureCardProps {
  procedure: PetProcedure;
  onEdit: (procedure: PetProcedure) => void;
}

const statusLabel = {
  DONE: 'planCurrent',
  MISSING: 'procedureOverdue',
  UPCOMING: 'procedureUpcoming',
} as const;

export default function ProcedureCard({ procedure, onEdit }: ProcedureCardProps) {
  const { translate, currentLanguage } = useTranslation();
  const locale = localeByLanguage[currentLanguage];
  const titleId = useId();
  const due = procedure.dueAt && new Date(procedure.dueAt);
  const last = procedure.lastOccurredAt ?? procedure.checkupDate;
  const action = translate(procedure.checkupId ? 'editProcedureRecord' : 'recordProcedure');

  return (
    <article className="plan-entry" aria-labelledby={titleId} data-status={procedure.status}>
      {due ? (
        <time className="plan-date" dateTime={procedure.dueAt ?? undefined}>
          <span className="sr-only">{translate('estimatedDate')}</span>
          <strong>{due.toLocaleDateString(locale, { day: 'numeric' })}</strong>
          <span>{due.toLocaleDateString(locale, { month: 'short' })}</span>
          <span>{due.getFullYear()}</span>
        </time>
      ) : <div className="plan-date"><CareIcon name="calendar" /></div>}
      <div className="plan-entry__body">
        <p className="plan-status">{translate(statusLabel[procedure.status])}</p>
        <h4 id={titleId}>{procedure.name}</h4>
        <p>
          <span className="sr-only">{translate('careSchedule')} </span>
          <span>{procedureRecurrenceLabel(procedure.recurrenceDays, translate)}</span>
        </p>
        {last && <p>{translate('lastRecord')} · <time dateTime={last}>
          {new Date(last).toLocaleDateString(locale, { dateStyle: 'long' })}
        </time></p>}
        {!due && !last && procedure.age > 0 && <p>
          {translate(procedure.age === 1 ? 'fromAgeWeek' : 'fromAgeWeeks', { count: procedure.age })}
        </p>}
        {procedure.checkupNotes && <p className="plan-notes"><strong>{translate('healthNotes')}</strong> {procedure.checkupNotes}</p>}
      </div>
      <button
        aria-label={translate('procedureActionName', { action, procedure: procedure.name })}
        className="ui-button ui-button--secondary"
        onClick={() => onEdit(procedure)}
        type="button"
      >
        {action}
      </button>
      <details>
        <summary>{translate('procedureCalculation')}</summary>
        {procedure.description && <p>{procedure.description}</p>}
        <p>{procedure.explanation}</p>
        <p>{translate('procedureSource', { source: procedure.source, version: procedure.version, region: procedure.region })}</p>
      </details>
    </article>
  );
}
