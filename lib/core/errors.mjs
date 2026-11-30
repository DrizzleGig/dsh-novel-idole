/**
 * Stable error codes for dsh-novel-idole.
 * Tools and the panel both return { ok, error, message, details }.
 */
export class IdoleError extends Error {
  constructor(code, message, details) {
    super(message);
    this.name = "IdoleError";
    this.code = code;
    if (details !== undefined) this.details = details;
  }
}

export function fail(code, message, details) {
  throw new IdoleError(code, message, details);
}

export function asErrorPayload(error) {
  if (error instanceof IdoleError) {
    return {
      ok: false,
      error: error.code,
      message: error.message,
      ...(error.details !== undefined ? { details: error.details } : {}),
    };
  }
  return {
    ok: false,
    error: error?.code || "idole-failed",
    message: error instanceof Error ? error.message : String(error),
  };
}

export const CODES = {
  BAD_DIR: "bad-dir",
  DIR_NOT_FOUND: "dir-not-found",
  BAD_INPUT: "bad-input",
  NOT_FOUND: "not-found",
  CONFLICT: "conflict",
  NEEDS_LOGIN: "needs-login",
  CAPTCHA: "captcha",
  RATE_LIMITED: "rate-limited",
  BLOCKED: "blocked",
  PARSE_FAILED: "parse-failed",
  LIMIT_EXCEEDED: "limit-exceeded",
  UNSAFE_URL: "unsafe-url",
  BROWSER_UNAVAILABLE: "browser-unavailable",
  NO_RESULT: "no-result",
  CANCELLED: "cancelled",
  CONTENT_BLOCKED: "content-blocked",
  CLOUD_UNAVAILABLE: "cloud-unavailable",
  PAGE_CURSOR_INVALID: "page-cursor-invalid",
  CURSOR_INVALID: "cursor-invalid",
  MIGRATION_FAILED: "migration-failed",
  IDENTITY_CONFLICT: "identity-conflict",
  BRIEF_CITATION_INVALID: "brief-citation-invalid",
  CANDIDATE_NOT_FOUND: "candidate-not-found",
  JOB_ALREADY_RUNNING: "job-already-running",
  JOB_INTERRUPTED: "job-interrupted",
};
