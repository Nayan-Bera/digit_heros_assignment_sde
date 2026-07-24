export class AppError extends Error {
  public readonly statusCode: number;
  public readonly code: string;

  constructor(message: string, statusCode = 500, code = "INTERNAL_SERVER_ERROR") {
    super(message);
    this.name = this.constructor.name;
    this.statusCode = statusCode;
    this.code = code;
    Object.setPrototypeOf(this, new.target.prototype);
  }
}

export class InvalidUrlError extends AppError {
  constructor(message = "Please provide a valid HTTP or HTTPS URL.") {
    super(message, 400, "INVALID_URL");
  }
}

export class TimeoutError extends AppError {
  constructor(message = "Website did not respond within timeout.") {
    super(message, 504, "TIMEOUT");
  }
}

export class RateLimitExceededError extends AppError {
  constructor(message = "Too many requests.") {
    super(message, 429, "RATE_LIMIT_EXCEEDED");
  }
}

export class AuditFetchError extends AppError {
  constructor(message = "Failed to fetch and audit webpage.", statusCode = 502) {
    super(message, statusCode, "AUDIT_FAILED");
  }
}
