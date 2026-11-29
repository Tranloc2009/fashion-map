const SHORT_DATE_FORMATTER = new Intl.DateTimeFormat('en-GB', {
  day: '2-digit',
  month: 'short',
  year: 'numeric',
});

const NUMBER_FORMATTER = new Intl.NumberFormat('en-US');

/**
 * Formats an ISO date string consistently via Intl.DateTimeFormat (no raw toLocaleDateString).
 */
export function formatShortDate(isoDate: string): string {
  const parsed = new Date(isoDate);
  if (Number.isNaN(parsed.getTime())) {
    return isoDate;
  }
  return SHORT_DATE_FORMATTER.format(parsed);
}

/**
 * Formats numeric counts and VND integers consistently via Intl.NumberFormat.
 */
export function formatNumber(value: number): string {
  return NUMBER_FORMATTER.format(value);
}
