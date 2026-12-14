'use client';

import * as React from 'react';

interface ScrollRevealProps {
  children: React.ReactNode;
  className?: string;
  /** Delay in milliseconds for subtle staggered layer entrance */
  delayMs?: number;
  /** Force immediate visibility (used for above-the-fold Hero, AI navigation targets, or previews) */
  forceVisible?: boolean;
  /** Distance in pixels to translate upward on reveal */
  offsetY?: number;
}

export function ScrollReveal({
  children,
  className = '',
  delayMs = 0,
  forceVisible = false,
  offsetY = 20,
}: ScrollRevealProps) {
  const containerRef = React.useRef<HTMLDivElement>(null);
  const [visible, setVisible] = React.useState(forceVisible);

  React.useEffect(() => {
    if (forceVisible) {
      setVisible(true);
      return;
    }

    if (typeof window === 'undefined') return;

    const prefersReduced =
      typeof window.matchMedia === 'function' &&
      window.matchMedia('(prefers-reduced-motion: reduce)').matches;
    if (prefersReduced) {
      setVisible(true);
      return;
    }

    const node = containerRef.current;
    if (!node) return;

    const checkImmediateBounds = () => {
      const rect = node.getBoundingClientRect();
      // Reveal if already inside or scrolled past the viewport
      if (rect.top <= window.innerHeight * 0.96) {
        setVisible(true);
        return true;
      }
      return false;
    };

    if (checkImmediateBounds()) return;

    if (typeof IntersectionObserver === 'undefined') {
      setVisible(true);
      return;
    }

    const observer = new IntersectionObserver(
      (entries) => {
        for (const entry of entries) {
          if (entry.isIntersecting || entry.boundingClientRect.top <= window.innerHeight) {
            setVisible(true);
            observer.disconnect();
            break;
          }
        }
      },
      {
        threshold: 0.04,
        rootMargin: '0px 0px -32px 0px',
      }
    );

    observer.observe(node);

    // Safety net for fast programmatic jumps / hash navigation
    const handleScroll = () => {
      if (checkImmediateBounds()) {
        observer.disconnect();
      }
    };
    window.addEventListener('scroll', handleScroll, { passive: true });

    return () => {
      observer.disconnect();
      window.removeEventListener('scroll', handleScroll);
    };
  }, [forceVisible]);

  return (
    <div
      ref={containerRef}
      style={{
        transitionDelay: visible ? `${delayMs}ms` : '0ms',
        transform: visible ? 'translate3d(0, 0, 0)' : `translate3d(0, ${offsetY}px, 0)`,
      }}
      className={`transition-[opacity,transform] duration-700 ease-[cubic-bezier(0.22,1,0.36,1)] will-change-[opacity,transform] ${
        visible ? 'opacity-100' : 'opacity-0'
      } ${className}`}
    >
      {children}
    </div>
  );
}
