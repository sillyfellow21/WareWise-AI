/**
 * Expiry Rescue engine — predicts which units of perishable stock will expire
 * unsold, *before* it happens, and picks the cheapest rescue that still works.
 *
 * Model (deliberately simple and explainable):
 *
 * 1. Stock is held as dated lots. Shoppers and pickers sell
 *    first-expiry-first-out (FEFO), so the earliest-expiring lot absorbs
 *    demand first.
 * 2. Demand is a steady daily rate `d`. Across all lots, cumulative sales by
 *    day `t` can never exceed `d * t`. Walking the lots in expiry order:
 *
 *        sold_i   = min(qty_i, max(0, d * days_i - soldBefore_i))
 *        atRisk_i = qty_i - sold_i
 *
 *    where `soldBefore_i` is what the earlier-expiring lots sell. Any unit in
 *    `atRisk_i` will still be on the shelf when lot `i` expires.
 * 3. To clear the at-risk units by markdown we need `atRisk_i` extra sales
 *    during the lot's remaining window, i.e. a demand uplift of
 *    `atRisk_i / (d * days_i)`. With price elasticity `e` (a 10% price cut
 *    lifts demand by `e * 10%`), the discount is `uplift / e`, rounded up to
 *    the next 5%.
 * 4. If the discount needed is deeper than the cap, or the lot expires before
 *    a markdown can realistically work, the at-risk units should go to a
 *    donation partner (food bank, shelter, clinic) or another branch while
 *    they are still usable.
 *
 * This file has no imports so it can be unit-tested and reused anywhere.
 */

export const DAY_MS = 86_400_000;

export type LotInput = {
  id: string;
  lotCode: string;
  quantity: number;
  expiresAt: Date;
  /** Value of one unit (cost if known, otherwise list price). */
  unitValue: number;
  /** Markdown already applied to this lot, if any. */
  discountPct?: number | null;
};

export type EngineOptions = {
  now: Date;
  /** Expected units sold per day across all lots of the product. */
  dailyDemand: number;
  /** Demand uplift per unit of discount (1.5 = 10% off sells 15% more). */
  elasticity?: number;
  /** Deepest markdown worth trying before donating instead. */
  maxDiscountPct?: number;
  /** Lots expiring within this many days skip markdown and go to donation. */
  donateWithinDays?: number;
};

export type RescueAction = 'none' | 'markdown' | 'donate' | 'remove';

export type RiskLevel = 'safe' | 'watch' | 'urgent' | 'expired';

export type LotRisk = {
  id: string;
  lotCode: string;
  quantity: number;
  expiresAt: string;
  daysToExpiry: number;
  projectedSold: number;
  atRiskUnits: number;
  valueAtRisk: number;
  riskLevel: RiskLevel;
  recommendation: {
    action: RescueAction;
    discountPct: number | null;
    reason: string;
  };
};

export const DEFAULTS = {
  elasticity: 1.5,
  maxDiscountPct: 50,
  donateWithinDays: 2,
} as const;

const round2 = (value: number): number => Math.round(value * 100) / 100;

/** Rounds a percentage up to the next multiple of 5 (minimum 5). */
const toDiscountStep = (pct: number): number => Math.max(5, Math.ceil(pct / 5) * 5);

export const assessLots = (lots: LotInput[], options: EngineOptions): LotRisk[] => {
  const demand = Math.max(0, options.dailyDemand);
  const elasticity = options.elasticity ?? DEFAULTS.elasticity;
  const maxDiscountPct = options.maxDiscountPct ?? DEFAULTS.maxDiscountPct;
  const donateWithinDays = options.donateWithinDays ?? DEFAULTS.donateWithinDays;
  const now = options.now.getTime();

  const ordered = [...lots]
    .filter((lot) => lot.quantity > 0)
    .sort((a, b) => a.expiresAt.getTime() - b.expiresAt.getTime());

  let soldBefore = 0;
  const results: LotRisk[] = [];

  for (const lot of ordered) {
    const days = (lot.expiresAt.getTime() - now) / DAY_MS;
    const base = {
      id: lot.id,
      lotCode: lot.lotCode,
      quantity: lot.quantity,
      expiresAt: lot.expiresAt.toISOString(),
      daysToExpiry: round2(days),
    };

    if (days <= 0) {
      results.push({
        ...base,
        projectedSold: 0,
        atRiskUnits: lot.quantity,
        valueAtRisk: round2(lot.quantity * lot.unitValue),
        riskLevel: 'expired',
        recommendation: {
          action: 'remove',
          discountPct: null,
          reason: 'Past its date: pull it from sale and record the write-off.',
        },
      });
      continue;
    }

    const capacity = demand * days;
    const sold = Math.min(lot.quantity, Math.max(0, capacity - soldBefore));
    soldBefore += sold;
    // Countable stock is reported in whole units ("40 left over", never 40.01);
    // stock recorded in fractions (kg, litres) keeps two decimals.
    const projectedSold = Number.isInteger(lot.quantity) ? Math.round(sold) : round2(sold);
    const atRisk = round2(lot.quantity - projectedSold);
    const valueAtRisk = round2(atRisk * lot.unitValue);

    if (atRisk <= 0) {
      results.push({
        ...base,
        projectedSold,
        atRiskUnits: 0,
        valueAtRisk: 0,
        riskLevel: 'safe',
        recommendation: {
          action: 'none',
          discountPct: null,
          reason: 'Normal demand sells this lot before it expires.',
        },
      });
      continue;
    }

    const windowSales = demand * days;
    const uplift = windowSales > 0 ? atRisk / windowSales : Number.POSITIVE_INFINITY;
    const rawDiscount = (uplift / elasticity) * 100;
    const discountPct = Number.isFinite(rawDiscount) ? toDiscountStep(rawDiscount) : null;

    if (days <= donateWithinDays || discountPct === null || discountPct > maxDiscountPct) {
      const wholeDays = Math.round(days);
      const expiry =
        days < 1 ? 'within a day' : `in ${wholeDays} day${wholeDays === 1 ? '' : 's'}`;
      const why =
        days <= donateWithinDays
          ? `expires ${expiry}, too soon for a markdown to work`
          : discountPct === null
            ? 'there is no recorded demand to mark down into'
            : `clearing it would need ${discountPct}% off, deeper than the ${maxDiscountPct}% cap`;
      results.push({
        ...base,
        projectedSold,
        atRiskUnits: atRisk,
        valueAtRisk,
        riskLevel: 'urgent',
        recommendation: {
          action: 'donate',
          discountPct: null,
          reason: `${atRisk} units will be left over: ${why}. Donate or transfer them while they are still usable.`,
        },
      });
      continue;
    }

    results.push({
      ...base,
      projectedSold,
      atRiskUnits: atRisk,
      valueAtRisk,
      riskLevel: 'watch',
      recommendation: {
        action: 'markdown',
        discountPct,
        reason: `${atRisk} units will be left over at today's pace. About ${discountPct}% off should sell them in time.`,
      },
    });
  }

  return results;
};

/**
 * Daily demand for a product: the recorded average when there is one,
 * otherwise a labelled estimate (a reorder point is usually set to about one
 * week of cover; failing that, assume the shelf turns over in a month).
 */
export const resolveDailyDemand = (product: {
  avgDailySales?: number | null;
  reorderPoint?: number | null;
  quantity: number;
}): { dailyDemand: number; source: 'recorded' | 'estimated' } => {
  if (typeof product.avgDailySales === 'number' && product.avgDailySales >= 0) {
    return { dailyDemand: product.avgDailySales, source: 'recorded' };
  }
  if (typeof product.reorderPoint === 'number' && product.reorderPoint > 0) {
    return { dailyDemand: round2(product.reorderPoint / 7), source: 'estimated' };
  }
  return { dailyDemand: round2(product.quantity / 30), source: 'estimated' };
};

/** Value a rescue action recovers, for the impact ledger. */
export const valueRecovered = (
  action: 'markdown' | 'donate' | 'transfer' | 'writeoff',
  quantity: number,
  unitValue: number,
  discountPct?: number | null,
): number => {
  if (action === 'writeoff') return 0;
  if (action === 'markdown') return round2(quantity * unitValue * (1 - (discountPct ?? 0) / 100));
  return round2(quantity * unitValue);
};
