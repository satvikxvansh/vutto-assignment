import jwt from 'jsonwebtoken';
import request from 'supertest';
import { describe, expect, it } from 'vitest';
import { createApp, getYearInIndia } from '../src/app.js';

const config = {
  jwtSecret: 'test-secret-that-is-at-least-32-characters',
  demoEmail: 'evaluator@example.com',
  demoPassword: 'demo-password',
  clientOrigin: 'http://localhost:5173',
};
const app = createApp(config, () => 2027);

const bike = {
  variantId: 'hero-splendor-plus-standard',
  registrationYear: 2023,
  kmDriven: 20_885,
  owners: 1,
  registeredIn: 'delhi_ncr',
  accident: 'none',
  serviceHistory: 'partial',
  insuranceValid: true,
  condition: { engine: 'good', tyres: 'good', brakes: 'good', body: 'good' },
};

async function logIn() {
  const res = await request(app)
    .post('/api/v1/auth/login')
    .send({ email: config.demoEmail, password: config.demoPassword });
  return res.body.token as string;
}

async function estimate(changes: object = {}) {
  return request(app)
    .post('/api/v1/estimates')
    .set('Authorization', `Bearer ${await logIn()}`)
    .send({ ...bike, ...changes });
}

describe('public endpoints', () => {
  it('reports health', async () => {
    const res = await request(app).get('/api/v1/health');
    expect(res.status).toBe(200);
    expect(res.body).toEqual({ status: 'ok' });
  });

  it('returns JSON for unknown routes', async () => {
    const res = await request(app).get('/api/v1/nothing');
    expect(res.status).toBe(404);
    expect(res.body.error.code).toBe('NOT_FOUND');
  });
});

describe('login', () => {
  it('accepts the demo account, ignoring email case and spaces', async () => {
    const res = await request(app)
      .post('/api/v1/auth/login')
      .send({ email: ' Evaluator@Example.com ', password: config.demoPassword });
    expect(res.status).toBe(200);
    expect(res.body.token).toEqual(expect.any(String));
  });

  it('gives the same error for a wrong email or password', async () => {
    const wrong = [
      { email: 'someone@example.com', password: config.demoPassword },
      { email: config.demoEmail, password: 'wrong' },
    ];
    for (const body of wrong) {
      const res = await request(app).post('/api/v1/auth/login').send(body);
      expect(res.status).toBe(401);
      expect(res.body.error).toEqual({ code: 'INVALID_LOGIN', message: 'Email or password is incorrect.' });
    }
  });

  it.each([
    ['empty', {}],
    ['missing', undefined],
  ])('rejects a body that is %s', async (_name, body) => {
    const res = await request(app).post('/api/v1/auth/login').send(body);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
  });
});

describe('access control', () => {
  const badTokens = {
    missing: undefined,
    invalid: 'Bearer nonsense',
    'signed with another secret': `Bearer ${jwt.sign({ sub: 'x' }, 'another-secret-that-is-32-characters-long')}`,
    expired: `Bearer ${jwt.sign({ sub: 'x' }, config.jwtSecret, { expiresIn: -10 })}`,
  };

  it.each(Object.entries(badTokens))('rejects a token that is %s', async (_name, header) => {
    for (const call of [request(app).get('/api/v1/catalog'), request(app).post('/api/v1/estimates').send(bike)]) {
      const res = await (header ? call.set('Authorization', header) : call);
      expect(res.status).toBe(401);
      expect(res.body.error.code).toBe('UNAUTHORIZED');
    }
  });
});

describe('GET /catalog', () => {
  it('returns bikes and the limits the form needs', async () => {
    const res = await request(app).get('/api/v1/catalog').set('Authorization', `Bearer ${await logIn()}`);
    expect(res.status).toBe(200);
    expect(res.body.makes).toHaveLength(7);
    expect(res.body.limits).toEqual({ earliestYear: 2005, currentYear: 2027, maxKm: 200_000 });
  });
});

describe('POST /estimates', () => {
  it('prices a bike', async () => {
    const res = await estimate();
    expect(res.status).toBe(200);
    expect(res.body).toMatchObject({
      bike: { make: 'Hero', model: 'Splendor Plus', variant: 'Standard', registrationYear: 2023, kmDriven: 20_885 },
      status: 'quote',
      sellingPrice: { value: 55_000 },
      buyingPrice: { value: 44_500 },
      warnings: [],
      reviewReasons: [],
    });
  });

  it.each([
    ['an unknown variant', { variantId: 'nope' }, 'variantId'],
    ['a future year', { registrationYear: 2028 }, 'registrationYear'],
    ['a year before 2005', { registrationYear: 1999 }, 'registrationYear'],
    ['a year before the model launched', { variantId: 're-hunter-350-mid', registrationYear: 2020 }, 'registrationYear'],
    ['negative km', { kmDriven: -1 }, 'kmDriven'],
    ['part of a km', { kmDriven: 10.5 }, 'kmDriven'],
    ['too many km', { kmDriven: 200_001 }, 'kmDriven'],
    ['km as text', { kmDriven: '20000' }, 'kmDriven'],
    ['zero owners', { owners: 0 }, 'owners'],
    ['an unknown accident value', { accident: 'maybe' }, 'accident'],
    ['a missing part rating', { condition: { engine: 'good', tyres: 'good', brakes: 'good' } }, 'condition.body'],
  ])('rejects %s', async (_name, changes, field) => {
    const res = await estimate(changes);
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('VALIDATION_FAILED');
    expect(Object.keys(res.body.error.fields)).toEqual([field]);
  });

  it('reports every problem at once', async () => {
    const res = await estimate({ variantId: 'nope', registrationYear: 2030, kmDriven: -5 });
    expect(Object.keys(res.body.error.fields).sort()).toEqual(['kmDriven', 'registrationYear', 'variantId']);
  });

  it('rejects broken JSON', async () => {
    const res = await request(app)
      .post('/api/v1/estimates')
      .set('Authorization', `Bearer ${await logIn()}`)
      .set('Content-Type', 'application/json')
      .send('{ "km": ');
    expect(res.status).toBe(400);
    expect(res.body.error.code).toBe('INVALID_JSON');
  });
});

describe('a body that is not a JSON object', () => {
  it.each(['[]', 'null', '"text"'])('rejects %s', async (body) => {
    const res = await request(app)
      .post('/api/v1/estimates')
      .set('Authorization', `Bearer ${await logIn()}`)
      .set('Content-Type', 'application/json')
      .send(body);
    expect(res.status).toBe(400);
    expect(res.body.error).toEqual({ code: 'INVALID_JSON', message: 'The request body must be a JSON object.' });
  });
});

describe('CORS', () => {
  it('only allows the client site', async () => {
    const res = await request(app).get('/api/v1/health').set('Origin', 'https://other.example');
    expect(res.headers['access-control-allow-origin']).toBe(config.clientOrigin);
  });
});

describe('current year', () => {
  it('follows India time, not UTC', () => {
    expect(getYearInIndia(new Date('2026-12-31T18:29:00Z'))).toBe(2026);
    expect(getYearInIndia(new Date('2026-12-31T18:30:00Z'))).toBe(2027);
  });
});
