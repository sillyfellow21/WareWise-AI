import type { Request, RequestHandler, Response } from 'express';
import type { StockLot } from '@prisma/client';
import { getPrisma } from '../../db/client.js';
import { assessLots, DEFAULTS, resolveDailyDemand, valueRecovered } from './engine.js';

/**
 * Expiry Rescue endpoints. Unlike the legacy product routes, every handler
 * here acts as the user in the verified token (`response.locals.userId`),
 * never as an id taken from the request body or URL.
 */

type LedgerAction = 'markdown' | 'donate' | 'transfer' | 'writeoff';
const LEDGER_ACTIONS: readonly LedgerAction[] = ['markdown', 'donate', 'transfer', 'writeoff'];
const isLedgerAction = (value: unknown): value is LedgerAction =>
  typeof value === 'string' && (LEDGER_ACTIONS as readonly string[]).includes(value);

const MAX_UNITS = 10_000_000;

const fail = (response: Response, status: number, code: string, message: string): void => {
  response.status(status).json({ error: { code, message, requestId: response.locals.requestId } });
};

const ownerOf = (response: Response): string => String(response.locals.userId);

const toNumber = (value: unknown): number | null => {
  if (value === undefined || value === null || value === '') return null;
  const parsed = Number(value);
  return Number.isFinite(parsed) ? parsed : null;
};

const boundedQuery = (request: Request, name: string, min: number, max: number): number | null => {
  const value = toNumber(request.query[name]);
  return value !== null && value >= min && value <= max ? value : null;
};

const text = (value: unknown, maxLength: number): string =>
  typeof value === 'string' ? value.trim().slice(0, maxLength) : '';

const round2 = (value: number): number => Math.round(value * 100) / 100;

const handle =
  (handler: (request: Request, response: Response) => Promise<void>): RequestHandler =>
  async (request, response) => {
    try {
      await handler(request, response);
    } catch (error) {
      console.error(
        JSON.stringify({
          service: 'warewise-api',
          event: 'rescue_error',
          requestId: response.locals.requestId,
          error: error instanceof Error ? error.message : String(error),
        }),
      );
      fail(response, 500, 'INTERNAL', 'Expiry Rescue could not complete the request.');
    }
  };

const serializeLot = (lot: StockLot) => {
  const { id, ...rest } = lot;
  return { _id: id, ...rest };
};

/* GET /rescue/radar — every tracked lot of the signed-in user, ranked by risk. */
export const getRadar = handle(async (request, response) => {
  const ownerId = ownerOf(response);
  const prisma = getPrisma();
  const [products, lots] = await Promise.all([
    prisma.product.findMany({ where: { userId: ownerId }, orderBy: { name: 'asc' } }),
    prisma.stockLot.findMany({
      where: { ownerId, status: { not: 'cleared' }, quantity: { gt: 0 } },
    }),
  ]);

  const elasticity = boundedQuery(request, 'elasticity', 0.1, 10) ?? DEFAULTS.elasticity;
  const maxDiscountPct = boundedQuery(request, 'maxDiscountPct', 5, 90) ?? DEFAULTS.maxDiscountPct;
  const now = new Date();

  const lotsByProduct = new Map<string, StockLot[]>();
  for (const lot of lots) {
    const list = lotsByProduct.get(lot.productId) ?? [];
    list.push(lot);
    lotsByProduct.set(lot.productId, list);
  }

  const items = products
    .filter((product) => lotsByProduct.has(product.id))
    .map((product) => {
      const productLots = lotsByProduct.get(product.id) ?? [];
      const byId = new Map(productLots.map((lot) => [lot.id, lot]));
      const { dailyDemand, source } = resolveDailyDemand(product);
      const assessed = assessLots(
        productLots.map((lot) => ({
          id: lot.id,
          lotCode: lot.lotCode,
          quantity: lot.quantity,
          expiresAt: lot.expiresAt,
          unitValue: lot.unitCost ?? product.price,
          discountPct: lot.discountPct,
        })),
        { now, dailyDemand, elasticity, maxDiscountPct },
      ).map((risk) => ({
        ...risk,
        status: byId.get(risk.id)?.status ?? 'active',
        currentDiscountPct: byId.get(risk.id)?.discountPct ?? null,
        unitValue: byId.get(risk.id)?.unitCost ?? product.price,
      }));
      return {
        productId: product.id,
        name: product.name,
        category: product.category,
        price: product.price,
        dailyDemand,
        demandSource: source,
        atRiskUnits: round2(assessed.reduce((sum, lot) => sum + lot.atRiskUnits, 0)),
        valueAtRisk: round2(assessed.reduce((sum, lot) => sum + lot.valueAtRisk, 0)),
        lots: assessed,
      };
    })
    .sort((a, b) => b.valueAtRisk - a.valueAtRisk);

  const allLots = items.flatMap((item) => item.lots);
  response.status(200).json({
    data: {
      generatedAt: now.toISOString(),
      assumptions: { elasticity, maxDiscountPct, donateWithinDays: DEFAULTS.donateWithinDays },
      totals: {
        lotsTracked: allLots.length,
        lotsAtRisk: allLots.filter((lot) => lot.atRiskUnits > 0).length,
        urgentLots: allLots.filter((lot) => lot.riskLevel === 'urgent' || lot.riskLevel === 'expired')
          .length,
        unitsAtRisk: round2(items.reduce((sum, item) => sum + item.atRiskUnits, 0)),
        valueAtRisk: round2(items.reduce((sum, item) => sum + item.valueAtRisk, 0)),
      },
      products: items,
      untrackedProducts: products
        .filter((product) => !lotsByProduct.has(product.id))
        .map((product) => ({ productId: product.id, name: product.name, category: product.category })),
    },
  });
});

/* POST /rescue/lots — record a dated delivery of one of your products. */
export const createLot = handle(async (request, response) => {
  const ownerId = ownerOf(response);
  const body = (request.body ?? {}) as Record<string, unknown>;
  const productId = text(body.productId, 64);
  const quantity = toNumber(body.quantity);
  const unitCost = toNumber(body.unitCost);
  const expiresAt = new Date(text(body.expiresAt, 40));

  if (!productId || quantity === null || quantity <= 0 || quantity > MAX_UNITS) {
    fail(response, 400, 'VALIDATION', 'productId and a positive quantity are required.');
    return;
  }
  if (Number.isNaN(expiresAt.getTime())) {
    fail(response, 400, 'VALIDATION', 'expiresAt must be a valid date (YYYY-MM-DD).');
    return;
  }
  if (unitCost !== null && unitCost < 0) {
    fail(response, 400, 'VALIDATION', 'unitCost cannot be negative.');
    return;
  }

  const prisma = getPrisma();
  const product = await prisma.product.findUnique({ where: { id: productId } });
  if (!product) {
    fail(response, 404, 'NOT_FOUND', 'Product not found.');
    return;
  }
  if (product.userId !== ownerId) {
    fail(response, 403, 'FORBIDDEN', 'You can only track lots of your own products.');
    return;
  }

  const lotCode =
    text(body.lotCode, 64) || `LOT-${expiresAt.toISOString().slice(0, 10).replaceAll('-', '')}`;
  const lot = await prisma.stockLot.create({
    data: { productId, ownerId, lotCode, quantity, unitCost, expiresAt },
  });
  response.status(201).json({ data: { lot: serializeLot(lot) } });
});

/* PATCH /rescue/products/:productId/demand — set the average daily sales. */
export const setDemand = handle(async (request, response) => {
  const ownerId = ownerOf(response);
  const avgDailySales = toNumber((request.body as Record<string, unknown> | undefined)?.avgDailySales);
  if (avgDailySales === null || avgDailySales < 0 || avgDailySales > MAX_UNITS) {
    fail(response, 400, 'VALIDATION', 'avgDailySales must be zero or a positive number.');
    return;
  }
  const prisma = getPrisma();
  const product = await prisma.product.findUnique({ where: { id: String(request.params.productId) } });
  if (!product) {
    fail(response, 404, 'NOT_FOUND', 'Product not found.');
    return;
  }
  if (product.userId !== ownerId) {
    fail(response, 403, 'FORBIDDEN', 'You can only change demand for your own products.');
    return;
  }
  await prisma.product.update({ where: { id: product.id }, data: { avgDailySales } });
  response.status(200).json({ data: { productId: product.id, avgDailySales } });
});

/* POST /rescue/lots/:lotId/actions — mark down, donate, transfer or write off. */
export const recordAction = handle(async (request, response) => {
  const ownerId = ownerOf(response);
  const body = (request.body ?? {}) as Record<string, unknown>;
  const { action } = body;
  if (!isLedgerAction(action)) {
    fail(response, 400, 'VALIDATION', `action must be one of: ${LEDGER_ACTIONS.join(', ')}.`);
    return;
  }

  const prisma = getPrisma();
  const lot = await prisma.stockLot.findUnique({ where: { id: String(request.params.lotId) } });
  if (!lot || lot.ownerId !== ownerId) {
    fail(response, 404, 'NOT_FOUND', 'Lot not found.');
    return;
  }
  if (lot.status === 'cleared' || lot.quantity <= 0) {
    fail(response, 409, 'CONFLICT', 'This lot has already been cleared.');
    return;
  }

  const quantity = toNumber(body.quantity) ?? lot.quantity;
  if (quantity <= 0 || quantity > lot.quantity) {
    fail(response, 400, 'VALIDATION', `quantity must be between 1 and ${lot.quantity}.`);
    return;
  }
  const discountPct = toNumber(body.discountPct);
  if (action === 'markdown' && (discountPct === null || discountPct < 1 || discountPct > 90)) {
    fail(response, 400, 'VALIDATION', 'A markdown needs a discountPct between 1 and 90.');
    return;
  }

  const product = await prisma.product.findUnique({ where: { id: lot.productId } });
  const unitValue = lot.unitCost ?? product?.price ?? 0;
  const recovered = valueRecovered(action, quantity, unitValue, discountPct);
  const recipient = text(body.recipient, 120) || null;

  if (action === 'markdown') {
    // A markdown is a plan, not a movement: the ledger keeps only the latest
    // one per lot so re-pricing never double-counts the impact.
    const [, entry, updatedLot] = await prisma.$transaction([
      prisma.rescueAction.deleteMany({ where: { lotId: lot.id, action: 'markdown' } }),
      prisma.rescueAction.create({
        data: {
          lotId: lot.id,
          productId: lot.productId,
          ownerId,
          action,
          quantity,
          discountPct,
          recipient,
          valueRecovered: recovered,
        },
      }),
      prisma.stockLot.update({ where: { id: lot.id }, data: { discountPct, status: 'markdown' } }),
    ]);
    response.status(201).json({ data: { action: entry, lot: serializeLot(updatedLot) } });
    return;
  }

  // Donations, transfers and write-offs physically leave the shelf.
  const remaining = round2(lot.quantity - quantity);
  const [entry, updatedLot] = await prisma.$transaction([
    prisma.rescueAction.create({
      data: {
        lotId: lot.id,
        productId: lot.productId,
        ownerId,
        action,
        quantity,
        discountPct: null,
        recipient,
        valueRecovered: recovered,
      },
    }),
    prisma.stockLot.update({
      where: { id: lot.id },
      data: { quantity: remaining, status: remaining <= 0 ? 'cleared' : lot.status },
    }),
    prisma.product.update({
      where: { id: lot.productId },
      data: { quantity: Math.max(0, round2((product?.quantity ?? 0) - quantity)) },
    }),
  ]);
  response.status(201).json({ data: { action: entry, lot: serializeLot(updatedLot) } });
});

/* GET /rescue/impact — the waste-avoided ledger for the signed-in user. */
export const getImpact = handle(async (_request, response) => {
  const ownerId = ownerOf(response);
  const prisma = getPrisma();
  const rows = await prisma.rescueAction.findMany({
    where: { ownerId },
    orderBy: { createdAt: 'desc' },
  });

  const byAction: Record<LedgerAction, { units: number; value: number; count: number }> = {
    markdown: { units: 0, value: 0, count: 0 },
    donate: { units: 0, value: 0, count: 0 },
    transfer: { units: 0, value: 0, count: 0 },
    writeoff: { units: 0, value: 0, count: 0 },
  };
  for (const row of rows) {
    if (!isLedgerAction(row.action)) continue;
    byAction[row.action].units += row.quantity;
    byAction[row.action].value += row.valueRecovered;
    byAction[row.action].count += 1;
  }
  for (const entry of Object.values(byAction)) {
    entry.units = round2(entry.units);
    entry.value = round2(entry.value);
  }

  const unitsRescued = round2(
    byAction.markdown.units + byAction.donate.units + byAction.transfer.units,
  );
  const unitsWrittenOff = byAction.writeoff.units;
  const handled = unitsRescued + unitsWrittenOff;

  const recent = rows.slice(0, 15);
  const productNames = new Map(
    (
      await prisma.product.findMany({
        where: { id: { in: [...new Set(recent.map((row) => row.productId))] } },
        select: { id: true, name: true },
      })
    ).map((product) => [product.id, product.name]),
  );

  response.status(200).json({
    data: {
      unitsRescued,
      valueRecovered: round2(byAction.markdown.value + byAction.donate.value + byAction.transfer.value),
      unitsDonated: byAction.donate.units,
      unitsWrittenOff,
      rescueRate: handled > 0 ? round2(unitsRescued / handled) : null,
      byAction,
      recent: recent.map((row) => ({
        ...row,
        productName: productNames.get(row.productId) ?? 'Removed product',
      })),
    },
  });
});
