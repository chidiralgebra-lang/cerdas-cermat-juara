import React, { useEffect, useMemo } from 'react';
import { CheckCircle2, XCircle } from 'lucide-react';
import { FeedbackBannerState } from '../types/game';

interface FeedbackOverlayProps {
  feedback: FeedbackBannerState | null;
  onDismiss: () => void;
}

const CONFETTI_COLORS = ['#FBBF24', '#34D399', '#38BDF8', '#F472B6', '#A78BFA', '#FFFFFF'];

export const FeedbackOverlay: React.FC<FeedbackOverlayProps> = ({ feedback, onDismiss }) => {
  useEffect(() => {
    if (!feedback) return;
    const timer = window.setTimeout(onDismiss, feedback.type === 'correct' ? 2100 : 1750);
    return () => window.clearTimeout(timer);
  }, [feedback, onDismiss]);

  const confettiPieces = useMemo(() => {
    if (!feedback || feedback.type !== 'correct') return [];
    return Array.from({ length: 42 }, (_, i) => {
      const angle = (Math.PI * 2 * i) / 42 + (i % 3) * 0.14;
      const dist = 160 + (i % 7) * 55;
      const tx = Math.round(Math.cos(angle) * dist);
      const ty = Math.round(Math.sin(angle) * dist + 40);
      const rot = (i % 2 === 0 ? 1 : -1) * (360 + (i % 5) * 90);
      const color = CONFETTI_COLORS[i % CONFETTI_COLORS.length];
      const w = 8 + (i % 3) * 4;
      const h = 10 + (i % 4) * 3;
      const delay = (i % 6) * 28;
      return { id: i, tx, ty, rot, color, w, h, delay };
    });
  }, [feedback]);

  if (!feedback) return null;

  const isCorrect = feedback.type === 'correct';
  const formattedDelta =
    feedback.pointDelta > 0
      ? `+${feedback.pointDelta} Poin`
      : feedback.pointDelta < 0
      ? `${feedback.pointDelta} Poin`
      : '0 Poin';

  return (
    <div
      role="status"
      aria-live="assertive"
      onClick={onDismiss}
      className="fixed inset-0 z-50 flex items-center justify-center p-6 cursor-pointer bg-[#050912]/75 backdrop-blur-sm"
    >
      {/* Radial Broadcast Glow */}
      <div
        className={`pointer-events-none absolute inset-0 ${
          isCorrect
            ? 'bg-[radial-gradient(circle_at_center,rgba(16,185,129,0.28)_0%,rgba(245,158,11,0.14)_38%,transparent_72%)]'
            : 'bg-[radial-gradient(circle_at_center,rgba(239,68,68,0.32)_0%,rgba(127,29,29,0.12)_45%,transparent_75%)]'
        }`}
      />

      {/* Confetti Burst on Correct */}
      {isCorrect && (
        <div className="pointer-events-none fixed inset-0 flex items-center justify-center overflow-hidden">
          {confettiPieces.map((p) => (
            <span
              key={p.id}
              className="animate-confetti absolute rounded-xs"
              style={
                {
                  width: `${p.w}px`,
                  height: `${p.h}px`,
                  backgroundColor: p.color,
                  animationDelay: `${p.delay}ms`,
                  '--tx': `${p.tx}px`,
                  '--ty': `${p.ty}px`,
                  '--rot': `${p.rot}deg`,
                } as React.CSSProperties
              }
            />
          ))}
        </div>
      )}

      {/* Center Stage Broadcast Banner */}
      <div
        className={`relative w-full max-w-xl rounded-2xl border px-8 py-10 text-center shadow-2xl ${
          isCorrect
            ? 'animate-quiz-pop border-amber-400/70 bg-gradient-to-b from-[#0E2B24] via-[#0B1F1D] to-[#08151A] shadow-[0_0_70px_rgba(16,185,129,0.45)]'
            : 'animate-quiz-shake border-rose-500/70 bg-gradient-to-b from-[#331018] via-[#210B12] to-[#13080D] shadow-[0_0_70px_rgba(239,68,68,0.45)]'
        }`}
      >
        <div className="mx-auto mb-4 flex h-18 w-18 items-center justify-center rounded-full bg-white/5 ring-1 ring-white/15">
          {isCorrect ? (
            <CheckCircle2 className="h-11 w-11 text-emerald-400" strokeWidth={2.2} />
          ) : (
            <XCircle className="h-11 w-11 text-rose-400" strokeWidth={2.2} />
          )}
        </div>

        <h2
          className={`font-display text-5xl sm:text-6xl font-extrabold tracking-tight ${
            isCorrect
              ? 'bg-gradient-to-r from-emerald-300 via-amber-200 to-amber-400 bg-clip-text text-transparent'
              : 'text-rose-400'
          }`}
        >
          {isCorrect ? 'Jawaban Benar' : 'Jawaban Salah'}
        </h2>

        <div className="mt-4 flex items-center justify-center gap-3 text-base sm:text-lg font-medium text-slate-200">
          <span>{feedback.teamName}</span>
          <span aria-hidden="true" className="text-slate-500">·</span>
          <span
            className={`font-mono-num font-bold ${
              feedback.pointDelta > 0
                ? 'text-amber-300'
                : feedback.pointDelta < 0
                ? 'text-rose-300'
                : 'text-slate-300'
            }`}
          >
            {formattedDelta}
          </span>
        </div>

        {feedback.subtitle && (
          <p className="mt-2 text-sm text-slate-300/90">{feedback.subtitle}</p>
        )}

        <p className="mt-6 text-xs text-slate-400">Ketuk layar untuk melanjutkan</p>
      </div>
    </div>
  );
};
