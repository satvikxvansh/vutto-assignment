/**
 * Every rate and cost the pricing engine uses.
 *
 * "Listings" means the rate was fitted to Vutto's public asking prices in data/vutto-listings.json.
 * "Assumption" means it is a judgement that Vutto should replace with its own numbers.
 */
import type { Segment } from '../catalog.js';
import type { BikeDetails, Part, Rating } from './types.js';

export const PRICING_VERSION = '2026.12';

/** Vutto lists every bike in steps of ₹500. */
export const PRICE_STEP = 500;

// --- Market factors: multiply the selling price ---

/** Listings, up to 8 years old. Older bikes continue the same curve. */
export const AGE = { firstYear: 0.82, eachLaterYear: 0.92 };

export const KM = {
  /** Assumption: premium bikes are ridden less. */
  expectedPerYear: { commuter: 10_000, premium: 7_000 } satisfies Record<Segment, number>,
  /** Listings: about 2.5% for every 10,000 km. */
  changePer10kKm: 0.025,
  /** Assumption: very low km adds little, and very high km can't take away all the value. */
  maxGain: 0.05,
  maxLoss: 0.2,
};

/**
 * Assumption: above this share of the new price, a buyer would rather have a new bike.
 * Every listing is below it for at least one variant of its model.
 */
export const MAX_SHARE_OF_NEW_PRICE = 0.9;

/** Assumption: only one listing had a second owner. Index 0 is the first owner, 3 is "4 or more". */
export const OWNER_FACTORS = [1, 0.95, 0.88, 0.8];

/** Assumption. */
export const ACCIDENT_FACTORS: Record<BikeDetails['accident'], number> = { none: 1, minor: 0.95, major: 0.8 };

/** Assumption. */
export const SERVICE_FACTORS: Record<BikeDetails['serviceHistory'], number> = { full: 1.02, partial: 1, none: 0.97 };

// --- Vutto's costs in rupees: subtracted from the buying price. All are assumptions. ---

interface SegmentCosts {
  /** Service and detailing that every bike gets, even in good condition. */
  standardRefurb: number;
  repairs: Record<Part, Record<Rating, number>>;
  /** Six-month warranty and three free services. */
  warranty: number;
  /** One-year third-party policy. */
  insurance: number;
  /** NOC, road tax and transfer for a bike registered outside Delhi NCR. */
  reRegistration: number;
}

export const COSTS: Record<Segment, SegmentCosts> = {
  commuter: {
    standardRefurb: 1_500,
    repairs: {
      engine: { good: 0, fair: 1_500, poor: 5_000 },
      tyres: { good: 0, fair: 1_200, poor: 2_500 },
      brakes: { good: 0, fair: 400, poor: 1_000 },
      body: { good: 0, fair: 1_500, poor: 3_500 },
    },
    warranty: 1_500,
    insurance: 850,
    reRegistration: 4_000,
  },
  premium: {
    standardRefurb: 2_500,
    repairs: {
      engine: { good: 0, fair: 3_000, poor: 10_000 },
      tyres: { good: 0, fair: 2_500, poor: 5_500 },
      brakes: { good: 0, fair: 800, poor: 2_000 },
      body: { good: 0, fair: 3_000, poor: 7_000 },
    },
    warranty: 2_500,
    insurance: 1_600,
    reRegistration: 9_000,
  },
};

/** Assumption: 10% of the selling price, but never less than ₹5,000. */
export const PROFIT = { shareOfSellingPrice: 0.1, minimum: 5_000 };

/** Used-vehicle dealers pay 18% GST on their margin, not on the full price. */
export const GST_ON_MARGIN = 0.18;

// --- Likely range around the price ---

export const RANGE = {
  basePercent: 8,
  /** Listings are few beyond this age, so each extra year adds 1 point. */
  confidentUpToAge: 5,
  perWarning: 2,
  maxPercent: 15,
};

// --- Warnings and manual review ---

export const CHECKS = {
  /** Under this many km a year, the odometer may have been changed. */
  lowKmPerYear: 1_500,
  lowKmFromAge: 3,
  /** Over this many km a year, the bike may have been used for deliveries or as a taxi. */
  highKmPerYear: 25_000,
  /** BS-IV became compulsory in April 2017, so earlier bikes are probably BS-III. */
  lastLikelyBs3Year: 2016,
  /**
   * Delhi NCR can act against BS-III petrol vehicles over 15 years old (Supreme Court interim
   * order, 17 Dec 2025). From this age the next owner gets 3 years or less.
   */
  nearAgeLimit: 12,
  /** A buying price below this share of the selling price is not worth automating. */
  minBuyToSellRatio: 0.4,
};
