import { useState, useEffect, type ChangeEvent, type FormEvent } from 'react';
import { useNavigate } from 'react-router-dom';
import GoBackButton from '../Components/GoBackButton';
import VolunteerModal from '../Components/VolunteerModal';
import { authActions } from '../features/auth/authActions';
import { useTranslation } from '../i18n/hooks/hook';
import { LocalizedError, messageFromError, translateMessage, type LocalizedMessage } from '../i18n/message';
import { isVolunteer, isOwner, type User } from '../modules/auth/domain/User';
import PasswordInput, { PasswordCompanion } from '../shared/ui/PasswordInput';
import { LoginPets } from './LoginPets';
import '../Styles/account.css';

type AccountAction = 'profile' | 'password' | 'volunteer';

const personalFields = [
  { id: 'name', label: 'name', autoComplete: 'given-name' },
  { id: 'lastName', label: 'lastNameLabel', autoComplete: 'family-name' },
  { id: 'email', label: 'emailLabel', autoComplete: 'email' },
] as const;

const passwordFields = [
  { id: 'currentPassword', label: 'currentPassword', autoComplete: 'current-password' },
  { id: 'newPassword', label: 'newPassword', autoComplete: 'new-password' },
  { id: 'confirmPassword', label: 'confirmPasswordLabel', autoComplete: 'new-password' },
] as const;

const emptyPasswords = { currentPassword: '', newPassword: '', confirmPassword: '' };

function personalDetails(user: User) {
  const { name, lastName, email, description = '' } = user;
  return { name, lastName, email, description };
}

export default function UserProfile() {
  const { translate } = useTranslation();
  const navigate = useNavigate();
  const [user, setUser] = useState<User | null>(null);
  const [details, setDetails] = useState({ name: '', lastName: '', email: '', description: '' });
  const [passwords, setPasswords] = useState(emptyPasswords);
  const [attentive, setAttentive] = useState(false);
  const [pending, setPending] = useState<AccountAction | null>(null);
  const [isVolunteerModalOpen, setIsVolunteerModalOpen] = useState(false);
  const [error, setError] = useState<{ action: AccountAction; message: LocalizedMessage } | null>(null);
  const [saved, setSaved] = useState<AccountAction | null>(null);
  const isLoading = pending !== null;

  useEffect(() => {
    const loadUserProfile = async () => {
      try {
        const userSession = await authActions.currentUser();
        if (userSession) {
          setUser(userSession);
          setDetails(personalDetails(userSession));
        } else {
          navigate('/');
        }
      } catch {
        navigate('/');
      }
    };

    loadUserProfile();
  }, [navigate]);

  useEffect(() => {
    if (!saved) return;
    const timeout = setTimeout(() => setSaved(null), 4000);
    return () => clearTimeout(timeout);
  }, [saved]);

  const handleDetailChange = (event: ChangeEvent<HTMLInputElement | HTMLTextAreaElement>) => {
    const { name, value } = event.target;
    setDetails(previous => ({ ...previous, [name]: value }));
    if (saved === 'profile') setSaved(null);
    if (error?.action === 'profile') setError(null);
  };

  const handlePasswordChange = (event: ChangeEvent<HTMLInputElement>) => {
    const { name, value } = event.target;
    setPasswords(previous => ({ ...previous, [name]: value }));
    if (saved === 'password') setSaved(null);
    if (error?.action === 'password') setError(null);
  };

  const handleUpdateProfile = async (event: FormEvent) => {
    event.preventDefault();
    if (!user) return;
    setPending('profile');
    setError(null);
    setSaved(null);

    try {
      const { name, lastName, email, description } = details;
      const updatedUser = await authActions.updateProfile({
        name, lastName, email,
        ...(isOwner(user) && isVolunteer(user) && { description }),
      });
      setUser(updatedUser);
      setDetails(personalDetails(updatedUser));
      setSaved('profile');
    } catch (reason) {
      setError({ action: 'profile', message: messageFromError(reason, 'updateProfileError') });
    } finally {
      setPending(null);
    }
  };

  const handleChangePassword = async (event: FormEvent) => {
    event.preventDefault();
    const { currentPassword, newPassword, confirmPassword } = passwords;
    setSaved(null);

    if (newPassword !== confirmPassword) {
      setError({ action: 'password', message: { translationKey: 'passwordMismatch' } });
      return;
    }
    if (newPassword.length < 6) {
      setError({ action: 'password', message: { translationKey: 'passwordTooShort' } });
      return;
    }

    setPending('password');
    setError(null);
    try {
      await authActions.changePassword(currentPassword, newPassword);
      setPasswords(emptyPasswords);
      setSaved('password');
    } catch (reason) {
      setError({ action: 'password', message: messageFromError(reason, 'changePasswordError') });
    } finally {
      setPending(null);
    }
  };

  const handleVolunteerModalSubmit = async (description?: string) => {
    if (!user || !isOwner(user)) return;
    setPending('volunteer');
    setError(null);
    setSaved(null);

    try {
      const updatedUser = await authActions.toggleVolunteer(!isVolunteer(user), description);
      setUser(updatedUser);
      setDetails(previous => ({ ...previous, description: updatedUser.description || '' }));
      setIsVolunteerModalOpen(false);
      setSaved('volunteer');
    } catch (reason) {
      setError({ action: 'volunteer', message: messageFromError(reason, 'volunteerStatusError') });
      throw reason instanceof Error ? reason : new LocalizedError('volunteerStatusError');
    } finally {
      setPending(null);
    }
  };

  if (!user) {
    return (
      <main className="workspace-page grid place-items-center" aria-live="polite">
        <div className="animate-spin rounded-full h-8 w-8 border-b-2 border-[var(--color-accent)]" aria-hidden="true" />
        <span className="sr-only">{translate('loadingProfile')}</span>
      </main>
    );
  }

  const volunteer = isVolunteer(user);
  const owner = isOwner(user);
  const feedback = (action: AccountAction) => {
    if (error?.action === action) {
      return <p className="account-error" role="alert">{translateMessage(error.message, translate)}</p>;
    }
    if (saved === action) {
      return <p className="account-success" role="status">{translate('changesSaved')}</p>;
    }
  };

  return (
    <>
      <main className="record-page account-page">
        <PasswordCompanion renderCompanion={({ mood }) => (
          <section className="record-cover account-cover" aria-label={translate('profileIdentity')}>
            <div className="account-identity">
              <GoBackButton className="record-back" hideIfNoHistory />
              <div className="account-person">
                <h1 className="record-title">{translate('yourProfile')}</h1>
                <LoginPets pose={attentive ? 'attentive' : mood} />
                <div>
                  <p className="account-name">{user.name} {user.lastName}</p>
                  <p className="account-email">{user.email}</p>
                </div>
              </div>
              <div className="account-participation">
                <p className="account-role">{translate(volunteer ? 'volunteerRole' : 'ownerRole')}</p>
                {owner && (
                  <button
                    type="button"
                    className="account-volunteer"
                    aria-haspopup="dialog"
                    disabled={isLoading}
                    onClick={() => setIsVolunteerModalOpen(true)}
                  >
                    {pending === 'volunteer' ? translate('processing') : translate(volunteer ? 'leaveVolunteering' : 'enableVolunteering')}
                  </button>
                )}
                {feedback('volunteer')}
              </div>
            </div>
          </section>
        )}>
          <div className="record-content account-content">
            <section aria-labelledby="profile-data-title">
              <h2 id="profile-data-title">{translate('personalDetails')}</h2>
              <form
                className="account-form"
                onSubmit={handleUpdateProfile}
                onFocus={event => setAttentive(event.target.matches('input, textarea'))}
                onBlur={() => setAttentive(false)}
              >
                {personalFields.map(({ id, label, autoComplete }) => (
                  <div className={id === 'email' ? 'account-field account-full' : 'account-field'} key={id}>
                    <label htmlFor={id}>{translate(label)}</label>
                    <input
                      type={id === 'email' ? 'email' : 'text'}
                      id={id}
                      name={id}
                      value={details[id]}
                      autoComplete={autoComplete}
                      onChange={handleDetailChange}
                      className="ui-control"
                      disabled={isLoading}
                      required
                    />
                  </div>
                ))}

                {volunteer && (
                  <div className="account-field account-full">
                    <label htmlFor="description">{translate('volunteerDescriptionLabel')}</label>
                    <textarea
                      id="description"
                      name="description"
                      rows={3}
                      value={details.description}
                      onChange={handleDetailChange}
                      placeholder={translate('volunteerDescriptionPlaceholder')}
                      className="ui-control"
                      disabled={isLoading || !owner}
                      readOnly={!owner}
                      aria-describedby={!owner ? 'profile-description-help' : undefined}
                    />
                    {!owner && <p id="profile-description-help">{translate('volunteerDescriptionReadOnly')}</p>}
                  </div>
                )}
                <div className="account-actions account-full">
                  <button type="submit" className="ui-action ui-action--primary" disabled={isLoading}>
                    {translate(pending === 'profile' ? 'saving' : 'saveChanges')}
                  </button>
                  {feedback('profile')}
                </div>
              </form>
            </section>

            <section aria-labelledby="profile-security-title">
              <h2 id="profile-security-title">{translate('security')}</h2>
              <form onSubmit={handleChangePassword} className="account-form">
                {passwordFields.map(({ id, label, autoComplete }) => (
                  <div className={id === 'currentPassword' ? 'account-field account-full' : 'account-field'} key={id}>
                    <label htmlFor={id}>{translate(label)}</label>
                    <PasswordInput
                      id={id}
                      name={id}
                      toggleLabel={translate(label)}
                      autoComplete={autoComplete}
                      value={passwords[id]}
                      onChange={handlePasswordChange}
                      className="ui-control"
                      disabled={isLoading}
                      aria-describedby={id === 'newPassword' ? 'password-hint' : undefined}
                    />
                    {id === 'newPassword' && <p id="password-hint">{translate('passwordLengthHint')}</p>}
                  </div>
                ))}
                <div className="account-actions account-full">
                  <button
                    type="submit"
                    disabled={isLoading || !passwords.currentPassword || !passwords.newPassword}
                    className="ui-action ui-action--primary"
                  >
                    {translate(pending === 'password' ? 'changingPassword' : 'changePassword')}
                  </button>
                  {feedback('password')}
                </div>
              </form>
            </section>
          </div>
        </PasswordCompanion>
      </main>

      <VolunteerModal
        isOpen={isVolunteerModalOpen}
        isCurrentlyVolunteer={volunteer}
        onConfirm={handleVolunteerModalSubmit}
        onCancel={() => setIsVolunteerModalOpen(false)}
        isLoading={isLoading}
      />
    </>
  );
}
