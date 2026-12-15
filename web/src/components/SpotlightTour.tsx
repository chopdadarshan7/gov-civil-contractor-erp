import { useCallback, useEffect, useLayoutEffect, useMemo, useRef, useState } from 'react';
import { createPortal } from 'react-dom';
import { ArrowLeft, ArrowRight, Check, X } from 'lucide-react';

export interface TourStep {
  selector: string;
  title: string;
  description: string;
  badge?: string;
  route?: string;
}

interface SpotlightTourProps {
  steps: TourStep[];
  onClose: () => void;
  onNavigate?: (to: string) => void;
}

interface RectBox {
  top: number;
  left: number;
  width: number;
  height: number;
}

const PAD = 8;

/**
 * Interactive spotlight walkthrough: turns the entire viewport black except
 * the active target element, letting users step through one item at a time.
 */
export function SpotlightTour({ steps, onClose, onNavigate }: SpotlightTourProps) {
  // Keep only steps whose target element exists and is visible in the current layout.
  const activeSteps = useMemo(() => {
    return steps.filter((s) => {
      const el = document.querySelector(s.selector) as HTMLElement | null;
      if (!el) return false;
      const r = el.getBoundingClientRect();
      return r.width > 0 && r.height > 0;
    });
  }, [steps]);

  const [index, setIndex] = useState(0);
  const [rect, setRect] = useState<RectBox | null>(null);
  const cardRef = useRef<HTMLDivElement | null>(null);
  const [cardSize, setCardSize] = useState({ width: 320, height: 210 });

  const current = activeSteps[index];

  const measure = useCallback(() => {
    if (!current) return;
    const el = document.querySelector(current.selector) as HTMLElement | null;
    if (!el) {
      setRect(null);
      return;
    }
    const r = el.getBoundingClientRect();
    if (r.width === 0 || r.height === 0) {
      setRect(null);
      return;
    }
    setRect({ top: r.top, left: r.left, width: r.width, height: r.height });
  }, [current]);

  useEffect(() => {
    if (!current) {
      onClose();
      return;
    }
    if (current.route && onNavigate) {
      onNavigate(current.route);
    }
    const el = document.querySelector(current.selector) as HTMLElement | null;
    if (el) {
      el.scrollIntoView({ block: 'nearest', inline: 'nearest' });
    }
    const raf = requestAnimationFrame(measure);
    const t = setTimeout(measure, 120);
    return () => {
      cancelAnimationFrame(raf);
      clearTimeout(t);
    };
  }, [current, measure, onClose, onNavigate]);

  useEffect(() => {
    window.addEventListener('resize', measure);
    window.addEventListener('scroll', measure, true);
    return () => {
      window.removeEventListener('resize', measure);
      window.removeEventListener('scroll', measure, true);
    };
  }, [measure]);

  useLayoutEffect(() => {
    if (!cardRef.current) return;
    const r = cardRef.current.getBoundingClientRect();
    setCardSize({ width: r.width, height: r.height });
  }, [index, rect]);

  useEffect(() => {
    const onKey = (e: KeyboardEvent) => {
      if (e.key === 'Escape') onClose();
      if (e.key === 'ArrowRight' || e.key === 'Enter') {
        if (index + 1 >= activeSteps.length) onClose();
        else setIndex((i) => i + 1);
      }
      if (e.key === 'ArrowLeft' && index > 0) {
        setIndex((i) => i - 1);
      }
    };
    window.addEventListener('keydown', onKey);
    return () => window.removeEventListener('keydown', onKey);
  }, [activeSteps.length, index, onClose]);

  if (!current) return null;

  const vw = window.innerWidth;
  const vh = window.innerHeight;
  const cw = Math.min(340, vw - 24);
  const ch = cardSize.height || 210;

  let cardTop = Math.max(16, (vh - ch) / 2);
  let cardLeft = Math.max(12, (vw - cw) / 2);

  if (rect) {
    const isLeftRailItem = rect.left < 120 && rect.width < 120;
    if (isLeftRailItem && rect.left + rect.width + PAD + 16 + cw < vw - 12) {
      cardLeft = rect.left + rect.width + PAD + 16;
      cardTop = Math.min(Math.max(16, rect.top - 12), vh - ch - 16);
    } else if (rect.top + rect.height + PAD + 14 + ch < vh - 12) {
      cardTop = rect.top + rect.height + PAD + 14;
      cardLeft = Math.min(Math.max(12, rect.left), vw - cw - 12);
    } else if (rect.top - PAD - 14 - ch > 12) {
      cardTop = rect.top - PAD - 14 - ch;
      cardLeft = Math.min(Math.max(12, rect.left), vw - cw - 12);
    } else {
      cardTop = Math.max(16, vh - ch - 20);
      cardLeft = Math.min(Math.max(12, rect.left), vw - cw - 12);
    }
  }

  const isLast = index === activeSteps.length - 1;

  return createPortal(
    <div className="fixed inset-0 z-[80]">
      {/* Click-blocker outside the spotlight; keeps focus on stepping through the tour */}
      <div className="fixed inset-0" onClick={onClose} />

      {/* Spotlight cutout: transparent window keeping target bright white while everything else turns black */}
      {rect ? (
        <div
          className="fixed pointer-events-none transition-all duration-300 ease-out"
          style={{
            top: Math.max(4, rect.top - PAD),
            left: Math.max(4, rect.left - PAD),
            width: rect.width + PAD * 2,
            height: rect.height + PAD * 2,
            borderRadius: 18,
            boxShadow: '0 0 0 9999px rgba(0, 0, 0, 0.84), 0 0 0 2.5px #ffffff',
          }}
        />
      ) : (
        <div className="fixed inset-0 bg-black/85 pointer-events-none" />
      )}

      {/* White Guide Card */}
      <div
        ref={cardRef}
        onClick={(e) => e.stopPropagation()}
        style={{ top: cardTop, left: cardLeft, width: cw }}
        className="fixed z-10 bg-white rounded-3xl border border-[#e7e6e1] shadow-2xl p-5 transition-all duration-300 ease-out"
      >
        <div className="flex items-center justify-between gap-2 mb-2.5">
          <div className="flex items-center gap-1.5">
            <span className="px-2.5 py-0.5 rounded-full bg-[#141a16] text-white text-[10px] font-bold">
              Step {index + 1} / {activeSteps.length}
            </span>
            {current.badge && (
              <span className="px-2.5 py-0.5 rounded-full bg-[#e8f5ee] text-[#1a4d3e] text-[10px] font-bold">
                {current.badge}
              </span>
            )}
          </div>
          <button
            type="button"
            onClick={onClose}
            aria-label="Close guide"
            className="w-7 h-7 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-[#71716d] hover:text-[#141a16] flex items-center justify-center transition"
          >
            <X className="w-3.5 h-3.5" />
          </button>
        </div>

        <h4 className="text-sm font-bold text-[#141a16] leading-snug">{current.title}</h4>
        <p className="text-xs text-[#52524e] mt-1.5 leading-relaxed">{current.description}</p>

        {/* Step dots */}
        <div className="flex items-center gap-1.5 mt-4 mb-3">
          {activeSteps.map((s, i) => (
            <button
              key={s.selector}
              type="button"
              onClick={() => setIndex(i)}
              aria-label={`Go to step ${i + 1}`}
              className={`h-1.5 rounded-full transition-all ${
                i === index ? 'w-5 bg-[#1a4d3e]' : 'w-1.5 bg-[#d6d4cc] hover:bg-[#9c9b96]'
              }`}
            />
          ))}
        </div>

        <div className="flex items-center justify-between gap-2 pt-2 border-t border-[#efeee9]">
          <button
            type="button"
            onClick={onClose}
            className="text-[11px] font-semibold text-[#71716d] hover:text-[#141a16] px-2 py-1"
          >
            Skip
          </button>
          <div className="flex items-center gap-1.5">
            {index > 0 && (
              <button
                type="button"
                onClick={() => setIndex((i) => i - 1)}
                className="inline-flex items-center gap-1 px-3 py-1.5 rounded-full bg-[#f4f3ef] hover:bg-[#e7e6e1] text-[#141a16] text-xs font-bold transition"
              >
                <ArrowLeft className="w-3.5 h-3.5" /> Back
              </button>
            )}
            <button
              type="button"
              onClick={() => {
                if (isLast) onClose();
                else setIndex((i) => i + 1);
              }}
              className="inline-flex items-center gap-1 px-4 py-1.5 rounded-full bg-[#1a4d3e] hover:bg-[#141a16] text-white text-xs font-bold transition"
            >
              {isLast ? (
                <>
                  Done <Check className="w-3.5 h-3.5" />
                </>
              ) : (
                <>
                  Next <ArrowRight className="w-3.5 h-3.5" />
                </>
              )}
            </button>
          </div>
        </div>
      </div>
    </div>,
    document.body
  );
}
