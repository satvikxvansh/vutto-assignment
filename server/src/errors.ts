import type { ErrorRequestHandler, RequestHandler } from 'express';
import { ZodError } from 'zod';

/** Every error response has this shape. */
interface ErrorBody {
  error: { code: string; message: string; fields?: Record<string, string> };
}

const INVALID_BODY = { code: 'INVALID_JSON', message: 'The request body must be a JSON object.' };

export class ApiError extends Error {
  constructor(
    readonly status: number,
    readonly code: string,
    message: string,
  ) {
    super(message);
  }
}

export const notFound: RequestHandler = () => {
  throw new ApiError(404, 'NOT_FOUND', 'This endpoint does not exist.');
};

export const handleErrors: ErrorRequestHandler = (error, _req, res, _next) => {
  const send = (status: number, body: ErrorBody['error']) => res.status(status).json({ error: body });

  if (error instanceof ZodError && error.issues[0]?.path.length === 0) {
    // The body is valid JSON but not an object, such as a list.
    send(400, INVALID_BODY);
  } else if (error instanceof ZodError) {
    const fields: Record<string, string> = {};
    for (const issue of error.issues) {
      fields[issue.path.join('.')] ??= issue.message;
    }
    send(400, { code: 'VALIDATION_FAILED', message: 'Some details need fixing.', fields });
  } else if (error instanceof ApiError) {
    send(error.status, { code: error.code, message: error.message });
  } else if (error.type === 'entity.parse.failed') {
    send(400, INVALID_BODY);
  } else if (error.type === 'entity.too.large') {
    send(413, { code: 'TOO_LARGE', message: 'The request is too large.' });
  } else {
    console.error(error);
    send(500, { code: 'SERVER_ERROR', message: 'Something went wrong. Please try again.' });
  }
};
