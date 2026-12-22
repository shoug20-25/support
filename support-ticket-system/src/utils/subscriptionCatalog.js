export const SYSTEM_PRICES = Object.freeze({
  'النظام المحاسبي والفوترة الإلكترونية': 575,
  تيلكس: 1700,
  أطلس: 770,
  أثر: 960,
});

export const SUBSCRIPTION_DURATIONS = [6, 12];

export function calculateSubscriptionEndDate(startDate, durationMonths) {
  if (!startDate || !durationMonths) return '';
  const date = new Date(`${startDate}T00:00:00`);
  if (Number.isNaN(date.getTime())) return '';
  const originalDay = date.getDate();
  date.setDate(1);
  date.setMonth(date.getMonth() + Number(durationMonths));
  const lastDay = new Date(date.getFullYear(), date.getMonth() + 1, 0).getDate();
  date.setDate(Math.min(originalDay, lastDay));
  return `${date.getFullYear()}-${String(date.getMonth() + 1).padStart(2, '0')}-${String(date.getDate()).padStart(2, '0')}`;
}
