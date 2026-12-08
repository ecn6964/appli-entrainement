// Rappel de sauvegarde : discret, reportable, jamais culpabilisant (règle de sécurité 9).
import { diffDays } from './dates';
import { PARAMS } from './params';
import type { AppData, ISODate } from './types';

/** Le rappel s'affiche s'il y a des données, si le dernier export date d'au moins N jours et s'il n'a pas été reporté. */
export function backupReminderDue(d: AppData, date: ISODate): boolean {
  if (d.sessions.length + d.club.length + d.tests.length === 0) return false;
  if (d.backupReminderAfter && date < d.backupReminderAfter) return false;
  if (!d.lastExport) return true;
  return diffDays(date, d.lastExport) >= PARAMS.exportReminderDays;
}
