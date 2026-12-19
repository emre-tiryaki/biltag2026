// An expected failure with a status code. Services throw it; the error handler
// turns it into `{ error: message }`, the body shape clients already read.
export class AppError extends Error {
  constructor(statusCode, message) {
    super(message);
    this.statusCode = statusCode;
  }
}

export const badRequest = (message) => new AppError(400, message);
export const unauthorized = (message = 'Unauthorized') => new AppError(401, message);
export const notFound = (message) => new AppError(404, message);
export const conflict = (message) => new AppError(409, message);

export function errorHandler(err, req, reply) {
  if (err instanceof AppError) return reply.code(err.statusCode).send({ error: err.message });
  // validation and unexpected errors: Fastify's default handler formats and logs them
  throw err;
}
