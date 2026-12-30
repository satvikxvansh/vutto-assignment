import { describe, expect, it } from 'vitest';
import { catalog, findVariant, onRoadPrice } from '../src/catalog.js';
import listingsFile from '../src/data/vutto-listings.json' with { type: 'json' };

const models = catalog.makes.flatMap((make) => make.models);
const variants = models.flatMap((model) => model.variants);

describe('catalog data', () => {
  it('has unique model and variant ids', () => {
    expect(new Set(models.map((m) => m.id)).size).toBe(models.length);
    expect(new Set(variants.map((v) => v.id)).size).toBe(variants.length);
  });

  it('gives every model a known segment and at least one variant', () => {
    for (const model of models) {
      expect(['commuter', 'premium'], model.id).toContain(model.segment);
      expect(model.variants.length, model.id).toBeGreaterThan(0);
    }
  });

  it('has plausible prices for every variant', () => {
    for (const v of variants) {
      expect(v.exShowroom, v.id).toBeGreaterThan(50_000);
      const taxesAndInsurance = (v.registration + v.insurance) / v.exShowroom;
      expect(taxesAndInsurance, v.id).toBeGreaterThan(0.1);
      expect(taxesAndInsurance, v.id).toBeLessThan(0.25);
    }
  });

  it('finds a variant and its on-road price by id', () => {
    const entry = findVariant('hero-splendor-plus-standard');
    expect(entry?.make.name).toBe('Hero');
    expect(entry?.model.name).toBe('Splendor Plus');
    expect(entry && onRoadPrice(entry.variant)).toBe(92_518);
    expect(findVariant('unknown')).toBeUndefined();
  });
});

describe('Vutto listings', () => {
  it('only refers to models in the catalog, sold after launch', () => {
    for (const listing of listingsFile.listings) {
      if (listing.modelId === null) continue;
      const model = models.find((m) => m.id === listing.modelId);
      expect(model, listing.title).toBeDefined();
      expect(listing.year, listing.title).toBeGreaterThanOrEqual(model?.launchYear ?? 0);
    }
  });
});
