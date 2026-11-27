import { describe, it, expect } from "vitest";
import {
  ValidationError,
  UnauthenticatedError,
  ForbiddenError,
  NotFoundError,
  ConflictError,
  SlotConflictError,
  InvalidStateTransitionError,
  QuoteExpiredError,
  RateLimitedError,
  DependencyUnavailableError,
} from "../../src/utils/errors.js";

describe("AppError classes", () => {
  it("should create ValidationError with 400 and code VALIDATION_ERROR", () => {
    const err = new ValidationError("Invalid input", [{ field: "email" }]);
    expect(err.statusCode).toBe(400);
    expect(err.errorCode).toBe("VALIDATION_ERROR");
    expect(err.message).toBe("Invalid input");
    expect(err.details).toEqual([{ field: "email" }]);
  });

  it("should create UnauthenticatedError with 401", () => {
    const err = new UnauthenticatedError();
    expect(err.statusCode).toBe(401);
    expect(err.errorCode).toBe("UNAUTHENTICATED");
  });

  it("should create ForbiddenError with 403", () => {
    const err = new ForbiddenError();
    expect(err.statusCode).toBe(403);
    expect(err.errorCode).toBe("FORBIDDEN");
  });

  it("should create NotFoundError with 404", () => {
    const err = new NotFoundError();
    expect(err.statusCode).toBe(404);
    expect(err.errorCode).toBe("NOT_FOUND");
  });

  it("should create SlotConflictError with 409 and code SLOT_CONFLICT", () => {
    const err = new SlotConflictError();
    expect(err.statusCode).toBe(409);
    expect(err.errorCode).toBe("SLOT_CONFLICT");
  });

  it("should create InvalidStateTransitionError with 409 and code INVALID_STATE_TRANSITION", () => {
    const err = new InvalidStateTransitionError();
    expect(err.statusCode).toBe(409);
    expect(err.errorCode).toBe("INVALID_STATE_TRANSITION");
  });

  it("should create QuoteExpiredError with 409 and code QUOTE_EXPIRED", () => {
    const err = new QuoteExpiredError();
    expect(err.statusCode).toBe(409);
    expect(err.errorCode).toBe("QUOTE_EXPIRED");
  });

  it("should create RateLimitedError with 429 and code RATE_LIMITED", () => {
    const err = new RateLimitedError();
    expect(err.statusCode).toBe(429);
    expect(err.errorCode).toBe("RATE_LIMITED");
  });

  it("should create DependencyUnavailableError with 503 and code DEPENDENCY_UNAVAILABLE", () => {
    const err = new DependencyUnavailableError();
    expect(err.statusCode).toBe(503);
    expect(err.errorCode).toBe("DEPENDENCY_UNAVAILABLE");
  });
});
