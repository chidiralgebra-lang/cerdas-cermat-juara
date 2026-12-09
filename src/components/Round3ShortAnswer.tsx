import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  CheckCircle2,
  Eye,
  ChevronLeft,
  ChevronRight,
  Zap,
  Clock,
  Play,
  Pause,
  RotateCcw,
  AlertTriangle,
  Lock,
} from 'lucide-react';
import { Round3Question, Team } from '../types/game';
import { TEAM_COLOR_STYLES } from '../data/defaultData';
import { FullGameKeyboard } from './OnScreenKeyboard';
import { formatPrimaryAnswer, isAnswerCorrect } from '../utils/answerCheck';
import { quizAudio } from '../utils/audio';

interface Round3ShortAnswerProps {
  questions: Round3Question[];
  activeTeams: Team[];
  waitDurationSeconds: number;
  answerDurationSeconds: number;
  onCorrectAnswer: (questionId: string, team: Team, points: number) => void;
  onWrongAnswer: (
    questionId: string,
    team: Team,
    penalty: number,
    reason?: 'wrong' | 'timeout'
  ) => void;
  onRevealAndResolve: (questionId: string) => void;
  onBack: () => void;
}

type QuestionTimerStatus = 'idle' | 'running' | 'paused' | 'expired';

function formatTimer(totalSeconds: number): string {
  const safe = Math.max(0, Math.floor(totalSeconds));
  const mins = Math.floor(safe / 60);
  const secs = safe % 60;
  return `${String(mins).padStart(2, '0')}:${String(secs).padStart(2, '0')}`;
}

export const Round3ShortAnswer: React.FC<Round3ShortAnswerProps> = ({
  questions,
  activeTeams,
  waitDurationSeconds,
  answerDurationSeconds,
  onCorrectAnswer,
  onWrongAnswer,
  onRevealAndResolve,
  onBack,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [answerInput, setAnswerInput] = useState('');
  const [openedQuestionIds, setOpenedQuestionIds] = useState<Record<string, boolean>>({});

  // Per-question dual countdown timer state (wait phase vs team typing phase)
  const [remainingSeconds, setRemainingSeconds] = useState<number>(waitDurationSeconds);
  const [timerStatus, setTimerStatus] = useState<QuestionTimerStatus>('idle');

  const safeIdx = Math.min(currentIndex, Math.max(0, questions.length - 1));
  const currentQuestion = questions[safeIdx] || null;
  const resolvedCount = questions.filter((q) => q.status === 'resolved').length;
  const activeQuestionId = currentQuestion?.id ?? null;
  const attemptedTeamIds = currentQuestion?.attemptedTeamIds ?? [];
  const remainingEligibleTeams = activeTeams.filter((t) => !attemptedTeamIds.includes(t.id));
  const allTeamsExhausted = Boolean(
    currentQuestion && currentQuestion.status === 'open' && remainingEligibleTeams.length === 0
  );
  const isQuestionVisible = Boolean(
    currentQuestion &&
      (currentQuestion.status === 'resolved' ||
        currentQuestion.wrongAttemptsCount > 0 ||
        openedQuestionIds[currentQuestion.id])
  );

  const handleOpenQuestion = () => {
    if (!currentQuestion) return;
    quizAudio.unlockAndStartBgm();
    quizAudio.playClick();
    setOpenedQuestionIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
  };

  // Ref guards to prevent duplicate SFX or double point deduction on timeout
  const lastAudioSecRef = useRef<number>(-1);
  const timeoutHandledRef = useRef<boolean>(false);

  // Reset per-question timer whenever active question or configured durations change
  useEffect(() => {
    lastAudioSecRef.current = -1;
    timeoutHandledRef.current = false;
    setRemainingSeconds(waitDurationSeconds);
    setTimerStatus('idle');
    setSelectedTeamId(null);
    setAnswerInput('');
  }, [activeQuestionId, waitDurationSeconds, answerDurationSeconds]);

  // Stop timer immediately if current question becomes resolved
  useEffect(() => {
    if (currentQuestion?.status === 'resolved' && timerStatus !== 'idle') {
      setTimerStatus('idle');
    }
  }, [currentQuestion?.status, timerStatus]);

  // Countdown tick loop (1s interval) with urgent tick SFX
  useEffect(() => {
    if (timerStatus !== 'running' || !currentQuestion || currentQuestion.status !== 'open') {
      lastAudioSecRef.current = -1;
      return;
    }

    const interval = window.setInterval(() => {
      setRemainingSeconds((prev) => {
        if (prev <= 1) {
          return 0;
        }
        const next = prev - 1;
        if (next <= 10 && lastAudioSecRef.current !== next) {
          lastAudioSecRef.current = next;
          quizAudio.playCountdownTick(next <= 5);
        }
        return next;
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [timerStatus, currentQuestion?.id, currentQuestion?.status]);

  // Handle countdown reaching 0 cleanly (outside state updater)
  useEffect(() => {
    if (remainingSeconds > 0) {
      timeoutHandledRef.current = false;
      return;
    }
    if (timerStatus !== 'running' || !currentQuestion || currentQuestion.status !== 'open') {
      return;
    }
    if (timeoutHandledRef.current) return;
    timeoutHandledRef.current = true;

    if (selectedTeamId) {
      // Selected team ran out of typing time -> penalize as wrong answer & lock team out
      const team = activeTeams.find((t) => t.id === selectedTeamId);
      if (team) {
        quizAudio.playAnswerWrong();
        onWrongAnswer(currentQuestion.id, team, currentQuestion.pointsWrong, 'timeout');
      }
      lastAudioSecRef.current = -1;
      setSelectedTeamId(null);
      setAnswerInput('');
      setRemainingSeconds(waitDurationSeconds);
      setTimerStatus('idle');
    } else {
      // Waiting-for-team timer expired without any team stepping forward
      quizAudio.playTimeUp();
      setTimerStatus('expired');
    }
  }, [
    remainingSeconds,
    timerStatus,
    selectedTeamId,
    currentQuestion,
    activeTeams,
    waitDurationSeconds,
    onWrongAnswer,
  ]);

  const jumpTo = (idx: number) => {
    quizAudio.playClick();
    lastAudioSecRef.current = -1;
    timeoutHandledRef.current = false;
    setCurrentIndex(idx);
    setSelectedTeamId(null);
    setAnswerInput('');
    setRemainingSeconds(waitDurationSeconds);
    setTimerStatus('idle');
  };

  const handleStartOrToggleTimer = () => {
    if (
      !currentQuestion ||
      !isQuestionVisible ||
      currentQuestion.status === 'resolved' ||
      allTeamsExhausted
    ) {
      return;
    }
    quizAudio.unlockAndStartBgm();
    quizAudio.playClick();

    if (timerStatus === 'running') {
      setTimerStatus('paused');
    } else if (timerStatus === 'expired') {
      // Restart back into waiting-for-team phase so remaining teams can still step forward
      lastAudioSecRef.current = -1;
      timeoutHandledRef.current = false;
      setRemainingSeconds(waitDurationSeconds);
      setTimerStatus('running');
      setSelectedTeamId(null);
      setAnswerInput('');
    } else {
      timeoutHandledRef.current = false;
      setTimerStatus('running');
    }
  };

  const handleResetTimer = () => {
    if (!currentQuestion || currentQuestion.status === 'resolved') return;
    quizAudio.playClick();
    lastAudioSecRef.current = -1;
    timeoutHandledRef.current = false;
    setRemainingSeconds(waitDurationSeconds);
    setTimerStatus('idle');
    setSelectedTeamId(null);
    setAnswerInput('');
  };

  const handleSelectTeam = (teamId: string) => {
    if (!currentQuestion || !isQuestionVisible || currentQuestion.status !== 'open') return;
    if (timerStatus === 'expired' || allTeamsExhausted) return;
    if (attemptedTeamIds.includes(teamId)) return;
    if (selectedTeamId === teamId) return;

    quizAudio.unlockAndStartBgm();
    quizAudio.playTeamSelect();
    lastAudioSecRef.current = -1;
    timeoutHandledRef.current = false;
    setSelectedTeamId(teamId);
    setAnswerInput('');
    // Switch countdown to the configured typing-answer duration from the beginning
    setRemainingSeconds(answerDurationSeconds);
    setTimerStatus('running');
  };

  const handleSubmit = () => {
    if (!currentQuestion || currentQuestion.status === 'resolved') return;
    if (timerStatus === 'expired') return;
    if (!selectedTeamId || !answerInput.trim()) return;
    if (attemptedTeamIds.includes(selectedTeamId)) return;
    const team = activeTeams.find((t) => t.id === selectedTeamId);
    if (!team) return;

    quizAudio.unlockAndStartBgm();

    if (isAnswerCorrect(answerInput, currentQuestion.answer)) {
      quizAudio.playAnswerCorrect();
      onCorrectAnswer(currentQuestion.id, team, currentQuestion.pointsCorrect);
      setAnswerInput('');
      setSelectedTeamId(null);
      setTimerStatus('idle');
    } else {
      quizAudio.playAnswerWrong();
      onWrongAnswer(currentQuestion.id, team, currentQuestion.pointsWrong, 'wrong');
      setAnswerInput('');
      setSelectedTeamId(null);
      // Reset timer back to waiting-for-team duration (ready for Start or next team buzzer)
      lastAudioSecRef.current = -1;
      timeoutHandledRef.current = false;
      setRemainingSeconds(waitDurationSeconds);
      setTimerStatus('idle');
    }
  };

  const handleRevealOrNext = () => {
    if (!currentQuestion) return;
    if (!currentQuestion.revealedAnswer) {
      quizAudio.playReveal();
      onRevealAndResolve(currentQuestion.id);
      setSelectedTeamId(null);
      setAnswerInput('');
      setTimerStatus('idle');
    } else if (safeIdx < questions.length - 1) {
      jumpTo(safeIdx + 1);
    }
  };

  // Optional physical keyboard convenience when a team has buzzed in and time hasn't expired
  useEffect(() => {
    if (
      !currentQuestion ||
      currentQuestion.status === 'resolved' ||
      !selectedTeamId ||
      timerStatus === 'expired'
    ) {
      return;
    }
    const onKeyDown = (e: KeyboardEvent) => {
      if (e.ctrlKey || e.metaKey || e.altKey) return;
      if (e.key === 'Backspace') {
        setAnswerInput((prev) => prev.slice(0, -1));
      } else if (e.key === 'Enter') {
        e.preventDefault();
        handleSubmit();
      } else if (e.key.length === 1) {
        setAnswerInput((prev) => (prev.length < 48 ? prev + e.key : prev));
      }
    };
    window.addEventListener('keydown', onKeyDown);
    return () => window.removeEventListener('keydown', onKeyDown);
  });

  const activeHighlightTeamId = selectedTeamId || currentQuestion?.solvedByTeamId;
  const selectedTeam = selectedTeamId
    ? activeTeams.find((t) => t.id === selectedTeamId) || null
    : null;

  const activePhaseDuration = selectedTeam ? answerDurationSeconds : waitDurationSeconds;
  const isExpired = timerStatus === 'expired';
  const isCriticalTime = timerStatus === 'running' && remainingSeconds <= 5;
  const isLowTime = timerStatus === 'running' && remainingSeconds <= 10;
  const timeProgressPct =
    activePhaseDuration > 0
      ? Math.min(100, Math.max(0, (remainingSeconds / activePhaseDuration) * 100))
      : 0;

  return (
    <div className="flex flex-col gap-2.5 lg:min-h-[calc(100vh-4.5rem-64px)]">
      {/* Row 1: Compact Broadcast HUD Header + Per-Question Countdown Timer + Inline Round-3-Only Scoreboard */}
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
              Babak 3: Soal Isian Rebutan
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 truncate">
              Benar +{currentQuestion?.pointsCorrect ?? 200} · Salah −{currentQuestion?.pointsWrong ?? 100} · Selesai {resolvedCount}/{questions.length}
            </p>
          </div>
        </div>

        {/* Center: Per-Question Countdown Timer HUD with Mulai Button */}
        {currentQuestion && (
          <div
            className={`flex items-center gap-2.5 rounded-xl border px-3 py-1.5 shrink-0 transition-colors ${
              currentQuestion.status === 'resolved'
                ? 'border-emerald-500/40 bg-emerald-950/25'
                : allTeamsExhausted || isExpired
                ? 'border-rose-500/80 bg-rose-950/55'
                : isCriticalTime
                ? 'border-rose-500 bg-rose-950/60'
                : isLowTime
                ? 'border-amber-400/70 bg-amber-500/15'
                : selectedTeam
                ? 'border-amber-400/60 bg-amber-500/10'
                : 'border-slate-700/90 bg-[#0E182B]'
            }`}
          >
            <div className="flex items-center gap-2">
              <Clock
                className={`h-4 w-4 shrink-0 ${
                  currentQuestion.status === 'resolved'
                    ? 'text-emerald-400'
                    : allTeamsExhausted || isExpired || isCriticalTime
                    ? 'text-rose-400'
                    : isLowTime || selectedTeam
                    ? 'text-amber-300'
                    : 'text-sky-400'
                }`}
              />
              <div>
                <p className="text-[10px] leading-none text-slate-400 whitespace-nowrap">
                  {currentQuestion.status === 'resolved'
                    ? 'Soal Selesai'
                    : allTeamsExhausted
                    ? 'Semua Tim Sudah Mencoba'
                    : isExpired
                    ? 'Waktu Tunggu Habis'
                    : selectedTeam
                    ? `Mengetik: ${selectedTeam.name} (${answerDurationSeconds} dtk)`
                    : timerStatus === 'running'
                    ? `Menunggu Tim (${waitDurationSeconds} dtk)`
                    : timerStatus === 'paused'
                    ? 'Dijeda'
                    : `Waktu Menunggu Tim (${waitDurationSeconds} dtk)`}
                </p>
                <p
                  className={`mt-0.5 font-mono-num text-xl font-bold leading-none ${
                    currentQuestion.status === 'resolved'
                      ? 'text-emerald-300'
                      : allTeamsExhausted || isExpired || isCriticalTime
                      ? 'text-rose-300'
                      : isLowTime || selectedTeam
                      ? 'text-amber-300'
                      : 'text-white'
                  }`}
                >
                  {formatTimer(remainingSeconds)}
                </p>
              </div>
            </div>

            {currentQuestion.status === 'open' && !allTeamsExhausted && (
              <div className="flex items-center gap-1.5">
                <button
                  type="button"
                  disabled={!isQuestionVisible}
                  onClick={handleStartOrToggleTimer}
                  title={!isQuestionVisible ? 'Tekan Lihat Soal terlebih dahulu' : undefined}
                  className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3 text-xs font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed disabled:opacity-45 ${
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
                      <span>
                        {timerStatus === 'paused'
                          ? 'Lanjutkan'
                          : isExpired
                          ? 'Mulai Ulang'
                          : 'Mulai'}
                      </span>
                    </>
                  )}
                </button>

                {(timerStatus !== 'idle' ||
                  selectedTeamId !== null ||
                  remainingSeconds !== waitDurationSeconds) && (
                  <button
                    type="button"
                    onClick={handleResetTimer}
                    title="Reset waktu soal ke awal"
                    aria-label="Reset waktu soal"
                    className="flex h-8 w-8 items-center justify-center rounded-lg border border-slate-700 bg-[#121F38] text-slate-300 hover:border-slate-500 hover:text-white transition-colors shrink-0"
                  >
                    <RotateCcw className="h-3.5 w-3.5" />
                  </button>
                )}
              </div>
            )}
          </div>
        )}

        {/* Right: Inline Live Scoreboard Strip (Round 3 Only) */}
        <div
          className="grid gap-1.5 shrink-0"
          style={{ gridTemplateColumns: `repeat(${activeTeams.length}, minmax(7.5rem, 1fr))` }}
        >
          {activeTeams.map((team, idx) => {
            const roundScore = team.scores.round3;
            const style = TEAM_COLOR_STYLES[team.color];
            const isHighlighted = activeHighlightTeamId === team.id;
            return (
              <div
                key={team.id}
                className={`flex items-center justify-between gap-2 rounded-lg border px-2.5 py-1.5 transition-all duration-150 ${
                  isHighlighted
                    ? `${style.border} ${style.bgSoft} ring-1 ${style.ring}`
                    : 'border-slate-800 bg-[#0E182B]'
                }`}
              >
                <div className="min-w-0">
                  <p className="text-[10px] text-slate-400 leading-none">
                    Tim {idx + 1} · Babak 3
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

      {/* Slim Countdown Progress Bar */}
      {currentQuestion && (
        <div className="h-1 w-full overflow-hidden rounded-full bg-slate-800/90 shrink-0">
          <div
            className={`h-full transition-all duration-500 ${
              currentQuestion.status === 'resolved'
                ? 'bg-emerald-400'
                : allTeamsExhausted || isExpired || isCriticalTime
                ? 'bg-rose-500'
                : isLowTime
                ? 'bg-amber-400'
                : selectedTeam
                ? 'bg-amber-400'
                : 'bg-sky-400'
            }`}
            style={{
              width: `${
                currentQuestion.status === 'resolved'
                  ? 100
                  : allTeamsExhausted
                  ? 0
                  : timeProgressPct
              }%`,
            }}
          />
        </div>
      )}

      {!currentQuestion ? (
        <div className="flex flex-1 min-h-0 flex-col items-center justify-center rounded-2xl border border-slate-800 bg-[#0D1629] p-8 text-center">
          <p className="text-base font-medium text-slate-300">Belum ada soal Babak 3.</p>
          <p className="mt-1 text-sm text-slate-400">
            Tambahkan soal isian melalui Panel Guru di tab Bank Soal Babak 3.
          </p>
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 flex-col gap-2.5">
          {/* Row 2: Compact Question Stepper + Prev/Next + Teacher Reveal Control */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1426] px-3.5 py-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-400 mr-0.5">Soal:</span>
              {questions.map((q, i) => {
                const isCurrent = i === safeIdx;
                const isDone = q.status === 'resolved';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => jumpTo(i)}
                    className={`h-7 w-7 xl:h-8 xl:w-8 rounded-lg font-mono-num text-xs font-bold transition-all ${
                      isCurrent
                        ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-300/60'
                        : isDone
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300'
                        : 'border border-slate-700 bg-[#13203A] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-1.5">
              <button
                type="button"
                disabled={safeIdx === 0}
                onClick={() => jumpTo(safeIdx - 1)}
                className="flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-[#13203A] px-2.5 text-xs font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span className="hidden sm:inline">Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={safeIdx >= questions.length - 1}
                onClick={() => jumpTo(safeIdx + 1)}
                className="flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-[#13203A] px-2.5 text-xs font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-40"
              >
                <span className="hidden sm:inline">Berikutnya</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
              <button
                type="button"
                onClick={handleRevealOrNext}
                disabled={currentQuestion.revealedAnswer && safeIdx >= questions.length - 1}
                className={`inline-flex h-8 items-center gap-1.5 rounded-lg px-3.5 text-xs font-bold transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  !currentQuestion.revealedAnswer
                    ? isExpired || allTeamsExhausted
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      : 'border border-amber-400/50 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20'
                    : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500'
                }`}
              >
                <Eye className="h-3.5 w-3.5" />
                <span>
                  {!currentQuestion.revealedAnswer
                    ? 'Tampilkan Jawaban & Lanjut'
                    : safeIdx < questions.length - 1
                    ? 'Lanjut Soal Berikutnya'
                    : 'Semua Soal Selesai'}
                </span>
              </button>
            </div>
          </div>

          {/* All Teams Exhausted Alert Banner */}
          {allTeamsExhausted && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-2.5 shrink-0">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-rose-200">
                <Lock className="h-4 w-4 shrink-0 text-rose-400" />
                <span>
                  Semua tim telah menggunakan kesempatan menjawab dan gagal pada soal ini.
                </span>
              </div>
              <button
                type="button"
                onClick={handleRevealOrNext}
                className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-400 px-3 text-xs font-bold text-slate-950 hover:bg-amber-300 transition-colors"
              >
                <Eye className="h-3.5 w-3.5" />
                <span>Tampilkan Jawaban</span>
              </button>
            </div>
          )}

          {/* Time Expired Alert Banner (Waiting-for-Team Phase) */}
          {currentQuestion.status === 'open' && !allTeamsExhausted && isExpired && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-2.5 shrink-0">
              <div className="flex items-center gap-2 text-xs sm:text-sm font-bold text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>
                  Waktu menunggu habis! Belum ada tim yang maju menjawab soal ini.
                </span>
              </div>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleStartOrToggleTimer}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg border border-slate-600 bg-[#0E182B] px-3 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:text-amber-200 transition-colors"
                >
                  <RotateCcw className="h-3.5 w-3.5" />
                  <span>Mulai Ulang Waktu</span>
                </button>
                <button
                  type="button"
                  onClick={handleRevealOrNext}
                  className="inline-flex h-8 items-center gap-1.5 rounded-lg bg-amber-400 px-3 text-xs font-bold text-slate-950 hover:bg-amber-300 transition-colors"
                >
                  <Eye className="h-3.5 w-3.5" />
                  <span>Tampilkan Jawaban</span>
                </button>
              </div>
            </div>
          )}

          {/* Row 3: Main Split Stage (scales smoothly across zoom levels without clipping) */}
          <div className="flex flex-1 flex-col gap-3 rounded-2xl border border-slate-800 bg-[#0D1629] p-3.5 xl:p-5">
            {/* Top Area: Question Left + Team Buzzer & Answer Box Right */}
            <div className="grid flex-1 grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Question Display Panel */}
              <div
                className={`flex min-h-[8rem] flex-col justify-between rounded-xl border border-slate-800 bg-[#081020] px-5 py-3.5 ${
                  currentQuestion.status === 'open' ? 'lg:col-span-7' : 'lg:col-span-12'
                }`}
              >
                <div className="flex flex-wrap items-center justify-between gap-2 border-b border-slate-800/80 pb-2 shrink-0">
                  <span className="text-xs font-semibold text-slate-400">
                    Soal Isian Rebutan #{safeIdx + 1} · Benar +{currentQuestion.pointsCorrect} · Salah −{currentQuestion.pointsWrong}
                  </span>
                  {currentQuestion.status === 'resolved' ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-emerald-300">
                      <CheckCircle2 className="h-4 w-4 text-emerald-400" />
                      <span>
                        {currentQuestion.solvedByTeamId
                          ? `Dijawab Benar oleh ${
                              activeTeams.find((t) => t.id === currentQuestion.solvedByTeamId)?.name || 'Tim'
                            }`
                          : 'Kunci Jawaban Ditampilkan'}
                      </span>
                    </span>
                  ) : isExpired ? (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-rose-300">
                      <AlertTriangle className="h-3.5 w-3.5 text-rose-400" />
                      <span>Waktu Habis</span>
                    </span>
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                      <Zap className="h-3.5 w-3.5 text-amber-400" />
                      <span>
                        {selectedTeam
                          ? `Giliran Menjawab: ${selectedTeam.name}`
                          : 'Rebutan Aktif'}
                      </span>
                    </span>
                  )}
                </div>

                <div className="relative my-auto flex flex-1 min-h-[7.5rem] items-center justify-center py-3 text-center">
                  <h2
                    aria-hidden={!isQuestionVisible}
                    className={`text-lg sm:text-xl xl:text-2xl font-bold text-white leading-snug transition-all duration-300 ${
                      !isQuestionVisible ? 'blur-md select-none pointer-events-none opacity-45' : ''
                    }`}
                  >
                    {currentQuestion.question}
                  </h2>

                  {!isQuestionVisible && (
                    <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-lg bg-[#081020]/40 p-3 text-center backdrop-blur-[2px]">
                      <div className="flex flex-col items-center gap-2.5 rounded-xl border border-slate-700/90 bg-[#0B1426]/95 px-6 py-4 shadow-2xl">
                        <p className="text-xs font-semibold text-slate-300">
                          Soal #{safeIdx + 1} masih diburamkan
                        </p>
                        <button
                          type="button"
                          onClick={handleOpenQuestion}
                          className="inline-flex h-10 items-center gap-2 rounded-xl bg-amber-400 px-5 text-xs sm:text-sm font-bold text-slate-950 shadow-lg hover:bg-amber-300 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                        >
                          <Eye className="h-4 w-4" />
                          <span>Lihat Soal</span>
                        </button>
                      </div>
                    </div>
                  )}
                </div>

                {/* Revealed Answer & Explanation */}
                {currentQuestion.revealedAnswer && (
                  <div className="rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-4 py-3 space-y-1 shrink-0">
                    <p className="text-sm sm:text-base font-bold text-emerald-300">
                      Kunci Jawaban:{' '}
                      <span className="font-mono-num text-white">
                        {formatPrimaryAnswer(currentQuestion.answer)}
                      </span>
                    </p>
                    {currentQuestion.explanation && (
                      <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                        Pembahasan: {currentQuestion.explanation}
                      </p>
                    )}
                  </div>
                )}
              </div>

              {/* Right Column: Step 1 Team Buzzer + Live Answer Display (when open) */}
              {currentQuestion.status === 'open' && (
                <div className="flex min-h-0 flex-col gap-2.5 lg:col-span-5">
                  {/* Step 1: Mandatory Team Buzzer Selection */}
                  <div className="rounded-xl border border-slate-800 bg-[#0A1326] p-2.5 shrink-0">
                    <div className="flex items-center justify-between gap-2">
                      <p className="text-[11px] font-semibold text-amber-300">
                        Langkah 1 · Pilih Tim Tercepat
                      </p>
                      <span className="text-[10px] text-slate-400">
                        Klik tim = waktu ketik {answerDurationSeconds} dtk
                      </span>
                    </div>
                    <div className="mt-2 grid grid-cols-2 gap-1.5">
                      {activeTeams.map((team, idx) => {
                        const style = TEAM_COLOR_STYLES[team.color];
                        const isSelected = selectedTeamId === team.id;
                        const hasAttempted = attemptedTeamIds.includes(team.id);
                        return (
                          <button
                            key={team.id}
                            type="button"
                            disabled={!isQuestionVisible || isExpired || hasAttempted || allTeamsExhausted}
                            onClick={() => handleSelectTeam(team.id)}
                            title={
                              !isQuestionVisible
                                ? 'Tekan Lihat Soal terlebih dahulu'
                                : hasAttempted
                                ? `${team.name} sudah gagal pada soal ini dan tidak dapat menjawab lagi`
                                : `Pilih ${team.name} untuk menjawab (${answerDurationSeconds} detik)`
                            }
                            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 disabled:cursor-not-allowed ${
                              hasAttempted
                                ? 'border-slate-800 bg-[#070D19] opacity-50'
                                : isSelected
                                ? `${style.border} ${style.bgSoft} ring-2 ${style.ring}`
                                : 'border-slate-700/80 bg-[#121F38] hover:border-slate-500 disabled:opacity-45'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-[10px] text-slate-400 leading-none">
                                {hasAttempted ? `Tim ${idx + 1} · Gagal` : `Tim ${idx + 1}`}
                              </p>
                              <p
                                className={`mt-0.5 truncate text-xs xl:text-sm font-bold leading-tight ${
                                  hasAttempted ? 'line-through text-slate-500' : 'text-white'
                                }`}
                              >
                                {team.name}
                              </p>
                            </div>
                            {hasAttempted ? (
                              <Lock className="h-3.5 w-3.5 shrink-0 text-rose-400/80" />
                            ) : (
                              <span
                                className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                  isSelected ? style.bg : 'bg-slate-700'
                                }`}
                              />
                            )}
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Answer Box */}
                  <div className="flex flex-1 min-h-[4.5rem] flex-col justify-center rounded-xl border border-slate-700 bg-[#070D19] px-4 py-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Kotak Jawaban Isian</span>
                      <span className="truncate font-semibold text-amber-300/90">
                        {!isQuestionVisible
                          ? 'Soal masih diburamkan'
                          : allTeamsExhausted
                          ? 'Semua tim sudah mencoba'
                          : isExpired
                          ? 'Waktu telah habis'
                          : selectedTeam
                          ? `Penjawab: ${selectedTeam.name}`
                          : `Tersisa ${remainingEligibleTeams.length} tim`}
                      </span>
                    </div>
                    <div className="mt-1 font-mono-num text-xl xl:text-2xl font-bold tracking-wide text-amber-300 break-all leading-tight">
                      {answerInput || (
                        <span className="text-xs xl:text-sm font-sans font-normal text-slate-500">
                          {!isQuestionVisible
                            ? 'Tekan tombol Lihat Soal di samping kiri terlebih dahulu'
                            : allTeamsExhausted
                            ? 'Semua tim gagal pada soal ini. Tekan Tampilkan Jawaban.'
                            : isExpired
                            ? 'Tekan Mulai Ulang Waktu atau Tampilkan Jawaban'
                            : selectedTeam
                            ? 'Ketik jawaban memakai keyboard di bawah sebelum waktu habis...'
                            : 'Tekan Mulai untuk hitung mundur, lalu tim yang belum menjawab klik tombol timnya'}
                        </span>
                      )}
                    </div>
                  </div>
                </div>
              )}
            </div>

            {/* Bottom Area: Compact Full On-Screen Game Keyboard */}
            {currentQuestion.status === 'open' && (
              <div className="shrink-0">
                <FullGameKeyboard
                  value={answerInput}
                  onChange={setAnswerInput}
                  onSubmit={handleSubmit}
                  disabled={!selectedTeamId || isExpired || allTeamsExhausted}
                  compact
                />
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
