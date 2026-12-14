import { NextRequest, NextResponse } from 'next/server';
import { RateLimiter } from '@/lib/security/rate-limiter';
import {
  ContactPayloadSchema,
  escapeHtml,
  extractValidReplyEmail,
} from '@/lib/contact/validation';

export const runtime = 'nodejs';

// Dedicated strict rate limiter for contact email submissions (5 requests / 15 min per IP)
const contactRateLimiter = new RateLimiter(5, 15 * 60 * 1000);

function getClientIp(req: NextRequest): string {
  const forwardedFor = req.headers.get('x-forwarded-for');
  if (forwardedFor) {
    return forwardedFor.split(',')[0].trim();
  }
  const realIp = req.headers.get('x-real-ip');
  return realIp ? realIp.trim() : '127.0.0.1';
}

export async function POST(req: NextRequest) {
  try {
    const clientIp = getClientIp(req);
    const rateCheck = contactRateLimiter.isAllowed(clientIp);

    if (!rateCheck.allowed) {
      return NextResponse.json(
        {
          error: 'Too many messages sent from this connection. Please wait a few minutes and try again.',
          retryAfterMs: rateCheck.resetMs,
        },
        { status: 429 }
      );
    }

    const rawBody = await req.json().catch(() => null);
    if (!rawBody || typeof rawBody !== 'object') {
      return NextResponse.json({ error: 'Invalid request payload.' }, { status: 400 });
    }

    const parsed = ContactPayloadSchema.safeParse(rawBody);
    if (!parsed.success) {
      const firstError = parsed.error.issues[0]?.message || 'Please check your form fields.';
      return NextResponse.json({ error: firstError }, { status: 400 });
    }

    const { topic, name, replyContact, message, website } = parsed.data;

    // Silent honeypot drop to foil automated spam bots
    if (website && website.trim().length > 0) {
      return NextResponse.json({
        success: true,
        message: 'Message received.',
      });
    }

    const resendApiKey = process.env.RESEND_API_KEY?.trim();
    if (!resendApiKey) {
      return NextResponse.json(
        {
          error:
            'Automatic background email is not configured on the server yet (missing RESEND_API_KEY). Please use WhatsApp or copy my email address directly.',
        },
        { status: 503 }
      );
    }

    const toEmail =
      process.env.CONTACT_TO_EMAIL?.trim() || 'mohammadafsar786921@gmail.com';
    const fromEmail =
      process.env.CONTACT_FROM_EMAIL?.trim() ||
      'Afsar AI Portfolio <onboarding@resend.dev>';
    const replyTo = extractValidReplyEmail(replyContact);

    const senderDisplay = name || 'Portfolio Visitor';
    const contactDisplay = replyContact || 'Not provided';
    const sentAtIso = new Date().toISOString();

    const textBody = [
      'New Portfolio Message via Afsar AI',
      '----------------------------------------',
      `Topic: ${topic}`,
      `From: ${senderDisplay}`,
      `Contact: ${contactDisplay}`,
      `Received: ${sentAtIso}`,
      '',
      'Message:',
      message,
    ].join('\n');

    const htmlBody = `
      <div style="font-family: Inter, system-ui, -apple-system, sans-serif; background: #090a0f; color: #f3f4f6; padding: 28px; border-radius: 16px; border: 1px solid #222733; max-width: 620px; margin: 0 auto;">
        <div style="font-size: 12px; font-family: monospace; color: #818cf8; text-transform: uppercase; letter-spacing: 0.1em; margin-bottom: 8px;">
          Afsar AI · Portfolio Contact
        </div>
        <h2 style="margin: 0 0 18px 0; font-size: 20px; color: #f3f4f6;">
          ${escapeHtml(topic)}
        </h2>
        <div style="background: #13161c; border: 1px solid #222733; border-radius: 12px; padding: 16px; margin-bottom: 18px; font-size: 14px; line-height: 1.6;">
          <p style="margin: 0 0 6px 0;"><strong style="color: #949ca8;">From:</strong> ${escapeHtml(senderDisplay)}</p>
          <p style="margin: 0 0 6px 0;"><strong style="color: #949ca8;">Reply Contact:</strong> ${escapeHtml(contactDisplay)}</p>
          <p style="margin: 0;"><strong style="color: #949ca8;">Timestamp:</strong> ${escapeHtml(sentAtIso)}</p>
        </div>
        <div style="background: #1a1e26; border: 1px solid #222733; border-radius: 12px; padding: 18px; font-size: 15px; line-height: 1.7; white-space: pre-wrap; color: #f3f4f6;">${escapeHtml(message)}</div>
      </div>
    `;

    const resendPayload: Record<string, unknown> = {
      from: fromEmail,
      to: [toEmail],
      subject: `[Afsar AI Portfolio] ${topic} — ${senderDisplay}`,
      text: textBody,
      html: htmlBody,
    };
    if (replyTo) {
      resendPayload.reply_to = replyTo;
    }

    const resendRes = await fetch('https://api.resend.com/emails', {
      method: 'POST',
      headers: {
        Authorization: `Bearer ${resendApiKey}`,
        'Content-Type': 'application/json',
      },
      body: JSON.stringify(resendPayload),
    });

    if (!resendRes.ok) {
      const errText = await resendRes.text().catch(() => '');
      console.error('Resend API delivery failed:', resendRes.status, errText);
      return NextResponse.json(
        {
          error:
            'Could not deliver email right now via the mail provider. Please try again or reach out via WhatsApp.',
        },
        { status: 502 }
      );
    }

    const resendJson = (await resendRes.json().catch(() => ({}))) as { id?: string };

    return NextResponse.json({
      success: true,
      id: resendJson.id,
      message: 'Your email has been sent directly to Mohd Afsar!',
    });
  } catch (err) {
    console.error('POST /api/contact error:', err);
    return NextResponse.json(
      { error: 'Unexpected server error while sending message. Please try WhatsApp instead.' },
      { status: 500 }
    );
  }
}
