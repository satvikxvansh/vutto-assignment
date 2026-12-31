import type { EstimateRequest } from './types';

interface Example {
  label: string;
  makeId: string;
  modelId: string;
  bike: EstimateRequest;
}

/** One bike for each kind of result, so a first-time visitor can see all three without filling in the form. */
export const EXAMPLES: Example[] = [
  {
    label: 'Normal quote',
    makeId: 'hero',
    modelId: 'hero-splendor-plus',
    bike: {
      variantId: 'hero-splendor-plus-standard',
      registrationYear: 2023,
      kmDriven: 20_885,
      owners: 1,
      registeredIn: 'delhi_ncr',
      accident: 'none',
      serviceHistory: 'partial',
      insuranceValid: true,
      condition: { engine: 'good', tyres: 'good', brakes: 'good', body: 'good' },
    },
  },
  {
    label: 'Doubtful km',
    makeId: 'honda',
    modelId: 'honda-activa',
    bike: {
      variantId: 'honda-activa-std',
      registrationYear: 2019,
      kmDriven: 4_000,
      owners: 2,
      registeredIn: 'delhi_ncr',
      accident: 'none',
      serviceHistory: 'none',
      insuranceValid: false,
      condition: { engine: 'good', tyres: 'poor', brakes: 'fair', body: 'fair' },
    },
  },
  {
    label: 'Manual review',
    makeId: 'bajaj',
    modelId: 'bajaj-pulsar-150',
    bike: {
      variantId: 'bajaj-pulsar-150-single-disc',
      registrationYear: 2014,
      kmDriven: 62_000,
      owners: 2,
      registeredIn: 'delhi_ncr',
      accident: 'major',
      serviceHistory: 'none',
      insuranceValid: true,
      condition: { engine: 'fair', tyres: 'good', brakes: 'good', body: 'fair' },
    },
  },
];
