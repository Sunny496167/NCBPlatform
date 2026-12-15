import "server-only";
import { NextResponse } from "next/server";
import { ZodError } from "zod";
import { logger } from "../config/logger";

export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;
  public readonly details?: unknown;
  public readonly isOperational: boolean;

  constructor(
    message: string,
    statusCode = 500,
    code = "INTERNAL_ERROR",
    details?: unknown,
    isOperational = true
  ) {
    super(message);
    this.name = new.target.name;
    this.statusCode = statusCode;
    this.code = code;
    this.details = details;
    this.isOperational = isOperational;
  }
}

export class BadRequestError extends AppError {
  constructor(message = "Invalid request", details?: unknown) {
    super(message, 400, "BAD_REQUEST", details);
  }
}

export class UnauthorizedError extends AppError {
  constructor(message = "Authentication required") {
    super(message, 401, "UNAUTHENTICATED");
  }
}

export class ForbiddenError extends AppError {
  constructor(message = "Insufficient permissions") {
    super(message, 403, "FORBIDDEN");
  }
}

export class NotFoundError extends AppError {
  constructor(message = "Resource not found") {
    super(message, 404, "NOT_FOUND");
  }
}

export class ConflictError extends AppError {
  constructor(message = "Resource conflict", details?: unknown) {
    super(message, 409, "CONFLICT", details);
  }
}

export class DomainRuleError extends AppError {
  constructor(message: string, code = "DOMAIN_RULE_VIOLATION", details?: unknown) {
    super(message, 422, code, details);
  }
}

export class RateLimitError extends AppError {
  constructor(message = "Too many requests, please try again later") {
    super(message, 429, "RATE_LIMITED");
  }
}

const SENSITIVE_FIELDS = new Set([
  "password",
  "newPassword",
  "currentPassword",
  "tempPassword",
  "token",
  "secret",
]);

export function apiSuccess<T>(data: T, meta?: Record<string, unknown>, status = 200) {
  return NextResponse.json(meta ? { success: true, data, meta } : { success: true, data }, {
    status,
  });
}

export function handleApiError(error: unknown, requestId?: string) {
  if (error instanceof ZodError) {
    const details = error.issues.map((issue) => {
      const path = issue.path.join(".");
      const isSensitive = issue.path.some((seg) => SENSITIVE_FIELDS.has(String(seg)));
      return {
        path,
        message: issue.message,
        ...(isSensitive ? {} : { code: issue.code }),
      };
    });
    return NextResponse.json(
      {
        success: false,
        error: { code: "VALIDATION_ERROR", message: "Validation failed", details },
        requestId,
      },
      { status: 400 }
    );
  }

  if (error instanceof AppError && error.isOperational) {
    return NextResponse.json(
      {
        success: false,
        error: {
          code: error.code,
          message: error.message,
          ...(error.details !== undefined ? { details: error.details } : {}),
        },
        requestId,
      },
      { status: error.statusCode }
    );
  }

  // Mongo duplicate key
  if (
    typeof error === "object" &&
    error !== null &&
    "code" in error &&
    (error as { code?: number }).code === 11000
  ) {
    return NextResponse.json(
      {
        success: false,
        error: { code: "CONFLICT", message: "Duplicate record violates uniqueness constraint" },
        requestId,
      },
      { status: 409 }
    );
  }

  logger.error({ err: error, requestId }, "Unhandled API error");

  return NextResponse.json(
    {
      success: false,
      error: { code: "INTERNAL_ERROR", message: "An unexpected error occurred" },
      requestId,
    },
    { status: 500 }
  );
}
