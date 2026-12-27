import { useState } from 'react';
import './BookPortrait.css';
import type { Pet, PetType } from '../../modules/pet/domain/Pet';

/** A different reader for each species when the family hasn't added a photo. */
export function BookPortrait({ pet }: { pet: Pet }) {
  const [failedPhoto, setFailedPhoto] = useState<string>();
  const photo = pet.profileImageUrl;
  if (photo && photo !== failedPhoto) {
    return <img className="book-photo" alt="" loading="lazy" src={photo} onError={() => setFailedPhoto(photo)} />;
  }

  const fur = 'var(--reader-fur)';
  const markings = 'var(--reader-markings)';

  return <svg className="book-reader" data-species={pet.type} viewBox="0 0 240 184" aria-hidden="true" fill="none">
    <ellipse cx="119" cy="170" rx="103" ry="7" fill="var(--color-ink)" opacity=".12"/>
    <ReaderFace species={pet.type} />
    <path d="M48 101q37-9 72 8 33-17 72-8l-5 53-67 17-67-17Z" fill="var(--art-gold)" stroke="var(--art-star)" strokeWidth="2"/>
    <path d="M54 97q33-5 66 12 27-16 66-12l-2 15-64 8-65-9" fill="var(--art-paper)"/>
    <path d="M120 115q-26-12-75-11-6 0-5 6l8 48q1 6 8 6 38 0 64 10" fill="var(--art-book-dark)"/>
    <path d="M120 115q26-12 75-11 6 0 5 6l-8 48q-1 6-8 6-38 0-64 10" fill="var(--art-book)"/>
    <path d="M120 116v56" stroke="var(--art-ink)" strokeWidth="4"/>
    <path d="M150 134h19m-9.5-9.5v19" stroke="var(--art-paper)" strokeWidth="7" strokeLinecap="round"/>
    <path d="m73 110 3 26 6-6 7 5-2-24" fill="var(--art-ribbon)"/>
    {[45,195].map(cx => <g key={cx}>
      <ellipse cx={cx} cy="128" rx="15" ry="13" fill={fur}/>
      <path d={`M${cx - 4} 139v-6m8 6v-6`} stroke={markings} strokeWidth="2.5" strokeLinecap="round"/>
    </g>)}
  </svg>;
}

export function ReaderFace({ species }: { species: PetType }) {
  const cat = species === 'cat';
  const dog = species === 'dog';
  const fur = 'var(--reader-fur)';
  const markings = 'var(--reader-markings)';
  const cream = 'var(--art-paper)';
  const ink = 'var(--art-ink)';

  return <g className="reader-face" data-species={species} transform="rotate(-6 119 84)">
      {cat ? <>
        <path d="M66 70Q53 -1 66 8Q79 12 105 36L143 36Q178 1 181 13Q186 25 174 76Z" fill={fur}/>
        <path d="M73 56 68 23Q83 31 92 44ZM148 44Q158 32 174 26L169 59Z" fill="var(--art-dog)"/>
      </> : !dog && [77,163].map(cx => <g key={cx}>
        <circle cx={cx} cy="39" r="22" fill={fur}/><circle cx={cx} cy="39" r="13" fill="var(--art-ribbon)"/>
      </g>)}
      <path d="M58 91Q58 29 120 29Q182 29 182 91Q182 130 120 130Q58 130 58 91Z" fill={fur}/>
      {cat && <path d="M101 32q3 19 8 15l1-17m5 0q5 30 10 0m5 0 1 17q5 5 8-15" fill={markings}/>}
      {dog && <g fill={markings}>
        <path d="M88 37Q64 26 45 64T62 96Q79 86 88 37ZM151 37q29-13 45 28t-17 28q-16-9-28-56Z"/>
        <ellipse cx="100" cy="73" rx="18" ry="22"/>
      </g>}
      {!cat && !dog && <path d="M65 72Q76 40 112 62Q120 68 128 62Q164 40 175 72Q167 105 120 91Q73 105 65 72" fill={markings}/>}
      {[101,141].map(cx => <g key={cx}>
        <ellipse cx={cx} cy="74" rx="11" ry="13" fill="var(--art-white)"/>
        <ellipse cx={cx+3} cy="76" rx="5" ry="6.5" fill={ink}/>
      </g>)}
      <ellipse cx="122" cy="96" rx={cat ? 19 : 26} ry={dog ? 18 : 13} fill={cream}/>
      <ellipse cx="122" cy="89" rx={dog ? 10 : 6} ry={dog ? 6 : 4} fill={ink}/>
      <path d="M116 98q6 7 12 0" stroke={ink} strokeWidth="2.8" strokeLinecap="round"/>
      {cat && <path d="m83 91-25-4m26 10-24 4m98-10 25-4m-25 10 24 4" stroke={markings} strokeWidth="3" strokeLinecap="round"/>}
    </g>;
}
