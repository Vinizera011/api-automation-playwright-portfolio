import { test, expect } from '@playwright/test';
import { ApiClient } from '../src/api-client';
import { createApiContext } from '../src/api-context';
import { addDaysUTC, formatDateUTC, todayUTC } from '../src/date-utils';
import { buildDocumentPayload } from '../src/document-payload';

interface ApiError {
  error: { code: string; message: string; field?: string };
}

interface CreatedDocument {
  data: { id: string; status: string };
  message: string;
}

async function withApi<T>(run: (api: ApiClient) => Promise<T>): Promise<T> {
  const context = await createApiContext();
  try {
    return await run(new ApiClient(context));
  } finally {
    await context.dispose();
  }
}

async function expectApiError(
  api: ApiClient,
  payload: unknown,
  status: number,
  code: string,
): Promise<void> {
  const response = await api.post('/api/v1/documents', payload);
  expect(response.status()).toBe(status);
  const body = (await response.json()) as ApiError;
  expect(body.error.code).toBe(code);
}

test('CT04 - submits a document and polls until processing is complete', async () => {
  await withApi(async (api) => {
    const createResponse = await api.post('/api/v1/documents', buildDocumentPayload());
    expect(createResponse.status()).toBe(202);
    const created = (await createResponse.json()) as CreatedDocument;
    expect(created.data.id).toBeTruthy();
    expect(created.data.status).toBe('queued');

    const deadline = Date.now() + 5_000;
    let status = created.data.status;
    let attempts = 0;
    const pollingIntervals = [100, 200, 300];

    while (Date.now() < deadline && status !== 'processed') {
      attempts += 1;
      const query = await api.get(`/api/v1/documents/${encodeURIComponent(created.data.id)}`);
      expect(query.status()).toBe(200);
      const body = (await query.json()) as { data: { status: string } };
      status = body.data.status;
      if (status !== 'processed') {
        const delay = pollingIntervals[Math.min(attempts - 1, pollingIntervals.length - 1)];
        await new Promise((resolve) => setTimeout(resolve, delay));
      }
    }

    expect(status).toBe('processed');
    expect(attempts).toBeGreaterThan(0);
  });
});

test('CT05 - rejects document creation without authentication', async () => {
  const context = await createApiContext({ token: null });
  const api = new ApiClient(context);
  try {
    const response = await api.post('/api/v1/documents', buildDocumentPayload());
    expect(response.status()).toBe(401);
    const body = (await response.json()) as ApiError;
    expect(body.error.code).toBe('AUTHENTICATION_REQUIRED');
  } finally {
    await context.dispose();
  }
});

test('CT06 - rejects a payload without the recipient field', async () => {
  await withApi((api) => expectApiError(
    api,
    buildDocumentPayload({ includeRecipient: false }),
    400,
    'RECIPIENT_REQUIRED',
  ));
});

test('CT07 - rejects an amount equal to zero', async () => {
  await withApi((api) => expectApiError(
    api,
    buildDocumentPayload({ amountCents: 0 }),
    422,
    'AMOUNT_MUST_BE_POSITIVE',
  ));
});

test('CT08 - rejects a negative amount', async () => {
  await withApi((api) => expectApiError(
    api,
    buildDocumentPayload({ amountCents: -1 }),
    422,
    'AMOUNT_MUST_BE_POSITIVE',
  ));
});

test('CT09 - rejects an amount above the demo API limit', async () => {
  await withApi((api) => expectApiError(
    api,
    buildDocumentPayload({ amountCents: 10_000_000_000 }),
    422,
    'AMOUNT_LIMIT_EXCEEDED',
  ));
});

test('CT10 - rejects a due date in the past', async () => {
  const yesterday = formatDateUTC(addDaysUTC(todayUTC(), -1));
  await withApi((api) => expectApiError(
    api,
    { ...buildDocumentPayload(), dueAt: yesterday },
    422,
    'DUE_DATE_IN_PAST',
  ));
});

test('CT11 - rejects an impossible calendar date', async () => {
  await withApi((api) => expectApiError(
    api,
    { ...buildDocumentPayload(), dueAt: '2026-02-30' },
    400,
    'INVALID_DATE',
  ));
});

test('CT12 - rejects a delivery deadline before the due date', async () => {
  await withApi((api) => expectApiError(
    api,
    buildDocumentPayload({ dueOffsetDays: 12, deadlineOffsetDays: 7, allowAfterDueDate: true }),
    422,
    'DEADLINE_BEFORE_DUE_DATE',
  ));
});

test('CT13 - accepts a deadline equal to the due date when late delivery is enabled', async () => {
  await withApi(async (api) => {
    const response = await api.post('/api/v1/documents', buildDocumentPayload({
      dueOffsetDays: 12, deadlineOffsetDays: 12, allowAfterDueDate: true,
    }));
    expect(response.status()).toBe(202);
  });
});

test('CT14 - rejects a deadline before the due date when late delivery is disabled', async () => {
  await withApi((api) => expectApiError(
    api,
    buildDocumentPayload({ dueOffsetDays: 12, deadlineOffsetDays: 10, allowAfterDueDate: false }),
    422,
    'LATE_DELIVERY_DISABLED',
  ));
});

test('CT15 - accepts a deadline equal to the due date when late delivery is disabled', async () => {
  await withApi(async (api) => {
    const response = await api.post('/api/v1/documents', buildDocumentPayload({
      dueOffsetDays: 12, deadlineOffsetDays: 12, allowAfterDueDate: false,
    }));
    expect(response.status()).toBe(202);
  });
});

test('CT16 - accepts a deadline after the due date when late delivery is enabled', async () => {
  await withApi(async (api) => {
    const response = await api.post('/api/v1/documents', buildDocumentPayload({
      dueOffsetDays: 12, deadlineOffsetDays: 14, allowAfterDueDate: true,
    }));
    expect(response.status()).toBe(202);
  });
});

test('CT17 - rejects a deadline after the due date when late delivery is disabled', async () => {
  await withApi((api) => expectApiError(
    api,
    buildDocumentPayload({ dueOffsetDays: 12, deadlineOffsetDays: 14, allowAfterDueDate: false }),
    422,
    'LATE_DELIVERY_DISABLED',
  ));
});
