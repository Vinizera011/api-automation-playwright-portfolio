import { request, type APIRequestContext } from '@playwright/test';

export interface ApiContextOptions {
  /** Explicit null creates an anonymous context even when a token is configured. */
  token?: string | null;
  baseURL?: string;
  timeout?: number;
}

/**
 * Creates an isolated context for the local demo API.
 * The fallback token is synthetic and is only valid for the local demo server.
 */
export async function createApiContext(
  options: ApiContextOptions = {},
): Promise<APIRequestContext> {
  const baseURL =
    options.baseURL ??
    process.env.API_BASE_URL ??
    'http://127.0.0.1:4100';

  let parsedBaseURL: URL;

  try {
    parsedBaseURL = new URL(baseURL);
  } catch {
    throw new Error('API_BASE_URL must be a valid absolute URL.');
  }

  if (!['http:', 'https:'].includes(parsedBaseURL.protocol)) {
    throw new Error('API_BASE_URL must use HTTP or HTTPS.');
  }

  if (!['127.0.0.1', 'localhost'].includes(parsedBaseURL.hostname)) {
    throw new Error(
      'This portfolio is designed to call the local demo API only. Use localhost or 127.0.0.1.',
    );
  }

  const token = Object.prototype.hasOwnProperty.call(options, 'token')
    ? options.token
    : process.env.API_TOKEN ??
      process.env.DEMO_API_TOKEN ??
      'demo-token';

  const extraHTTPHeaders: Record<string, string> = {
    Accept: 'application/json',
  };

  if (token) {
    extraHTTPHeaders.Authorization = `Bearer ${token}`;
  }

  return request.newContext({
    baseURL: parsedBaseURL.toString().replace(/\/$/, ''),
    extraHTTPHeaders,
    timeout: options.timeout ?? 5_000,
  });
}
