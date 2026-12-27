import { Suspense, useEffect, useLayoutEffect, useState } from 'react';
import { Link, Navigate, Outlet, useLocation, useNavigationType, useParams } from 'react-router-dom';
import { ArrowLeftIcon } from '../../Components/GoBackButton';
import AppErrorBoundary from '../../app/errors/AppErrorBoundary';
import { applicationServices } from '../../composition/applicationServices';
import { useTranslation } from '../../i18n/hooks/hook';
import { messageFromError, translateMessage, type LocalizedMessage } from '../../i18n/message';
import { ApiError } from '../../shared/api/response';
import { AsyncContent } from '../../shared/ui/AsyncContent';
import { PetRecordCover } from './PetRecordCover';
import { createPetRecord } from './usePetRecord';

function Record({ petId }: { petId: number }) {
  const { translate } = useTranslation();
  const { pathname } = useLocation();
  const navigation = useNavigationType();
  const [record, setRecord] = useState<ReturnType<typeof createPetRecord>>();
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<LocalizedMessage | null>(null);
  const [unauthorized, setUnauthorized] = useState(false);
  const [retry, setRetry] = useState(0);

  useEffect(() => {
    if (!Number.isSafeInteger(petId) || petId <= 0) {
      setError({ translationKey: 'invalidPetId' });
      setLoading(false);
      return;
    }
    let current = true;
    setLoading(true);
    setError(null);
    function fail(caught: unknown) {
      if (!current) return;
      setRecord(undefined);
      if (caught instanceof ApiError && caught.status === 401) setUnauthorized(true);
      else if (caught instanceof ApiError && (caught.status === 403 || caught.status === 404)) {
        // A private record that cannot be opened should not reveal whether it exists.
        setError({ translationKey: 'petRecordUnavailable' });
      } else setError(messageFromError(caught, 'loadPetError'));
    }
    applicationServices.pets.getPetById(petId).then(pet => {
      if (current && pet?.id === petId) setRecord(createPetRecord(pet, fail));
    }).catch(fail).finally(() => { if (current) setLoading(false); });
    return () => { current = false; };
  }, [petId, retry]);

  useEffect(() => {
    if (!record) return;
    document.addEventListener('visibilitychange', record.invalidate);
    return () => document.removeEventListener('visibilitychange', record.invalidate);
  }, [record]);

  useLayoutEffect(() => {
    // Let the browser restore previous entries. New visits start at the panel heading.
    if (navigation !== 'POP' && window.scrollY > 0) window.scrollTo(0, 0);
  }, [pathname, navigation]);

  if (unauthorized) return <Navigate to="/login" replace state={{ returnTo: pathname }} />;
  if (!record) return (
    <main className="record-page">
      <div className="record-cover">
        <Link className="record-back" to="/user-home"><ArrowLeftIcon /> {translate('yourPets')}</Link>
      </div>
      <div className="record-content">
        <AsyncContent
          loading={loading} error={translateMessage(error, translate)} empty
          loadingLabel={translate('loadingPet')} emptyTitle={translate('petNotFound')}
          emptyDescription={translate('petNotFoundDescription')}
          onRetry={() => setRetry(value => value + 1)}
        >{null}</AsyncContent>
      </div>
    </main>
  );

  return (
    <main className="record-page">
      <PetRecordCover pet={record.pet} />
      <AppErrorBoundary key={pathname}>
        <Suspense fallback={<p className="record-content" role="status">{translate('loading')}</p>}>
          <Outlet context={record} />
        </Suspense>
      </AppErrorBoundary>
    </main>
  );
}

export default function PetRecordLayout() {
  const { petId } = useParams();
  return <Record key={petId} petId={Number(petId)} />;
}
