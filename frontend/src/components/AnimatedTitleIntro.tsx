import React, { useState, useEffect, useEffectEvent, useLayoutEffect, useRef } from 'react';

export interface AnimatedTitleIntroProps {
  /**
   * Callback fired once the intro sequence has fully completed and unmounted.
   */
  onComplete?: () => void;
  /**
   * Total intro duration in milliseconds (default: 2600ms).
   */
  durationMs?: number;
  /**
   * Optional manual override to bypass intro immediately.
   */
  autoPlay?: boolean;
}

export const AnimatedTitleIntro: React.FC<AnimatedTitleIntroProps> = ({
  onComplete,
  durationMs = 2600,
  autoPlay = true,
}) => {
  const [phase, setPhase] = useState<'playing' | 'exiting' | 'skipping' | 'finished'>('playing');
  const containerRef = useRef<HTMLDialogElement>(null);
  const finish = useEffectEvent(() => {
    containerRef.current?.close();
    setPhase('finished');
    onComplete?.();
  });
  useLayoutEffect(() => {
    const dialog = containerRef.current!;
    dialog.showModal();
    return () => dialog.close();
  }, []);

  // Schedule just the current phase, including skip and live motion preference changes.
  useEffect(() => {
    if (phase === 'finished') return;
    const preference = window.matchMedia('(prefers-reduced-motion: reduce)');
    const simplify = () => {
      if (preference.matches) finish();
    };
    preference.addEventListener('change', simplify);
    let timer: number | undefined;
    if (phase !== 'playing') {
      timer = window.setTimeout(() => finish(), preference.matches ? 0 : phase === 'skipping' ? 150 : 550);
    } else if (autoPlay) {
      timer = preference.matches
        ? window.setTimeout(() => finish(), 400)
        : window.setTimeout(() => setPhase('exiting'), Math.max(0, durationMs - 550));
    }
    return () => {
      window.clearTimeout(timer);
      preference.removeEventListener('change', simplify);
    };
  }, [autoPlay, durationMs, phase]);

  const handleSkip = () => setPhase('skipping');
  if (phase === 'finished') return null;
  return (
    <dialog
      ref={containerRef}
      onCancel={(event) => { event.preventDefault(); handleSkip(); }}
      aria-label="MockInterview Editorial Introduction"
      aria-live="polite"
      className={`intro-replay fixed inset-0 z-[9999] flex flex-col items-center justify-center overflow-hidden select-none bg-[#F8F6F1] text-[#111111] p-6 transition-[opacity,scale] ${
        phase !== 'playing'
          ? phase === 'skipping'
            ? 'opacity-0 duration-150 pointer-events-none'
            : 'opacity-0 scale-[1.015] duration-550 ease-[cubic-bezier(0.4,0,0.2,1)] pointer-events-none'
          : 'opacity-100 scale-100 duration-500'
      }`}
      style={{
        background: 'radial-gradient(ellipse at 50% 50%, #FAF8F5 0%, #F8F6F1 60%, #EFECE6 100%)',
      }}
    >
      {/* Subtle architectural grid lines */}
      <div
        className="pointer-events-none absolute inset-0 opacity-40"
        style={{
          backgroundImage: `linear-gradient(to right, rgba(17,17,17,0.04) 1px, transparent 1px), linear-gradient(to bottom, rgba(17,17,17,0.04) 1px, transparent 1px)`,
          backgroundSize: '48px 48px',
        }}
      />

      {/* Editorial Specimen Meta Tag */}
      <div className="absolute top-6 left-6 sm:top-8 sm:left-8 z-20 hidden sm:flex items-center gap-2 text-[10px] font-mono tracking-widest text-[#111111]/50 uppercase">
        <span className="h-1.5 w-1.5 rounded-full bg-[#F59E0B]"></span>
        <span>Specimen 01 / Branded Intro</span>
      </div>

      {/* Discreet Skip Control in Top-Right */}
      <div className="absolute top-5 right-5 sm:top-8 sm:right-8 z-20">
        <button
          type="button"
          onClick={handleSkip}
          className="group inline-flex items-center gap-2 rounded-full border border-[#111111]/15 bg-[#FAF8F5]/90 px-3.5 py-1.5 text-xs font-medium text-[#111111] shadow-2xs backdrop-blur-md transition hover:border-[#3A0F34] hover:bg-white focus:outline-none focus-visible:ring-2 focus-visible:ring-[#3A0F34]"
          aria-label="Skip introduction animation"
        >
          <span>Skip Intro</span>
          <kbd className="rounded border border-[#111111]/20 bg-[#F8F6F1] px-1.5 py-0.5 text-[10px] font-mono text-[#3A0F34] transition-colors group-hover:border-[#F59E0B] group-hover:text-[#F59E0B]">
            Esc
          </kbd>
        </button>
      </div>

      {/* Centerpiece: Clean Two-Line Stacked Wordmark in Oversized Black Lettering on Warm Ivory */}
      <div className="relative z-10 m-auto flex flex-col items-center justify-center w-full max-w-5xl px-4 overflow-hidden select-none">
        <div className="flex flex-col items-center justify-center text-center w-full overflow-visible select-none leading-[0.90] sm:leading-[0.88]">
          {/* First Line: MOCK */}
          <div className="relative w-full flex items-center justify-center overflow-visible py-0.5 sm:py-1">
            {/* Translucent horizontal letter echoes behind MOCK */}
            <div
              aria-hidden="true"
              className="intro-echo intro-echo-4 absolute inset-0 flex items-center justify-center text-[#111111]/[0.06] font-serif font-bold uppercase tracking-[0.24em] select-none pointer-events-none"
              style={{
                fontSize: 'clamp(2.8rem, 11vw, 7.5rem)',
                lineHeight: 0.9,
              }}
            >
              MOCK
            </div>
            <div
              aria-hidden="true"
              className="intro-echo intro-echo-3 absolute inset-0 flex items-center justify-center text-[#111111]/[0.12] font-serif font-bold uppercase tracking-[0.24em] select-none pointer-events-none"
              style={{
                fontSize: 'clamp(2.8rem, 11vw, 7.5rem)',
                lineHeight: 0.9,
              }}
            >
              MOCK
            </div>
            <div
              aria-hidden="true"
              className="intro-echo intro-echo-2 absolute inset-0 flex items-center justify-center text-[#111111]/[0.22] font-serif font-bold uppercase tracking-[0.24em] select-none pointer-events-none"
              style={{
                fontSize: 'clamp(2.8rem, 11vw, 7.5rem)',
                lineHeight: 0.9,
              }}
            >
              MOCK
            </div>
            <div
              aria-hidden="true"
              className="intro-echo intro-echo-1 absolute inset-0 flex items-center justify-center text-[#111111]/[0.35] font-serif font-bold uppercase tracking-[0.24em] select-none pointer-events-none"
              style={{
                fontSize: 'clamp(2.8rem, 11vw, 7.5rem)',
                lineHeight: 0.9,
              }}
            >
              MOCK
            </div>

            {/* Crisp Ink Black lettering: MOCK */}
            <span
              className="intro-main-mock relative z-10 font-serif font-bold uppercase text-[#111111] drop-shadow-[0_4px_12px_rgba(0,0,0,0.08)] tracking-[0.24em] text-center whitespace-nowrap"
              style={{
                fontSize: 'clamp(2.8rem, 11vw, 7.5rem)',
                lineHeight: 0.9,
                fontVariationSettings: '"opsz" 96',
              }}
            >
              MOCK
            </span>
          </div>

          {/* Luminous Marigold & Deep Aubergine Refined Accent Horizon */}
          <div className="my-1.5 sm:my-2 flex items-center justify-center gap-2 select-none pointer-events-none opacity-90">
            <div className="h-[1px] w-12 sm:w-28 bg-gradient-to-r from-transparent via-[#3A0F34] to-transparent" />
            <div className="h-1.5 w-1.5 rounded-full bg-[#F59E0B] shadow-[0_0_8px_rgba(234,170,0,0.8)]" />
            <div className="h-[1px] w-12 sm:w-28 bg-gradient-to-r from-transparent via-[#3A0F34] to-transparent" />
          </div>

          {/* Second Line: INTERVIEW */}
          <div className="relative w-full flex items-center justify-center overflow-visible py-0.5 sm:py-1">
            {/* Translucent horizontal letter echoes behind INTERVIEW */}
            <div
              aria-hidden="true"
              className="intro-echo intro-echo-4 absolute inset-0 flex items-center justify-center text-[#111111]/[0.06] font-serif font-bold uppercase tracking-[0.14em] select-none pointer-events-none"
              style={{
                fontSize: 'clamp(2.8rem, 11vw, 7.5rem)',
                lineHeight: 0.9,
              }}
            >
              INTERVIEW
            </div>
            <div
              aria-hidden="true"
              className="intro-echo intro-echo-3 absolute inset-0 flex items-center justify-center text-[#111111]/[0.12] font-serif font-bold uppercase tracking-[0.14em] select-none pointer-events-none"
              style={{
                fontSize: 'clamp(2.8rem, 11vw, 7.5rem)',
                lineHeight: 0.9,
              }}
            >
              INTERVIEW
            </div>
            <div
              aria-hidden="true"
              className="intro-echo intro-echo-2 absolute inset-0 flex items-center justify-center text-[#111111]/[0.22] font-serif font-bold uppercase tracking-[0.14em] select-none pointer-events-none"
              style={{
                fontSize: 'clamp(2.8rem, 11vw, 7.5rem)',
                lineHeight: 0.9,
              }}
            >
              INTERVIEW
            </div>
            <div
              aria-hidden="true"
              className="intro-echo intro-echo-1 absolute inset-0 flex items-center justify-center text-[#111111]/[0.35] font-serif font-bold uppercase tracking-[0.14em] select-none pointer-events-none"
              style={{
                fontSize: 'clamp(2.8rem, 11vw, 7.5rem)',
                lineHeight: 0.9,
              }}
            >
              INTERVIEW
            </div>

            {/* Crisp Ink Black lettering: INTERVIEW */}
            <span
              className="intro-main-interview relative z-10 font-serif font-bold uppercase text-[#111111] drop-shadow-[0_4px_12px_rgba(0,0,0,0.08)] tracking-[0.14em] text-center whitespace-nowrap"
              style={{
                fontSize: 'clamp(2.8rem, 11vw, 7.5rem)',
                lineHeight: 0.9,
                fontVariationSettings: '"opsz" 96',
              }}
            >
              INTERVIEW
            </span>
          </div>

          {/* Subtitle Branded Monogram */}
          <div className="mt-4 sm:mt-5 flex items-center justify-center gap-2 text-xs font-mono tracking-widest text-[#3A0F34] uppercase font-semibold">
            <span>AI Technical Mock Interviewer</span>
            <span className="text-[#F59E0B]">•</span>
            <span>Edition 2026</span>
          </div>
        </div>
      </div>
    </dialog>
  );
};
