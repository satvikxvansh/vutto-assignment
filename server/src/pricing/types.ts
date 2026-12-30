export type Rating = 'good' | 'fair' | 'poor';
export type Part = 'engine' | 'tyres' | 'brakes' | 'body';

export interface BikeDetails {
  registrationYear: number;
  kmDriven: number;
  /** 1 to 4, where 4 means "4 or more". */
  owners: number;
  registeredIn: 'delhi_ncr' | 'other_state';
  accident: 'none' | 'minor' | 'major';
  serviceHistory: 'full' | 'partial' | 'none';
  insuranceValid: boolean;
  condition: Record<Part, Rating>;
}

export interface PriceRange {
  value: number;
  low: number;
  high: number;
}

/** One row of the explanation. The amounts in a breakdown always add up to the final price. */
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
  status: 'quote' | 'manual_review';
  sellingPrice: PriceRange;
  buyingPrice: PriceRange;
  rangePercent: number;
  breakdown: { market: BreakdownLine[]; costs: BreakdownLine[] };
  warnings: Notice[];
  reviewReasons: Notice[];
  pricingVersion: string;
}
