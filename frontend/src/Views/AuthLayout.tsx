import { useState, type ReactNode } from 'react';
import GoBackButton from '../Components/GoBackButton';
import { PasswordCompanion } from '../shared/ui/PasswordInput';
import { LoginPets } from './LoginPets';
import './AuthLayout.css';

interface AuthLayoutProps {
  title: string;
  titleId: string;
  compact?: boolean;
  children: ReactNode;
}

export default function AuthLayout({ title, titleId, compact = false, children }: AuthLayoutProps) {
  const [attentive, setAttentive] = useState(false);

  return (
    <main className="record-page auth-pet-panel" data-compact={compact || undefined}>
      <PasswordCompanion renderCompanion={({ mood }) => (
        <div className="record-cover patterned-cover" aria-hidden="true">
          <div className="auth-illustration">
            <LoginPets pose={attentive ? 'attentive' : mood} />
          </div>
        </div>
      )}>
        <div className="auth-content">
          <header className="auth-header">
            <GoBackButton className="record-back" hideIfNoHistory />
            <h1 className="record-title" id={titleId}>{title}</h1>
          </header>
          <div
            className={compact ? 'form-page__content form-page__content--compact' : 'form-page__content'}
            onFocusCapture={event => setAttentive(event.target.matches('input[type="email"], input[autocomplete="given-name"], input[autocomplete="family-name"], textarea'))}
            onBlurCapture={() => setAttentive(false)}
          >
            {children}
          </div>
        </div>
      </PasswordCompanion>
    </main>
  );
}
