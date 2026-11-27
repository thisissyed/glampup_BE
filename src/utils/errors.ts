export abstract class AppError extends Error {
  abstract readonly statusCode: number;
  abstract readonly errorCode: string;
  readonly details?: unknown[];

  constructor(message: string, details?: unknown[]) {
    super(message);
    this.name = this.constructor.name;
    this.details = details;
    Error.captureStackTrace(this, this.constructor);
  }
}

export class ValidationError extends AppError {
  readonly statusCode = 400;
  readonly errorCode = "VALIDATION_ERROR";
}

export class UnauthenticatedError extends AppError {
  readonly statusCode = 401;
  readonly errorCode = "UNAUTHENTICATED";
  constructor(message = "Authentication required or session expired.") {
    super(message);
  }
}

export class ForbiddenError extends AppError {
  readonly statusCode = 403;
  readonly errorCode = "FORBIDDEN";
  constructor(message = "You do not have permission to perform this action.") {
    super(message);
  }
}

export class NotFoundError extends AppError {
  readonly statusCode = 404;
  readonly errorCode = "NOT_FOUND";
  constructor(message = "The requested resource was not found.") {
    super(message);
  }
}

export class ConflictError extends AppError {
  readonly statusCode = 409;
  readonly errorCode = "CONFLICT";
}

export class SlotConflictError extends AppError {
  readonly statusCode = 409;
  readonly errorCode = "SLOT_CONFLICT";
  constructor(message = "The selected time is no longer available.") {
    super(message);
  }
}

export class InvalidStateTransitionError extends AppError {
  readonly statusCode = 409;
  readonly errorCode = "INVALID_STATE_TRANSITION";
  constructor(message = "Operation is not valid for the current status.") {
    super(message);
  }
}

export class QuoteExpiredError extends AppError {
  readonly statusCode = 409;
  readonly errorCode = "QUOTE_EXPIRED";
  constructor(message = "The quotation payment deadline has passed.") {
    super(message);
  }
}

export class RateLimitedError extends AppError {
  readonly statusCode = 429;
  readonly errorCode = "RATE_LIMITED";
  constructor(message = "Too many requests. Please try again later.") {
    super(message);
  }
}

export class DependencyUnavailableError extends AppError {
  readonly statusCode = 503;
  readonly errorCode = "DEPENDENCY_UNAVAILABLE";
  constructor(message = "A required service or database is currently unavailable.") {
    super(message);
  }
}
