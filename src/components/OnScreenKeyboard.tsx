import React from 'react';
import { Delete, Send, RotateCcw, Space } from 'lucide-react';
import { quizAudio } from '../utils/audio';

interface NumpadKeyboardProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  submitLabel?: string;
}

export const NumpadKeyboard: React.FC<NumpadKeyboardProps> = ({
  value,
  onChange,
  onSubmit,
  disabled = false,
  submitLabel = 'Kirim Jawaban',
}) => {
  const handleKey = (char: string) => {
    if (disabled) return;
    quizAudio.playClick();
    if (char === '-') {
      // Allow minus at start or toggle leading minus smoothly
      if (value.startsWith('-')) {
        onChange(value.slice(1));
      } else {
        onChange('-' + value);
      }
      return;
    }
    if ((char === '.' || char === ',') && (value.includes('.') || value.includes(','))) {
      return;
    }
    if (value.length >= 16) return;
    onChange(value + char);
  };

  const handleBackspace = () => {
    if (disabled || !value) return;
    quizAudio.playClick();
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled || !value) return;
    quizAudio.playClick();
    onChange('');
  };

  const keys = ['7', '8', '9', '4', '5', '6', '1', '2', '3', '-', '0', '.'];

  return (
    <div className="space-y-3 select-none">
      <div className="grid grid-cols-3 gap-2.5">
        {keys.map((k) => (
          <button
            key={k}
            type="button"
            disabled={disabled}
            onClick={() => handleKey(k)}
            className="h-14 rounded-xl border border-slate-700/80 bg-[#15223C] font-mono-num text-2xl font-bold text-slate-100 transition-all duration-150 hover:border-amber-400/60 hover:bg-[#1C2D4F] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          >
            {k === '-' ? '−' : k}
          </button>
        ))}
      </div>

      <div className="grid grid-cols-3 gap-2.5">
        <button
          type="button"
          disabled={disabled}
          onClick={() => handleKey(',')}
          className="h-12 rounded-xl border border-slate-700/80 bg-[#15223C] font-mono-num text-xl font-bold text-slate-200 transition-all duration-150 hover:border-amber-400/60 hover:bg-[#1C2D4F] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          title="Koma desimal"
        >
          ,
        </button>

        <button
          type="button"
          disabled={disabled || !value}
          onClick={handleBackspace}
          className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#1B2741] text-sm font-semibold text-slate-200 transition-all duration-150 hover:border-rose-400/60 hover:bg-rose-950/50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
          aria-label="Hapus satu karakter"
        >
          <Delete className="h-5 w-5" />
          <span>Hapus</span>
        </button>

        <button
          type="button"
          disabled={disabled || !value}
          onClick={handleClear}
          className="flex h-12 items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#1B2741] text-sm font-semibold text-slate-300 transition-all duration-150 hover:border-slate-500 hover:bg-slate-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
        >
          <RotateCcw className="h-4 w-4" />
          <span>Reset</span>
        </button>
      </div>

      <button
        type="button"
        disabled={disabled || !value.trim()}
        onClick={() => {
          quizAudio.playClick();
          onSubmit();
        }}
        className="flex h-14 w-full items-center justify-center gap-2.5 rounded-xl bg-amber-400 px-6 text-base font-bold text-slate-950 transition-all duration-150 hover:bg-amber-300 active:scale-[0.99] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
      >
        <Send className="h-5 w-5" />
        <span>{submitLabel}</span>
      </button>
    </div>
  );
};

interface FullGameKeyboardProps {
  value: string;
  onChange: (next: string) => void;
  onSubmit: () => void;
  disabled?: boolean;
  compact?: boolean;
}

const MATH_SYMBOLS = ['+', '-', '×', '÷', '/', '.', ',', '=', '^', '(', ')', '%', '√', 'π'];
const NUMBER_ROW = ['1', '2', '3', '4', '5', '6', '7', '8', '9', '0'];
const LETTER_ROWS = [
  ['Q', 'W', 'E', 'R', 'T', 'Y', 'U', 'I', 'O', 'P'],
  ['A', 'S', 'D', 'F', 'G', 'H', 'J', 'K', 'L'],
  ['Z', 'X', 'C', 'V', 'B', 'N', 'M'],
];

export const FullGameKeyboard: React.FC<FullGameKeyboardProps> = ({
  value,
  onChange,
  onSubmit,
  disabled = false,
  compact = false,
}) => {
  const append = (char: string) => {
    if (disabled || value.length >= 48) return;
    quizAudio.playClick();
    onChange(value + char);
  };

  const handleBackspace = () => {
    if (disabled || !value) return;
    quizAudio.playClick();
    onChange(value.slice(0, -1));
  };

  const handleClear = () => {
    if (disabled || !value) return;
    quizAudio.playClick();
    onChange('');
  };

  const keyBase =
    'flex items-center justify-center rounded-lg border border-slate-700/80 bg-[#15223C] font-semibold text-slate-100 transition-all duration-150 hover:border-amber-400/60 hover:bg-[#1E3156] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400';

  const symHeight = compact ? 'h-8 xl:h-9 text-sm xl:text-base' : 'h-10 text-base';
  const numHeight = compact ? 'h-8 xl:h-10 text-base xl:text-lg' : 'h-11 text-lg';
  const letterHeight = compact ? 'h-8 xl:h-10 text-sm xl:text-base' : 'h-11 text-base';
  const actionHeight = compact ? 'h-9 xl:h-11' : 'h-12';

  return (
    <div className={`${compact ? 'space-y-1.5' : 'space-y-2.5'} select-none`}>
      {/* Row 1: Math Symbols */}
      <div className="grid grid-cols-7 sm:grid-cols-14 gap-1.5">
        {MATH_SYMBOLS.map((sym) => (
          <button
            key={sym}
            type="button"
            disabled={disabled}
            onClick={() => append(sym)}
            className={`${keyBase} ${symHeight} bg-[#101C33] font-mono-num text-amber-300`}
          >
            {sym}
          </button>
        ))}
      </div>

      {/* Row 2: Digits 0-9 */}
      <div className="grid grid-cols-10 gap-1.5">
        {NUMBER_ROW.map((num) => (
          <button
            key={num}
            type="button"
            disabled={disabled}
            onClick={() => append(num)}
            className={`${keyBase} ${numHeight} font-mono-num font-bold`}
          >
            {num}
          </button>
        ))}
      </div>

      {/* Row 3-5: QWERTY Letters */}
      <div className="space-y-1.5">
        <div className="grid grid-cols-10 gap-1.5">
          {LETTER_ROWS[0].map((ch) => (
            <button
              key={ch}
              type="button"
              disabled={disabled}
              onClick={() => append(ch)}
              className={`${keyBase} ${letterHeight}`}
            >
              {ch}
            </button>
          ))}
        </div>

        <div className="mx-auto grid max-w-[92%] grid-cols-9 gap-1.5">
          {LETTER_ROWS[1].map((ch) => (
            <button
              key={ch}
              type="button"
              disabled={disabled}
              onClick={() => append(ch)}
              className={`${keyBase} ${letterHeight}`}
            >
              {ch}
            </button>
          ))}
        </div>

        <div className="mx-auto flex max-w-[96%] items-center justify-center gap-1.5">
          {LETTER_ROWS[2].map((ch) => (
            <button
              key={ch}
              type="button"
              disabled={disabled}
              onClick={() => append(ch)}
              className={`${keyBase} ${letterHeight} flex-1`}
            >
              {ch}
            </button>
          ))}
          <button
            type="button"
            disabled={disabled || !value}
            onClick={handleBackspace}
            className={`flex ${letterHeight} items-center justify-center gap-1.5 rounded-lg border border-slate-700/80 bg-[#1E2B48] px-3.5 text-xs sm:text-sm font-semibold text-slate-200 transition-all duration-150 hover:border-rose-400/60 hover:bg-rose-950/50 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400`}
            aria-label="Hapus karakter terakhir"
          >
            <Delete className="h-4 w-4" />
            <span className="hidden sm:inline">Hapus</span>
          </button>
        </div>
      </div>

      {/* Bottom Action Bar: Clear, Space, Submit */}
      <div className={`grid grid-cols-12 gap-2 ${compact ? 'pt-0.5' : 'pt-1'}`}>
        <button
          type="button"
          disabled={disabled || !value}
          onClick={handleClear}
          className={`col-span-3 flex ${actionHeight} items-center justify-center gap-1.5 rounded-xl border border-slate-700/80 bg-[#15223C] text-xs sm:text-sm font-semibold text-slate-300 transition-all duration-150 hover:border-slate-500 hover:bg-slate-800 active:scale-95 disabled:cursor-not-allowed disabled:opacity-40`}
        >
          <RotateCcw className="h-4 w-4" />
          <span>Bersihkan</span>
        </button>

        <button
          type="button"
          disabled={disabled}
          onClick={() => append(' ')}
          className={`col-span-5 flex ${actionHeight} items-center justify-center gap-2 rounded-xl border border-slate-700/80 bg-[#15223C] text-xs sm:text-sm font-semibold text-slate-200 transition-all duration-150 hover:border-amber-400/60 hover:bg-[#1E3156] active:scale-95 disabled:cursor-not-allowed disabled:opacity-40`}
        >
          <Space className="h-4 w-4" />
          <span>Spasi</span>
        </button>

        <button
          type="button"
          disabled={disabled || !value.trim()}
          onClick={() => {
            quizAudio.playClick();
            onSubmit();
          }}
          className={`col-span-4 flex ${actionHeight} items-center justify-center gap-2 rounded-xl bg-amber-400 px-4 text-sm sm:text-base font-bold text-slate-950 transition-all duration-150 hover:bg-amber-300 active:scale-[0.98] disabled:cursor-not-allowed disabled:bg-slate-700 disabled:text-slate-400`}
        >
          <Send className="h-4 w-4" />
          <span>Kirim</span>
        </button>
      </div>
    </div>
  );
};
