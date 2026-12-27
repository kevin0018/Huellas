import { useState, type ReactNode } from 'react';
import { useTranslation } from '../../i18n/hooks/hook';
import { localeByLanguage } from '../../i18n/locale';
import type { HealthDocument, HealthEvent, HealthEventType } from '../../modules/health/HealthEvent';
import { healthEventEditRestrictionKey, healthEventTranslationKeys } from './healthEventPresentation';
import './HealthTimeline.css';

type EventActions = {
  onEdit: (event: HealthEvent) => void;
  onRemove: (id: number) => void;
  onUpload: (id: number, file?: File) => void;
  onDownload: (document: HealthDocument) => void;
  onDeleteDocument: (id: number) => void;
};

type HealthTimelineProps = EventActions & { groupedEvents: [string, HealthEvent[]][] };

const illustrations: Record<HealthEventType, ReactNode> = {
  GENERAL_CHECKUP: <>
    <path d="M11 7C6 6 4 9 5 15c2 11 15 13 19 2 2-6 2-9-3-10" />
    <path d="M14 23c-2 12 3 19 12 17 7-1 6-10 9-14" stroke="var(--art-leaf)" strokeWidth="5" />
    <path d="M14 23c-2 12 3 19 12 17 7-1 6-10 9-14" />
    <path d="M9 5v4m13-4-1 4" strokeWidth="4" />
    <circle cx="36" cy="21" r="7" fill="var(--art-gold)" />
    <circle cx="36" cy="21" r="3" fill="var(--art-paper)" strokeWidth="1.5" />
  </>,
  VACCINATION: <g transform="rotate(42 24 24)">
    <path d="M24 39v9m-3-14v5h6v-5M21 12V5h6v7" fill="var(--art-paper)" />
    <path d="M17 12h14v19q0 4-4 4h-6q-4 0-4-4Z" fill="var(--art-paper)" />
    <path d="M18 22q6-3 12 0v9q0 3-3 3h-6q-3 0-3-3Z" fill="var(--art-ribbon)" stroke="none" />
    <path d="M17 5h14m-18 7h22m-18 5h5m-5 5h3m-3 5h5" />
  </g>,
  MEDICATION: <g transform="rotate(34 24 24)">
    <rect x="14" y="4" width="20" height="40" rx="10" fill="var(--art-paper)" />
    <path d="M14 24V14a10 10 0 0 1 20 0v10Z" fill="var(--art-ribbon)" />
    <path d="M19 16q0-6 5-7" stroke="var(--art-paper)" />
  </g>,
  TREATMENT: <g transform="rotate(-39 24 24)">
    <rect x="2" y="15" width="44" height="18" rx="9" fill="var(--art-apricot)" />
    <rect x="16" y="17" width="16" height="14" rx="3" fill="var(--art-paper)" />
    <path d="M9 22h.1m3 4h.1m24-4h.1m3 4h.1M24 21v6m-3-3h6" />
  </g>,
  TEST: <g transform="rotate(18 24 24)">
    <path d="M16 8v27c0 11 16 11 16 0V8Z" fill="var(--art-paper)" />
    <path d="M17 23q4-3 8-1t6 0v13c0 10-14 10-14 0Z" fill="var(--art-tab)" stroke="none" />
    <path d="M16 15h6m-6 6h4m-4 6h6" />
    <rect x="13" y="4" width="22" height="6" rx="2" fill="var(--art-tab)" />
  </g>,
  SURGERY: <>
    <path d="M15 16v-6q0-3 3-3h12q3 0 3 3v6" strokeWidth="3" />
    <rect x="4" y="14" width="40" height="27" rx="6" fill="var(--art-ribbon)" />
    <path d="M21 19h6v5h5v6h-5v5h-6v-5h-5v-6h5Z" fill="var(--art-paper)" />
  </>,
  WEIGHT: <>
    <path d="M6 17Q4 7 12 7q12-1 24 0 8 0 6 10l-3 19q-1 5-6 5H15q-5 0-6-5Z" fill="var(--art-leaf)" />
    <path d="M12 16q12-8 24 0l-5 10q-7-3-14 0Z" fill="var(--art-paper)" />
    <path d="m24 24 4-7" />
  </>,
  OTHER: <g transform="rotate(-7 24 24)">
    <rect x="8" y="6" width="32" height="36" rx="4" fill="var(--art-gold)" />
    <path d="M15 6v36m5-24h14m-14 6h10" />
    <path d="M26 6h7v8l-3-2-4 2Z" fill="var(--art-ribbon)" />
  </g>,
};

function Paperclip() {
  return <svg aria-hidden="true" width="17" height="17" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeLinecap="round" strokeWidth="1.9">
    <path d="m20 11-8.5 8.5a6 6 0 0 1-8.5-8.4L12 2a4 4 0 0 1 5.7 5.7L9 16.4a2 2 0 0 1-2.8-2.8L14 6" />
  </svg>;
}

function HistoryEntry({ event, onEdit, onRemove, onDownload, onDeleteDocument, onUpload }: EventActions & { event: HealthEvent }) {
  const { currentLanguage, translate } = useTranslation();
  const [expanded, setExpanded] = useState(false);
  const locale = localeByLanguage[currentLanguage];
  const date = new Date(event.occurredAt);
  const fullDate = (value: Date) => value.toLocaleDateString(locale, { day: 'numeric', month: 'long', year: 'numeric' });
  const restriction = healthEventEditRestrictionKey(event);
  const source = [
    event.verification === 'OWNER_REPORTED' && translate('healthOwnerReported'),
    restriction && translate('readOnly'),
    restriction && translate(restriction),
  ].filter(Boolean).join(' · ');
  const documentCount = event.attachments?.length ?? 0;
  const id = `health-event-${event.id}`;

  return (
    <article aria-labelledby={`${id}-title`} className="history-entry">
      <div className="history-entry__overview">
        <time className="history-entry__date" dateTime={event.occurredAt}>
          <span className="sr-only">{fullDate(date)}</span>
          <span aria-hidden="true" className="history-entry__day">{date.getDate()}</span>
          <span aria-hidden="true">{date.toLocaleDateString(locale, { month: 'short' }).replace(/\.$/, '')}</span>
        </time>
        <svg aria-hidden="true" className="history-entry__drawing" viewBox="0 0 48 48" fill="none" stroke="currentColor" strokeWidth="2.3" strokeLinecap="round" strokeLinejoin="round">
          {illustrations[event.type]}
        </svg>
        <div className="history-entry__summary">
          <h4 id={`${id}-title`}>
            <button type="button" aria-expanded={expanded} aria-controls={id} onClick={() => setExpanded(!expanded)}>
              {event.title}
              <svg aria-hidden="true" className="history-entry__chevron" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                <path d="m6 9 6 6 6-6" />
              </svg>
            </button>
          </h4>
          <p className="history-entry__meta">
            <strong>{translate(healthEventTranslationKeys[event.type])}</strong>
            {event.provider && <> · {event.provider}</>}
            {event.verification === 'VERIFIED' && <> · <strong>{translate('healthVerified')}</strong></>}
            {documentCount > 0 && <span className="history-entry__count">
              <Paperclip />
              <span aria-hidden="true">{documentCount}</span>
              <span className="sr-only">{translate(documentCount === 1 ? 'healthDocumentCountOne' : 'healthDocumentCountMany', { count: documentCount })}</span>
            </span>}
          </p>
          {!expanded && (event.result || event.notes) && <p className="history-entry__excerpt">{event.result || event.notes}</p>}
        </div>
      </div>

      <div className="history-entry__details" id={id} hidden={!expanded}>
        {expanded && <>
          {(event.result || event.dose || event.lotNumber || event.expiresAt) && <dl className="history-entry__facts">
            {event.result && <div><dt>{translate('healthResult')}</dt><dd>{event.result}</dd></div>}
            {event.dose && <div><dt>{translate('healthDose')}</dt><dd>{event.dose}</dd></div>}
            {event.lotNumber && <div><dt>{translate('healthLot')}</dt><dd>{event.lotNumber}</dd></div>}
            {event.expiresAt && <div><dt>{translate('healthExpiry')}</dt><dd>{fullDate(new Date(event.expiresAt))}</dd></div>}
          </dl>}
          {event.notes && <p className="history-entry__notes">{event.notes}</p>}
          <p className="history-entry__source">{source}</p>

          {documentCount > 0 && <>
            <h5>{translate('privateDocuments')}</h5>
            <ul>{event.attachments.map((file) => (
              <li key={file.id}>
                <button className="history-entry__action" onClick={() => onDownload(file)} type="button">
                  <Paperclip />{file.fileName}
                </button>
                <button aria-label={translate('deleteNamedDocument', { name: file.fileName })} className="history-entry__action history-entry__remove" onClick={() => onDeleteDocument(file.id)} type="button">
                  {translate('remove')}
                </button>
              </li>
            ))}</ul>
          </>}

          <div className="history-entry__actions">
            {!restriction && <button aria-label={translate('editNamedHealthEvent', { title: event.title })} className="history-entry__action" onClick={() => onEdit(event)} type="button">
              {translate('edit')}
            </button>}
            <label className="history-entry__action">
              <Paperclip />{translate('attachHealthDocument')}
              <input
                accept="application/pdf,image/jpeg,image/png,image/webp"
                aria-describedby={`${id}-rules`}
                className="sr-only"
                type="file"
                onChange={(input) => {
                  onUpload(event.id, input.target.files?.[0]);
                  input.target.value = '';
                }}
              />
            </label>
            <button className="history-entry__action history-entry__remove" onClick={() => onRemove(event.id)} type="button">
              {translate('deleteHealthEvent')}
            </button>
          </div>
          <p className="history-entry__rules" id={`${id}-rules`}>{translate('healthDocumentRules')}</p>
        </>}
      </div>
    </article>
  );
}

export function HealthTimeline({ groupedEvents, ...actions }: HealthTimelineProps) {
  return <div className="health-timeline">
    {groupedEvents.map(([year, events]) => (
      <section aria-labelledby={`health-year-${year}`} key={year}>
        <h3 id={`health-year-${year}`}>{year}</h3>
        {events.map((event) => <HistoryEntry key={event.id} event={event} {...actions} />)}
      </section>
    ))}
  </div>;
}
