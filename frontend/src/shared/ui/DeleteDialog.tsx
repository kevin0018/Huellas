import { useState } from 'react';
import { useTranslation } from '../../i18n/hooks/hook';
import { Dialog } from './Dialog';

type DeleteDialogProps = {
  title: string;
  description?: string;
  onClose: () => void;
  onConfirm: () => Promise<void>;
};

export function DeleteDialog({ title, description, onClose, onConfirm }: DeleteDialogProps) {
  const { translate } = useTranslation();
  const [pending, setPending] = useState(false);

  async function confirm() {
    if (pending) return;
    setPending(true);
    try { await onConfirm(); }
    finally { onClose(); }
  }

  return (
    <Dialog isOpen title={title} description={description} onClose={onClose} preventClose={pending}>
      <div className="modal-form__actions">
        <button type="button" className="ui-button ui-button--secondary" data-dialog-initial-focus disabled={pending} onClick={onClose}>
          {translate('cancel')}
        </button>
        <button type="button" className="ui-button ui-button--danger" disabled={pending} onClick={confirm}>
          {translate(pending ? 'processing' : 'delete')}
        </button>
      </div>
    </Dialog>
  );
}
