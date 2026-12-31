import { z } from 'zod';
import { findVariant } from './catalog.js';

export const EARLIEST_YEAR = 2005;
export const MAX_KM = 200_000;

export const loginSchema = z.object({
  email: z.string({ error: 'Enter your email.' }).trim().min(1, 'Enter your email.'),
  password: z.string({ error: 'Enter your password.' }).min(1, 'Enter your password.'),
});

const rating = z.enum(['good', 'fair', 'poor'], { error: 'Choose good, fair or poor.' });

/** Built per request, because the latest allowed year changes over time. */
export function createEstimateSchema(currentYear: number) {
  const yearMessage = `Enter a year from ${EARLIEST_YEAR} to ${currentYear}.`;
  const kmMessage = `Enter a whole number from 0 to ${MAX_KM.toLocaleString('en-IN')}.`;
  const ownersMessage = 'Choose 1 to 4 owners, where 4 means 4 or more.';

  return z
    .object({
      variantId: z
        .string({ error: 'Choose a bike.' })
        .refine((id) => findVariant(id) !== undefined, 'This bike is not in the catalog.'),
      registrationYear: z.int({ error: yearMessage }).min(EARLIEST_YEAR, yearMessage).max(currentYear, yearMessage),
      kmDriven: z.int({ error: kmMessage }).min(0, kmMessage).max(MAX_KM, kmMessage),
      owners: z.int({ error: ownersMessage }).min(1, ownersMessage).max(4, ownersMessage),
      registeredIn: z.enum(['delhi_ncr', 'other_state'], { error: 'Choose where the bike is registered.' }),
      accident: z.enum(['none', 'minor', 'major'], { error: 'Choose none, minor or major.' }),
      serviceHistory: z.enum(['full', 'partial', 'none'], { error: 'Choose full, partial or none.' }),
      insuranceValid: z.boolean({ error: 'Choose whether the insurance is valid.' }),
      condition: z.object(
        { engine: rating, tyres: rating, brakes: rating, body: rating },
        { error: 'Rate the engine, tyres, brakes and body.' },
      ),
    })
    .superRefine((bike, ctx) => {
      const model = findVariant(bike.variantId)?.model;
      if (model?.launchYear && bike.registrationYear < model.launchYear) {
        ctx.addIssue({
          code: 'custom',
          path: ['registrationYear'],
          message: `The ${model.name} was launched in ${model.launchYear}, so it can't have been registered earlier.`,
        });
      }
    });
}
