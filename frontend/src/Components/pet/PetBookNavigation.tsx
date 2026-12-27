import { NavLink } from 'react-router-dom';
import { useTranslation } from '../../i18n/hooks/hook';
import CareIcon from '../../shared/ui/CareIcon';

export function PetBookNavigation({ petId, compact = false }: { petId: number; compact?: boolean }) {
  const { translate } = useTranslation();
  const pages = [
    { path: `/pets/${petId}`, label: 'petProfile', short: 'bookProfileNav', icon: 'paw' },
    { path: `/pets/${petId}/health`, label: 'openHealthBook', short: 'bookHistoryNav', icon: 'book' },
    { path: `/procedures-view/${petId}`, label: 'viewProcedures', short: 'bookPlanNav', icon: 'calendar' },
  ] as const;
  return <nav className={compact ? 'record-nav' : 'pet-book-nav'} aria-label={translate('healthBookTitle')}>
    {pages.map(page => <NavLink key={page.path} to={page.path} end>
      <CareIcon name={page.icon}/>
      {compact ? translate(page.short) : translate(page.label)}
    </NavLink>)}
  </nav>;
}
