/**
 * Fechas `YYYY-MM-DD` sin hora. Se arman como fecha local: con el pipe `date` la cadena se leería como
 * medianoche UTC y en Colombia mostraría el día anterior.
 */
export function parseLocalDate(date: string): Date {
  const [year, month, day] = date.split('-').map(Number);
  return new Date(year, month - 1, day);
}

/** `Date` → `2026-12-01`, en la zona del navegador. */
export function toIsoDate(date: Date): string {
  const pad = (value: number) => String(value).padStart(2, '0');
  return `${date.getFullYear()}-${pad(date.getMonth() + 1)}-${pad(date.getDate())}`;
}

/** `2026-12-01` → `mar 01/12/2026` */
export function formatDay(date: string): string {
  const value = parseLocalDate(date);
  const weekday = value.toLocaleDateString('es-CO', { weekday: 'short' }).replace('.', '');
  return `${weekday} ${date.slice(8, 10)}/${date.slice(5, 7)}/${date.slice(0, 4)}`;
}

/** `2026-12-01` → `01/12` */
export function formatShortDay(date: string): string {
  return `${date.slice(8, 10)}/${date.slice(5, 7)}`;
}

/** `9` → `9:00` */
export function formatHour(hour: number): string {
  return `${hour}:00`;
}
