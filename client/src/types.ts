/** The API's request and response shapes. Keep in step with the server. */

export type Rating = 'good' | 'fair' | 'poor';
export type Part = 'engine' | 'tyres' | 'brakes' | 'body';

export interface Model {
  id: string;
  name: string;
  launchYear?: number;
  variants: { id: string; name: string }[];
}

export interface Catalog {
  city: string;
  pricesAsOf: string;
  makes: { id: string; name: string; models: Model[] }[];
  limits: { earliestYear: number; currentYear: number; maxKm: number };
}

export interface EstimateRequest {
  /** Fields the evaluator has not filled in are left out, and the server says what is missing. */
  variantId?: string;
  registrationYear?: number;
  kmDriven?: number;
  owners?: number;
  registeredIn?: 'delhi_ncr' | 'other_state';
  accident?: 'none' | 'minor' | 'major';
  serviceHistory?: 'full' | 'partial' | 'none';
  insuranceValid?: boolean;
  condition: Partial<Record<Part, Rating>>;
}

export interface PriceRange {
  value: number;
  low: number;
  high: number;
}

export interface BreakdownLine {
  id: string;
  label: string;
  amount: number;
  detail: string;
}

export interface Notice {
  code: string;
  message: string;
}

export interface Estimate {
  bike: { make: string; model: string; variant: string; registrationYear: number; kmDriven: number };
  status: 'quote' | 'manual_review';
  sellingPrice: PriceRange;
  buyingPrice: PriceRange;
  rangePercent: number;
  breakdown: { market: BreakdownLine[]; costs: BreakdownLine[] };
  warnings: Notice[];
  reviewReasons: Notice[];
  pricingVersion: string;
}
