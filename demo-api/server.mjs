import http from 'node:http';
import { randomUUID } from 'node:crypto';

const port = Number(process.env.PORT ?? 4100);
const expectedToken = process.env.DEMO_API_TOKEN ?? 'demo-token';
const documents = new Map();

const recipients = new Map([
  ['recipient-demo-001', {
    id: 'recipient-demo-001',
    displayName: 'Morgan Example',
    category: 'organization',
    active: true,
  }],
]);

function sendJson(response, statusCode, payload) {
  response.writeHead(statusCode, {
    'content-type': 'application/json; charset=utf-8',
    'cache-control': 'no-store',
  });
  response.end(JSON.stringify(payload));
}

async function readJson(request) {
  const chunks = [];
  let size = 0;
  for await (const chunk of request) {
    size += chunk.length;
    if (size > 1_000_000) throw new Error('BODY_TOO_LARGE');
    chunks.push(chunk);
  }
  try {
    return JSON.parse(Buffer.concat(chunks).toString('utf8'));
  } catch {
    throw new Error('INVALID_JSON');
  }
}

function isDateOnly(value) {
  if (typeof value !== 'string' || !/^\d{4}-\d{2}-\d{2}$/.test(value)) return false;
  const parsed = new Date(`${value}T00:00:00.000Z`);
  return !Number.isNaN(parsed.getTime()) && parsed.toISOString().slice(0, 10) === value;
}

function todayDateOnly() {
  return new Date().toISOString().slice(0, 10);
}

function unauthorized(response) {
  sendJson(response, 401, {
    error: { code: 'AUTHENTICATION_REQUIRED', message: 'A valid demo token is required.' },
  });
}

function validateDocument(payload) {
  if (!payload || typeof payload !== 'object' || Array.isArray(payload)) {
    return { status: 400, code: 'INVALID_BODY', field: 'body', message: 'Request body must be a JSON object.' };
  }
  if (!payload.recipient) {
    return { status: 400, code: 'RECIPIENT_REQUIRED', field: 'recipient', message: 'Recipient is required.' };
  }
  if (typeof payload.requestId !== 'string' || payload.requestId.length < 8) {
    return { status: 400, code: 'REQUEST_ID_REQUIRED', field: 'requestId', message: 'A request identifier is required.' };
  }
  if (!Number.isInteger(payload.amountCents) || payload.amountCents <= 0) {
    return { status: 422, code: 'AMOUNT_MUST_BE_POSITIVE', field: 'amountCents', message: 'Amount must be a positive integer number of cents.' };
  }
  if (payload.amountCents > 9_999_999_999) {
    return { status: 422, code: 'AMOUNT_LIMIT_EXCEEDED', field: 'amountCents', message: 'Amount exceeds the demo API limit.' };
  }
  if (!isDateOnly(payload.issuedAt) || !isDateOnly(payload.dueAt)) {
    return { status: 400, code: 'INVALID_DATE', field: 'date', message: 'Dates must use a real YYYY-MM-DD calendar date.' };
  }
  if (payload.dueAt < todayDateOnly()) {
    return { status: 422, code: 'DUE_DATE_IN_PAST', field: 'dueAt', message: 'Due date cannot be in the past.' };
  }
  if (payload.dueAt < payload.issuedAt) {
    return { status: 422, code: 'DUE_BEFORE_ISSUED', field: 'dueAt', message: 'Due date cannot precede issue date.' };
  }
  if (!payload.delivery || typeof payload.delivery.allowAfterDueDate !== 'boolean' || !isDateOnly(payload.delivery.deadlineDate)) {
    return { status: 400, code: 'INVALID_DELIVERY_OPTIONS', field: 'delivery', message: 'Delivery options are invalid.' };
  }
  if (payload.delivery.allowAfterDueDate && payload.delivery.deadlineDate < payload.dueAt) {
    return { status: 422, code: 'DEADLINE_BEFORE_DUE_DATE', field: 'delivery.deadlineDate', message: 'Deadline cannot precede due date.' };
  }
  if (!payload.delivery.allowAfterDueDate && payload.delivery.deadlineDate !== payload.dueAt) {
    return { status: 422, code: 'LATE_DELIVERY_DISABLED', field: 'delivery.deadlineDate', message: 'Deadline must match due date when late delivery is disabled.' };
  }
  return null;
}

const server = http.createServer(async (request, response) => {
  const url = new URL(request.url ?? '/', `http://127.0.0.1:${port}`);
  const method = request.method ?? 'GET';

  if (method === 'GET' && url.pathname === '/health') {
    return sendJson(response, 200, { status: 'ok', service: 'local-demo-api' });
  }

  if (request.headers.authorization !== `Bearer ${expectedToken}`) {
    return unauthorized(response);
  }

  const recipientMatch = url.pathname.match(/^\/api\/v1\/recipients\/([^/]+)$/);
  if (method === 'GET' && recipientMatch) {
    const recipient = recipients.get(decodeURIComponent(recipientMatch[1])) ?? null;
    return sendJson(response, 200, {
      data: recipient,
      message: recipient ? 'Recipient found.' : 'No recipient found.',
    });
  }

  if (method === 'POST' && url.pathname === '/api/v1/documents') {
    let payload;
    try {
      payload = await readJson(request);
    } catch (error) {
      const code = error instanceof Error ? error.message : 'INVALID_JSON';
      return sendJson(response, code === 'BODY_TOO_LARGE' ? 413 : 400, {
        error: { code, message: 'Unable to read request JSON.' },
      });
    }

    const validationError = validateDocument(payload);
    if (validationError) {
      return sendJson(response, validationError.status, { error: validationError });
    }

    const id = randomUUID();
    documents.set(id, { id, status: 'queued', polls: 0, requestId: payload.requestId });
    return sendJson(response, 202, { data: { id, status: 'queued' }, message: 'Document accepted for processing.' });
  }

  const documentMatch = url.pathname.match(/^\/api\/v1\/documents\/([^/]+)$/);
  if (method === 'GET' && documentMatch) {
    const document = documents.get(decodeURIComponent(documentMatch[1]));
    if (!document) {
      return sendJson(response, 404, { error: { code: 'DOCUMENT_NOT_FOUND', message: 'Document not found.' } });
    }
    document.polls += 1;
    if (document.polls >= 2) document.status = 'processed';
    return sendJson(response, 200, {
      data: { id: document.id, status: document.status, requestId: document.requestId },
    });
  }

  return sendJson(response, 404, { error: { code: 'ROUTE_NOT_FOUND', message: 'Route not found.' } });
});

server.listen(port, '127.0.0.1', () => {
  process.stdout.write(`Demo API listening on http://127.0.0.1:${port}\n`);
});

for (const signal of ['SIGINT', 'SIGTERM']) {
  process.on(signal, () => server.close(() => process.exit(0)));
}
