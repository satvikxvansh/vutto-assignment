import cors from 'cors';
import express, { Router } from 'express';
import { createToken, isSame, requireLogin } from './auth.js';
import { catalog, findVariant } from './catalog.js';
import { ApiError, handleErrors, notFound } from './errors.js';
import { estimatePrice } from './pricing/engine.js';
import { createEstimateSchema, EARLIEST_YEAR, loginSchema, MAX_KM } from './schema.js';

export interface AppConfig {
  jwtSecret: string;
  demoEmail: string;
  demoPassword: string;
  clientOrigin: string;
}

export function createApp(config: AppConfig, getYear: () => number = getYearInIndia) {
  const app = express();
  app.disable('x-powered-by');
  app.use(cors({ origin: config.clientOrigin }));
  app.use(express.json({ limit: '10kb' }));

  const api = Router();
  const loggedIn = requireLogin(config.jwtSecret);

  api.get('/health', (_req, res) => {
    res.json({ status: 'ok' });
  });

  api.post('/auth/login', (req, res) => {
    const { email, password } = loginSchema.parse(req.body ?? {});
    const emailMatches = isSame(email.toLowerCase(), config.demoEmail.toLowerCase());
    const passwordMatches = isSame(password, config.demoPassword);
    if (!emailMatches || !passwordMatches) {
      throw new ApiError(401, 'INVALID_LOGIN', 'Email or password is incorrect.');
    }
    res.json({ token: createToken(config.demoEmail, config.jwtSecret) });
  });

  api.get('/catalog', loggedIn, (_req, res) => {
    res.json({
      ...catalog,
      limits: { earliestYear: EARLIEST_YEAR, currentYear: getYear(), maxKm: MAX_KM },
    });
  });

  api.post('/estimates', loggedIn, (req, res) => {
    const year = getYear();
    const { variantId, ...bike } = createEstimateSchema(year).parse(req.body ?? {});
    const entry = findVariant(variantId)!; // The schema has already checked that it exists.

    res.json({
      bike: {
        make: entry.make.name,
        model: entry.model.name,
        variant: entry.variant.name,
        registrationYear: bike.registrationYear,
        kmDriven: bike.kmDriven,
      },
      ...estimatePrice(entry, bike, year),
    });
  });

  app.use('/api/v1', api);
  app.use(notFound);
  app.use(handleErrors);
  return app;
}

/** Servers usually run on UTC, which is still in the old year for the first 5.5 hours of 1 January in India. */
export function getYearInIndia(now = new Date()): number {
  return Number(new Intl.DateTimeFormat('en', { timeZone: 'Asia/Kolkata', year: 'numeric' }).format(now));
}
