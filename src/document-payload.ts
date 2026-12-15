import { randomUUID } from 'node:crypto';
import { addDaysUTC, formatDateUTC, todayUTC } from './date-utils';

export interface DocumentPayloadOptions {
  issuedOffsetDays?: number;
  dueOffsetDays?: number;
  deadlineOffsetDays?: number;
  amountCents?: number;
  includeRecipient?: boolean;
  allowAfterDueDate?: boolean;
}

/** Builds a synthetic payload for the local demo API. No customer data is used. */
export function buildDocumentPayload(options: DocumentPayloadOptions = {}) {
  const today = todayUTC();
  const issuedAt = formatDateUTC(addDaysUTC(today, options.issuedOffsetDays ?? 0));
  const dueAt = formatDateUTC(addDaysUTC(today, options.dueOffsetDays ?? 12));
  const deadlineDate = formatDateUTC(
    addDaysUTC(today, options.deadlineOffsetDays ?? options.dueOffsetDays ?? 12),
  );

  const payload: Record<string, unknown> = {
    requestId: randomUUID(),
    issuedAt,
    dueAt,
    amountCents: options.amountCents ?? 5_000,
    delivery: {
      allowAfterDueDate: options.allowAfterDueDate ?? true,
      deadlineDate,
    },
  };

  if (options.includeRecipient !== false) {
    payload.recipient = {
      displayName: 'Taylor Example',
      contactEmail: 'taylor@example.invalid',
      category: 'organization',
    };
  }

  return payload;
}
