import { test, expect } from '@playwright/test';
import { ApiClient } from '../src/api-client';
import { createApiContext } from '../src/api-context';

interface RecipientResponse {
  data: {
    id: string;
    displayName: string;
    category: string;
    active: boolean;
  } | null;
  message: string;
}

interface ErrorResponse {
  error: { code: string; message: string };
}

test('CT01 - retrieves an existing recipient', async () => {
  const context = await createApiContext();
  const api = new ApiClient(context);
  try {
    const response = await api.get('/api/v1/recipients/recipient-demo-001');
    expect(response.status()).toBe(200);
    const body = (await response.json()) as RecipientResponse;
    expect(body.data).toMatchObject({
      id: 'recipient-demo-001',
      displayName: 'Morgan Example',
      category: 'organization',
      active: true,
    });
  } finally {
    await context.dispose();
  }
});

test('CT02 - returns an empty result when the recipient does not exist', async () => {
  const context = await createApiContext();
  const api = new ApiClient(context);
  try {
    const response = await api.get('/api/v1/recipients/recipient-not-found');
    expect(response.status()).toBe(200);
    const body = (await response.json()) as RecipientResponse;
    expect(body.data).toBeNull();
    expect(body.message).toBe('No recipient found.');
  } finally {
    await context.dispose();
  }
});

test('CT03 - rejects a request without authentication', async () => {
  const context = await createApiContext({ token: null });
  const api = new ApiClient(context);
  try {
    const response = await api.get('/api/v1/recipients/recipient-demo-001');
    expect(response.status()).toBe(401);
    const body = (await response.json()) as ErrorResponse;
    expect(body.error.code).toBe('AUTHENTICATION_REQUIRED');
  } finally {
    await context.dispose();
  }
});