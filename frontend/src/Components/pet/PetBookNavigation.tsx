import { NavLink } from 'react-router-dom';
import { useTranslation } from '../../i18n/hooks/hook';
import CareIcon from '../../shared/ui/CareIcon';

export function PetBookNavigation({ petId }: { petId: number }) {
  const { translate } = useTranslation();
  const pages = [
    { path: `/pets/${petId}`, label: 'bookProfileNav', icon: 'paw' },
    { path: `/pets/${petId}/health`, label: 'bookHistoryNav', icon: 'book' },
    { path: `/procedures-view/${petId}`, label: 'bookPlanNav', icon: 'calendar' },
  ] as const;
  return <nav className="record-nav" aria-label={translate('healthBookTitle')}>
    {pages.map(page => <NavLink key={page.path} to={page.path} end>
      <CareIcon name={page.icon}/>
      {translate(page.label)}
    </NavLink>)}
  </nav>;
}
