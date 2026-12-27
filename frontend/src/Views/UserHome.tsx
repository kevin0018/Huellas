import { messageFromError, translateMessage, type LocalizedMessage } from '../i18n/message';
import { CareAgenda } from '../features/health/CareAgenda';
import '../Styles/family.css';
import { useEffect, useMemo, useState } from "react";
import { Link, useNavigate } from "react-router-dom";
import Tinta from "../shared/ui/Tinta";
import CareIcon from "../shared/ui/CareIcon";
import { PetAvatarGrid } from "../Components/pet/PetAvatarGrid";
import { applicationServices, type ReminderFeed } from "../composition/applicationServices.js";
import { useTranslation } from "../i18n/hooks/hook";
import { AuthService } from "../modules/auth/infra/AuthService";
import type { User } from "../modules/auth/domain/User";
import type { Pet } from "../modules/pet/domain/Pet";
import { AsyncContent } from "../shared/ui/AsyncContent.js";

const { pets: petRepository, reminders: reminderRepository } = applicationServices;

export default function UserHome() {
  const { translate } = useTranslation();
  const navigate = useNavigate();

  const [user, setUser] = useState<User | null>(null);
  const [pets, setPets] = useState<Pet[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<LocalizedMessage | null>(null);
  const [reminderFeed, setReminderFeed] = useState<ReminderFeed | null>(null);
  const [reloadVersion, setReloadVersion] = useState(0);
  const [pendingReminderId, setPendingReminderId] = useState<number | null>(null);
  const [savingPreferences, setSavingPreferences] = useState(false);
  const [actionError, setActionError] = useState<LocalizedMessage | null>(null);

  useEffect(() => {
    if (!AuthService.isAuthenticated?.()) {
      navigate("/login");
      return;
    }
    setUser((AuthService.getUser?.() as User) ?? null);
  }, [navigate]);

  useEffect(() => {
    if (!user) return;
    let cancelled = false;

    (async () => {
      setLoading(true);
      setError(null);
      try {
        const [rows, feed] = await Promise.all([
          petRepository.getUserPets(),
          reminderRepository.list(),
        ]);
        if (!cancelled) {
          setPets(rows);
          setReminderFeed(feed);
        }
      } catch (requestError) {
        const message = requestError instanceof Error ? requestError.message : String(requestError);
        if (!cancelled) {
          if (message.toLowerCase().includes("unauthorized")) {
            navigate("/login");
            return;
          }
          setError(messageFromError(requestError, 'loadDashboardError'));
        }
      } finally {
        if (!cancelled) setLoading(false);
      }
    })();

    return () => {
      cancelled = true;
    };
  }, [user, navigate, reloadVersion]);

  const reloadReminders = async () => setReminderFeed(await reminderRepository.list());

  const reminderAction = async (id: number, action: "postpone" | "complete" | "cancel") => {
    setPendingReminderId(id);
    setActionError(null);
    try {
      await reminderRepository.action(id, action, action === "postpone" ? 7 : undefined);
      await reloadReminders();
    } catch (requestError) {
      setActionError(messageFromError(requestError, 'updateReminderError'));
    } finally {
      setPendingReminderId(null);
    }
  };

  const updatePreferences = async (enabled: boolean, leadDays: number) => {
    setSavingPreferences(true);
    setActionError(null);
    try {
      await reminderRepository.preferences(enabled, leadDays);
      await reloadReminders();
    } catch (requestError) {
      setActionError(messageFromError(requestError, 'saveReminderPreferencesError'));
    } finally {
      setSavingPreferences(false);
    }
  };

  const agenda = useMemo(() => reminderFeed && ({
    ...reminderFeed,
    reminders: [...reminderFeed.reminders].sort((a, b) =>
      Number(b.notifyNow) - Number(a.notifyNow) || Date.parse(a.dueAt) - Date.parse(b.dueAt)),
  }), [reminderFeed]);

  return (
    <main className="family-page private-overview">
      <div className="family-shell">
        <header className="family-header">
          <div className="family-welcome">
            <Tinta />
            <div>
              {user && <p>{translate('hello')}, {user.name}</p>}
              <h1>{translate('careAgenda')}</h1>
            </div>
          </div>
          <div className="family-actions">
            <Link className="ui-button ui-button--secondary" to="/appointments">
              <CareIcon name="calendar" />{translate('myAppointmentsLink')}
            </Link>
            <Link className="ui-button" to="/pet-register">
              <span aria-hidden="true">+</span>{translate('addPetTitle')}
            </Link>
          </div>
        </header>
        <AsyncContent
          loading={loading}
          error={translateMessage(error, translate)}
          empty={false}
          loadingLabel={translate('loading')}
          emptyTitle=""
          onRetry={() => setReloadVersion(current => current + 1)}
        >
          {agenda && (
            <CareAgenda
              feed={agenda}
              savingPreferences={savingPreferences}
              pendingReminderId={pendingReminderId}
              actionError={translateMessage(actionError, translate) ?? ''}
              onPreferences={updatePreferences}
              onAction={reminderAction}
            />
          )}
          <PetAvatarGrid pets={pets} reminders={agenda?.reminders ?? []} />
        </AsyncContent>
      </div>
    </main>
  );
}
