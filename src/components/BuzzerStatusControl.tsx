import React, { useEffect, useRef, useState } from 'react';
import { Bell, Check, Copy, RefreshCw, SlidersHorizontal, Wifi, WifiOff, X } from 'lucide-react';
import { BuzzerConnectionStatus } from '../hooks/useBuzzerHost';
import { quizAudio } from '../utils/audio';

interface BuzzerStatusControlProps {
  roomCode: string;
  status: BuzzerConnectionStatus;
  statusError: string | null;
  connectedCount: number;
  isLocked: boolean;
  onChangeRoomCode: (nextCode: string) => boolean;
  onRegenerateRoomCode: () => void;
  onResetBuzzer: () => void;
}

export const BuzzerStatusControl: React.FC<BuzzerStatusControlProps> = ({
  roomCode,
  status,
  statusError,
  connectedCount,
  isLocked,
  onChangeRoomCode,
  onRegenerateRoomCode,
  onResetBuzzer,
}) => {
  const [isOpen, setIsOpen] = useState(false);
  const [copied, setCopied] = useState(false);
  const [codeDraft, setCodeDraft] = useState(roomCode);
  const [draftError, setDraftError] = useState<string | null>(null);
  const containerRef = useRef<HTMLDivElement | null>(null);

  useEffect(() => {
    setCodeDraft(roomCode);
  }, [roomCode]);

  useEffect(() => {
    if (!isOpen) return;
    const handleOutsideClick = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setIsOpen(false);
      }
    };
    document.addEventListener('mousedown', handleOutsideClick);
    return () => document.removeEventListener('mousedown', handleOutsideClick);
  }, [isOpen]);

  const handleCopy = async (e?: React.MouseEvent) => {
    if (e) e.stopPropagation();
    quizAudio.playClick();
    try {
      await navigator.clipboard.writeText(roomCode);
      setCopied(true);
      window.setTimeout(() => setCopied(false), 1800);
    } catch {
      // Clipboard may be unavailable in restricted contexts
    }
  };

  const handleApplyCode = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = codeDraft
      .trim()
      .toUpperCase()
      .replace(/[^A-Z0-9-]/g, '');
    if (cleaned.length < 3) {
      setDraftError('Minimal 3 karakter (huruf/angka).');
      return;
    }
    setDraftError(null);
    quizAudio.playClick();
    onChangeRoomCode(cleaned);
  };

  const statusDotClass =
    status === 'ready'
      ? connectedCount > 0
        ? 'bg-emerald-400'
        : 'bg-sky-400'
      : status === 'error'
      ? 'bg-rose-400'
      : 'bg-amber-400 animate-pulse';

  const statusLabel =
    status === 'ready'
      ? connectedCount > 0
        ? `${connectedCount} Bel Terhubung`
        : 'Siap Terhubung'
      : status === 'reconnecting'
      ? 'Menghubungkan Ulang...'
      : status === 'error'
      ? 'Koneksi Bermasalah'
      : 'Menyiapkan...';

  return (
    <div ref={containerRef} className="relative shrink-0">
      <div className="flex items-center rounded-lg border border-slate-700/90 bg-[#0C162A] p-0.5 text-xs">
        <button
          type="button"
          onClick={() => {
            quizAudio.playClick();
            setIsOpen((prev) => !prev);
          }}
          title="Pengaturan Kode Ruang Bel Real-Time"
          className="flex items-center gap-2 rounded-md px-2.5 py-1.5 text-left transition-colors hover:bg-slate-800/80 whitespace-nowrap"
        >
          <span className={`h-2 w-2 shrink-0 rounded-full ${statusDotClass}`} />
          <Bell className="h-3.5 w-3.5 shrink-0 text-amber-400" />
          <span className="hidden lg:inline text-slate-400">Bel:</span>
          <span className="font-mono-num font-extrabold tracking-wider text-amber-300">
            {roomCode}
          </span>
          <span className="rounded bg-slate-800 px-1.5 py-0.5 font-mono-num text-[11px] font-bold text-slate-200">
            {connectedCount}
          </span>
        </button>

        <button
          type="button"
          onClick={handleCopy}
          title="Salin Kode Ruang Bel"
          aria-label="Salin Kode Ruang Bel"
          className="flex h-7 w-7 items-center justify-center rounded-md text-slate-300 transition-colors hover:bg-slate-800 hover:text-amber-300"
        >
          {copied ? (
            <Check className="h-3.5 w-3.5 text-emerald-400" />
          ) : (
            <Copy className="h-3.5 w-3.5" />
          )}
        </button>
      </div>

      {/* Compact Popover for Room Code Editing & Live Status */}
      {isOpen && (
        <div className="absolute right-0 top-full z-50 mt-2 w-80 rounded-2xl border border-slate-700 bg-[#0B1426] p-4 shadow-2xl">
          <div className="flex items-center justify-between gap-2 border-b border-slate-800 pb-2.5">
            <div className="flex items-center gap-2">
              {status === 'error' ? (
                <WifiOff className="h-4 w-4 text-rose-400" />
              ) : (
                <Wifi className="h-4 w-4 text-emerald-400" />
              )}
              <h3 className="text-sm font-bold text-white">Penerima Bel Real-Time</h3>
            </div>
            <button
              type="button"
              onClick={() => setIsOpen(false)}
              aria-label="Tutup pengaturan bel"
              className="flex h-7 w-7 items-center justify-center rounded-lg text-slate-400 hover:bg-slate-800 hover:text-white"
            >
              <X className="h-4 w-4" />
            </button>
          </div>

          <div className="mt-3 space-y-3">
            {/* Active Code & Connection Summary */}
            <div className="flex items-center justify-between rounded-xl border border-slate-800 bg-[#070D19] px-3.5 py-2.5">
              <div>
                <p className="text-[11px] text-slate-400">Kode Ruang Bel Aktif</p>
                <p className="font-mono-num text-xl font-extrabold tracking-widest text-amber-300">
                  {roomCode}
                </p>
              </div>
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  onClick={handleCopy}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-amber-400/50 bg-amber-400/15 px-2.5 text-xs font-bold text-amber-200 hover:bg-amber-400/25"
                >
                  {copied ? (
                    <>
                      <Check className="h-3.5 w-3.5 text-emerald-300" />
                      <span>Disalin</span>
                    </>
                  ) : (
                    <>
                      <Copy className="h-3.5 w-3.5" />
                      <span>Salin</span>
                    </>
                  )}
                </button>
                <button
                  type="button"
                  onClick={() => {
                    quizAudio.playClick();
                    onRegenerateRoomCode();
                  }}
                  title="Buat kode acak baru"
                  aria-label="Buat kode acak baru"
                  className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-slate-800/80 text-slate-200 hover:border-slate-500 hover:text-white"
                >
                  <RefreshCw className="h-3.5 w-3.5" />
                </button>
              </div>
            </div>

            {/* Live Status Row */}
            <div className="flex items-center justify-between text-xs">
              <span className="flex items-center gap-1.5 text-slate-300">
                <span className={`h-2 w-2 rounded-full ${statusDotClass}`} />
                <span>{statusLabel}</span>
              </span>
              <span className="font-mono-num font-semibold text-slate-400">
                {connectedCount} perangkat
              </span>
            </div>

            {statusError && (
              <p className="rounded-lg border border-rose-500/40 bg-rose-950/40 px-3 py-2 text-xs text-rose-200">
                {statusError}
              </p>
            )}

            {/* Custom Room Code Form */}
            <form onSubmit={handleApplyCode} className="space-y-2 border-t border-slate-800 pt-3">
              <label className="flex items-center gap-1.5 text-xs font-semibold text-slate-300">
                <SlidersHorizontal className="h-3.5 w-3.5 text-sky-400" />
                <span>Ubah Kode Ruang Bel</span>
              </label>
              <div className="flex items-center gap-2">
                <input
                  type="text"
                  value={codeDraft}
                  onChange={(e) => {
                    setDraftError(null);
                    setCodeDraft(e.target.value.toUpperCase());
                  }}
                  placeholder="Misal: CC-4821 atau 4821"
                  maxLength={16}
                  className="flex-1 rounded-lg border border-slate-700 bg-[#070D19] px-3 py-1.5 font-mono-num text-xs font-bold tracking-wider text-white focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="rounded-lg bg-sky-500 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-sky-400"
                >
                  Terapkan
                </button>
              </div>
              {draftError && <p className="text-[11px] text-rose-400">{draftError}</p>}
            </form>

            {isLocked && (
              <button
                type="button"
                onClick={onResetBuzzer}
                className="w-full rounded-lg border border-amber-400/50 bg-amber-400/15 py-2 text-xs font-bold text-amber-200 hover:bg-amber-400/25"
              >
                Reset Kunci Bel Sekarang
              </button>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
