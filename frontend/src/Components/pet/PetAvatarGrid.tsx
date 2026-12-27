import { useId, useState } from 'react';
import { Link } from 'react-router-dom';
import { useTranslation } from '../../i18n/hooks/hook';
import { localeByLanguage } from '../../i18n/locale';
import type { Pet } from '../../modules/pet/domain/Pet';
import type { Reminder } from '../../modules/reminder/ApiReminderRepository';
import { BookPortrait } from '../../features/health/BookPortrait';
import { formatPetAge, speciesLabel } from '../../features/pets/petPresentation';
import CareIcon from '../../shared/ui/CareIcon';

function searchText(value: string) {
  return value.normalize('NFD').replace(/\p{M}/gu, '').toLowerCase().trim();
}

function PetCard({ pet, reminders }: { pet: Pet; reminders: Reminder[] }) {
  const { currentLanguage, translate } = useTranslation();
  const locale = localeByLanguage[currentLanguage];
  const descriptionId = useId();
  const age = formatPetAge(pet.birthDate, locale);
  const overdue = reminders.filter(item => Date.parse(item.dueAt) < Date.now()).length;
  const next = reminders[0];

  return (
    <li className="pet-file">
      <BookPortrait pet={pet} />
      <Link
        to={`/pets/${pet.id}`}
        aria-label={translate('openPetProfile', { pet: pet.name })}
        aria-describedby={descriptionId}
        className="care-pet-card"
      >
        <span className="pet-file__identity">
          <strong>{pet.name}<CareIcon name="arrow" /></strong>
          <span id={descriptionId} className="pet-file__details">
            <span><span>{translate(speciesLabel(pet))}</span>{age && <> · {age}</>}</span>
            {overdue > 0 ? (
              <span className="pet-file__overdue">{translate(overdue === 1 ? 'dueCareOne' : 'dueCareMany', { count: overdue })}</span>
            ) : next && (
              <span className="pet-file__next">
                {translate(next.source === 'APPOINTMENT' ? 'upcomingVisit' : 'nextTask')} · <time dateTime={next.dueAt}>{new Date(next.dueAt).toLocaleDateString(locale, { day: 'numeric', month: 'short' })}</time>
              </span>
            )}
          </span>
        </span>
      </Link>
      <Link className="care-pet-book" to={`/pets/${pet.id}/health`} aria-label={`${translate('openHealthBook')} · ${pet.name}`}>
        <CareIcon name="book" />{translate('openHealthBook')}
      </Link>
    </li>
  );
}

export function PetAvatarGrid({ pets, reminders }: { pets: Pet[]; reminders: Reminder[] }) {
  const { translate } = useTranslation();
  const [query, setQuery] = useState('');
  const searchable = pets.length >= 6;
  const needle = searchable ? searchText(query) : '';
  const matches = needle ? pets.filter(pet => searchText(`${pet.name} ${pet.race || ''}`).includes(needle)) : pets;
  const byPet = new Map<number, Reminder[]>();
  for (const reminder of reminders) {
    const tasks = byPet.get(reminder.petId) ?? [];
    tasks.push(reminder);
    byPet.set(reminder.petId, tasks);
  }

  return (
    <section className="family-list" aria-labelledby="pets-title">
      <div className="family-list__heading">
        <h2 id="pets-title">{translate('yourFamily')}</h2>
        <span aria-live="polite">{needle ? `${matches.length} / ${pets.length}` : pets.length}</span>
        {searchable && <label className="family-search">
          <svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" strokeWidth="1.8" strokeLinecap="round">
            <circle cx="10" cy="10" r="7" /><path d="m15 15 6 6" />
          </svg>
          <input type="search" value={query} onChange={event => setQuery(event.target.value)} aria-label={translate('findAnimal')} placeholder={translate('findAnimal')} />
        </label>}
      </div>
      {pets.length === 0 ? (
        <div className="family-empty" role="status">
          <h3>{translate('noPetsYet')}</h3>
          <p>{translate('addFirstPet')}</p>
        </div>
      ) : matches.length === 0 ? (
        <div className="family-empty" role="status">
          <p>{translate('noAnimalsMatch')}</p>
          <button type="button" onClick={() => setQuery('')}>{translate('clearPetSearch')}</button>
        </div>
      ) : (
        <ul className="family-grid" aria-label={translate('yourPets')}>
          {matches.map(pet => <PetCard key={pet.id} pet={pet} reminders={byPet.get(pet.id) ?? []} />)}
        </ul>
      )}
    </section>
  );
}
