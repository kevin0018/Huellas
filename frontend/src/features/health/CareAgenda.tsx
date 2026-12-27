import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import type { ReminderFeed } from '../../composition/applicationServices';
import { useTranslation } from '../../i18n/hooks/hook';
import { localeByLanguage } from '../../i18n/locale';
import { reminderTitle } from './reminderPresentation';
import './CareAgenda.css';

type CareAgendaProps = {
  feed: ReminderFeed;
  savingPreferences: boolean;
  pendingReminderId: number | null;
  actionError: string;
  onPreferences: (enabled: boolean, leadDays: number) => void;
  onAction: (id: number, action: 'postpone' | 'complete' | 'cancel') => void;
};

const previewSize = 2;

function ReminderIcon({ active }: { active: boolean }) {
  return (
    <svg aria-hidden="true" className="agenda__icon" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinecap="round" strokeLinejoin="round">
      {active ? <>
        <path d="M5 10c0-9 14-9 14 0 0 4 2 5 2 7H3c0-2 2-3 2-7Z" fill="var(--art-gold)" />
        <path d="M10 20q2 3 4 0M12 2v1M3 4l-2 3m20-3 2 3" />
      </> : <>
        <rect x="3" y="5" width="18" height="16" rx="3" />
        <path d="M7 3v4m10-4v4M3 10h18m-14 5h2m4 0h2" />
      </>}
    </svg>
  );
}

export function CareAgenda({ feed, savingPreferences, pendingReminderId, actionError, onPreferences, onAction }: CareAgendaProps) {
  const { currentLanguage, translate } = useTranslation();
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [showAll, setShowAll] = useState(false);
  const [openId, setOpenId] = useState<number | null>(null);
  const id = useId();
  const { reminders, preferences: { enabled, leadDays } } = feed;
  const urgent = reminders.filter(reminder => reminder.notifyNow).length;
  const visible = showAll ? reminders : reminders.slice(0, previewSize);
  const busy = savingPreferences || pendingReminderId !== null;
  const shortDate = new Intl.DateTimeFormat(localeByLanguage[currentLanguage], { dateStyle: 'medium' });
  const date = new Intl.DateTimeFormat(localeByLanguage[currentLanguage], { dateStyle: 'long' });

  return (
    <section className="agenda" aria-labelledby={`${id}-heading`}>
      <header className="agenda__header">
        <div className="agenda__heading">
          <h2 id={`${id}-heading`}>{translate('upcomingCare')}</h2>
          <span aria-live="polite">({reminders.length})</span>
        </div>
        {urgent > 0 && <h3 className="agenda__priority" aria-live="polite">
          {translate(urgent === 1 ? 'urgentCareOne' : 'urgentCareMany', { count: urgent })}
        </h3>}
        {reminders.length > previewSize && (
          <button
            type="button"
            className="agenda__all"
            aria-expanded={showAll}
            aria-controls={`${id}-list`}
            onClick={() => setShowAll(!showAll)}
          >
            {translate(showAll ? 'showLessCare' : 'showAllCare')}
          </button>
        )}
        <button
          type="button"
          className="agenda__settings"
          aria-expanded={settingsOpen}
          aria-controls={`${id}-settings`}
          aria-label={translate('reminderPreferences')}
          title={translate('reminderPreferences')}
          onClick={() => setSettingsOpen(!settingsOpen)}
        >
          <svg width="20" height="20" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.7" strokeLinejoin="round">
            <path d="m10 2-.6 2.4-2.6 1.5-2.4-.7-2 3.5L4 10.5v3l-1.6 1.8 2 3.5 2.4-.7 2.6 1.5L10 22h4l.6-2.4 2.6-1.5 2.4.7 2-3.5-1.6-1.8v-3l1.6-1.8-2-3.5-2.4.7-2.6-1.5L14 2Z" />
            <circle cx="12" cy="12" r="3.5" />
          </svg>
          <span>{translate('reminderPreferences')}</span>
        </button>
      </header>

      <fieldset id={`${id}-settings`} className="agenda__preferences" disabled={busy} hidden={!settingsOpen}>
        <legend className="sr-only">{translate('reminderPreferences')}</legend>
        <label>
          <input type="checkbox" checked={enabled} onChange={event => onPreferences(event.currentTarget.checked, leadDays)} />
          {translate('inAppNotifications')}
        </label>
        <label>
          {translate('notifyInAdvance')}
          <select aria-label={translate('reminderLeadDays')} value={leadDays} onChange={event => onPreferences(enabled, Number(event.currentTarget.value))}>
            {[7, 14, 30, 60].map(days => <option key={days} value={days}>{translate('dayCount', { count: days })}</option>)}
          </select>
        </label>
      </fieldset>
      {savingPreferences && <p role="status">{translate('savingPreferences')}</p>}
      {actionError && <p role="alert">{actionError}</p>}
      {!enabled && <p role="status">{translate('remindersPaused')}</p>}
      {enabled && !reminders.length && <p role="status">{translate('noPendingCare')}</p>}

      {reminders.length > 0 && <ol className="agenda__list" id={`${id}-list`}>
        {visible.map(reminder => {
          const expanded = openId === reminder.id;
          const due = new Date(reminder.dueAt);
          const overdue = due.getTime() < Date.now();
          const controlsId = `${id}-actions-${reminder.id}`;
          return (
            <li key={reminder.id} data-active={reminder.notifyNow} data-overdue={overdue}>
              <button
                type="button"
                className="agenda__task"
                aria-controls={controlsId}
                aria-expanded={expanded}
                onClick={() => setOpenId(expanded ? null : reminder.id)}
              >
                <ReminderIcon active={reminder.notifyNow && !overdue} />
                <span>
                  <strong>{reminder.petName}</strong> · <span>{reminderTitle(reminder, translate)}</span>
                  <span className="agenda__date">
                    {overdue && <>{translate('procedureOverdue')} · </>}
                    <time dateTime={reminder.dueAt} aria-label={date.format(due)}>{overdue ? shortDate.format(due) : date.format(due)}</time>
                    {' · '}{translate(reminder.source === 'APPOINTMENT' ? 'reminderAppointment' : 'prevention')}
                    {reminder.notifyNow && <span className="sr-only"> {translate('activeReminder')}</span>}
                  </span>
                </span>
                <svg className="agenda__chevron" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="2" strokeLinecap="round" strokeLinejoin="round">
                  <path d="m6 9 6 6 6-6" />
                </svg>
              </button>
              <div className="agenda__actions" id={controlsId} hidden={!expanded}>
                {expanded && <>
                  <button type="button" disabled={busy} onClick={() => onAction(reminder.id, 'complete')}>{translate('complete')}</button>
                  <button type="button" disabled={busy} onClick={() => onAction(reminder.id, 'postpone')}>{translate('postponeWeek')}</button>
                  <Link to={`/pets/${reminder.petId}/health`}>{translate('openHealthBook')}</Link>
                  <button type="button" className="agenda__cancel" disabled={busy} onClick={() => onAction(reminder.id, 'cancel')}>{translate('cancelReminder')}</button>
                  {pendingReminderId === reminder.id && <p role="status">{translate('updating')}</p>}
                </>}
              </div>
            </li>
          );
        })}
      </ol>}
    </section>
  );
}
