import { CHECKS } from './rules.js';
import type { BikeDetails, Notice } from './types.js';

const formatKm = (km: number) => `${km.toLocaleString('en-IN')} km`;

/** Details that look unusual. The bike is still priced, with a wider range. */
export function findWarnings(bike: BikeDetails, age: number): Notice[] {
  const warnings: Notice[] = [];
  const years = Math.max(age, 1);

  if (age >= CHECKS.lowKmFromAge && bike.kmDriven < CHECKS.lowKmPerYear * age) {
    warnings.push({
      code: 'low_km',
      message: `${formatKm(bike.kmDriven)} is very low for a bike that is ${age} years old. Check the odometer against service records. Nothing was added to the price for low km.`,
    });
  }
  if (bike.kmDriven > CHECKS.highKmPerYear * years) {
    warnings.push({
      code: 'high_km',
      message: `${formatKm(bike.kmDriven)} is very high for this age. Check whether the bike was used commercially.`,
    });
  }
  if (bike.owners > age + 1) {
    warnings.push({
      code: 'many_owners',
      message: 'The bike has changed hands unusually often for its age. Check the RC and ask why it was sold.',
    });
  }
  if (bike.registrationYear <= CHECKS.lastLikelyBs3Year && age < CHECKS.nearAgeLimit) {
    warnings.push({
      code: 'likely_bs3',
      message: 'The bike is probably BS-III, which limits its life in Delhi NCR. Check the emission norm on the RC.',
    });
  }
  return warnings;
}

/** Cases where a person should decide. The price is only a guide. */
export function findReviewReasons(
  bike: BikeDetails,
  age: number,
  sellingPrice: number,
  buyingPrice: number,
): Notice[] {
  const reasons: Notice[] = [];

  if (bike.registrationYear <= CHECKS.lastLikelyBs3Year && age >= CHECKS.nearAgeLimit) {
    reasons.push({
      code: 'near_age_limit',
      message: `The bike is ${age} years old and probably BS-III. Delhi NCR can act against BS-III petrol bikes after 15 years.`,
    });
  }
  if (bike.accident === 'major') {
    reasons.push({ code: 'major_accident', message: 'A major accident can hide frame damage. Inspect it in person.' });
  }
  if (bike.condition.engine === 'poor') {
    reasons.push({ code: 'poor_engine', message: 'Engine repair costs vary widely. Get a workshop estimate first.' });
  }
  if (buyingPrice < CHECKS.minBuyToSellRatio * sellingPrice) {
    reasons.push({
      code: 'thin_deal',
      message: 'Costs and profit take up most of the selling price, so the deal may not be worth it.',
    });
  }
  return reasons;
}
