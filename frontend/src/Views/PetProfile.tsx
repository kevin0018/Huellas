import { useEffect, useState } from 'react';
import { Link, useNavigate, useParams } from 'react-router-dom';
import { applicationServices } from '../composition/applicationServices';
import { PetRecordCover } from '../features/pets/PetRecordCover';
import { petSizeTranslationKeys, petSexTranslationKeys, speciesLabel } from '../features/pets/petPresentation';
import { useTranslation } from '../i18n/hooks/hook';
import { localeByLanguage } from '../i18n/locale';
import { messageFromError, translateMessage, type LocalizedMessage } from '../i18n/message';
import { AuthService } from '../modules/auth/infra/AuthService';
import type { Pet } from '../modules/pet/domain/Pet';
import { AsyncContent } from '../shared/ui/AsyncContent';
import '../Styles/petProfile.css';

function ProfileDetail({ label, value }: { label: string; value?: string | null }) {
  const { translate } = useTranslation();
  const content = value?.trim();
  return (
    <div>
      <dt>{label}</dt>
      <dd className={content ? undefined : 'ui-text-muted'}>{content || translate('notRecorded')}</dd>
    </div>
  );
}

function PetDetails({ pet }: { pet: Pet }) {
  const { translate, currentLanguage } = useTranslation();
  const birthDate = new Date(pet.birthDate);
  const birthDateLabel = Number.isNaN(birthDate.getTime()) ? null : birthDate.toLocaleDateString(
    localeByLanguage[currentLanguage], { day: 'numeric', month: 'long', year: 'numeric', timeZone: 'UTC' },
  );
  const passport = pet.hasPassport
    ? pet.passportNumber?.trim() || translate('passportWithoutNumber')
    : translate('no');
  const notes = pet.notes?.trim();

  return (
    <div className="pet-details">
      <section aria-labelledby="critical-information-title">
        <header className="pet-details__header">
          <h2 id="critical-information-title">{translate('importantInformation')}</h2>
          <Link className="ui-button" to={`/pets/${pet.id}/edit`}>
            <svg className="care-icon" aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round">
              <path d="M4 20l5-1.2L20 7.7a2.6 2.6 0 0 0-3.7-3.7L5.2 15 4 20ZM14 6.3l3.7 3.7" />
            </svg>
            {translate('editPetDetails')}
          </Link>
        </header>
        <dl className="pet-details__health">
          <ProfileDetail label={translate('allergies')} value={pet.allergies} />
          <ProfileDetail label={translate('activeMedications')} value={pet.activeMedications} />
          <ProfileDetail label={translate('medicalConditions')} value={pet.medicalConditions} />
        </dl>
      </section>

      <section aria-labelledby="pet-details-title">
        <h2 id="pet-details-title">{translate('petBasicDetails')}</h2>
        <dl>
          <ProfileDetail label={translate('species')} value={translate(speciesLabel(pet))} />
          <ProfileDetail label={translate('petSex')} value={translate(petSexTranslationKeys[pet.sex])} />
          <ProfileDetail label={translate('petSize')} value={translate(petSizeTranslationKeys[pet.size])} />
          <ProfileDetail label={translate('breed')} value={pet.race} />
          <ProfileDetail label={translate('birthDate')} value={birthDateLabel} />
        </dl>
      </section>

      <section aria-labelledby="pet-travel-title">
        <h2 id="pet-travel-title">{translate('petTravelDetails')}</h2>
        <dl>
          <ProfileDetail label={translate('microchip')} value={pet.microchipCode} />
          <ProfileDetail label={translate('passport')} value={passport} />
          <ProfileDetail label={translate('countryOfOrigin')} value={pet.countryOfOrigin} />
        </dl>
      </section>

      <section aria-labelledby="pet-notes-title">
        <h2 id="pet-notes-title">{translate('healthNotes')}</h2>
        <p className={notes ? undefined : 'ui-text-muted'}>{notes || translate('noPetNotes')}</p>
      </section>
    </div>
  );
}

export default function PetProfile() {
  const { translate } = useTranslation();
  const { id } = useParams<{ id: string }>();
  const navigate = useNavigate();
  const repository = applicationServices.pets;
  const [pet, setPet] = useState<Pet | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<LocalizedMessage | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);

  useEffect(() => {
    if (!AuthService.isAuthenticated()) {
      navigate('/login');
      return;
    }

    const petId = Number(id);
    if (!Number.isSafeInteger(petId) || petId <= 0) {
      setError({ translationKey: 'invalidPetId' });
      setLoading(false);
      return;
    }

    let cancelled = false;

    (async () => {
      try {
        setLoading(true);
        setError(null);
        const data = await repository.getPetById(petId);
        if (!cancelled) setPet(data);
      } catch (caught) {
        if (String(caught instanceof Error ? caught.message : '').toLowerCase().includes('unauthorized')) {
          navigate('/login');
          return;
        }
        if (!cancelled) {
          setError(messageFromError(caught, 'loadPetError'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [id, navigate, reloadVersion, repository]);

  const currentPet = pet?.id === Number(id) ? pet : null;

  return (
    <main className="record-page">
      <PetRecordCover pet={currentPet} page="profile" />
      <div className="record-content pet-profile">
        <AsyncContent
          empty={!currentPet}
          emptyDescription={translate('petNotFoundDescription')}
          emptyTitle={translate('petNotFound')}
          error={translateMessage(error, translate)}
          loading={loading}
          loadingLabel={translate('loadingPet')}
          onRetry={() => setReloadVersion((current) => current + 1)}
        >
          {currentPet && <PetDetails pet={currentPet} />}
        </AsyncContent>
      </div>
    </main>
  );
}
