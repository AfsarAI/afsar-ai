import * as React from 'react';
import { Sparkles } from 'lucide-react';

interface FooterProps {
  ownerName: string;
}

export function Footer({ ownerName }: FooterProps) {
  return (
    <footer className="py-12 border-t border-white/[0.06] text-center text-sm text-muted flex flex-col sm:flex-row items-center justify-between gap-4">
      <div className="flex items-center gap-2">
        <span className="font-semibold text-foreground">{ownerName}</span>
        <span>·</span>
        <span>AI-Native Agentic Portfolio</span>
      </div>

      <div className="flex items-center gap-2 text-xs font-mono">
        <Sparkles className="h-3.5 w-3.5 text-accent-light" />
        <span>Grounded RAG · Zero-Hallucination Architecture · ₹0/mo Infra</span>
      </div>

      <div className="text-xs">
        <span>© {new Date().getFullYear()} {ownerName}. All rights reserved.</span>
      </div>
    </footer>
  );
}
