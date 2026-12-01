import React, { useEffect, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, ChevronLeft, ChevronRight, Zap } from 'lucide-react';
import { Round3Question, Team } from '../types/game';
import { TEAM_COLOR_STYLES } from '../data/defaultData';
import { FullGameKeyboard } from './OnScreenKeyboard';
import { formatPrimaryAnswer, isAnswerCorrect } from '../utils/answerCheck';
import { quizAudio } from '../utils/audio';

interface Round3ShortAnswerProps {
  questions: Round3Question[];
  activeTeams: Team[];
  onCorrectAnswer: (questionId: string, team: Team, points: number) => void;
  onWrongAnswer: (questionId: string, team: Team, penalty: number) => void;
  onRevealAndResolve: (questionId: string) => void;
  onBack: () => void;
}

export const Round3ShortAnswer: React.FC<Round3ShortAnswerProps> = ({
  questions,
  activeTeams,
  onCorrectAnswer,
  onWrongAnswer,
  onRevealAndResolve,
  onBack,
}) => {
  const [currentIndex, setCurrentIndex] = useState(0);
  const [selectedTeamId, setSelectedTeamId] = useState<string | null>(null);
  const [answerInput, setAnswerInput] = useState('');

  const safeIdx = Math.min(currentIndex, Math.max(0, questions.length - 1));
  const currentQuestion = questions[safeIdx] || null;
  const resolvedCount = questions.filter((q) => q.status === 'resolved').length;

  const jumpTo = (idx: number) => {
    quizAudio.playClick();
    setCurrentIndex(idx);
    setSelectedTeamId(null);
    setAnswerInput('');
  };

  const handleSubmit = () => {
    if (!currentQuestion || currentQuestion.status === 'resolved') return;
    if (!selectedTeamId || !answerInput.trim()) return;
    const team = activeTeams.find((t) => t.id === selectedTeamId);
    if (!team) return;

    quizAudio.unlockAndStartBgm();

    if (isAnswerCorrect(answerInput, currentQuestion.answer)) {
      quizAudio.playAnswerCorrect();
      onCorrectAnswer(currentQuestion.id, team, currentQuestion.pointsCorrect);
      setAnswerInput('');
      setSelectedTeamId(null);
    } else {
      quizAudio.playAnswerWrong();
      onWrongAnswer(currentQuestion.id, team, currentQuestion.pointsWrong);
      setAnswerInput('');
      setSelectedTeamId(null);
    }
  };

  const handleRevealOrNext = () => {
    if (!currentQuestion) return;
    if (!currentQuestion.revealedAnswer) {
      quizAudio.playReveal();
      onRevealAndResolve(currentQuestion.id);
      setSelectedTeamId(null);
      setAnswerInput('');
    } else if (safeIdx < questions.length - 1) {
      jumpTo(safeIdx + 1);
    }
  };

  // Optional physical keyboard convenience when a team has buzzed in
  useEffect(() => {
    if (!currentQuestion || currentQuestion.status === 'resolved' || !selectedTeamId) return;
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

  return (
    <div className="flex flex-col gap-2.5 lg:h-[calc(100vh-7.75rem)] lg:min-h-[30rem]">
      {/* Row 1: Compact Broadcast HUD Header + Inline Round-3-Only Scoreboard */}
      <div className="flex flex-col gap-2 lg:flex-row lg:items-center lg:justify-between shrink-0">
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

        {/* Inline Live Scoreboard Strip (Round 3 Only) */}
        <div
          className="grid gap-1.5 shrink-0"
          style={{ gridTemplateColumns: `repeat(${activeTeams.length}, minmax(120px, 1fr))` }}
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
                    ? 'border border-amber-400/50 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20'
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

          {/* Row 3: Main 16:9 Split Stage (Question + Buzzer/Input Top, Full Keyboard Bottom) */}
          <div className="flex flex-1 min-h-0 flex-col gap-2.5 rounded-2xl border border-slate-800 bg-[#0D1629] p-3.5 xl:p-5 lg:overflow-hidden">
            {/* Top Area: Question Left + Team Buzzer & Answer Box Right */}
            <div className="grid flex-1 min-h-0 grid-cols-1 gap-3 lg:grid-cols-12">
              {/* Question Display Panel */}
              <div
                className={`flex min-h-[120px] flex-col justify-between rounded-xl border border-slate-800 bg-[#081020] px-5 py-3.5 overflow-y-auto ${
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
                  ) : (
                    <span className="inline-flex items-center gap-1.5 text-xs font-bold text-amber-300">
                      <Zap className="h-3.5 w-3.5 text-amber-400" />
                      <span>Rebutan Aktif</span>
                    </span>
                  )}
                </div>

                <div className="my-auto py-3 text-center">
                  <h2 className="text-lg sm:text-xl xl:text-2xl font-bold text-white leading-snug">
                    {currentQuestion.question}
                  </h2>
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
                    <p className="text-[11px] font-semibold text-amber-300">
                      Langkah 1 · Pilih Tim Tercepat
                    </p>
                    <div
                      className={`mt-2 grid gap-1.5 ${
                        activeTeams.length <= 2 ? 'grid-cols-2' : 'grid-cols-2'
                      }`}
                    >
                      {activeTeams.map((team, idx) => {
                        const style = TEAM_COLOR_STYLES[team.color];
                        const isSelected = selectedTeamId === team.id;
                        return (
                          <button
                            key={team.id}
                            type="button"
                            onClick={() => {
                              quizAudio.unlockAndStartBgm();
                              quizAudio.playTeamSelect();
                              setSelectedTeamId(team.id);
                            }}
                            className={`flex items-center justify-between gap-2 rounded-lg border px-3 py-2 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                              isSelected
                                ? `${style.border} ${style.bgSoft} ring-2 ${style.ring}`
                                : 'border-slate-700/80 bg-[#121F38] hover:border-slate-500'
                            }`}
                          >
                            <div className="min-w-0">
                              <p className="text-[10px] text-slate-400 leading-none">Tim {idx + 1}</p>
                              <p className="mt-0.5 truncate text-xs xl:text-sm font-bold text-white leading-tight">
                                {team.name}
                              </p>
                            </div>
                            <span
                              className={`h-2.5 w-2.5 shrink-0 rounded-full ${
                                isSelected ? style.bg : 'bg-slate-700'
                              }`}
                            />
                          </button>
                        );
                      })}
                    </div>
                  </div>

                  {/* Live Answer Box */}
                  <div className="flex flex-1 min-h-[68px] flex-col justify-center rounded-xl border border-slate-700 bg-[#070D19] px-4 py-2.5">
                    <div className="flex items-center justify-between text-[11px] text-slate-400">
                      <span>Kotak Jawaban Isian</span>
                      <span className="truncate font-semibold text-amber-300/90">
                        {selectedTeamId
                          ? `Penjawab: ${activeTeams.find((t) => t.id === selectedTeamId)?.name}`
                          : 'Pilih tim terlebih dahulu'}
                      </span>
                    </div>
                    <div className="mt-1 font-mono-num text-xl xl:text-2xl font-bold tracking-wide text-amber-300 break-all leading-tight">
                      {answerInput || (
                        <span className="text-xs xl:text-sm font-sans font-normal text-slate-500">
                          {selectedTeamId
                            ? 'Ketik jawaban memakai keyboard di bawah...'
                            : 'Pilih tim di atas untuk mengaktifkan keyboard'}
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
                  disabled={!selectedTeamId}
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
