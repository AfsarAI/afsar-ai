export interface ProviderErrorOptions {
  provider: string;
  message: string;
  statusCode?: number;
  retryable?: boolean;
  triggersCooldown?: boolean;
  cause?: unknown;
}

export function sanitizeProviderErrorMessage(raw: string): string {
  return raw
    .replace(/Bearer\s+[A-Za-z0-9._-]+/gi, 'Bearer [REDACTED]')
    .replace(/([?&]key=)[^&\s]+/gi, '$1[REDACTED]')
    .slice(0, 300);
}

export function isFailoverStatusCode(statusCode?: number): boolean {
  if (!statusCode) return true;
  return (
    statusCode === 401 ||
    statusCode === 402 ||
    statusCode === 403 ||
    statusCode === 404 ||
    statusCode === 408 ||
    statusCode === 429 ||
    (statusCode >= 500 && statusCode <= 599)
  );
}

export function isCooldownStatusCode(statusCode?: number): boolean {
  if (!statusCode) return true;
  return (
    statusCode === 401 ||
    statusCode === 402 ||
    statusCode === 403 ||
    statusCode === 429 ||
    statusCode === 408 ||
    (statusCode >= 500 && statusCode <= 599)
  );
}

export class ProviderError extends Error {
  public readonly provider: string;
  public readonly statusCode?: number;
  public readonly retryable: boolean;
  public readonly triggersCooldown: boolean;

  constructor(opts: ProviderErrorOptions) {
    super(sanitizeProviderErrorMessage(opts.message));
    this.name = 'ProviderError';
    this.provider = opts.provider;
    this.statusCode = opts.statusCode;
    this.retryable = opts.retryable ?? isFailoverStatusCode(opts.statusCode);
    this.triggersCooldown = opts.triggersCooldown ?? isCooldownStatusCode(opts.statusCode);
    if (opts.cause !== undefined) {
      this.cause = opts.cause;
    }
  }
}

export function normalizeToProviderError(provider: string, err: unknown): ProviderError {
  if (err instanceof ProviderError) return err;
  if (err instanceof Error) {
    const isAbort = err.name === 'AbortError' || err.name === 'TimeoutError';
    return new ProviderError({
      provider,
      statusCode: isAbort ? 408 : undefined,
      message: isAbort
        ? `${provider} request timed out`
        : `${provider} network/stream error: ${err.message}`,
      retryable: true,
      triggersCooldown: true,
      cause: err,
    });
  }
  return new ProviderError({
    provider,
    message: `${provider} unknown error: ${String(err)}`,
    retryable: true,
    triggersCooldown: true,
  });
}
