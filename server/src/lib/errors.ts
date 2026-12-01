export class HttpError extends Error {
  constructor(
    public status: number,
    public code: string,
    message?: string,
    public details?: unknown,
  ) {
    super(message ?? code);
  }
}
export const badRequest = (code: string, msg?: string, details?: unknown) => new HttpError(400, code, msg, details);
export const unauthorized = (code = "UNAUTHORIZED") => new HttpError(401, code);
export const forbidden = (code = "FORBIDDEN", msg?: string) => new HttpError(403, code, msg);
export const notFound = (code = "NOT_FOUND") => new HttpError(404, code);
export const paymentRequired = (code: string, msg?: string) => new HttpError(402, code, msg);
export const unavailable = (code: string, msg?: string) => new HttpError(503, code, msg);
