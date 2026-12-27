import { ReaderFace } from '../features/health/BookPortrait';
import { useTranslation } from '../i18n/hooks/hook';
import '../Styles/about.css';

const team = [
  { name: 'Kevin Hernandez', image: 'dalmata.png', role: 'developerMale', github: 'https://github.com/kevin0018', linkedin: 'https://www.linkedin.com/in/kevin-hernandez-deras/' },
  { name: 'Adriana Elias', image: 'labrador.png', role: 'developerFemale', github: 'https://github.com/adriElias', linkedin: 'https://www.linkedin.com/in/adriana-elias-vigabriel/' },
  { name: 'Aroa Granja', image: 'chihuahua.png', role: 'developerFemale', github: 'https://github.com/MissAruru', linkedin: 'https://www.linkedin.com/in/aroa-granja-iglesias/' },
  { name: 'Fernanda Montalvan', image: 'galgo.png', role: 'developerFemale', github: 'https://github.com/FerMon98', linkedin: 'https://www.linkedin.com/in/fernandamontalvan/' },
] as const;

/** The three readers from the individual health books gather around one book. */
function FamilyBook() {
  return (
    <svg className="about-family" aria-hidden="true" focusable="false" viewBox="0 0 480 290" fill="none">
      <ellipse cx="240" cy="266" rx="211" ry="12" fill="var(--color-ink)" opacity=".12" />
      <g transform="translate(82 -10) scale(1.34)"><ReaderFace species="dog" /></g>
      <g transform="translate(-19 25) scale(1.13) rotate(13 120 90)"><ReaderFace species="cat" /></g>
      <g transform="translate(258 42) scale(.93) rotate(-5 120 90)"><ReaderFace species="ferret" /></g>
      <path d="M46 154Q139 124 240 162Q340 124 434 154L416 240 240 266 64 240Z" fill="var(--art-gold)" />
      <path d="M57 150Q145 116 240 160Q327 118 423 150L410 237 240 267 70 237Z" fill="var(--art-paper)" />
      <path d="M65 150Q147 126 237 160M246 160Q330 126 414 150" stroke="var(--art-gold)" strokeWidth="2" />
      <path d="M240 169Q154 132 45 159q-8 2-6 10l18 82q2 8 11 6 90-15 172 15" fill="var(--art-book-dark)" />
      <path d="M240 169Q326 132 435 159q8 2 6 10l-18 82q-2 8-11 6-90-15-172 15" fill="var(--art-book)" />
      <path d="M240 170v101" stroke="var(--art-ink)" strokeWidth="5" />
      <path d="M121 148q4 35 1 54l14-10 14 9q2-26-2-53Z" fill="var(--art-ribbon)" />
      <path d="M321 201h36m-18-18v36" stroke="var(--art-paper)" strokeWidth="13" strokeLinecap="round" />
      <g transform="rotate(-15 45 190)">
        <ellipse cx="45" cy="190" rx="21" ry="18" fill="var(--art-cat)" />
        <path d="M39 207v-8m12 8v-8" stroke="var(--art-cat-stripes)" strokeWidth="3" strokeLinecap="round" />
      </g>
      <g transform="rotate(15 435 190)">
        <ellipse cx="435" cy="190" rx="19" ry="16" fill="var(--art-ferret)" />
        <path d="M430 205v-7m10 7v-7" stroke="var(--art-ferret-mask)" strokeWidth="3" strokeLinecap="round" />
      </g>
    </svg>
  );
}

export default function AboutUs() {
  const { translate } = useTranslation();
  return (
    <main className="public-page about-page">
      <header className="about-story patterned-cover">
        <div className="public-shell">
          <div className="about-story__copy">
            <p className="public-eyebrow">{translate('aboutUs')}</p>
            <h1 className="public-title">{translate('aboutTitle')}{' '}<span>{translate('aboutTitleEnd')}</span></h1>
            <p className="public-intro">{translate('aboutOrigin')}</p>
          </div>
          <FamilyBook />
        </div>
      </header>

      <div className="public-shell about-service">
        <section aria-labelledby="about-records">
          <h2 id="about-records">{translate('aboutRecordsTitle')}</h2>
          <p>{translate('aboutRecordsText')}</p>
        </section>
        <section aria-labelledby="about-community">
          <h2 id="about-community">{translate('aboutCommunityTitle')}</h2>
          <p>{translate('aboutCommunityText')}</p>
        </section>
      </div>

      <section className="about-team" aria-labelledby="team-title">
        <div className="public-shell">
          <h2 id="team-title" className="public-heading">{translate('meetTheTeam')}</h2>
          <p>{translate('meetTheTeamText')}</p>
          <ul>
            {team.map(member => (
              <li key={member.name}>
                <img src={`/media/AboutUs/${member.image}`} alt="" width="116" height="116" loading="lazy" />
                <div>
                  <h3>{member.name}</h3>
                  <p>{translate(member.role)}</p>
                  <div className="about-links">
                    {(['GitHub', 'LinkedIn'] as const).map(platform => (
                      <a key={platform} href={platform === 'GitHub' ? member.github : member.linkedin}
                        target="_blank" rel="noopener noreferrer">
                        {platform}<span className="sr-only"> · {member.name}</span>
                      </a>
                    ))}
                  </div>
                </div>
              </li>
            ))}
          </ul>
        </div>
      </section>
    </main>
  );
}
