import React, { useEffect, useState } from 'react';
import {
  ArrowLeft,
  ArrowRight,
  CheckCircle2,
  Clock,
  Eye,
  Lock,
  Pause,
  Play,
  X,
} from 'lucide-react';
import { DifficultyLevel, Round1Question, Round1TimerStatus, Team } from '../types/game';
import { TEAM_COLOR_STYLES } from '../data/defaultData';
import { NumpadKeyboard } from './OnScreenKeyboard';
import { formatPrimaryAnswer, isAnswerCorrect } from '../utils/answerCheck';
import { quizAudio } from '../utils/audio';

interface Round1MatrixProps {
  questions: Round1Question[];
  activeTeams: Team[];
  durationSeconds: number;
  remainingSeconds: number;
  timerStatus: Round1TimerStatus;
  onStartTimer: () => void;
  onPauseTimer: () => void;
  onSolveQuestion: (questionId: number, teamId: string, points: number) => void;
  onLockSkipQuestion: (questionId: number) => void;
  onWrongAttempt: (teamName: string) => void;
  onBack: () => void;
  onGoToRound2: () => void;
}

const TILE_ACCENT_BY_TIER: Record<
  DifficultyLevel,
  { border: string; bg: string; pointColor: string }
> = {
  mudah: {
    border: 'border-emerald-500/35 hover:border-emerald-400',
    bg: 'bg-[#0E1E26] hover:bg-[#132B35]',
    pointColor: 'text-emerald-300',
  },
  sedang: {
    border: 'border-sky-500/35 hover:border-sky-400',
    bg: 'bg-[#0F1B33] hover:bg-[#162749]',
    pointColor: 'text-sky-300',
  },
  sulit: {
    border: 'border-amber-500/40 hover:border-amber-400',
    bg: 'bg-[#1D1A2B] hover:bg-[#29233D]',
    pointColor: 'text-amber-300',
  },
};

function formatTime(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const Round1Matrix: React.FC<Round1MatrixProps> = ({
  questions,
  activeTeams,
  durationSeconds,
  remainingSeconds,
  timerStatus,
  onStartTimer,
  onPauseTimer,
  onSolveQuestion,
  onLockSkipQuestion,
  onWrongAttempt,
  onBack,
  onGoToRound2,
}) => {
  const [selectedQuestionId, setSelectedQuestionId] = useState<number | null>(null);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const [revealedAnswer, setRevealedAnswer] = useState(false);

  const activeQuestion = questions.find((q) => q.id === selectedQuestionId) || null;
  const totalQuestions = questions.length;
  const solvedCount = questions.filter((q) => q.solvedByTeamId !== null || q.locked).length;
  const allCompleted = totalQuestions > 0 && solvedCount >= totalQuestions;
  const isFinished = timerStatus === 'finished';
  const isTimeExpired = isFinished && remainingSeconds <= 0 && !allCompleted;
  const isPaused = timerStatus === 'paused';
  const isIdle = timerStatus === 'idle';

  // Compute balanced 16:9 desktop grid dimensions for dynamic question counts (30 => 6 cols x 5 rows)
  const desktopGridClass =
    totalQuestions <= 12
      ? 'lg:grid-cols-4 lg:grid-rows-3'
      : totalQuestions <= 20
      ? 'lg:grid-cols-5 lg:grid-rows-4'
      : totalQuestions <= 25
      ? 'lg:grid-cols-5 lg:grid-rows-5'
      : totalQuestions <= 30
      ? 'lg:grid-cols-6 lg:grid-rows-5'
      : totalQuestions <= 36
      ? 'lg:grid-cols-6 lg:grid-rows-6'
      : 'lg:grid-cols-6 auto-rows-fr overflow-y-auto';

  const isLowTime = !isFinished && remainingSeconds <= 30 && remainingSeconds > 10;
  const isCriticalTime = !isFinished && remainingSeconds <= 10 && remainingSeconds > 0;

  // Immediately close modal if time runs out or round finishes
  useEffect(() => {
    if (isFinished && selectedQuestionId !== null) {
      setSelectedQuestionId(null);
      setSelectedTeamId(null);
      setAnswerInput('');
      setRevealedAnswer(false);
    }
  }, [isFinished, selectedQuestionId]);

  const openTile = (q: Round1Question) => {
    if (isFinished || isPaused || isIdle) return;
    if (q.solvedByTeamId !== null || q.locked) return;
    quizAudio.unlockAndStartBgm();
    quizAudio.playClick();
    setSelectedQuestionId(q.id);
    setSelectedTeamId(null);
    setAnswerInput('');
    setRevealedAnswer(false);
  };

  const closeModal = () => {
    quizAudio.playClick();
    setSelectedQuestionId(null);
    setSelectedTeamId(null);
    setAnswerInput('');
    setRevealedAnswer(false);
  };

  const handleSubmit = () => {
    if (isFinished || !activeQuestion || !selectedTeamId || !answerInput.trim()) return;
    const team = activeTeams.find((t) => t.id === selectedTeamId);
    if (!team) return;

    if (isAnswerCorrect(answerInput, activeQuestion.answer)) {
      quizAudio.playAnswerCorrect();
      onSolveQuestion(activeQuestion.id, team.id, activeQuestion.points);
      setSelectedQuestionId(null);
      setSelectedTeamId(null);
      setAnswerInput('');
      setRevealedAnswer(false);
    } else {
      quizAudio.playAnswerWrong();
      onWrongAttempt(team.name);
      setSelectedQuestionId(null);
      setSelectedTeamId(null);
      setAnswerInput('');
      setRevealedAnswer(false);
    }
  };

  // Optional physical keyboard convenience when modal is open and a team is selected
  useEffect(() => {
    if (isFinished || !activeQuestion || !selectedTeamId || revealedAnswer) return;
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.key >= '0' && e.key <= '9') {
        setAnswerInput((prev) => (prev.length < 16 ? prev + e.key : prev));
      } else if (e.key === '-') {
        setAnswerInput((prev) => (prev.startsWith('-') ? prev.slice(1) : '-' + prev));
      } else if (e.key === '.' || e.key === ',') {
        setAnswerInput((prev) => (prev.includes('.') || prev.includes(',') ? prev : prev + e.key));
      } else if (e.key === 'Backspace') {
        setAnswerInput((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const timeProgressPct =
    durationSeconds > 0 ? Math.min(100, Math.max(0, (remainingSeconds / durationSeconds) * 100)) : 0;

  return (
    <div className="flex flex-col gap-2.5 lg:min-h-[calc(100vh-4.5rem-64px)]">
      {/* Compact Broadcast HUD Row: Title + Countdown Timer + Inline Live Team Scores */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between shrink-0">
        {/* Left: Back + Title */}
        <div className="flex items-center gap-2.5 min-w-0">
          <button
            type="button"
            onClick={() => {
              quizAudio.playClick();
              onBack();
            }}
            title="Lihat total skor semua babak di Menu Utama"
            className="inline-flex h-9 items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0E182B] px-2.5 text-xs font-semibold text-slate-300 hover:border-amber-400/50 hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Papan Skor</span>
          </button>
          <div className="min-w-0">
            <h1 className="font-display text-2xl xl:text-[26px] font-extrabold tracking-tight text-white leading-none truncate">
              Babak 1: Matriks Hitungan Cepat
            </h1>
            <p className="mt-0.5 text-xs text-slate-400">
              {totalQuestions} Soal · Selesai {solvedCount}/{totalQuestions}
            </p>
          </div>
        </div>

        {/* Center: Countdown Timer HUD */}
        <div
          className={`flex items-center gap-3 rounded-xl border px-3.5 py-1.5 shrink-0 transition-colors ${
            isFinished
              ? 'border-rose-500/60 bg-rose-950/40'
              : isCriticalTime
              ? 'border-rose-500 bg-rose-950/60'
              : isLowTime
              ? 'border-amber-400/70 bg-amber-500/15'
              : 'border-slate-700/90 bg-[#0E182B]'
          }`}
        >
          <div className="flex items-center gap-2">
            <Clock
              className={`h-4 w-4 shrink-0 ${
                isFinished || isCriticalTime
                  ? 'text-rose-400'
                  : isLowTime
                  ? 'text-amber-300'
                  : 'text-sky-400'
              }`}
            />
            <div>
              <p className="text-[10px] leading-none text-slate-400">
                {isFinished
                  ? isTimeExpired
                    ? 'Waktu Habis'
                    : 'Selesai'
                  : isPaused
                  ? 'Dijeda'
                  : timerStatus === 'running'
                  ? 'Sisa Waktu'
                  : 'Batas Waktu'}
              </p>
              <p
                className={`mt-0.5 font-mono-num text-xl font-bold leading-none ${
                  isFinished || isCriticalTime
                    ? 'text-rose-300'
                    : isLowTime
                    ? 'text-amber-300'
                    : 'text-white'
                }`}
              >
                {formatTime(remainingSeconds)}
              </p>
            </div>
          </div>

          {!isFinished && (
            <button
              type="button"
              onClick={() => {
                quizAudio.unlockAndStartBgm();
                quizAudio.playClick();
                if (timerStatus === 'running') {
                  onPauseTimer();
                } else {
                  onStartTimer();
                }
              }}
              className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap shrink-0 ${
                timerStatus === 'running'
                  ? 'border border-slate-600 bg-slate-800 text-slate-200 hover:bg-slate-700'
                  : 'bg-amber-400 text-slate-950 hover:bg-amber-300'
              }`}
            >
              {timerStatus === 'running' ? (
                <>
                  <Pause className="h-3.5 w-3.5" />
                  <span>Jeda</span>
                </>
              ) : (
                <>
                  <Play className="h-3.5 w-3.5" />
                  <span>{isPaused ? 'Lanjutkan' : 'Mulai'}</span>
                </>
              )}
            </button>
          )}
        </div>

        {/* Right: Inline Live Scoreboard Strip (Round 1 Only) */}
        <div
          className="grid gap-1.5 shrink-0"
          style={{ gridTemplateColumns: `repeat(${activeTeams.length}, minmax(7.5rem, 1fr))` }}
        >
          {activeTeams.map((team, idx) => {
            const roundScore = team.scores.round1;
            const style = TEAM_COLOR_STYLES[team.color];
            return (
              <div
                key={team.id}
                className="flex items-center justify-between gap-2 rounded-lg border border-slate-800 bg-[#0E182B] px-2.5 py-1.5"
              >
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400 leading-none">
                    Tim {idx + 1} · Babak 1
                  </p>
                  <p className="mt-0.5 truncate text-xs font-bold text-slate-100">{team.name}</p>
                </div>
                <p className={`font-mono-num text-base xl:text-lg font-bold leading-none shrink-0 ${style.text}`}>
                  {roundScore}
                </p>
              </div>
            );
          })}
        </div>
      </div>

      {/* Slim Time Progress Bar */}
      <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800/90 shrink-0">
        <div
          className={`h-full transition-all duration-500 ${
            isFinished || isCriticalTime
              ? 'bg-rose-500'
              : isLowTime
              ? 'bg-amber-400'
              : 'bg-sky-400'
          }`}
          style={{ width: `${timeProgressPct}%` }}
        />
      </div>

      {/* Finished / Time Up Broadcast Lockout Banner */}
      {isFinished && (
        <div
          role="alert"
          className={`flex flex-wrap items-center justify-between gap-3 rounded-xl border px-4 py-2.5 shrink-0 ${
            isTimeExpired
              ? 'border-rose-500/60 bg-rose-950/45 text-rose-100'
              : 'border-emerald-500/60 bg-emerald-950/45 text-emerald-100'
          }`}
        >
          <div className="flex items-center gap-2.5">
            <Lock className={`h-4 w-4 shrink-0 ${isTimeExpired ? 'text-rose-400' : 'text-emerald-400'}`} />
            <p className="text-xs sm:text-sm font-semibold">
              {isTimeExpired
                ? `Waktu Babak 1 telah habis! Semua soal ditutup (${solvedCount}/${totalQuestions} terjawab) dan tidak dapat dilanjutkan kembali.`
                : `Seluruh ${totalQuestions} soal Babak 1 berhasil diselesaikan!`}
            </p>
          </div>
          <div className="flex items-center gap-2 shrink-0">
            <button
              type="button"
              onClick={() => {
                quizAudio.playClick();
                onBack();
              }}
              className="rounded-lg border border-slate-600 bg-[#0D1629] px-3 py-1.5 text-xs font-semibold text-slate-100 hover:border-amber-400 whitespace-nowrap"
            >
              Papan Skor
            </button>
            <button
              type="button"
              onClick={() => {
                quizAudio.playClick();
                onGoToRound2();
              }}
              className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 whitespace-nowrap"
            >
              <span>Lanjut Babak 2</span>
              <ArrowRight className="h-3.5 w-3.5" />
            </button>
          </div>
        </div>
      )}

      {/* Idle Notice Banner — Questions hidden/blurred until Mulai is clicked */}
      {isIdle && totalQuestions > 0 && (
        <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-sky-400/45 bg-sky-500/10 px-4 py-2 shrink-0">
          <p className="text-xs sm:text-sm font-semibold text-sky-100">
            Seluruh soal masih disembunyikan. Tekan <span className="text-amber-300">Mulai</span> untuk memulai hitung mundur dan membuka tampilan soal.
          </p>
          <button
            type="button"
            onClick={() => {
              quizAudio.unlockAndStartBgm();
              quizAudio.playClick();
              onStartTimer();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3.5 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition-colors whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Mulai Sekarang</span>
          </button>
        </div>
      )}

      {/* Paused Notice Banner */}
      {isPaused && (
        <div className="flex items-center justify-between gap-3 rounded-xl border border-amber-400/50 bg-amber-500/10 px-4 py-2 shrink-0">
          <p className="text-xs sm:text-sm font-semibold text-amber-200">
            Waktu Babak 1 sedang dijeda. Tekan Lanjutkan untuk membuka kembali akses soal.
          </p>
          <button
            type="button"
            onClick={() => {
              quizAudio.playClick();
              onStartTimer();
            }}
            className="inline-flex items-center gap-1.5 rounded-lg bg-amber-400 px-3 py-1.5 text-xs font-bold text-slate-950 hover:bg-amber-300 whitespace-nowrap"
          >
            <Play className="h-3.5 w-3.5" />
            <span>Lanjutkan</span>
          </button>
        </div>
      )}

      {/* Dynamic Broadcast Game Matrix — Fitted cleanly to 16:9 viewport (30 soal = 6x5) */}
      <div className="flex-1 min-h-0 rounded-2xl border border-slate-800 bg-[#0B1324] p-2.5 sm:p-3">
        {totalQuestions === 0 ? (
          <div className="flex h-full min-h-[260px] flex-col items-center justify-center text-center p-6">
            <p className="text-base font-semibold text-slate-200">
              Belum ada soal pada Babak 1.
            </p>
            <p className="mt-1 text-sm text-slate-400">
              Tambahkan soal manual atau impor file CSV melalui Panel Guru di tab Bank Soal Babak 1.
            </p>
          </div>
        ) : (
          <div className={`grid h-full grid-cols-2 gap-2 sm:grid-cols-3 md:grid-cols-4 ${desktopGridClass}`}>
            {questions.map((q) => {
            const solvedTeam = q.solvedByTeamId
              ? activeTeams.find((t) => t.id === q.solvedByTeamId)
              : null;
            const isSolvedOrSkipped = q.solvedByTeamId !== null || Boolean(q.locked);
            const isClosed = isSolvedOrSkipped || isFinished;
            const isBlocked = isClosed || isPaused || isIdle;
            const tileAccent = TILE_ACCENT_BY_TIER[q.difficulty];
            const teamStyle = solvedTeam ? TEAM_COLOR_STYLES[solvedTeam.color] : null;

            return (
              <button
                key={q.id}
                type="button"
                disabled={isBlocked}
                onClick={() => openTile(q)}
                className={`group relative flex min-h-[5.25rem] flex-col justify-between rounded-xl border px-2.5 py-2 text-left transition-all duration-200 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  isClosed
                    ? 'cursor-not-allowed border-slate-800/80 bg-[#080E1B] opacity-65'
                    : isPaused || isIdle
                    ? 'cursor-not-allowed border-slate-800 bg-[#0C1526] opacity-80'
                    : `${tileAccent.border} ${tileAccent.bg} active:scale-[0.98]`
                }`}
              >
                {/* Top Row: Nomor Soal & Poin */}
                <div className="flex w-full items-center justify-between gap-1 shrink-0">
                  <span
                    className={`font-display text-base xl:text-lg font-extrabold leading-none ${
                      isClosed ? 'text-slate-600' : 'text-slate-300 group-hover:text-amber-300'
                    }`}
                  >
                    #{q.id}
                  </span>

                  {isClosed ? (
                    solvedTeam ? (
                      <CheckCircle2
                        className={`h-3.5 w-3.5 shrink-0 ${teamStyle?.text || 'text-emerald-400'}`}
                      />
                    ) : (
                      <Lock className="h-3.5 w-3.5 shrink-0 text-slate-600" />
                    )
                  ) : (
                    <span className={`font-mono-num text-[11px] xl:text-xs font-bold leading-none ${tileAccent.pointColor}`}>
                      +{q.points}
                    </span>
                  )}
                </div>

                {/* Center: Question Text (hidden/blurred when idle, paused, or closed) */}
                <div className="my-auto flex w-full items-center justify-center py-0.5 text-center">
                  {isClosed ? (
                    <p
                      className={`truncate text-xs font-semibold ${
                        solvedTeam ? teamStyle?.text : 'text-slate-500'
                      }`}
                    >
                      {solvedTeam
                        ? solvedTeam.name
                        : isTimeExpired
                        ? 'Tertutup'
                        : 'Dilewati'}
                    </p>
                  ) : isIdle ? (
                    <p
                      aria-hidden="true"
                      className="select-none text-xs xl:text-[13px] font-bold text-slate-300/75 blur-[6px]"
                    >
                      Soal Tersembunyi
                    </p>
                  ) : isPaused ? (
                    <p className="text-xs font-medium text-slate-500">Dijeda</p>
                  ) : (
                    <p className="line-clamp-2 text-xs xl:text-[13px] font-bold text-white leading-snug tracking-tight">
                      {q.question}
                    </p>
                  )}
                </div>
              </button>
            );
            })}
          </div>
        )}
      </div>

      {/* Question Stage Modal */}
      {activeQuestion && !isFinished && (
        <div
          className="fixed inset-0 z-40 flex items-center justify-center bg-[#040811]/85 p-4 backdrop-blur-sm overflow-y-auto"
          role="dialog"
          aria-modal="true"
          aria-labelledby="r1-modal-title"
        >
          <div className="my-auto w-full max-w-3xl rounded-2xl border border-slate-700/80 bg-[#0D1629] shadow-2xl overflow-hidden">
            {/* Modal Header with Live Countdown */}
            <div className="flex items-center justify-between border-b border-slate-800 bg-[#0A1120] px-6 py-4">
              <div className="flex items-center gap-3">
                <span className="font-display text-2xl font-extrabold text-amber-400">
                  Soal #{activeQuestion.id}
                </span>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <strong className="font-mono-num text-base text-amber-300">
                  +{activeQuestion.points} Poin
                </strong>
                <span aria-hidden="true" className="text-slate-600">·</span>
                <span
                  className={`inline-flex items-center gap-1.5 font-mono-num text-sm font-bold ${
                    isCriticalTime
                      ? 'text-rose-400'
                      : isLowTime
                      ? 'text-amber-300'
                      : 'text-sky-300'
                  }`}
                >
                  <Clock className="h-4 w-4" />
                  <span>{formatTime(remainingSeconds)}</span>
                </span>
              </div>
              <button
                type="button"
                onClick={closeModal}
                className="flex h-9 w-9 items-center justify-center rounded-lg border border-slate-700 text-slate-300 hover:border-slate-500 hover:text-white transition-colors"
                aria-label="Tutup kotak soal"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-6 p-6 lg:grid-cols-12">
              {/* Left Column: Team Selector & Math Question */}
              <div className="space-y-6 lg:col-span-7 flex flex-col justify-between">
                <div className="space-y-5">
                  {/* Step 1: Mandatory Team Selector */}
                  <div>
                    <p className="text-xs font-semibold text-amber-300">
                      Langkah 1 · Pilih Tim Penjawab Terlebih Dahulu
                    </p>
                    <div className="mt-2.5 grid grid-cols-2 gap-2.5">
                      {activeTeams.map((team, idx) => {
                        const style = TEAM_COLOR_STYLES[team.color];
                        const isSelected = selectedTeamId === team.id;
                        return (
                          <button
                            key={team.id}
                            type="button"
                            onClick={() => {
                              quizAudio.playTeamSelect();
                              setSelectedTeamId(team.id);
                            }}
                            className={`flex items-center justify-between rounded-xl border px-3.5 py-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              isSelected
                                ? `${style.border} ${style.bgSoft} ring-2 ${style.ring}`
                                : 'border-slate-700/80 bg-[#121F38] hover:border-slate-500'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-xs text-slate-400">Tim {idx + 1}</p>
                              <p className="truncate text-sm font-bold text-white">{team.name}</p>
                            </div>
                            <span
                              className={`h-3 w-3 shrink-0 rounded-full ${
                                isSelected ? style.bg : 'bg-slate-700'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Math Question Display */}
                  <div className="rounded-xl border border-slate-800 bg-[#081020] px-6 py-8 text-center">
                    <p className="text-xs text-slate-400">Soal Hitungan Cepat</p>
                    <h2
                      id="r1-modal-title"
                      className="mt-3 font-display text-3xl sm:text-4xl font-bold tracking-tight text-white leading-snug"
                    >
                      {activeQuestion.question}
                    </h2>
                  </div>

                  {/* Answer Display Screen */}
                  <div className="rounded-xl border border-slate-700 bg-[#070D19] px-5 py-4">
                    <div className="flex items-center justify-between text-xs text-slate-400">
                      <span>Jawaban Anda</span>
                      <span>
                        {selectedTeamId
                          ? activeTeams.find((t) => t.id === selectedTeamId)?.name
                          : 'Belum memilih tim'}
                      </span>
                    </div>
                    <div className="mt-1.5 min-h-[40px] font-mono-num text-3xl font-bold tracking-wider text-amber-300">
                      {answerInput || (
                        <span className="text-lg font-sans font-normal text-slate-600">
                          {selectedTeamId
                            ? 'Ketik angka lewat papan tombol →'
                            : 'Pilih tim dulu di atas'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>

                {/* Teacher Utility Row: Reveal & Lock if nobody can solve */}
                <div className="flex flex-wrap items-center justify-between gap-3 border-t border-slate-800 pt-4">
                  {!revealedAnswer ? (
                    <button
                      type="button"
                      onClick={() => {
                        quizAudio.playReveal();
                        setRevealedAnswer(true);
                      }}
                      className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-amber-300 transition-colors"
                    >
                      <Eye className="h-3.5 w-3.5" />
                      <span>Tampilkan Jawaban & Kunci Kotak (Guru)</span>
                    </button>
                  ) : (
                    <div className="flex w-full items-center justify-between gap-3">
                      <p className="text-sm text-slate-300">
                        Kunci Jawaban:{' '}
                        <strong className="font-mono-num text-lg text-emerald-300">
                          {formatPrimaryAnswer(activeQuestion.answer)}
                        </strong>
                      </p>
                      <button
                        type="button"
                        onClick={() => {
                          quizAudio.playClick();
                          onLockSkipQuestion(activeQuestion.id);
                          setSelectedQuestionId(null);
                        }}
                        className="rounded-lg bg-slate-700 px-3.5 py-2 text-xs font-semibold text-white hover:bg-slate-600"
                      >
                        Kunci & Tutup
                      </button>
                    </div>
                  )}
                </div>
              </div>

              {/* Right Column: On-Screen Numpad / Math Keyboard */}
              <div className="lg:col-span-5 flex flex-col justify-center">
                <p className="mb-2.5 text-xs font-semibold text-slate-400">
                  Langkah 2 · Keyboard Hitungan Cepat
                </p>
                <NumpadKeyboard
                  value={answerInput}
                  onChange={setAnswerInput}
                  onSubmit={handleSubmit}
                  disabled={!selectedTeamId || revealedAnswer}
                />
              </div>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
