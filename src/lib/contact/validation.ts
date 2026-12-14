import { z } from 'zod';

export const CONTACT_TOPICS = [
  'General Feedback',
  'Project / Collaboration',
  'Hiring / Role Opportunity',
  'Broken Link / Issue',
  'Just Saying Hi',
] as const;

export type ContactTopic = (typeof CONTACT_TOPICS)[number];

export function stripControlChars(input: string): string {
  return input.replace(/[\x00-\x08\x0B\x0C\x0E-\x1F\x7F]/g, '').trim();
}

export const ContactPayloadSchema = z.object({
  topic: z.enum(CONTACT_TOPICS, {
    errorMap: () => ({ message: 'Please select a valid contact topic.' }),
  }),
  name: z
    .string()
    .transform(stripControlChars)
    .pipe(z.string().max(100, 'Name must be 100 characters or fewer.'))
    .optional()
    .default(''),
  replyContact: z
    .string()
    .transform(stripControlChars)
    .pipe(z.string().max(160, 'Contact info must be 160 characters or fewer.'))
    .optional()
    .default(''),
  message: z
    .string()
    .transform(stripControlChars)
    .pipe(
      z
        .string()
        .min(10, 'Please enter at least 10 characters so I have enough context.')
        .max(2000, 'Message must be 2000 characters or fewer.')
    ),
  website: z.string().max(200).optional().default(''),
});

export type ValidatedContactPayload = z.infer<typeof ContactPayloadSchema>;

/**
 * Returns a clean email address suitable for Resend `reply_to` if and only if
 * `replyContact` is a valid email address; returns undefined for phone numbers or empty strings.
 */
export function extractValidReplyEmail(replyContact?: string): string | undefined {
  if (!replyContact) return undefined;
  const trimmed = stripControlChars(replyContact);
  if (!trimmed) return undefined;
  const check = z.string().email().safeParse(trimmed);
  return check.success ? check.data : undefined;
}

export function escapeHtml(unsafe: string): string {
  return unsafe
    .replace(/&/g, '&amp;')
    .replace(/</g, '&lt;')
    .replace(/>/g, '&gt;')
    .replace(/"/g, '&quot;')
    .replace(/'/g, '&#39;');
}
