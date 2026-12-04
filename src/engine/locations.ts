/**
 * Typical weekly day-to-day spending by metro, used to suggest the spending-style amounts
 * in onboarding. Estimates from public data, not the user's own spending.
 *
 * National baseline: BLS Consumer Expenditure Survey 2025 (released 2026-10-29), consumer units
 * with reference person under 25, annual mean per consumer unit:
 *   food away from home 3,580 + entertainment 1,629 + transportation 11,127 − vehicle purchases 5,751
 *   = 10,585 / yr = 203.56 / wk.
 *   https://www.bls.gov/news.release/archives/cesan_10292026.htm (under-25 column via FRED CXU*LB0402M)
 * Metro factor: BEA Regional Price Parities, all items, 2024 (released 2026-02-19), US = 100.
 *   https://www.bea.gov/data/prices-inflation/regional-price-parities-state-and-metro-area
 *   Series ids are FRED RPPALL<cbsa>. 2025 values are due 2026-12-10: refresh then.
 * RPP is an all-items index, so dining and entertainment price gaps are approximate.
 */
export const US_WEEKLY_UNDER_25 = 10_585 / 52;

export interface Metro {
  key: string;
  label: string;
  /** BEA RPP, all items, US = 100. */
  rpp: number;
}

export const METROS: Metro[] = [
  { key: 'nyc', label: 'New York', rpp: 112.563 },
  { key: 'sf', label: 'San Francisco', rpp: 115.613 },
  { key: 'la', label: 'Los Angeles', rpp: 113.566 },
  { key: 'sea', label: 'Seattle', rpp: 111.133 },
  { key: 'dc', label: 'Washington, DC', rpp: 108.884 },
  { key: 'bos', label: 'Boston', rpp: 108.266 },
  { key: 'chi', label: 'Chicago', rpp: 103.595 },
  { key: 'ith', label: 'Ithaca, NY', rpp: 103.317 },
  { key: 'phl', label: 'Philadelphia', rpp: 102.554 },
  { key: 'atl', label: 'Atlanta', rpp: 100.058 },
  { key: 'hou', label: 'Houston', rpp: 98.629 },
  { key: 'aus', label: 'Austin', rpp: 98.066 },
  { key: 'us', label: 'Somewhere else (US average)', rpp: 100 },
];

export const DEFAULT_METRO = 'nyc';

/** Typical weekly day-to-day spending for a metro (under-25 baseline × price level). */
export function metroWeekly(key: string): number {
  const m = METROS.find((x) => x.key === key) ?? METROS[METROS.length - 1];
  return (US_WEEKLY_UNDER_25 * m.rpp) / 100;
}
