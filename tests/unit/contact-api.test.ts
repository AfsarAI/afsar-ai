import { afterEach, describe, expect, it, vi } from 'vitest';
import { NextRequest } from 'next/server';
import {
  CONTACT_TOPICS,
  ContactPayloadSchema,
  escapeHtml,
  extractValidReplyEmail,
} from '@/lib/contact/validation';
import { POST } from '@/app/api/contact/route';

const originalEnv = { ...process.env };

afterEach(() => {
  process.env = { ...originalEnv };
  vi.restoreAllMocks();
});

describe('Contact Payload Validation & Helpers', () => {
  it('validates allowed topics and strips unsafe control characters', () => {
    const res = ContactPayloadSchema.safeParse({
      topic: CONTACT_TOPICS[2],
      name: '  Recruiter\x00  ',
      replyContact: 'recruiter@company.com',
      message: '  Interested in discussing an AI Systems Engineer internship.\x07  ',
    });

    expect(res.success).toBe(true);
    if (res.success) {
      expect(res.data.topic).toBe('Hiring / Role Opportunity');
      expect(res.data.name).toBe('Recruiter');
      expect(res.data.message).toBe('Interested in discussing an AI Systems Engineer internship.');
    }
  });

  it('rejects unknown topics and overly short messages', () => {
    const badTopic = ContactPayloadSchema.safeParse({
      topic: 'Arbitrary Topic',
      message: 'Valid length message over ten characters.',
    });
    expect(badTopic.success).toBe(false);

    const shortMsg = ContactPayloadSchema.safeParse({
      topic: 'General Feedback',
      message: 'Hi',
    });
    expect(shortMsg.success).toBe(false);
  });

  it('extracts reply_to only when replyContact is a valid email', () => {
    expect(extractValidReplyEmail('jane@example.com')).toBe('jane@example.com');
    expect(extractValidReplyEmail('+91 9876543210')).toBeUndefined();
    expect(extractValidReplyEmail('   ')).toBeUndefined();
  });

  it('escapes HTML entities cleanly', () => {
    expect(escapeHtml('<script>alert("xss")</script> & \'quote\'')).toBe(
      '&lt;script&gt;alert(&quot;xss&quot;)&lt;/script&gt; &amp; &#39;quote&#39;'
    );
  });
});

describe('POST /api/contact Resend Route', () => {
  function makeContactReq(body: unknown, ip = '203.0.113.10') {
    return new NextRequest('http://localhost:3000/api/contact', {
      method: 'POST',
      headers: {
        'Content-Type': 'application/json',
        'x-forwarded-for': ip,
      },
      body: JSON.stringify(body),
    });
  }

  it('silently returns 200 when honeypot field is filled without calling Resend', async () => {
    const fetchSpy = vi.spyOn(globalThis, 'fetch');
    const res = await POST(
      makeContactReq(
        {
          topic: 'General Feedback',
          message: 'Bot submission that should be dropped silently.',
          website: 'https://spam.example.com',
        },
        '203.0.113.11'
      )
    );

    expect(res.status).toBe(200);
    expect(fetchSpy).not.toHaveBeenCalled();
  });

  it('returns helpful 503 error when RESEND_API_KEY is not configured', async () => {
    delete process.env.RESEND_API_KEY;
    const res = await POST(
      makeContactReq(
        {
          topic: 'Project / Collaboration',
          name: 'Alex',
          replyContact: 'alex@example.com',
          message: 'Would love to collaborate on an open-source AI agent project.',
        },
        '203.0.113.12'
      )
    );

    expect(res.status).toBe(503);
    const json = await res.json();
    expect(json.error).toContain('RESEND_API_KEY');
  });

  it('sends email via Resend with reply_to when RESEND_API_KEY is set', async () => {
    process.env.RESEND_API_KEY = 're_test_key';
    process.env.CONTACT_TO_EMAIL = 'owner@example.com';
    process.env.CONTACT_FROM_EMAIL = 'Portfolio <noreply@example.com>';

    const fetchSpy = vi.spyOn(globalThis, 'fetch').mockResolvedValue(
      new Response(JSON.stringify({ id: 'email_123' }), {
        status: 200,
        headers: { 'Content-Type': 'application/json' },
      })
    );

    const res = await POST(
      makeContactReq(
        {
          topic: 'Hiring / Role Opportunity',
          name: 'Priya',
          replyContact: 'priya@techcorp.io',
          message: 'Hi Mohd Afsar, we would like to schedule an engineering interview.',
        },
        '203.0.113.13'
      )
    );

    expect(res.status).toBe(200);
    const json = await res.json();
    expect(json.success).toBe(true);
    expect(json.id).toBe('email_123');

    expect(fetchSpy).toHaveBeenCalledTimes(1);
    const [url, init] = fetchSpy.mock.calls[0];
    expect(url).toBe('https://api.resend.com/emails');
    const sentPayload = JSON.parse(String(init?.body));
    expect(sentPayload.to).toEqual(['owner@example.com']);
    expect(sentPayload.from).toBe('Portfolio <noreply@example.com>');
    expect(sentPayload.reply_to).toBe('priya@techcorp.io');
    expect(sentPayload.subject).toContain('Hiring / Role Opportunity');
  });
});
