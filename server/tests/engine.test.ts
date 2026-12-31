import { describe, expect, it } from 'vitest';
import { findVariant, onRoadPrice } from '../src/catalog.js';
import { estimatePrice } from '../src/pricing/engine.js';
import type { BikeDetails } from '../src/pricing/types.js';

const YEAR = 2027;

const splendor: BikeDetails = {
  registrationYear: 2023,
  kmDriven: 20_885,
  owners: 1,
  registeredIn: 'delhi_ncr',
  accident: 'none',
  serviceHistory: 'partial',
  insuranceValid: true,
  condition: { engine: 'good', tyres: 'good', brakes: 'good', body: 'good' },
};

function price(changes: Partial<BikeDetails> = {}, variantId = 'hero-splendor-plus-standard') {
  const entry = findVariant(variantId);
  if (!entry) throw new Error(`Unknown variant ${variantId}`);
  return estimatePrice(entry, { ...splendor, ...changes }, YEAR);
}

const sell = (changes?: Partial<BikeDetails>) => price(changes).sellingPrice.value;
const buy = (changes?: Partial<BikeDetails>) => price(changes).buyingPrice.value;
const sum = (lines: { amount: number }[]) => lines.reduce((total, line) => total + line.amount, 0);

describe('worked example: 2023 Splendor Plus, 20,885 km, first owner', () => {
  it('matches the hand calculation in the README', () => {
    const { breakdown, sellingPrice, buyingPrice, status } = price();

    expect(status).toBe('quote');
    expect(Object.fromEntries(breakdown.market.map((l) => [l.id, l.amount]))).toEqual({
      new_price: 92_518, // 78,912 + 7,382 + 6,224
      age: -38_169, // x 0.82 x 0.92^4 = 54,349
      km: 1_918, // 14,115 km under the expected 35,000 = +3.53%
      demand: -1_125, // x 0.98
      rounding: -142,
    });
    expect(sellingPrice).toEqual({ value: 55_000, low: 50_500, high: 59_500 });

    expect(Object.fromEntries(breakdown.costs.map((l) => [l.id, l.amount]))).toEqual({
      selling_price: 55_000,
      refurb: -1_500,
      warranty: -1_500,
      profit: -5_500,
      gst: -1_530, // 18% of 8,500
      rounding: -470,
    });
    expect(buyingPrice.value).toBe(44_500);
  });
});

describe('selling price', () => {
  it('falls with age', () => {
    expect(sell({ registrationYear: 2024 })).toBeGreaterThan(sell());
    expect(sell({ registrationYear: 2020 })).toBeLessThan(sell());
  });

  it('falls with km, within limits', () => {
    expect(sell({ kmDriven: 60_000 })).toBeLessThan(sell());
    expect(sell({ kmDriven: 190_000 })).toBe(sell({ kmDriven: 200_000 }));
    expect(sell({ registrationYear: 2017, kmDriven: 16_000 })).toBe(
      sell({ registrationYear: 2017, kmDriven: 20_000 }),
    );
  });

  it('adds nothing for low km when the odometer reading is doubtful', () => {
    const hasKmLine = (kmDriven: number) => price({ kmDriven }).breakdown.market.some((l) => l.id === 'km');
    expect(hasKmLine(10_000)).toBe(true);
    expect(hasKmLine(2_000)).toBe(false);
    expect(sell({ kmDriven: 2_000 })).toBeLessThan(sell({ kmDriven: 10_000 }));
  });

  it('falls with each extra owner', () => {
    const prices = [1, 2, 3, 4].map((owners) => sell({ owners }));
    expect(prices).toEqual([...prices].sort((a, b) => b - a));
    expect(new Set(prices).size).toBe(4);
  });

  it('falls with accidents and missing service history', () => {
    expect(sell({ accident: 'minor' })).toBeLessThan(sell());
    expect(sell({ accident: 'major' })).toBeLessThan(sell({ accident: 'minor' }));
    expect(sell({ serviceHistory: 'full' })).toBeGreaterThan(sell());
    expect(sell({ serviceHistory: 'none' })).toBeLessThan(sell());
  });

  it('stays at least 10% below the price of a new one, and shows the cap', () => {
    const newPrice = onRoadPrice(findVariant('re-bullet-350-standard')!.variant);
    const { sellingPrice, breakdown } = price({ registrationYear: YEAR, kmDriven: 0 }, 're-bullet-350-standard');
    expect(sellingPrice.value).toBe(Math.round((newPrice * 0.9) / 500) * 500);
    expect(sellingPrice.high).toBeLessThan(newPrice);
    expect(breakdown.market.find((l) => l.id === 'new_price_cap')?.amount).toBeLessThan(0);
    expect(price().breakdown.market.some((l) => l.id === 'new_price_cap')).toBe(false);
  });

  it('is not changed by things Vutto fixes before selling', () => {
    expect(
      sell({
        condition: { engine: 'fair', tyres: 'poor', brakes: 'poor', body: 'poor' },
        insuranceValid: false,
        registeredIn: 'other_state',
      }),
    ).toBe(sell());
  });
});

describe('buying price', () => {
  it.each(['engine', 'tyres', 'brakes', 'body'] as const)('falls as %s condition gets worse', (part) => {
    const costOf = (rating: 'good' | 'fair' | 'poor') =>
      sum(price({ condition: { ...splendor.condition, [part]: rating } }).breakdown.costs.filter((l) => l.id === part));
    expect(costOf('good')).toBe(0);
    expect(costOf('fair')).toBeLessThan(0);
    expect(costOf('poor')).toBeLessThan(costOf('fair'));
  });

  it('falls when Vutto must pay for insurance or re-registration', () => {
    expect(buy({ insuranceValid: false })).toBeLessThan(buy());
    expect(buy({ registeredIn: 'other_state' })).toBeLessThan(buy());
  });

  it('keeps at least the minimum profit on cheap bikes', () => {
    const line = price({ registrationYear: 2018 }).breakdown.costs.find((l) => l.id === 'profit');
    expect(line?.amount).toBe(-5_000);
  });

  it('never goes below zero', () => {
    const result = price({
      registrationYear: 2006,
      kmDriven: 150_000,
      owners: 4,
      condition: { engine: 'poor', tyres: 'poor', brakes: 'poor', body: 'poor' },
    });
    expect(result.buyingPrice).toEqual({ value: 0, low: 0, high: 0 });
    expect(result.status).toBe('manual_review');
    expect(sum(result.breakdown.costs)).toBe(0);
  });
});

describe('every estimate', () => {
  const bikes: Partial<BikeDetails>[] = [];
  for (const registrationYear of [2027, 2025, 2019, 2010]) {
    for (const kmDriven of [0, 12_345, 98_765]) {
      for (const owners of [1, 3]) {
        for (const tyres of ['good', 'poor'] as const) {
          bikes.push({ registrationYear, kmDriven, owners, condition: { ...splendor.condition, tyres } });
        }
      }
    }
  }

  it('has breakdown lines that add up to the price, in ₹500 steps, inside its range', () => {
    for (const variantId of ['hero-splendor-plus-standard', 're-bullet-350-standard']) {
      for (const bike of bikes) {
        const { sellingPrice, buyingPrice, breakdown } = price(bike, variantId);
        const label = JSON.stringify({ variantId, ...bike });
        expect(sum(breakdown.market), label).toBe(sellingPrice.value);
        expect(sum(breakdown.costs), label).toBe(buyingPrice.value);
        expect(buyingPrice.value, label).toBeLessThan(sellingPrice.value);
        for (const range of [sellingPrice, buyingPrice]) {
          expect([range.value % 500, range.low % 500, range.high % 500], label).toEqual([0, 0, 0]);
          expect(range.low, label).toBeLessThanOrEqual(range.value);
          expect(range.high, label).toBeGreaterThanOrEqual(range.value);
        }
      }
    }
  });
});

describe('price range', () => {
  it('widens with age and warnings, up to a limit', () => {
    expect(price().rangePercent).toBe(8);
    expect(price({ registrationYear: 2019, kmDriven: 60_000 }).rangePercent).toBe(11);
    expect(price({ kmDriven: 500 }).rangePercent).toBe(10);
    expect(price({ registrationYear: 2008, kmDriven: 60_000 }).rangePercent).toBe(15);
  });
});

describe('warnings', () => {
  const codes = (changes: Partial<BikeDetails>) => price(changes).warnings.map((w) => w.code);

  it('has none for an ordinary bike', () => {
    expect(codes({})).toEqual([]);
  });

  it('flags suspicious details but still quotes', () => {
    expect(codes({ kmDriven: 2_000 })).toEqual(['low_km']);
    expect(codes({ kmDriven: 110_000 })).toEqual(['high_km']);
    expect(codes({ registrationYear: 2026, kmDriven: 5_000, owners: 3 })).toEqual(['many_owners']);
    expect(codes({ registrationYear: 2016, kmDriven: 60_000 })).toEqual(['likely_bs3']);
    expect(price({ kmDriven: 2_000 }).status).toBe('quote');
  });
});

describe('manual review', () => {
  const reasons = (changes: Partial<BikeDetails>) => price(changes).reviewReasons.map((r) => r.code);

  it('is needed when a formula should not decide', () => {
    expect(reasons({ registrationYear: 2015, kmDriven: 70_000 })).toContain('near_age_limit');
    expect(reasons({ accident: 'major' })).toContain('major_accident');
    expect(reasons({ condition: { ...splendor.condition, engine: 'poor' } })).toContain('poor_engine');
    expect(
      reasons({
        registrationYear: 2012,
        kmDriven: 90_000,
        owners: 3,
        condition: { ...splendor.condition, tyres: 'poor', body: 'poor' },
      }),
    ).toContain('thin_deal');
  });

  it('sets the status but keeps an indicative price', () => {
    const result = price({ accident: 'major' });
    expect(result.status).toBe('manual_review');
    expect(result.sellingPrice.value).toBeGreaterThan(0);
  });
});
