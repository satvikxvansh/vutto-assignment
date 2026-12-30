import catalogJson from './data/catalog.json' with { type: 'json' };

export type Segment = 'commuter' | 'premium';

export interface Variant {
  id: string;
  name: string;
  exShowroom: number;
  registration: number;
  insurance: number;
}

export interface Model {
  id: string;
  name: string;
  segment: Segment;
  /** Left out for models older than any year we accept. */
  launchYear?: number;
  /**
   * How well this model holds its value against the average, fitted to Vutto's listings and limited to 0.8-1.2.
   * With n listings: 1 + (median of asking price / estimate - 1) * n / (n + 1), so one listing counts for less.
   * Left out when there are no listings. The Classic 350 has none and uses the Hunter 350's factor.
   */
  demandFactor?: number;
  variants: Variant[];
}

export interface Make {
  id: string;
  name: string;
  models: Model[];
}

export interface Catalog {
  source: string;
  pricesAsOf: string;
  city: string;
  makes: Make[];
}

export interface CatalogEntry {
  make: Make;
  model: Model;
  variant: Variant;
}

export const catalog = catalogJson as Catalog;

export function findVariant(variantId: string): CatalogEntry | undefined {
  for (const make of catalog.makes) {
    for (const model of make.models) {
      const variant = model.variants.find((v) => v.id === variantId);
      if (variant) return { make, model, variant };
    }
  }
  return undefined;
}

/** What a buyer would pay for the same bike new. Leaves out dealer accessory kits. */
export function onRoadPrice(variant: Variant): number {
  return variant.exShowroom + variant.registration + variant.insurance;
}
