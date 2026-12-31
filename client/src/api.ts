import type { Catalog, Estimate, EstimateRequest } from './types';

const BASE_URL = `${import.meta.env.VITE_API_URL ?? 'http://localhost:4000'}/api/v1`;

export class ApiError extends Error {
  constructor(
    message: string,
    /** 0 when the server could not be reached. */
    readonly status: number,
    readonly fields: Record<string, string> = {},
  ) {
    super(message);
  }
}

async function call<T>(path: string, options: { token?: string; body?: unknown } = {}): Promise<T> {
  let response: Response;
  try {
    response = await fetch(BASE_URL + path, {
      method: options.body ? 'POST' : 'GET',
      headers: {
        ...(options.body ? { 'Content-Type': 'application/json' } : {}),
        ...(options.token ? { Authorization: `Bearer ${options.token}` } : {}),
      },
      body: options.body ? JSON.stringify(options.body) : undefined,
    });
  } catch {
    throw new ApiError("Can't reach the server. Check your connection and try again.", 0);
  }

  const data = await response.json().catch(() => undefined);
  if (!response.ok || data === undefined) {
    throw new ApiError(
      data?.error?.message ?? 'The server sent an unexpected reply. Try again in a minute.',
      response.status,
      data?.error?.fields,
    );
  }
  return data as T;
}

export const checkHealth = () => call<{ status: string }>('/health');
export const logIn = (email: string, password: string) =>
  call<{ token: string }>('/auth/login', { body: { email, password } });
export const getCatalog = (token: string) => call<Catalog>('/catalog', { token });
export const getEstimate = (token: string, bike: EstimateRequest) =>
  call<Estimate>('/estimates', { token, body: bike });
