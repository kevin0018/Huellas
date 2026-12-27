import { useEffect, useState, type MouseEventHandler } from 'react';
import { applicationServices } from '../../composition/applicationServices';
import type { TranslationKey } from '../../i18n/dictionary';
import { useTranslation } from '../../i18n/hooks/hook';
import { localeByLanguage } from '../../i18n/locale';
import { messageFromError, translateMessage, type LocalizedMessage } from '../../i18n/message';
import type { HealthShare, HealthSummaryOptions, SummarySection } from '../../modules/health/HealthEvent';
import { apiUrl } from '../../shared/api/apiConfig';
import { Dialog } from '../../shared/ui/Dialog';
import { healthSummaryOptions } from './healthEventPresentation';

const repository = applicationServices.healthEvents;
type ActiveLink = HealthShare & { url?: string };
type Preview = { html: string; options: HealthSummaryOptions };
type Props = { petId: number; filtered: boolean; onDateClick: MouseEventHandler<HTMLInputElement> };

export function HealthSummaryPanel({ petId, filtered, onDateClick }: Props) {
  const { currentLanguage, translate } = useTranslation();
  const locale = localeByLanguage[currentLanguage];
  const [open, setOpen] = useState(false);
  const [sections, setSections] = useState<SummarySection[]>([]);
  const [periodFrom, setPeriodFrom] = useState('');
  const [periodTo, setPeriodTo] = useState('');
  const [preview, setPreview] = useState<Preview | null>(null);
  const [links, setLinks] = useState<ActiveLink[]>([]);
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<LocalizedMessage>('');
  const invalidPeriod = Boolean(periodFrom && periodTo && periodFrom > periodTo);
  const disabled = busy || !sections.length || invalidPeriod;
  const options = { sections, periodFrom, periodTo };

  useEffect(() => {
    let current = true;
    repository.listShares(petId).then(shares => {
      if (!current) return;
      const active = shares.filter(share => !share.revokedAt && Date.parse(share.expiresAt) > Date.now());
      setLinks(existing => [...existing, ...active.filter(share => !existing.some(link => link.id === share.id))]);
    }).catch(caught => {
      if (current) setError(messageFromError(caught, 'loadHealthSharesError'));
    });
    return () => { current = false; };
  }, [petId]);

  useEffect(() => {
    if (!links.length) return;
    const nextExpiry = Math.min(...links.map(link => Date.parse(link.expiresAt)));
    const timer = window.setTimeout(() => {
      setLinks(current => current.filter(link => Date.parse(link.expiresAt) > Date.now()));
    }, Math.max(0, nextExpiry - Date.now()));
    return () => window.clearTimeout(timer);
  }, [links]);

  function toggle(section: SummarySection) {
    setSections(current => current.includes(section) ? current.filter(item => item !== section) : [...current, section]);
  }

  async function run(action: () => Promise<void>, fallback: TranslationKey) {
    setBusy(true);
    setError('');
    try { await action(); }
    catch (caught) { setError(messageFromError(caught, fallback)); }
    finally { setBusy(false); }
  }

  function review() {
    void run(async () => {
      const html = await repository.previewSummary(petId, options);
      setPreview({ html, options });
    }, 'exportHealthSummaryError');
  }

  function closePreview() {
    setPreview(null);
    setError('');
  }

  function publish() {
    if (!preview || busy) return;
    void run(async () => {
      const { id, token, expiresAt } = await repository.createShare(petId, preview.options);
      const url = new URL(apiUrl(`/shared-health/${encodeURIComponent(token)}`), window.location.origin).href;
      setLinks(current => [{ id, expiresAt, url }, ...current]);
      setPreview(null);
    }, 'shareHealthBookError');
  }

  function revoke(id: number) {
    void run(async () => {
      await repository.revokeShare(id);
      setLinks(current => current.filter(link => link.id !== id));
    }, 'revokeHealthShareError');
  }

  const alert = error && <p className="form-alert mt-3" role="alert">{translateMessage(error, translate)}</p>;
  return <>
    <button className="ui-button ui-button--secondary book-share" disabled={busy} type="button" aria-expanded={open} aria-controls="book-summary" onClick={() => setOpen(!open)}>
      <svg className="care-icon" viewBox="0 0 24 24" aria-hidden="true" fill="none" stroke="currentColor" strokeWidth="1.8">
        <circle cx="6" cy="12" r="3"/><circle cx="18" cy="5" r="3"/><circle cx="18" cy="19" r="3"/>
        <path d="m8.6 10.5 6.8-4m-6.8 7 6.8 4"/>
      </svg>
      {translate('shareHealthSummary')}
      {links.length > 0 && <span className="book-links-count">{links.length}</span>}
    </button>
    <aside id="book-summary" hidden={!open} aria-labelledby="summary-title" className="book-summary">
      <h2 className="book-subtitle" id="summary-title">{translate('prepareHealthSummary')}</h2>
      <p className="mt-1 text-sm leading-5 text-[var(--color-muted)]">{translate('prepareHealthSummaryDescription')}</p>
      {filtered && <p className="book-filter-note">{translate('summaryIgnoresFilter')}</p>}
      {!preview && alert}
      {links.map(link => <div className="book-link" key={link.id}>
        <p className="font-bold">{translate('activeLink')} #{link.id}</p>
        {link.url && <a className="ui-hover-accent mt-2 block break-all font-semibold text-[var(--color-accent)]" href={link.url} rel="noreferrer" target="_blank">{link.url}</a>}
        <p className="mt-2 text-xs text-[var(--color-muted)]">{translate('expires')}: {new Date(link.expiresAt).toLocaleString(locale)}</p>
        <button className="mt-2 min-h-11 rounded-[var(--radius-control)] px-2 text-sm font-bold text-[var(--color-error-text)] hover:bg-[var(--color-error-soft)] active:bg-[var(--color-error-soft)]" disabled={busy} onClick={() => revoke(link.id)} type="button">{translate('revokeLink')}</button>
      </div>)}
      <fieldset className="form-choice-set mt-5" disabled={busy}>
        <legend className="form-legend">{translate('healthSummarySections')}</legend>
        <div className="book-options">
          {healthSummaryOptions.map(([value, labelKey]) => <label className="form-choice" key={value}>
            <input checked={sections.includes(value)} onChange={() => toggle(value)} type="checkbox" />
            {translate(labelKey)}
          </label>)}
        </div>
      </fieldset>
      <div className="book-period">
        <div className="form-field">
          <label className="form-label" htmlFor="summary-from">{translate('healthSummaryFrom')} <span className="form-label__optional">({translate('optional')})</span></label>
          <input className="form-control" disabled={busy} id="summary-from" type="date" lang={locale} value={periodFrom} onChange={event => setPeriodFrom(event.target.value)} onClick={onDateClick} />
        </div>
        <div className="form-field">
          <label className="form-label" htmlFor="summary-to">{translate('healthSummaryTo')} <span className="form-label__optional">({translate('optional')})</span></label>
          <input className="form-control" disabled={busy} id="summary-to" type="date" lang={locale} value={periodTo} onChange={event => setPeriodTo(event.target.value)} onClick={onDateClick} />
        </div>
        {invalidPeriod && <p className="form-error" role="alert">{translate('invalidSummaryPeriod')}</p>}
      </div>
      <div className="book-export">
        <button className="ui-button ui-button--secondary" disabled={disabled} onClick={() => void run(() => repository.exportSummary(petId, options), 'exportHealthSummaryError')} type="button">{translate('downloadHtml')}</button>
        <button className="ui-button" disabled={disabled} onClick={review} type="button">{translate('previewHealthLink')}</button>
      </div>
      <p className="mt-4 text-xs leading-5 text-[var(--color-muted)]">{translate('healthSummaryDisclaimer')}</p>
      <Dialog description={translate('healthShareNotice')} isOpen={!!preview} onClose={closePreview} preventClose={busy} size="large" title={translate('previewHealthLink')}>
        {preview && <>
          <iframe className="mb-4 h-[42dvh] w-full rounded-[var(--radius-control)] border border-[var(--color-rule)] bg-white" sandbox="" srcDoc={preview.html} title={translate('previewHealthLink')} />
          {alert}
          <div className="modal-form__actions">
            <button className="ui-button ui-button--secondary" disabled={busy} onClick={closePreview} type="button">{translate('cancel')}</button>
            <button className="ui-button" disabled={busy} onClick={publish} type="button">{translate(busy ? 'creatingLink' : 'linkFor24Hours')}</button>
          </div>
        </>}
      </Dialog>
    </aside>
  </>;
}
