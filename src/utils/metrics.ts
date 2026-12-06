export function conversionRate(closed: number, total: number) {
  return total === 0 ? 0 : Math.round(closed / total * 10000) / 100;
}
