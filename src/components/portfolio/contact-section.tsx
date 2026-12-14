'use client';

import * as React from 'react';
import {
  Mail,
  Phone,
  Github,
  Linkedin,
  Terminal,
  MapPin,
  ArrowUpRight,
  Copy,
  Check,
  MessageCircle,
  Sparkles,
  CheckCircle2,
  AlertCircle,
  Globe,
  ChevronDown,
  Loader2,
  Award,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ParsedContact, ParsedLinks } from '@/lib/content/schema';
import { CONTACT_TOPICS, ContactTopic } from '@/lib/contact/validation';

interface ContactSectionProps {
  contact: ParsedContact;
  links: ParsedLinks;
  ownerName: string;
  highlighted?: boolean;
  previewMode?: boolean;
}

function getPlatformIcon(platform: string) {
  if (platform === 'github') return Github;
  if (platform === 'linkedin') return Linkedin;
  if (platform === 'leetcode') return Terminal;
  if (platform === 'codolio') return Award;
  return Globe;
}

export function ContactSection({
  contact,
  links,
  ownerName,
  highlighted = false,
  previewMode = false,
}: ContactSectionProps) {
  const [copiedEmail, setCopiedEmail] = React.useState<string | null>(null);

  const [name, setName] = React.useState('');
  const [replyContact, setReplyContact] = React.useState('');
  const [topic, setTopic] = React.useState<ContactTopic>('General Feedback');
  const [message, setMessage] = React.useState('');
  const [websiteHoneypot, setWebsiteHoneypot] = React.useState('');
  const [isSendingEmail, setIsSendingEmail] = React.useState(false);
  const [statusBanner, setStatusBanner] = React.useState<{
    type: 'success' | 'error' | 'info';
    text: string;
  } | null>(null);

  const socialLinks = links.links.filter((l) => !l.url.startsWith('mailto:'));
  const shortName = ownerName.split(/\s+/).pop() || ownerName;

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedEmail(text);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  const handleSendEmail = async (e: React.FormEvent) => {
    e.preventDefault();
    if (isSendingEmail) return;

    const trimmedMsg = message.trim();
    if (trimmedMsg.length < 10) {
      setStatusBanner({
        type: 'error',
        text: 'Please enter at least 10 characters in your message before sending.',
      });
      return;
    }

    setIsSendingEmail(true);
    setStatusBanner(null);

    try {
      const res = await fetch('/api/contact', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          topic,
          name: name.trim(),
          replyContact: replyContact.trim(),
          message: trimmedMsg,
          website: websiteHoneypot,
        }),
      });

      const data = await res.json().catch(() => ({}));
      if (!res.ok) {
        setStatusBanner({
          type: 'error',
          text:
            data.error ||
            'Could not send email right now. Please try WhatsApp or copy my email directly.',
        });
        return;
      }

      setStatusBanner({
        type: 'success',
        text:
          data.message ||
          `Your message has been delivered to ${ownerName}! Thank you for reaching out.`,
      });
      setMessage('');
    } catch {
      setStatusBanner({
        type: 'error',
        text: 'Network error while sending email. Please try WhatsApp or copy my email.',
      });
    } finally {
      setIsSendingEmail(false);
    }
  };

  const handleSendWhatsApp = () => {
    const trimmedMsg = message.trim();
    if (trimmedMsg.length < 4) {
      setStatusBanner({
        type: 'error',
        text: 'Please enter a short message or feedback before opening WhatsApp.',
      });
      return;
    }

    const whatsappBase = contact.whatsappUrl || 'https://wa.me/918604766241';
    const senderName = name.trim() || 'Visitor';
    const senderContact = replyContact.trim() || 'Not specified';

    const formattedText =
      `*Portfolio Message & Feedback*\n\n` +
      `*Topic:* ${topic}\n` +
      `*From:* ${senderName}\n` +
      `*Contact:* ${senderContact}\n\n` +
      `*Message:*\n${trimmedMsg}`;

    const url = `${whatsappBase}?text=${encodeURIComponent(formattedText)}`;
    setStatusBanner({
      type: 'info',
      text: `Opening WhatsApp with your pre-filled message to ${shortName}...`,
    });
    window.open(url, '_blank', 'noopener,noreferrer');
  };

  return (
    <section
      id={previewMode ? undefined : 'contact'}
      className={`scroll-mt-28 py-12 sm:py-16 border-t border-white/[0.06] transition-all duration-300 ${
        highlighted ? 'ring-2 ring-accent/60 rounded-3xl p-4 sm:p-6 bg-accent/[0.03]' : ''
      }`}
    >
      <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 lg:gap-10">
        {/* Left Info & Profiles */}
        <div className="lg:col-span-6 space-y-6">
          <div className="space-y-3">
            <div className="inline-flex items-center gap-2 text-xs sm:text-sm font-mono text-accent-light uppercase tracking-[0.14em]">
              <Sparkles className="h-4 w-4" />
              <span>Connect &amp; Feedback</span>
            </div>
            <h2 className="text-3xl sm:text-4xl lg:text-[2.6rem] font-extrabold tracking-tight text-foreground leading-[1.15]">
              Let&apos;s Discuss Engineering &amp; Opportunities
            </h2>
            <p className="text-base sm:text-[17px] text-muted leading-relaxed max-w-xl">
              {contact.intro ||
                'Have feedback on this portfolio, noticed a broken link, or want to discuss engineering roles or research collaboration? Reach out directly.'}
            </p>
            {contact.availability && (
              <p className="text-sm text-emerald-light font-medium leading-relaxed">
                {contact.availability}
              </p>
            )}
          </div>

          <div className="space-y-3 pt-1">
            {contact.location && (
              <div className="flex items-center gap-3 text-sm text-foreground/85">
                <MapPin className="h-4.5 w-4.5 text-accent-light flex-shrink-0" />
                <span>{contact.location}</span>
              </div>
            )}
            {contact.phone && (
              <div className="flex items-center gap-3 text-sm text-foreground/85">
                <Phone className="h-4.5 w-4.5 text-emerald-light flex-shrink-0" />
                <span>{contact.phone} (Call &amp; WhatsApp Available)</span>
              </div>
            )}
          </div>

          {/* Contact Direct Email Cards */}
          {contact.emails.length > 0 && (
            <div className="space-y-3 pt-1">
              {contact.emails.map((email, idx) => (
                <Card
                  key={email.address}
                  className="p-4 sm:p-5 border-white/[0.08] bg-surface-1/90 hover:border-accent/40 transition-colors"
                >
                  <div className="flex items-center justify-between gap-3">
                    <div className="flex items-center gap-3.5 min-w-0">
                      <div className="p-2.5 rounded-xl bg-accent/12 text-accent-light flex-shrink-0 border border-accent/25">
                        <Mail className="h-4.5 w-4.5" />
                      </div>
                      <div className="min-w-0">
                        <span className="text-xs text-muted font-mono uppercase tracking-wider block">
                          {email.label}
                        </span>
                        <a
                          href={`mailto:${email.address}`}
                          className="text-sm sm:text-[15px] font-semibold text-foreground hover:text-accent-light transition-colors truncate block mt-0.5"
                        >
                          {email.address}
                        </a>
                      </div>
                    </div>

                    <div className="flex items-center gap-2 flex-shrink-0">
                      <button
                        type="button"
                        onClick={() => handleCopy(email.address)}
                        className="p-2 rounded-xl bg-surface-2 hover:bg-surface-3 text-muted hover:text-foreground transition-colors border border-white/[0.06]"
                        title="Copy email"
                        aria-label={`Copy ${email.address}`}
                      >
                        {copiedEmail === email.address ? (
                          <Check className="h-4 w-4 text-emerald-light" />
                        ) : (
                          <Copy className="h-4 w-4" />
                        )}
                      </button>
                      <a href={`mailto:${email.address}`}>
                        <Button
                          variant={idx === 0 ? 'accent' : 'outline'}
                          size="sm"
                          className="h-9 px-3.5 text-xs sm:text-[13px] gap-1"
                        >
                          <span>Email</span>
                          <ArrowUpRight className="h-3.5 w-3.5" />
                        </Button>
                      </a>
                    </div>
                  </div>
                </Card>
              ))}
            </div>
          )}

          {/* Verified Social Profiles Grid */}
          {socialLinks.length > 0 && (
            <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
              {socialLinks.map((link) => {
                const Icon = getPlatformIcon(link.platform);
                return (
                  <a
                    key={link.platform}
                    href={link.url}
                    target="_blank"
                    rel="noopener noreferrer"
                    className="p-3.5 rounded-xl bg-surface-1/90 border border-white/[0.08] hover:border-accent/40 hover:bg-surface-2/70 transition-all flex items-center justify-between group"
                  >
                    <div className="flex items-center gap-2.5 min-w-0">
                      <Icon className="h-4.5 w-4.5 text-muted group-hover:text-foreground transition-colors flex-shrink-0" />
                      <div className="min-w-0">
                        <span className="text-sm font-semibold text-foreground block truncate">
                          {link.label}
                        </span>
                        {link.handle && (
                          <span className="text-xs text-muted font-mono truncate block">
                            {link.handle}
                          </span>
                        )}
                      </div>
                    </div>
                    <ArrowUpRight className="h-3.5 w-3.5 text-muted group-hover:text-accent-light transition-colors flex-shrink-0" />
                  </a>
                );
              })}
            </div>
          )}
        </div>

        {/* Right Form: Sleek Topic Dropdown + Automatic Resend Email & WhatsApp */}
        <div className="lg:col-span-6">
          <Card className="p-6 sm:p-8 border-white/[0.09] shadow-xl relative overflow-hidden bg-surface-1/95">
            <form onSubmit={handleSendEmail} className="space-y-5" noValidate>
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-foreground">
                    Send Message or Feedback
                  </h3>
                  <p className="text-sm text-muted mt-1">
                    Send an instant background email or open a pre-filled WhatsApp message.
                  </p>
                </div>
                <div className="h-10 w-10 rounded-full bg-accent/15 text-accent-light flex items-center justify-center flex-shrink-0 border border-accent/25">
                  <Mail className="h-4.5 w-4.5" />
                </div>
              </div>

              {/* Hidden Honeypot against automated spam */}
              <div className="hidden" aria-hidden="true">
                <label htmlFor="contact-website-hp">Website</label>
                <input
                  id="contact-website-hp"
                  name="website"
                  type="text"
                  tabIndex={-1}
                  autoComplete="off"
                  value={websiteHoneypot}
                  onChange={(e) => setWebsiteHoneypot(e.target.value)}
                />
              </div>

              {/* Accessible Obsidian Topic Dropdown */}
              <div className="space-y-1.5">
                <label
                  htmlFor="feedback-topic"
                  className="text-xs font-mono uppercase tracking-wider text-muted block"
                >
                  Select Topic
                </label>
                <div className="relative">
                  <select
                    id="feedback-topic"
                    value={topic}
                    onChange={(e) => setTopic(e.target.value as ContactTopic)}
                    className="w-full h-11 pl-3.5 pr-10 rounded-xl bg-surface-2 border border-white/[0.1] text-sm font-medium text-foreground appearance-none focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors cursor-pointer"
                  >
                    {CONTACT_TOPICS.map((t) => (
                      <option key={t} value={t} className="bg-[#13161c] text-foreground">
                        {t}
                      </option>
                    ))}
                  </select>
                  <ChevronDown className="h-4 w-4 text-muted pointer-events-none absolute right-3.5 top-1/2 -translate-y-1/2" />
                </div>
              </div>

              {/* Optional Name & Reply Contact */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label
                    htmlFor="feedback-name"
                    className="text-xs font-mono uppercase tracking-wider text-muted block"
                  >
                    Your Name <span className="text-muted/60">(Optional)</span>
                  </label>
                  <input
                    id="feedback-name"
                    type="text"
                    maxLength={100}
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Recruiter / Engineer"
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-2 border border-white/[0.09] text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label
                    htmlFor="feedback-contact"
                    className="text-xs font-mono uppercase tracking-wider text-muted block"
                  >
                    Email or Phone <span className="text-muted/60">(Optional)</span>
                  </label>
                  <input
                    id="feedback-contact"
                    type="text"
                    maxLength={160}
                    value={replyContact}
                    onChange={(e) => setReplyContact(e.target.value)}
                    placeholder="e.g. your@email.com"
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-2 border border-white/[0.09] text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  />
                </div>
              </div>

              {/* Message Textarea */}
              <div className="space-y-1.5">
                <div className="flex items-center justify-between">
                  <label
                    htmlFor="feedback-message"
                    className="text-xs font-mono uppercase tracking-wider text-muted block"
                  >
                    Your Message / Feedback <span className="text-rose-400">*</span>
                  </label>
                  <span className="text-[11px] font-mono text-muted/75">
                    {message.trim().length} / 2000
                  </span>
                </div>
                <textarea
                  id="feedback-message"
                  rows={4}
                  maxLength={2000}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    topic === 'Broken Link / Issue'
                      ? 'Please describe the broken link or issue you encountered...'
                      : topic === 'Project / Collaboration' ||
                        topic === 'Hiring / Role Opportunity'
                      ? 'Tell me about the project, role, or research collaboration...'
                      : 'Share your thoughts, suggestions, or greetings...'
                  }
                  className="w-full p-3.5 rounded-xl bg-surface-2 border border-white/[0.09] text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors resize-none"
                  required
                />
              </div>

              {/* Inline Status Banner */}
              {statusBanner && (
                <div
                  role="status"
                  className={`p-3.5 rounded-xl border text-sm flex items-start gap-2.5 animate-in fade-in duration-200 ${
                    statusBanner.type === 'success'
                      ? 'bg-emerald/12 border-emerald/35 text-emerald-light'
                      : statusBanner.type === 'error'
                      ? 'bg-red-500/12 border-red-500/35 text-red-300'
                      : 'bg-surface-2 border-white/[0.1] text-foreground'
                  }`}
                >
                  {statusBanner.type === 'error' ? (
                    <AlertCircle className="h-4.5 w-4.5 flex-shrink-0 mt-0.5" />
                  ) : (
                    <CheckCircle2 className="h-4.5 w-4.5 text-emerald-light flex-shrink-0 mt-0.5" />
                  )}
                  <span className="leading-relaxed">{statusBanner.text}</span>
                </div>
              )}

              {/* Action Buttons: Primary Automatic Background Email + Secondary WhatsApp */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                <Button
                  type="submit"
                  variant="accent"
                  size="lg"
                  disabled={isSendingEmail}
                  className="w-full h-11 gap-2 text-sm font-semibold"
                >
                  {isSendingEmail ? (
                    <Loader2 className="h-4 w-4 animate-spin" />
                  ) : (
                    <Mail className="h-4 w-4" />
                  )}
                  <span>{isSendingEmail ? 'Sending Email...' : 'Send Email'}</span>
                </Button>

                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={handleSendWhatsApp}
                  className="w-full h-11 gap-2 text-sm border-emerald/30 text-emerald-light hover:bg-emerald/15 hover:border-emerald/50"
                >
                  <MessageCircle className="h-4 w-4" />
                  <span>Send via WhatsApp</span>
                </Button>
              </div>

              <div className="flex items-center justify-between text-xs text-muted/80 pt-1">
                <span>Direct background delivery to {ownerName}</span>
                <span className="font-mono">No Redirect · Rate-Limited</span>
              </div>
            </form>
          </Card>
        </div>
      </div>
    </section>
  );
}
