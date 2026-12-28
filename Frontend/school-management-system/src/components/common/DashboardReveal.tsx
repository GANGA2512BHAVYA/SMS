import React, { useEffect, useRef, useState } from 'react';

interface DashboardRevealProps {
  children: React.ReactNode | ((visible: boolean) => React.ReactNode);
  /** Class applied to the untransformed outer layout wrapper (e.g. grid column spans). */
  className?: string;
  /** Class applied to the animated inner element (e.g. h-full). */
  innerClassName?: string;
  /** Stagger delay in milliseconds once the container enters full view. */
  delayMs?: number;
  /** Optional print/accessibility bypass; defaults to false. */
  immediate?: boolean;
}

const getReducedMotion = () =>
  typeof window !== 'undefined' &&
  typeof window.matchMedia === 'function' &&
  window.matchMedia('(prefers-reduced-motion: reduce)').matches;

const getHeaderBottom = () => {
  if (typeof document === 'undefined') return 0;
  const header = document.querySelector('header');
  if (!header) return 0;
  const rect = header.getBoundingClientRect();
  return rect.bottom > 0 ? rect.bottom : 0;
};

/**
 * Reveals dashboard containers with the same smooth fade/slide transition used on the
 * landing page, but waits until the FULL container fits inside the visible viewport
 * (accounting for the fixed top header) before showing it.
 *
 * The observed wrapper has no transform so measurements always match the true resting
 * layout box (avoiding IntersectionObserver offsets caused by translate3d).
 */
export const DashboardReveal: React.FC<DashboardRevealProps> = ({
  children,
  className = '',
  innerClassName = 'h-full',
  delayMs = 0,
  immediate = false,
}) => {
  const wrapperRef = useRef<HTMLDivElement>(null);
  const [visible, setVisible] = useState<boolean>(() => immediate || getReducedMotion());

  useEffect(() => {
    if (visible) return;

    const el = wrapperRef.current;
    if (!el || typeof window === 'undefined') {
      setVisible(true);
      return;
    }

    if (getReducedMotion()) {
      setVisible(true);
      return;
    }

    let revealed = false;
    let rafId: number | null = null;
    let observer: IntersectionObserver | null = null;

    const cleanup = () => {
      if (rafId !== null) {
        cancelAnimationFrame(rafId);
        rafId = null;
      }
      if (observer) {
        observer.disconnect();
        observer = null;
      }
      window.removeEventListener('scroll', scheduleCheck, true);
      window.removeEventListener('resize', scheduleCheck);
    };

    const reveal = () => {
      if (revealed) return;
      revealed = true;
      setVisible(true);
      cleanup();
    };

    const checkFullVisibility = () => {
      rafId = null;
      if (revealed) return;

      const node = wrapperRef.current;
      if (!node) return;

      const rect = node.getBoundingClientRect();
      if (rect.width === 0 || rect.height === 0) return;

      const headerBottom = getHeaderBottom();
      const viewportHeight = window.innerHeight;
      const viewportWidth = window.innerWidth;
      const availableHeight = Math.max(0, viewportHeight - headerBottom);
      const tolerance = 2;

      const fitsHorizontally =
        rect.width <= viewportWidth
          ? rect.left >= -tolerance && rect.right <= viewportWidth + tolerance
          : rect.left <= tolerance && rect.right >= viewportWidth - tolerance;

      const fitsVertically =
        rect.height <= availableHeight + tolerance
          ? rect.top >= headerBottom - tolerance && rect.bottom <= viewportHeight + tolerance
          : rect.top <= headerBottom + 24 && rect.bottom >= viewportHeight - 24;

      if (fitsHorizontally && fitsVertically) {
        reveal();
      }
    };

    function scheduleCheck() {
      if (revealed || rafId !== null) return;
      rafId = requestAnimationFrame(checkFullVisibility);
    }

    if (typeof IntersectionObserver !== 'undefined') {
      observer = new IntersectionObserver(
        () => {
          scheduleCheck();
        },
        { threshold: [0, 0.25, 0.5, 0.75, 0.9, 0.98, 1] },
      );
      observer.observe(el);
    }

    window.addEventListener('scroll', scheduleCheck, { passive: true, capture: true });
    window.addEventListener('resize', scheduleCheck, { passive: true });

    // Defer initial check by one frame so CSS transition animates smoothly on first load
    // for containers that are already fully in view, while partially cut-off ones stay hidden.
    scheduleCheck();

    return cleanup;
  }, [visible]);

  return (
    <div ref={wrapperRef} className={className}>
      <div
        className={`dashboard-reveal ${visible ? 'is-visible' : ''} ${innerClassName}`}
        style={delayMs > 0 ? { transitionDelay: `${delayMs}ms` } : undefined}
      >
        {typeof children === 'function' ? children(visible) : children}
      </div>
    </div>
  );
};

export default DashboardReveal;
