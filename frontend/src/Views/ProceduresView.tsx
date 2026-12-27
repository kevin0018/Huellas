import { usePetRecord } from '../features/pets/usePetRecord';
import '../Styles/prevention.css';
import { messageFromError, translateMessage, type LocalizedMessage } from '../i18n/message';
import type { TranslationKey } from '../i18n/dictionary';
import { useTranslation } from '../i18n/hooks/hook';
import { useCallback, useEffect, useMemo, useState } from 'react';
import ProcedureCard from '../Components/ProcedureCard';
import ProcedureModal from '../Components/ProceduresModal';
import { applicationServices } from '../composition/applicationServices.js';
import type { PetProcedure } from '../modules/pet/domain/PetProcedure.js';
import { AsyncContent } from '../shared/ui/AsyncContent.js';

const { checkups: checkupRepository } = applicationServices;

const dateValue = (value?: string | null) => value ? new Date(value).getTime() : null;
type ProcedureFilter = PetProcedure['status'] | 'ALL';

const filterDetails: Record<ProcedureFilter, { description: TranslationKey; label: TranslationKey; title: TranslationKey }> = {
  ALL: {
    description: 'planAllDescription',
    label: 'planAll',
    title: 'planAllTitle',
  },
  DONE: {
    description: 'planCurrentDescription',
    label: 'planCurrent',
    title: 'planCurrent',
  },
  MISSING: {
    description: 'planOverdueDescription',
    label: 'planOverdue',
    title: 'planAttention',
  },
  UPCOMING: {
    description: 'planUpcomingDescription',
    label: 'planUpcoming',
    title: 'planSoon',
  },
};

const filterOrder: ProcedureFilter[] = ['MISSING', 'UPCOMING', 'DONE', 'ALL'];

function ProceduresView() {
  const { translate } = useTranslation();
  const { pet: { id: petId }, loadPlan, invalidate } = usePetRecord();
  const [procedures, setProcedures] = useState<PetProcedure[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<LocalizedMessage | null>('');
  const [activeFilter, setActiveFilter] = useState<ProcedureFilter>('MISSING');
  const [editingProcedure, setEditingProcedure] = useState<PetProcedure | null>(null);

  const loadData = useCallback(async () => {
    try {
      setLoading(true);
      const procedureData = await loadPlan();
      setProcedures(procedureData);
      setActiveFilter((current) => {
        if (current === 'ALL' || procedureData.some(({ status }) => status === current)) return current;
        return filterOrder.find((filter) => filter !== 'ALL' && procedureData.some(({ status }) => status === filter)) ?? 'ALL';
      });
      setError('');
    } catch (caught) {
      setError(messageFromError(caught, 'loadPlanError'));
    } finally {
      setLoading(false);
    }
  }, [loadPlan]);

  useEffect(() => { void loadData(); }, [loadData]);

  const groupedProcedures = useMemo(() => ({
    attention: procedures
      .filter(({ status }) => status === 'MISSING')
      .sort((a, b) => (dateValue(a.dueAt) ?? Number.POSITIVE_INFINITY) - (dateValue(b.dueAt) ?? Number.POSITIVE_INFINITY)),
    current: procedures
      .filter(({ status }) => status === 'DONE')
      .sort((a, b) => (dateValue(b.lastOccurredAt) ?? Number.NEGATIVE_INFINITY) - (dateValue(a.lastOccurredAt) ?? Number.NEGATIVE_INFINITY)),
    upcoming: procedures
      .filter(({ status }) => status === 'UPCOMING')
      .sort((a, b) => (dateValue(a.dueAt) ?? Number.POSITIVE_INFINITY) - (dateValue(b.dueAt) ?? Number.POSITIVE_INFINITY)),
  }), [procedures]);

  const proceduresByFilter = useMemo<Record<ProcedureFilter, PetProcedure[]>>(() => ({
    ALL: [...groupedProcedures.attention, ...groupedProcedures.upcoming, ...groupedProcedures.current],
    DONE: groupedProcedures.current,
    MISSING: groupedProcedures.attention,
    UPCOMING: groupedProcedures.upcoming,
  }), [groupedProcedures]);
  const activeProcedures = proceduresByFilter[activeFilter];
  const activeDetails = filterDetails[activeFilter];

  const onModalSubmit = async (
    procedureId: number,
    checkupId?: number,
    checkupDate?: string,
    checkupNotes?: string,
  ) => {
    if (checkupId) {
      await checkupRepository.update(checkupId, { petId, date: checkupDate, notes: checkupNotes });
    } else {
      await checkupRepository.create(petId, { procedureId, notes: checkupNotes, date: checkupDate });
    }
    invalidate();
    await loadData();
  };

  return (
    <div className="record-content prevention">
      <h2>{translate('prevention')}</h2>
      <AsyncContent
        empty={procedures.length === 0}
        emptyDescription={translate('noPlanDescription')}
        emptyTitle={translate('noPlan')}
        error={translateMessage(error, translate)}
        loading={loading}
        loadingLabel={translate('loadingPlan')}
        onRetry={loadData}
      >
        <nav aria-label={translate('filterPlan')} className="plan-filters">
          {filterOrder.map(filter => {
            const count = proceduresByFilter[filter].length;
            const label = translate(filterDetails[filter].label);
            return (
              <button
                aria-label={`${label}: ${count}`}
                aria-pressed={activeFilter === filter}
                aria-controls="filtered-plan"
                disabled={!count}
                key={filter}
                onClick={() => setActiveFilter(filter)}
                type="button"
              >
                {label} <span>{count}</span>
              </button>
            );
          })}
        </nav>
        <section aria-labelledby="filtered-plan-title" id="filtered-plan">
          <div className="plan-heading">
            <h3 id="filtered-plan-title">{translate(activeDetails.title)}</h3>
            <p aria-live="polite">
              {translate(activeProcedures.length === 1 ? 'resultCountOne' : 'resultCountMany', { count: activeProcedures.length })}
            </p>
          </div>
          <p className="sr-only">{translate(activeDetails.description)}</p>
          {activeProcedures.map(procedure => (
            <ProcedureCard key={procedure.id} onEdit={setEditingProcedure} procedure={procedure} />
          ))}
        </section>
        <p className="plan-notice">{translate('planDateDisclaimer')}</p>
      </AsyncContent>
      {editingProcedure && (
        <ProcedureModal
          isOpen
          onClose={() => setEditingProcedure(null)}
          onModalSubmit={onModalSubmit}
          procedure={editingProcedure}
        />
      )}
    </div>
  );
}

export default ProceduresView;
