import { useTranslation } from '../../i18n/hooks/hook';
import { useEffect, useState, useSyncExternalStore } from 'react';
import { Navigate, Outlet, useLocation } from 'react-router-dom';
import type { User } from '../../modules/auth/domain/User';
import { AuthService } from '../../modules/auth/infra/AuthService';
import { apiClient } from '../../shared/api/apiClient';

type ProfileResponse = { user: User };

function observeSession(onChange: () => void) {
  window.addEventListener('auth-changed', onChange);
  window.addEventListener('storage', onChange);
  return () => {
    window.removeEventListener('auth-changed', onChange);
    window.removeEventListener('storage', onChange);
  };
}

export default function ProtectedRoute() {
  const { translate } = useTranslation();
  const location = useLocation();
  const token = useSyncExternalStore(observeSession, () => AuthService.getToken());
  const [session, setSession] = useState<{ token: string; valid: boolean }>();

  useEffect(() => {
    if (!token) return;
    let active = true;

    apiClient.get<ProfileResponse>('/auth/profile')
      .then(({ user }) => {
        if (!active || token !== AuthService.getToken()) return;
        AuthService.saveAuth(token, user);
        setSession({ token, valid: true });
      })
      .catch(() => {
        if (!active || token !== AuthService.getToken()) return;
        AuthService.logout();
        setSession({ token, valid: false });
      });

    return () => { active = false; };
  }, [token]);

  if (token && token !== session?.token) {
    return (
      <main className="ui-page grid min-h-[calc(100dvh-var(--nav-height))] place-items-center" aria-live="polite">
        <p>{translate('checkingSession')}</p>
      </main>
    );
  }

  if (!token || !session?.valid) {
    const returnTo = `${location.pathname}${location.search}`;
    return <Navigate to="/login" replace state={{ returnTo }} />;
  }

  return <Outlet />;
}
