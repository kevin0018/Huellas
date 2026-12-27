import { PetBookNavigation } from '../Components/pet/PetBookNavigation';
import { LocalizedError, messageFromError, translateMessage, type LocalizedMessage } from '../i18n/message';
import type { TranslationKey } from '../i18n/dictionary';
import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import { Link, useParams } from 'react-router-dom';
import { ArrowLeftIcon } from '../Components/GoBackButton';
import { petTypeTranslationKeys } from '../features/pets/petPresentation';
import { BookPortrait } from '../features/health/BookPortrait';
import { HealthTimeline } from '../features/health/HealthTimeline';
import '../Styles/healthBook.css';
import { applicationServices } from '../composition/applicationServices.js';
import { healthEventTypes, type HealthEvent, type HealthEventDraft, type HealthEventType } from '../modules/health/HealthEvent.js';
import type { Pet } from '../modules/pet/domain/Pet.js';
import { HealthSummaryPanel } from '../features/health/HealthSummaryPanel.js';
import { AsyncContent } from '../shared/ui/AsyncContent.js';
import { healthEventTranslationKeys } from '../features/health/healthEventPresentation.js';
import { useTranslation } from '../i18n/hooks/hook.js';
import { localeByLanguage } from '../i18n/locale.js';

const repository = applicationServices.healthEvents;
const petRepository = applicationServices.pets;
const dosageTypes = new Set<HealthEventType>(['VACCINATION', 'MEDICATION', 'TREATMENT']);

function speciesLabel(pet: Pet): TranslationKey {
  if (pet.sex === 'female' && pet.type === 'cat') return 'femaleCat';
  if (pet.sex === 'female' && pet.type === 'dog') return 'femaleDog';
  return petTypeTranslationKeys[pet.type];
}

function localTimestamp(date: string) { return new Date(`${date}T12:00:00`).toISOString(); }
function openDatePicker(event: React.MouseEvent<HTMLInputElement>) {
  try { event.currentTarget.showPicker?.(); }
  catch { event.currentTarget.focus(); }
}

export default function HealthBookView() {
  const { currentLanguage, translate } = useTranslation();
  const locale = localeByLanguage[currentLanguage];
  const petId = Number(useParams<{ petId: string }>().petId);
  const [pet, setPet] = useState<Pet | null>(null);
  const [events, setEvents] = useState<HealthEvent[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<LocalizedMessage>('');
  const [filter, setFilter] = useState('');
  const [showForm, setShowForm] = useState(false);
  const [editingEventId, setEditingEventId] = useState<number | null>(null);
  const [saving, setSaving] = useState(false);
  const [type, setType] = useState<HealthEventType>('GENERAL_CHECKUP');
  const [date, setDate] = useState(new Date().toISOString().slice(0, 10));
  const [title, setTitle] = useState('');
  const [notes, setNotes] = useState('');
  const [provider, setProvider] = useState('');
  const [result, setResult] = useState('');
  const [dose, setDose] = useState('');
  const [lotNumber, setLotNumber] = useState('');
  const [expiresAt, setExpiresAt] = useState('');
  const eventFormRef = useRef<HTMLFormElement>(null);

  const load = useCallback(async () => {
    if (!Number.isInteger(petId) || petId <= 0) {
      setError({ translationKey: 'invalidPetId' });
      setLoading(false);
      return;
    }
    try {
      setLoading(true);
      const [healthEvents, currentPet] = await Promise.all([repository.list(petId), petRepository.getPetById(petId)]);
      setEvents(healthEvents);
      setPet(currentPet);
      setError('');
    } catch (caught) {
      setError(messageFromError(caught, 'loadHealthBookError'));
    } finally { setLoading(false); }
  }, [petId]);

  useEffect(() => { void load(); }, [load]);
  useEffect(() => {
    if (showForm && editingEventId !== null) {
      eventFormRef.current?.scrollIntoView?.({ block: 'start' });
      eventFormRef.current?.querySelector<HTMLInputElement>('#health-event-title')?.focus({ preventScroll: true });
    }
  }, [editingEventId, showForm]);

  const availableTypes = useMemo(() => healthEventTypes.filter(type => events.some(event => event.type === type)), [events]);
  const activeFilter = availableTypes.find(type => type === filter);
  const visibleEvents = useMemo(() => activeFilter ? events.filter(event => event.type === activeFilter) : events, [activeFilter, events]);
  const groupedEvents = useMemo(() => Array.from([...visibleEvents]
    .sort((a, b) => new Date(b.occurredAt).getTime() - new Date(a.occurredAt).getTime())
    .reduce<Map<string, HealthEvent[]>>((groups, event) => {
      const year = new Date(event.occurredAt).getFullYear().toString();
      groups.set(year, [...(groups.get(year) || []), event]);
      return groups;
    }, new Map())), [visibleEvents]);
  const documentCount = useMemo(() => visibleEvents.reduce((total, event) => total + (event.attachments?.length || 0), 0), [visibleEvents]);

  const clearEventFields = () => {
    setType('GENERAL_CHECKUP');
    setDate(new Date().toISOString().slice(0, 10));
    setTitle(''); setNotes(''); setProvider(''); setResult(''); setDose(''); setLotNumber(''); setExpiresAt('');
  };

  const closeEventForm = () => {
    setShowForm(false);
    setEditingEventId(null);
    clearEventFields();
  };

  const startCreating = () => {
    clearEventFields();
    setEditingEventId(null);
    setShowForm(true);
  };

  const startEditing = (healthEvent: HealthEvent) => {
    setType(healthEvent.type);
    setDate(healthEvent.occurredAt.slice(0, 10));
    setTitle(healthEvent.title);
    setNotes(healthEvent.notes || '');
    setProvider(healthEvent.provider || '');
    setResult(healthEvent.result || '');
    setDose(healthEvent.dose || '');
    setLotNumber(healthEvent.lotNumber || '');
    setExpiresAt(healthEvent.expiresAt?.slice(0, 10) || '');
    setEditingEventId(healthEvent.id);
    setShowForm(true);
  };

  const submit = async (event: React.FormEvent) => {
    event.preventDefault();
    const draft: HealthEventDraft = {
      type, occurredAt: localTimestamp(date), title, notes: notes || null, provider: provider || null,
      result: result || null, dose: dosageTypes.has(type) ? dose || null : null,
      lotNumber: type === 'VACCINATION' ? lotNumber || null : null,
      expiresAt: dosageTypes.has(type) && expiresAt ? localTimestamp(expiresAt) : null,
    };
    try {
      setSaving(true); setError('');
      if (editingEventId === null) await repository.create(petId, draft);
      else await repository.update(editingEventId, draft);
      setFilter('');
      closeEventForm();
      await load();
    } catch (caught) { setError(messageFromError(caught, 'saveHealthEventError')); }
    finally { setSaving(false); }
  };

  const remove = async (id: number) => {
    if (!window.confirm(translate('confirmDeleteHealthEvent'))) return;
    try {
      await repository.delete(id);
      if (visibleEvents.length === 1) setFilter('');
      setEvents((current) => current.filter((event) => event.id !== id));
    } catch (caught) { setError(messageFromError(caught, 'deleteHealthEventError')); }
  };

  const uploadDocument = async (healthEventId: number, file?: File) => {
    if (!file) return;
    try {
      if (file.size > 5 * 1024 * 1024) throw new LocalizedError('healthFileTooLarge');
      const document = await repository.uploadDocument(petId, healthEventId, file);
      setEvents(current => current.map(event => event.id === healthEventId
        ? { ...event, attachments: [...event.attachments, document] }
        : event));
    } catch (caught) { setError(messageFromError(caught, 'uploadHealthDocumentError')); }
  };
  const deleteDocument = async (id: number) => {
    try {
      await repository.deleteDocument(id);
      setEvents(current => current.map(event => ({
        ...event, attachments: event.attachments.filter(document => document.id !== id),
      })));
    } catch (caught) { setError(messageFromError(caught, 'deleteHealthDocumentError')); }
  };

  const runDocumentAction = async (action: () => Promise<void>, fallback: TranslationKey) => {
    try { await action(); }
    catch (caught) { setError(messageFromError(caught, fallback)); }
  };

  return (
    <main className="record-page">
      <header className="record-cover">
        <div className="book-cover">
          <Link className="record-back" to="/user-home">
            <ArrowLeftIcon /> {translate('yourPets')}
          </Link>
          <h1 className="record-title">{translate('healthBookTitle')}</h1>
          {pet && <>
            <div className="book-pet">
              <BookPortrait pet={pet} />
              <div>
                <p className="book-name">{pet.name}</p>
                <p>{translate(speciesLabel(pet))} · {translate('petBorn', {
                  date: new Date(pet.birthDate).toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
                })}</p>
              </div>
            </div>
            <PetBookNavigation petId={pet.id} compact />
          </>}
        </div>
      </header>

      <section className="record-content book-history" aria-labelledby="timeline-title">
        <div className="book-toolbar">
          <div className="book-heading">
            <h2 id="timeline-title">{translate('healthHistory')}</h2>
            {!loading && !error && <p aria-live="polite">
              {translate(visibleEvents.length === 1 ? 'healthEventCountOne' : 'healthEventCountMany', { count: visibleEvents.length })} · {translate(documentCount === 1 ? 'healthDocumentCountOne' : 'healthDocumentCountMany', { count: documentCount })}
            </p>}
          </div>
          {pet?.id === petId && <HealthSummaryPanel key={petId} petId={petId} filtered={!!activeFilter} onDateClick={openDatePicker} />}
          <button aria-controls={showForm ? 'health-event-form' : undefined} aria-expanded={showForm} className="ui-button book-add" onClick={showForm ? closeEventForm : startCreating} type="button">
            <span aria-hidden="true">{showForm ? '×' : '+'}</span>
            {showForm ? (editingEventId === null ? translate('closeHealthForm') : translate('cancelHealthEdit')) : translate('addHealthEvent')}
          </button>
        </div>

        {showForm && <form className="book-form grid scroll-mt-24 gap-5" id="health-event-form" onSubmit={submit} ref={eventFormRef}>
          <div><h2 className="book-subtitle">{editingEventId === null ? translate('newHealthEvent') : translate('editHealthEvent')}</h2><p className="mt-1 max-w-[65ch] text-sm text-[var(--color-muted)]">{editingEventId === null ? translate('newHealthEventDescription') : translate('editHealthEventDescription')}</p></div>
          <div className="grid gap-4 sm:grid-cols-2">
            <div className="form-field"><label className="form-label" htmlFor="health-event-type">{translate('healthType')}</label><select className="form-control" id="health-event-type" value={type} onChange={(event) => setType(event.target.value as HealthEventType)}>{healthEventTypes.map((value) => <option key={value} value={value}>{translate(healthEventTranslationKeys[value])}</option>)}</select></div>
            <div className="form-field"><label className="form-label" htmlFor="health-event-date">{translate('healthDate')}</label><input className="form-control" id="health-event-date" required type="date" lang={locale} value={date} onChange={(event) => setDate(event.target.value)} onClick={openDatePicker} /></div>
            <div className="form-field sm:col-span-2"><label className="form-label" htmlFor="health-event-title">{translate('healthTitle')}</label><input className="form-control" id="health-event-title" maxLength={120} placeholder={translate('healthTitlePlaceholder')} required value={title} onChange={(event) => setTitle(event.target.value)} /></div>
            <div className="form-field"><label className="form-label" htmlFor="health-event-provider">{translate('healthProvider')} <span className="form-label__optional">({translate('optional')})</span></label><input className="form-control" id="health-event-provider" value={provider} onChange={(event) => setProvider(event.target.value)} /></div>
            <div className="form-field"><label className="form-label" htmlFor="health-event-result">{translate('healthResult')} <span className="form-label__optional">({translate('optional')})</span></label><input className="form-control" id="health-event-result" value={result} onChange={(event) => setResult(event.target.value)} /></div>
            {dosageTypes.has(type) && <div className="form-field"><label className="form-label" htmlFor="health-event-dose">{translate('healthDose')} <span className="form-label__optional">({translate('optional')})</span></label><input className="form-control" id="health-event-dose" value={dose} onChange={(event) => setDose(event.target.value)} /></div>}
            {type === 'VACCINATION' && <div className="form-field"><label className="form-label" htmlFor="health-event-lot">{translate('healthLot')} <span className="form-label__optional">({translate('optional')})</span></label><input className="form-control" id="health-event-lot" value={lotNumber} onChange={(event) => setLotNumber(event.target.value)} /></div>}
            {dosageTypes.has(type) && <div className="form-field"><label className="form-label" htmlFor="health-event-expiry">{translate('healthExpiry')} <span className="form-label__optional">({translate('optional')})</span></label><input className="form-control" id="health-event-expiry" type="date" lang={locale} value={expiresAt} onChange={(event) => setExpiresAt(event.target.value)} onClick={openDatePicker} /></div>}
            <div className="form-field sm:col-span-2"><label className="form-label" htmlFor="health-event-notes">{translate('healthNotes')} <span className="form-label__optional">({translate('optional')})</span></label><textarea className="form-control" id="health-event-notes" maxLength={5000} rows={3} value={notes} onChange={(event) => setNotes(event.target.value)} /></div>
          </div>
          <div className="flex flex-wrap-reverse justify-end gap-3">
            <button className="ui-button ui-button--secondary" disabled={saving} onClick={closeEventForm} type="button">{translate('cancel')}</button>
            <button aria-busy={saving || undefined} className="ui-button" disabled={saving} type="submit">{saving && <span aria-hidden="true" className="ui-spinner" />}{saving ? translate('saving') : (editingEventId === null ? translate('saveHealthEvent') : translate('saveChanges'))}</button>
          </div>
        </form>}

        <AsyncContent empty={events.length === 0} emptyDescription={translate('noHealthEventsDescription')} emptyTitle={translate('noHealthEventsTitle')} error={translateMessage(error, translate)} loading={loading} loadingLabel={translate('loadingHealthHistory')} onRetry={load}>
          <div className="book-results">
            {availableTypes.length > 1 && <div className="book-filter">
              <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
                <path d="M3 7h3m5 0h10M3 17h10m5 0h3"/><circle cx="8.5" cy="7" r="2.5"/><circle cx="15.5" cy="17" r="2.5"/>
              </svg>
              <select aria-label={translate('filterHealthType')} value={activeFilter ?? ''} onChange={event => setFilter(event.target.value)}>
                <option value="">{translate('allHealthTypes')}</option>
                {availableTypes.map(type => <option key={type} value={type}>{translate(healthEventTranslationKeys[type])}</option>)}
              </select>
            </div>}
            <HealthTimeline
              groupedEvents={groupedEvents}
              onEdit={startEditing}
              onRemove={remove}
              onUpload={uploadDocument}
              onDownload={document => void runDocumentAction(() => repository.downloadDocument(document), 'downloadHealthDocumentError')}
              onDeleteDocument={deleteDocument}
            />
          </div>
        </AsyncContent>
      </section>
    </main>
  );
}
