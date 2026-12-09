import React from 'react';
import { BellRing, RotateCcw } from 'lucide-react';
import { ActiveBuzzEvent } from '../hooks/useBuzzerHost';
import { TeamColorKey } from '../types/game';

interface BuzzerOverlayProps {
  activeBuzz: ActiveBuzzEvent | null;
  remainingMs: number;
  lockoutDurationMs: number;
  onResetBuzzer: () => void;
}

const BUZZER_THEME_BY_COLOR: Record<
  TeamColorKey,
  {
    border: string;
    bg: string;
    glow: string;
    badgeBg: string;
    badgeText: string;
    titleText: string;
    barBg: string;
    iconWrap: string;
  }
> = {
  amber: {
    border: 'border-amber-400',
    bg: 'bg-gradient-to-r from-[#2D1F06]/97 via-[#1D1508]/97 to-[#2D1F06]/97',
    glow: 'shadow-[0_0_60px_rgba(251,191,36,0.5)]',
    badgeBg: 'bg-amber-400/20 border-amber-400/60',
    badgeText: 'text-amber-300',
    titleText: 'text-amber-300',
    barBg: 'bg-amber-400',
    iconWrap: 'bg-amber-400 text-slate-950',
  },
  sky: {
    border: 'border-sky-400',
    bg: 'bg-gradient-to-r from-[#072136]/97 via-[#091829]/97 to-[#072136]/97',
    glow: 'shadow-[0_0_60px_rgba(56,189,248,0.5)]',
    badgeBg: 'bg-sky-400/20 border-sky-400/60',
    badgeText: 'text-sky-300',
    titleText: 'text-sky-300',
    barBg: 'bg-sky-400',
    iconWrap: 'bg-sky-400 text-slate-950',
  },
  emerald: {
    border: 'border-emerald-400',
    bg: 'bg-gradient-to-r from-[#06291D]/97 via-[#081C17]/97 to-[#06291D]/97',
    glow: 'shadow-[0_0_60px_rgba(52,211,153,0.5)]',
    badgeBg: 'bg-emerald-400/20 border-emerald-400/60',
    badgeText: 'text-emerald-300',
    titleText: 'text-emerald-300',
    barBg: 'bg-emerald-400',
    iconWrap: 'bg-emerald-400 text-slate-950',
  },
  rose: {
    border: 'border-rose-400',
    bg: 'bg-gradient-to-r from-[#360B17]/97 via-[#210A12]/97 to-[#360B17]/97',
    glow: 'shadow-[0_0_60px_rgba(251,113,133,0.5)]',
    badgeBg: 'bg-rose-400/20 border-rose-400/60',
    badgeText: 'text-rose-300',
    titleText: 'text-rose-300',
    barBg: 'bg-rose-400',
    iconWrap: 'bg-rose-400 text-slate-950',
  },
};

export const BuzzerOverlay: React.FC<BuzzerOverlayProps> = ({
  activeBuzz,
  remainingMs,
  lockoutDurationMs,
  onResetBuzzer,
}) => {
  if (!activeBuzz) return null;

  const theme = BUZZER_THEME_BY_COLOR[activeBuzz.teamColor] || BUZZER_THEME_BY_COLOR.amber;
  const secondsLeft = Math.max(1, Math.ceil(remainingMs / 1000));
  const progressPct =
    lockoutDurationMs > 0
      ? Math.min(100, Math.max(0, (remainingMs / lockoutDurationMs) * 100))
      : 0;

  return (
    <div
      role="alert"
      aria-live="assertive"
      className="pointer-events-none fixed inset-x-0 top-16 z-[60] flex justify-center px-4 sm:top-20"
    >
      <div
        className={`pointer-events-auto animate-quiz-pop w-full max-w-2xl overflow-hidden rounded-2xl border-2 backdrop-blur-md ${theme.border} ${theme.bg} ${theme.glow}`}
      >
        <div className="flex flex-wrap items-center justify-between gap-4 px-5 py-4 sm:px-6 sm:py-5">
          {/* Left: Bell Icon + Winner Team Info */}
          <div className="flex items-center gap-4 min-w-0">
            <div
              className={`flex h-14 w-14 shrink-0 items-center justify-center rounded-2xl shadow-lg ${theme.iconWrap}`}
            >
              <BellRing className="h-8 w-8 animate-bounce" strokeWidth={2.4} />
            </div>

            <div className="min-w-0">
              <div className="flex items-center gap-2">
                <span
                  className={`inline-flex items-center rounded-md border px-2 py-0.5 text-[11px] font-extrabold tracking-wider uppercase ${theme.badgeBg} ${theme.badgeText}`}
                >
                  Bel Pertama Masuk
                </span>
                <span className="text-xs font-semibold text-slate-300">
                  Tim {activeBuzz.teamId}
                </span>
              </div>
              <h2
                className={`mt-1 truncate font-display text-3xl sm:text-4xl font-extrabold tracking-tight ${theme.titleText}`}
              >
                {activeBuzz.teamName}
              </h2>
            </div>
          </div>

          {/* Right: 5-Second Lockout Countdown + Manual Reset Button */}
          <div className="flex items-center gap-3 shrink-0 ml-auto">
            <div className="text-right">
              <p className="text-[10px] font-semibold uppercase tracking-wider text-slate-300">
                Kunci Bel
              </p>
              <p className="font-mono-num text-3xl font-extrabold leading-none text-white">
                {secondsLeft}
                <span className="ml-0.5 text-sm font-semibold text-slate-300">dtk</span>
              </p>
            </div>

            <button
              type="button"
              onClick={onResetBuzzer}
              title="Buka kunci bel sekarang agar tim lain dapat memencet bel"
              className="inline-flex h-10 items-center gap-1.5 rounded-xl border border-white/25 bg-white/10 px-3.5 text-xs font-bold text-white transition-colors hover:bg-white/20 active:scale-[0.98] whitespace-nowrap focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-white"
            >
              <RotateCcw className="h-3.5 w-3.5" />
              <span>Reset Bel</span>
            </button>
          </div>
        </div>

        {/* Smooth 5-second Lockout Progress Bar */}
        <div className="h-1.5 w-full bg-black/45">
          <div
            className={`h-full transition-[width] duration-100 ease-linear ${theme.barBg}`}
            style={{ width: `${progressPct}%` }}
          />
        </div>
      </div>
    </div>
  );
};
