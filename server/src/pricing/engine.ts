import { onRoadPrice, type CatalogEntry, type Segment } from '../catalog.js';
import { findReviewReasons, findWarnings } from './checks.js';
import {
  ACCIDENT_FACTORS,
  AGE,
  COSTS,
  GST_ON_MARGIN,
  KM,
  MAX_SHARE_OF_NEW_PRICE,
  OWNER_FACTORS,
  PRICE_STEP,
  PRICING_VERSION,
  PROFIT,
  RANGE,
  SERVICE_FACTORS,
} from './rules.js';
import type { BikeDetails, BreakdownLine, Estimate, Part, PriceRange } from './types.js';

/**
 * Prices a bike in two steps:
 *   1. Selling price: the new price multiplied by each market factor.
 *   2. Buying price: the selling price minus what Vutto spends, earns and pays in tax.
 *
 * The year is passed in so the result never depends on the clock.
 */
export function estimatePrice(entry: CatalogEntry, bike: BikeDetails, currentYear: number): Estimate {
  const age = currentYear - bike.registrationYear;
  const warnings = findWarnings(bike, age);
  const rangePercent = getRangePercent(age, warnings.length);

  const isKmDoubtful = warnings.some((warning) => warning.code === 'low_km');
  const market = getMarketLines(entry, bike, age, isKmDoubtful);
  const sellingPrice = getRange(total(market), rangePercent);

  const costs = getCostLines(entry.model.segment, bike, sellingPrice.value);
  const buyAt = (selling: number) => total(getCostLines(entry.model.segment, bike, selling));
  const buyingPrice = {
    value: total(costs),
    low: buyAt(sellingPrice.low),
    high: buyAt(sellingPrice.high),
  };

  const reviewReasons = findReviewReasons(bike, age, sellingPrice.value, buyingPrice.value);

  return {
    status: reviewReasons.length > 0 ? 'manual_review' : 'quote',
    sellingPrice,
    buyingPrice,
    rangePercent,
    breakdown: { market, costs },
    warnings,
    reviewReasons,
    pricingVersion: PRICING_VERSION,
  };
}

function getMarketLines(
  { model, variant }: CatalogEntry,
  bike: BikeDetails,
  age: number,
  isKmDoubtful: boolean,
): BreakdownLine[] {
  // Registration happens through the year, so a bike is on average half a year younger than its age.
  const expectedKm = Math.max(age - 0.5, 0.5) * KM.expectedPerYear[model.segment];
  const kmChange = (KM.changePer10kKm * (expectedKm - bike.kmDriven)) / 10_000;

  const factors: { id: string; label: string; factor: number; detail: string }[] = [
    {
      id: 'age',
      label: age === 0 ? 'Age: under a year' : `Age: ${age} ${age === 1 ? 'year' : 'years'}`,
      factor: AGE.firstYear * AGE.eachLaterYear ** age,
      detail: `A bike loses ${percentOff(AGE.firstYear)} once it is used, then ${percentOff(AGE.eachLaterYear)} each year.`,
    },
    {
      id: 'km',
      label: `Distance: ${formatNumber(bike.kmDriven)} km`,
      // Never pay extra for a low reading that may be false.
      factor: 1 + clamp(kmChange, -KM.maxLoss, isKmDoubtful ? 0 : KM.maxGain),
      detail: `About ${formatNumber(expectedKm)} km is normal for this type of bike at this age.`,
    },
    {
      id: 'owners',
      label: bike.owners >= 4 ? '4 or more owners' : `${bike.owners} owners`,
      factor: OWNER_FACTORS[bike.owners - 1]!,
      detail: 'Buyers pay less for each past owner, because care and history are harder to confirm.',
    },
    {
      id: 'accident',
      label: `Accident history: ${bike.accident}`,
      factor: ACCIDENT_FACTORS[bike.accident],
      detail: 'Past accidents lower what buyers will pay, even after repair.',
    },
    {
      id: 'service',
      label: `Service history: ${bike.serviceHistory}`,
      factor: SERVICE_FACTORS[bike.serviceHistory],
      detail: 'Service records show how well the engine was looked after.',
    },
    {
      id: 'demand',
      label: 'Demand for this model',
      factor: model.demandFactor ?? 1,
      detail: `Compared with similar bikes in Vutto's listings, the ${model.name} holds its value ${
        (model.demandFactor ?? 1) > 1 ? 'better' : 'less well'
      }.`,
    },
  ];

  const newPrice = onRoadPrice(variant);
  const lines: BreakdownLine[] = [
    {
      id: 'new_price',
      label: 'Price of a new one today',
      amount: newPrice,
      detail: 'Delhi on-road price: ex-showroom, registration and insurance.',
    },
  ];
  for (const { factor, ...line } of factors) {
    const before = total(lines);
    lines.push({ ...line, amount: Math.round(before * factor) - before });
  }

  const cap = Math.round(newPrice * MAX_SHARE_OF_NEW_PRICE);
  lines.push({
    id: 'new_price_cap',
    label: `Limit: ${MAX_SHARE_OF_NEW_PRICE * 100}% of the new price`,
    amount: Math.min(cap - total(lines), 0),
    detail: 'Any closer to the new price, and most buyers would choose a new bike.',
  });

  const exact = total(lines);
  lines.push({
    id: 'rounding',
    label: 'Rounding',
    amount: roundToStep(exact) - exact,
    detail: `Prices are set in steps of ₹${PRICE_STEP}.`,
  });
  return lines.filter((line) => line.amount !== 0);
}

function getCostLines(segment: Segment, bike: BikeDetails, sellingPrice: number): BreakdownLine[] {
  const costs = COSTS[segment];
  const parts = Object.keys(costs.repairs) as Part[];

  const spending = [
    { id: 'refurb', label: 'Standard service and detailing', cost: costs.standardRefurb, detail: 'Done on every bike before it is listed.' },
    ...parts.map((part) => ({
      id: part,
      label: `Repairs: ${part} (${bike.condition[part]})`,
      cost: costs.repairs[part][bike.condition[part]],
      detail: 'Vutto fixes this before selling, so it lowers the offer and not the selling price.',
    })),
    { id: 'warranty', label: 'Warranty and free services', cost: costs.warranty, detail: 'Expected cost of the six-month warranty and three services.' },
    {
      id: 'insurance',
      label: 'New insurance policy',
      cost: bike.insuranceValid ? 0 : costs.insurance,
      detail: 'The current policy has expired, and the bike needs cover before it is sold.',
    },
    {
      id: 're_registration',
      label: 'Re-registration in Delhi NCR',
      cost: bike.registeredIn === 'delhi_ncr' ? 0 : costs.reRegistration,
      detail: 'NOC, road tax and transfer for a bike from another state.',
    },
    {
      id: 'profit',
      label: 'Target profit',
      cost: Math.round(Math.max(sellingPrice * PROFIT.shareOfSellingPrice, PROFIT.minimum)),
      detail: `${PROFIT.shareOfSellingPrice * 100}% of the selling price, and at least ₹${formatNumber(PROFIT.minimum)}.`,
    },
  ];
  const margin = spending.reduce((sum, item) => sum + item.cost, 0);

  const lines: BreakdownLine[] = [
    { id: 'selling_price', label: 'Selling price', amount: sellingPrice, detail: 'From the first breakdown.' },
    ...spending.map(({ cost, ...line }) => ({ ...line, amount: -cost })),
    {
      id: 'gst',
      label: 'GST on margin',
      amount: -Math.round(margin * GST_ON_MARGIN),
      detail: `${GST_ON_MARGIN * 100}% of costs plus profit, because dealers are taxed on their margin and not the full price.`,
    },
  ];

  const exact = total(lines);
  if (exact < 0) {
    lines.push({ id: 'floor', label: 'Offer stops at zero', amount: -exact, detail: 'Costs are higher than the selling price.' });
  } else {
    lines.push({
      id: 'rounding',
      label: 'Rounding down',
      amount: Math.floor(exact / PRICE_STEP) * PRICE_STEP - exact,
      detail: `Offers are set in steps of ₹${PRICE_STEP}.`,
    });
  }
  return lines.filter((line) => line.amount !== 0);
}

function getRangePercent(age: number, warningCount: number): number {
  const forAge = Math.max(age - RANGE.confidentUpToAge, 0);
  return Math.min(RANGE.basePercent + forAge + warningCount * RANGE.perWarning, RANGE.maxPercent);
}

function getRange(value: number, percent: number): PriceRange {
  return {
    value,
    low: roundToStep(value * (1 - percent / 100)),
    high: roundToStep(value * (1 + percent / 100)),
  };
}

const total = (lines: BreakdownLine[]) => lines.reduce((sum, line) => sum + line.amount, 0);
const roundToStep = (value: number) => Math.round(value / PRICE_STEP) * PRICE_STEP;
const clamp = (value: number, min: number, max: number) => Math.min(Math.max(value, min), max);
const formatNumber = (value: number) => value.toLocaleString('en-IN');
const percentOff = (factor: number) => `${Math.round((1 - factor) * 100)}%`;
