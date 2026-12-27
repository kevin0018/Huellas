import { Link } from 'react-router-dom';
import { ArrowLeftIcon } from '../../Components/GoBackButton';
import { PetBookNavigation } from '../../Components/pet/PetBookNavigation';
import { useTranslation } from '../../i18n/hooks/hook';
import { localeByLanguage } from '../../i18n/locale';
import type { Pet } from '../../modules/pet/domain/Pet';
import { BookPortrait } from '../health/BookPortrait';
import { formatPetAge, speciesLabel } from './petPresentation';
import './PetRecordCover.css';

export function PetRecordCover({ pet }: { pet: Pet }) {
  const { currentLanguage, translate } = useTranslation();
  const locale = localeByLanguage[currentLanguage];
  const age = formatPetAge(pet.birthDate, locale);
  const birth = new Date(pet.birthDate);

  return (
    <header className="record-cover pet-cover">
      <div className="book-cover">
        <Link className="record-back" to="/user-home">
          <ArrowLeftIcon /> {translate('yourPets')}
        </Link>
        <h1 className="record-title">{pet.name}</h1>
        <div className="book-pet">
          <BookPortrait pet={pet} />
          <div>
            <p className="book-name">{translate(speciesLabel(pet))}{age && <span> · {age}</span>}</p>
            {age && <p>{translate('petBorn', {
              date: birth.toLocaleDateString(locale, { day: 'numeric', month: 'short', year: 'numeric', timeZone: 'UTC' }),
            })}</p>}
          </div>
        </div>
        <PetBookNavigation petId={pet.id} />
      </div>
    </header>
  );
}
