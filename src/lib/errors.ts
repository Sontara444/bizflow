/**
 * Domain-level operational error carrying an HTTP status code for API route handlers.
 */
export class ServiceError extends Error {
  readonly statusCode: number;

  constructor(message: string, statusCode = 400) {
    super(message);
    this.name = "ServiceError";
    this.statusCode = statusCode;
  }
}
