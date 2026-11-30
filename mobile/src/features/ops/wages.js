/** Helpers of the web DailyWagesTab. */
export const daysIn = (m) => new Date(Number(m.slice(0, 4)), Number(m.slice(5, 7)), 0).getDate();

/** Month the web opens on (the sample muster). */
export const WAGE_PERIOD = '2026-07';

export const markColor = (c, mark) =>
  ({ P: c.primary, H: c.warning, A: c.danger, WO: c.muted, PH: c.info })[mark] ?? c.muted;

export const markTone = (mark) => ({ P: 'primary', H: 'warning', A: 'danger', WO: 'muted', PH: 'primary' })[mark];
