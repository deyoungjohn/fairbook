// 2026 NYSE market holidays (YYYY-MM-DD in America/New_York)
export const NYSE_HOLIDAYS_2026 = new Set<string>([
  '2026-01-01', // New Year's Day
  '2026-01-19', // Martin Luther King Jr. Day
  '2026-02-16', // Washington's Birthday
  '2026-04-03', // Good Friday
  '2026-05-25', // Memorial Day
  '2026-06-19', // Juneteenth National Independence Day
  '2026-07-03', // Independence Day (Observed)
  '2026-09-07', // Labor Day
  '2026-11-26', // Thanksgiving Day
  '2026-12-25', // Christmas Day
]);

export type UsEquityMarketStatusReason = 'open' | 'weekend' | 'nyse_holiday' | 'after_hours';

export interface UsEquityMarketStatus {
  isClosed: boolean;
  reason: UsEquityMarketStatusReason;
  isoDateEt: string;
  timeEt: string;
}

const MARKET_OPEN_MINUTES_ET = 9 * 60 + 30; // 09:30 ET
const MARKET_CLOSE_MINUTES_ET = 16 * 60; // 16:00 ET

export function getUsEquityMarketStatus(valuationDate: Date): UsEquityMarketStatus {
  const fmt = new Intl.DateTimeFormat('en-US', {
    timeZone: 'America/New_York',
    year: 'numeric',
    month: '2-digit',
    day: '2-digit',
    weekday: 'short',
    hour: '2-digit',
    minute: '2-digit',
    hour12: false,
  });

  const parts = Object.fromEntries(fmt.formatToParts(valuationDate).map((p) => [p.type, p.value]));
  const hour = Number(parts.hour) % 24;
  const minute = Number(parts.minute);
  const isoDateEt = `${parts.year}-${parts.month}-${parts.day}`;
  const timeEt = `${String(hour).padStart(2, '0')}:${String(minute).padStart(2, '0')}`;

  if (parts.weekday === 'Sat' || parts.weekday === 'Sun') {
    return { isClosed: true, reason: 'weekend', isoDateEt, timeEt };
  }

  if (NYSE_HOLIDAYS_2026.has(isoDateEt)) {
    return { isClosed: true, reason: 'nyse_holiday', isoDateEt, timeEt };
  }

  const minutesEt = hour * 60 + minute;
  if (minutesEt < MARKET_OPEN_MINUTES_ET || minutesEt >= MARKET_CLOSE_MINUTES_ET) {
    return { isClosed: true, reason: 'after_hours', isoDateEt, timeEt };
  }

  return { isClosed: false, reason: 'open', isoDateEt, timeEt };
}

export function isUsEquityMarketClosed(valuationDate: Date): boolean {
  return getUsEquityMarketStatus(valuationDate).isClosed;
}
