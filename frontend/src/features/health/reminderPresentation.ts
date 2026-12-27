import type { TranslatorContextValue } from '../../i18n/TranslatorContext';
import { AppointmentReason } from '../../modules/appointment/domain/Appointment';
import type { Reminder } from '../../modules/reminder/ApiReminderRepository';
import { appointmentReasonTranslationKeys } from '../appointments/appointmentPresentation';

export function reminderTitle(reminder: Reminder, translate: TranslatorContextValue['translate']) {
  if (reminder.source === 'APPOINTMENT') {
    const reason = Object.values(AppointmentReason).find(value => reminder.title === `Cita: ${value}`);
    if (reason) return translate(appointmentReasonTranslationKeys[reason]);
  }
  return reminder.title;
}
