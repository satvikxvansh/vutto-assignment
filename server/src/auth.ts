import { createHash, timingSafeEqual } from 'node:crypto';
import type { RequestHandler } from 'express';
import jwt from 'jsonwebtoken';
import { ApiError } from './errors.js';

const TOKEN_LIFETIME = '8h';

export function createToken(email: string, secret: string): string {
  return jwt.sign({ sub: email }, secret, { expiresIn: TOKEN_LIFETIME });
}

export function requireLogin(secret: string): RequestHandler {
  return (req, _res, next) => {
    const token = req.headers.authorization?.match(/^Bearer (.+)$/)?.[1];
    try {
      jwt.verify(token ?? '', secret, { algorithms: ['HS256'] });
    } catch {
      throw new ApiError(401, 'UNAUTHORIZED', 'Please log in again.');
    }
    next();
  };
}

/** Compares in constant time, so response times don't give away how much of a password was right. */
export function isSame(a: string, b: string): boolean {
  const hash = (text: string) => createHash('sha256').update(text).digest();
  return timingSafeEqual(hash(a), hash(b));
}
