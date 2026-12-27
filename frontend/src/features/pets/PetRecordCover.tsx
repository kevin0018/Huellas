import { Link } from 'react-router-dom';
import { ArrowLeftIcon } from '../../Components/GoBackButton';
import { PetBookNavigation } from '../../Components/pet/PetBookNavigation';
import { useTranslation } from '../../i18n/hooks/hook';
import { localeByLanguage } from '../../i18n/locale';
import type { Pet } from '../../modules/pet/domain/Pet';
import { BookPortrait } from '../health/BookPortrait';
import { formatPetAge, speciesLabel } from './petPresentation';
import './PetRecordCover.css';

type PetRecordCoverProps = {
  pet: Pet | null;
  page: 'profile' | 'health';
};

export function PetRecordCover({ pet, page }: PetRecordCoverProps) {
  const { currentLanguage, translate } = useTranslation();
  const profile = page === 'profile';
  const title = profile ? pet?.name || translate('petProfile') : translate('healthBookTitle');
  const species = pet && translate(speciesLabel(pet));
  const locale = localeByLanguage[currentLanguage];
  const birthDate = !profile && pet?.birthDate && new Date(pet.birthDate);
  const born = birthDate && !Number.isNaN(birthDate.getTime()) && translate('petBorn', {
    date: birthDate.toLocaleDateString(locale, {
      day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC',
    }),
  });

  const description = profile && pet
    ? formatPetAge(pet.birthDate, locale)
    : [species, born].filter(Boolean).join(' · ');

  return (
    <header className="record-cover">
      <div className="book-cover">
        <Link className="record-back" to="/user-home">
          <ArrowLeftIcon /> {translate('yourPets')}
        </Link>
        <h1 className="record-title">{title}</h1>
        {pet && <>
          <div className="book-pet">
            <BookPortrait pet={pet} />
            <div>
              <p className="book-name">{profile ? species : pet.name}</p>
              {description && <p>{description}</p>}
            </div>
          </div>
          <PetBookNavigation petId={pet.id} compact />
        </>}
      </div>
    </header>
  );
}
