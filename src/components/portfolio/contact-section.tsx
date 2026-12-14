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
  Globe,
} from 'lucide-react';
import { Card } from '@/components/ui/card';
import { Button } from '@/components/ui/button';
import { ParsedContact, ParsedLinks } from '@/lib/content/schema';

type FeedbackCategory = 'feedback' | 'broken_link' | 'collaboration' | 'general';

const CATEGORIES: { id: FeedbackCategory; label: string; icon: string }[] = [
  { id: 'feedback', label: 'General Feedback', icon: '💡' },
  { id: 'broken_link', label: 'Broken Link / Issue', icon: '⚠️' },
  { id: 'collaboration', label: 'Project / Collaboration', icon: '🤝' },
  { id: 'general', label: 'Just Saying Hi', icon: '👋' },
];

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
  const [contactInfo, setContactInfo] = React.useState('');
  const [category, setCategory] = React.useState<FeedbackCategory>('feedback');
  const [message, setMessage] = React.useState('');
  const [statusMessage, setStatusMessage] = React.useState<string | null>(null);

  const primaryEmail = contact.emails[0]?.address || '';
  const ccEmail = contact.emails[1]?.address || '';
  const socialLinks = links.links.filter((l) => !l.url.startsWith('mailto:'));
  const shortName = ownerName.split(/\s+/).pop() || ownerName;

  const handleCopy = (text: string) => {
    navigator.clipboard.writeText(text);
    setCopiedEmail(text);
    setTimeout(() => setCopiedEmail(null), 2000);
  };

  const constructPayload = () => {
    const categoryObj = CATEGORIES.find((c) => c.id === category);
    const categoryTitle = categoryObj ? `${categoryObj.icon} ${categoryObj.label}` : category;
    const senderName = name.trim() || 'Visitor';
    const senderContact = contactInfo.trim() || 'Not specified';
    const body = message.trim() || `Hello ${shortName}!`;

    return { categoryTitle, senderName, senderContact, body };
  };

  const handleSendWhatsApp = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setStatusMessage('Please enter a short message or feedback.');
      return;
    }
    if (!contact.whatsappUrl) {
      setStatusMessage('WhatsApp contact is not configured. Please use Email.');
      return;
    }

    const { categoryTitle, senderName, senderContact, body } = constructPayload();
    const formattedText =
      `*Portfolio Message & Feedback*\n\n` +
      `*Type:* ${categoryTitle}\n` +
      `*From:* ${senderName}\n` +
      `*Contact:* ${senderContact}\n\n` +
      `*Message:*\n${body}`;

    const url = `${contact.whatsappUrl}?text=${encodeURIComponent(formattedText)}`;
    setStatusMessage('Redirecting to WhatsApp...');
    setTimeout(() => {
      window.open(url, '_blank', 'noopener,noreferrer');
      setStatusMessage('WhatsApp opened! Click send in your WhatsApp window.');
    }, 400);
  };

  const handleSendEmail = (e: React.FormEvent) => {
    e.preventDefault();
    if (!message.trim()) {
      setStatusMessage('Please enter a short message or feedback.');
      return;
    }
    if (!primaryEmail) {
      setStatusMessage('No email address configured.');
      return;
    }

    const { categoryTitle, senderName, senderContact, body } = constructPayload();
    const subject = `[Portfolio] ${categoryTitle} from ${senderName}`;
    const mailBody =
      `Hi ${shortName},\n\n` +
      `Category: ${categoryTitle}\n` +
      `Sender Name: ${senderName}\n` +
      `Sender Contact: ${senderContact}\n\n` +
      `Message / Feedback:\n${body}`;

    const ccQuery = ccEmail ? `cc=${encodeURIComponent(ccEmail)}&` : '';
    const mailtoUrl = `mailto:${primaryEmail}?${ccQuery}subject=${encodeURIComponent(
      subject
    )}&body=${encodeURIComponent(mailBody)}`;

    setStatusMessage('Opening your email client...');
    setTimeout(() => {
      window.location.href = mailtoUrl;
      setStatusMessage('Email client triggered!');
    }, 400);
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
            <div className="grid grid-cols-1 sm:grid-cols-3 gap-3 pt-1">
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

        {/* Right Form: Interactive Feedback & Direct Message */}
        <div className="lg:col-span-6">
          <Card className="p-6 sm:p-8 border-white/[0.08] shadow-xl relative overflow-hidden bg-surface-1/95">
            <div className="space-y-5">
              <div className="flex items-center justify-between gap-3">
                <div>
                  <h3 className="text-xl font-bold text-foreground">
                    Send Message or Feedback
                  </h3>
                  <p className="text-sm text-muted mt-1">
                    Choose a topic and send directly via WhatsApp or Email.
                  </p>
                </div>
                <div className="h-9 w-9 rounded-full bg-emerald/15 text-emerald-light flex items-center justify-center flex-shrink-0 border border-emerald/25">
                  <MessageCircle className="h-4.5 w-4.5" />
                </div>
              </div>

              {/* Category Pills */}
              <div className="space-y-2">
                <label className="text-xs font-mono uppercase tracking-wider text-muted block">
                  Select Topic
                </label>
                <div className="grid grid-cols-1 sm:grid-cols-2 gap-2.5">
                  {CATEGORIES.map((c) => {
                    const active = category === c.id;
                    return (
                      <button
                        key={c.id}
                        type="button"
                        onClick={() => setCategory(c.id)}
                        className={`px-3.5 py-2.5 rounded-xl text-sm font-medium text-left border transition-all flex items-center gap-2.5 ${
                          active
                            ? 'border-accent bg-accent/15 text-accent-light shadow-sm shadow-accent/10 font-semibold'
                            : 'border-white/[0.08] bg-surface-2/60 text-muted hover:text-foreground hover:border-border-hover'
                        }`}
                      >
                        <span>{c.icon}</span>
                        <span className="truncate">{c.label}</span>
                      </button>
                    );
                  })}
                </div>
              </div>

              {/* Name & Contact Info */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3.5">
                <div className="space-y-1.5">
                  <label htmlFor="feedback-name" className="text-xs font-mono uppercase tracking-wider text-muted block">
                    Your Name <span className="text-muted/60">(Optional)</span>
                  </label>
                  <input
                    id="feedback-name"
                    type="text"
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    placeholder="e.g. Recruiter / Engineer"
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-2 border border-white/[0.09] text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  />
                </div>

                <div className="space-y-1.5">
                  <label htmlFor="feedback-contact" className="text-xs font-mono uppercase tracking-wider text-muted block">
                    Email or Phone <span className="text-muted/60">(Optional)</span>
                  </label>
                  <input
                    id="feedback-contact"
                    type="text"
                    value={contactInfo}
                    onChange={(e) => setContactInfo(e.target.value)}
                    placeholder="e.g. your@email.com"
                    className="w-full h-11 px-3.5 rounded-xl bg-surface-2 border border-white/[0.09] text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors"
                  />
                </div>
              </div>

              {/* Message Textarea */}
              <div className="space-y-1.5">
                <label htmlFor="feedback-message" className="text-xs font-mono uppercase tracking-wider text-muted block">
                  Your Message / Feedback <span className="text-rose-400">*</span>
                </label>
                <textarea
                  id="feedback-message"
                  rows={4}
                  value={message}
                  onChange={(e) => setMessage(e.target.value)}
                  placeholder={
                    category === 'broken_link'
                      ? 'Please describe the broken link or issue you encountered...'
                      : category === 'collaboration'
                      ? 'Tell me about the project, research, or role you want to discuss...'
                      : 'Share your thoughts, suggestions, or greetings...'
                  }
                  className="w-full p-3.5 rounded-xl bg-surface-2 border border-white/[0.09] text-sm text-foreground placeholder:text-muted/50 focus:outline-none focus:border-accent focus:ring-1 focus:ring-accent transition-colors resize-none"
                  required
                />
              </div>

              {/* Status Banner */}
              {statusMessage && (
                <div className="p-3 rounded-xl bg-surface-2 border border-white/[0.09] text-sm text-foreground flex items-center gap-2.5 animate-in fade-in duration-200">
                  <CheckCircle2 className="h-4.5 w-4.5 text-emerald-light flex-shrink-0" />
                  <span>{statusMessage}</span>
                </div>
              )}

              {/* Action Buttons */}
              <div className="grid grid-cols-1 sm:grid-cols-2 gap-3 pt-1">
                {contact.whatsappUrl && (
                  <Button
                    type="button"
                    variant="emerald"
                    size="lg"
                    onClick={handleSendWhatsApp}
                    className="w-full h-11 gap-2 text-sm"
                  >
                    <MessageCircle className="h-4 w-4" />
                    <span>Send via WhatsApp</span>
                  </Button>
                )}

                <Button
                  type="button"
                  variant="secondary"
                  size="lg"
                  onClick={handleSendEmail}
                  className={`w-full h-11 gap-2 text-sm hover:border-accent/40 ${
                    contact.whatsappUrl ? '' : 'sm:col-span-2'
                  }`}
                >
                  <Mail className="h-4 w-4 text-accent-light" />
                  <span>Send via Email</span>
                </Button>
              </div>

              <div className="flex items-center justify-between text-xs text-muted/80 pt-1">
                <span>Direct delivery to {ownerName}</span>
                <span className="font-mono">Instant &amp; Secure</span>
              </div>
            </div>
          </Card>
        </div>
      </div>
    </section>
  );
}
