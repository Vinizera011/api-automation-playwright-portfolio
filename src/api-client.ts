import type { APIRequestContext, APIResponse } from '@playwright/test';

/** Thin HTTP client that keeps request execution consistent across tests. */
export class ApiClient {
  constructor(private readonly request: APIRequestContext) {}

  get(path: string): Promise<APIResponse> {
    return this.request.get(path);
  }

  post(path: string, body: unknown): Promise<APIResponse> {
    return this.request.post(path, { data: body });
  }

  put(path: string, body: unknown): Promise<APIResponse> {
    return this.request.put(path, { data: body });
  }

  patch(path: string, body: unknown): Promise<APIResponse> {
    return this.request.patch(path, { data: body });
  }

  delete(path: string): Promise<APIResponse> {
    return this.request.delete(path);
  }
}
