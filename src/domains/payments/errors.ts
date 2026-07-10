export class PaymentUnauthenticatedError extends Error {
  constructor(message = "Unauthenticated") {
    super(message)
    this.name = "PaymentUnauthenticatedError"
  }
}

export class PaymentForbiddenError extends Error {
  constructor(message = "Forbidden") {
    super(message)
    this.name = "PaymentForbiddenError"
  }
}

export class PaymentNotFoundError extends Error {
  constructor(message = "Not found") {
    super(message)
    this.name = "PaymentNotFoundError"
  }
}

export class PaymentValidationError extends Error {
  constructor(message = "Invalid input") {
    super(message)
    this.name = "PaymentValidationError"
  }
}

export class PaymentConflictError extends Error {
  constructor(message = "Conflict") {
    super(message)
    this.name = "PaymentConflictError"
  }
}

interface MaybeDbError {
  code?: string
  message?: string
}

function isDbError(value: unknown): value is MaybeDbError {
  return typeof value === "object" && value !== null
}

const FORBIDDEN_PG_CODES = new Set<string>(["42501"])

const NOT_FOUND_PG_CODES = new Set<string>(["P0002", "PGRST116"])

const UNAUTHENTICATED_MESSAGE_TOKENS = [
  "unauthenticated",
  "auth session missing",
  "not authenticated",
  "jwt expired",
  "invalid jwt",
  "missing authorization",
]

export function normalizePaymentError(error: unknown): Error {
  if (error instanceof PaymentUnauthenticatedError) return error
  if (error instanceof PaymentForbiddenError) return error
  if (error instanceof PaymentNotFoundError) return error
  if (error instanceof PaymentValidationError) return error
  if (error instanceof PaymentConflictError) return error

  if (isDbError(error) && typeof error.code === "string") {
    const code = error.code
    if (code === "PGRST302") {
      return new PaymentUnauthenticatedError(error.message ?? "Unauthenticated")
    }
    if (FORBIDDEN_PG_CODES.has(code) && code !== "PGRST301") {
      return new PaymentForbiddenError(error.message ?? "Forbidden")
    }
    if (code === "PGRST301" && typeof error.message === "string") {
      const lower = error.message.toLowerCase()
      if (lower.includes("jwt") || lower.includes("authorization")) {
        return new PaymentUnauthenticatedError(error.message)
      }
      return new PaymentForbiddenError(error.message)
    }
    if (NOT_FOUND_PG_CODES.has(code)) {
      return new PaymentNotFoundError(error.message ?? "Not found")
    }
  }

  if (error instanceof Error) {
    const lower = error.message.toLowerCase()
    if (UNAUTHENTICATED_MESSAGE_TOKENS.some((t) => lower.includes(t))) {
      return new PaymentUnauthenticatedError(error.message)
    }
    if (lower.includes("invalid input") || lower.includes("invalid uuid")) {
      return new PaymentValidationError(error.message)
    }
    if (lower.includes("not found") || lower.includes("no data found")) {
      return new PaymentNotFoundError(error.message)
    }
    return new Error(error.message)
  }

  return new Error("Unknown error")
}
