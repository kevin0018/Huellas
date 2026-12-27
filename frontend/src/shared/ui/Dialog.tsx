import { useTranslation } from '../../i18n/hooks/hook';
import { useEffect, useId, useRef, type ReactNode, type RefObject } from 'react';

interface DialogProps {
  children: ReactNode;
  closeLabel?: string;
  description?: string;
  initialFocusRef?: RefObject<HTMLElement | null>;
  isOpen: boolean;
  onClose: () => void;
  preventClose?: boolean;
  size?: 'medium' | 'large';
  title: string;
}

export function Dialog({
  children,
  closeLabel,
  description,
  initialFocusRef,
  isOpen,
  onClose,
  preventClose = false,
  size = 'medium',
  title,
}: DialogProps) {
  const { translate } = useTranslation();
  const dialogRef = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  const descriptionId = useId();

  useEffect(() => {
    const dialog = dialogRef.current;
    if (!dialog || !isOpen) return;
    const opener = document.activeElement;
    dialog.showModal();
    dialog.scrollTop = 0;
    const firstControl = initialFocusRef?.current
      ?? dialog.querySelector<HTMLElement>('[data-dialog-initial-focus]:not(:disabled)')
      ?? dialog.querySelector<HTMLElement>('input:enabled:not([type="hidden"]), select:enabled, textarea:enabled')
      ?? dialog.querySelector<HTMLElement>('.dialog__close');
    firstControl?.focus();

    return () => {
      if (dialog.open) dialog.close();
      if (opener instanceof HTMLElement && opener.isConnected) opener.focus({ preventScroll: true });
    };
  }, [initialFocusRef, isOpen]);

  const requestClose = () => {
    if (!preventClose) onClose();
  };

  return (
    <dialog
      aria-busy={preventClose || undefined}
      aria-describedby={description ? descriptionId : undefined}
      aria-labelledby={titleId}
      className="dialog"
      data-size={size}
      onCancel={(event) => {
        event.preventDefault();
        requestClose();
      }}
      onSubmit={(event) => {
        const dialog = event.currentTarget;
        // Let the form render its validation feedback before moving focus.
        queueMicrotask(() => {
          if (dialog.open) dialog.querySelector<HTMLElement>('[aria-invalid="true"]:enabled')?.focus();
        });
      }}
      onClick={(event) => {
        if (event.target !== event.currentTarget) return;
        const bounds = event.currentTarget.getBoundingClientRect();
        const outsideSurface = event.clientX < bounds.left
          || event.clientX > bounds.right
          || event.clientY < bounds.top
          || event.clientY > bounds.bottom;
        if (outsideSurface) requestClose();
      }}
      ref={dialogRef}
    >
      <div className="dialog__surface">
        <header className="dialog__header">
          <h2 className="dialog__title" id={titleId}>{title}</h2>
          <button
            aria-label={closeLabel ?? translate('close')}
            className="dialog__close"
            disabled={preventClose}
            onClick={requestClose}
            type="button"
          >
            <svg aria-hidden="true" fill="none" viewBox="0 0 24 24">
              <path d="M6 6l12 12M18 6L6 18" stroke="currentColor" strokeLinecap="round" strokeWidth="2" />
            </svg>
          </button>
          {description && <p className="dialog__description" id={descriptionId}>{description}</p>}
        </header>
        <div className="dialog__body">{children}</div>
      </div>
    </dialog>
  );
}
