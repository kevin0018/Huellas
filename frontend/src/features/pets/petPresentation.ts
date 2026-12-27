import type { TranslationKey } from '../../i18n/dictionary';
import { PetType, PetSize, Sex, type Pet } from '../../modules/pet/domain/Pet';

export const petTypeTranslationKeys: Record<PetType, TranslationKey> = {
  [PetType.DOG]: 'petTypeDog',
  [PetType.CAT]: 'petTypeCat',
  [PetType.FERRET]: 'petTypeFerret',
};

export const petSizeTranslationKeys: Record<PetSize, TranslationKey> = {
  [PetSize.SMALL]: 'petSizeSmall',
  [PetSize.MEDIUM]: 'petSizeMedium',
  [PetSize.LARGE]: 'petSizeLarge',
};

export const petSexTranslationKeys: Record<Sex, TranslationKey> = {
  [Sex.MALE]: 'petSexMale',
  [Sex.FEMALE]: 'petSexFemale',
};

export function speciesLabel(pet: Pick<Pet, 'type' | 'sex'>): TranslationKey {
  if (pet.sex === Sex.FEMALE && pet.type === PetType.CAT) return 'femaleCat';
  if (pet.sex === Sex.FEMALE && pet.type === PetType.DOG) return 'femaleDog';
  return petTypeTranslationKeys[pet.type];
}

export function formatPetAge(iso: string, locale: string, now = new Date()): string | null {
  const birth = new Date(iso);
  if (!Number.isFinite(birth.getTime()) || birth > now) return null;
  const months = (now.getUTCFullYear() - birth.getUTCFullYear()) * 12
    + now.getUTCMonth() - birth.getUTCMonth() - Number(now.getUTCDate() < birth.getUTCDate());
  const unit = months >= 12 ? 'year' : months > 0 ? 'month' : 'day';
  const age = months >= 12 ? Math.floor(months / 12) : months > 0 ? months
    : Math.floor((now.getTime() - birth.getTime()) / 86400000);
  return new Intl.NumberFormat(locale, { style: 'unit', unit, unitDisplay: 'long' }).format(age);
}
