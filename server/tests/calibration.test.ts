import { describe, expect, it } from 'vitest';
import { catalog, onRoadPrice } from '../src/catalog.js';
import listingsFile from '../src/data/vutto-listings.json' with { type: 'json' };
import { estimatePrice } from '../src/pricing/engine.js';

const LISTINGS_YEAR = 2026;

/** Vutto doesn't show the variant, so every listing is compared with the middle-priced one. */
function estimateListing(listing: (typeof listingsFile.listings)[number], useDemand: boolean) {
  const make = catalog.makes.find((k) => k.models.some((m) => m.id === listing.modelId));
  const model = make?.models.find((m) => m.id === listing.modelId);
  if (!make || !model) return undefined;

  const byPrice = [...model.variants].sort((a, b) => onRoadPrice(a) - onRoadPrice(b));
  const variant = byPrice[Math.floor((byPrice.length - 1) / 2)]!;

  return estimatePrice(
    { make, model: useDemand ? model : { ...model, demandFactor: 1 }, variant },
    {
      registrationYear: listing.year,
      kmDriven: listing.km,
      owners: listing.owners,
      registeredIn: 'delhi_ncr',
      accident: 'none',
      serviceHistory: 'partial',
      insuranceValid: true,
      condition: { engine: 'good', tyres: 'good', brakes: 'good', body: 'good' },
    },
    LISTINGS_YEAR,
  ).sellingPrice;
}

function compare(useDemand: boolean) {
  const results = listingsFile.listings.flatMap((listing) => {
    const estimate = estimateListing(listing, useDemand);
    if (!estimate) return [];
    // Marked-down prices are Vutto's 2027 prices, so compare with the 2026 price before them.
    const actual = listing.priceBeforeMarkdown ?? listing.askingPrice;
    return [{ error: Math.abs(estimate.value / actual - 1), inRange: actual >= estimate.low && actual <= estimate.high }];
  });
  const errors = results.map((r) => r.error).sort((a, b) => a - b);
  return {
    count: results.length,
    median: errors[Math.floor(errors.length / 2)]!,
    mean: errors.reduce((a, b) => a + b, 0) / errors.length,
    inRange: results.filter((r) => r.inRange).length,
  };
}

describe('compared with real Vutto listings', () => {
  it.each([
    { name: 'without model demand', useDemand: false },
    { name: 'with model demand', useDemand: true },
  ])('has a median error of 10% or less $name', ({ name, useDemand }) => {
    const { count, median, mean, inRange } = compare(useDemand);
    const pct = (n: number) => `${(n * 100).toFixed(1)}%`;
    console.info(`${name}: ${count} listings, median error ${pct(median)}, mean ${pct(mean)}, ${inRange} inside the range`);
    expect(count).toBeGreaterThan(25);
    expect(median).toBeLessThanOrEqual(0.1);
  });
});
