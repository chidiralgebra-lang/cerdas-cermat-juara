import React, { useMemo, useState } from 'react';
import { ArrowLeft, CheckCircle2, Eye, ChevronLeft, ChevronRight, AlertTriangle } from 'lucide-react';
import { OptionKey, Round2Question, Team } from '../types/game';
import { TEAM_COLOR_STYLES } from '../data/defaultData';
import { ScoreStrip } from './ScoreStrip';
import { quizAudio } from '../utils/audio';

interface Round2MultipleChoiceProps {
  questions: Round2Question[];
  activeTeams: Team[];
  onAnswerTurn: (questionId: string, option: OptionKey, turnTeam: Team) => void;
  onAnswerSteal: (questionId: string, option: OptionKey, stealTeam: Team) => void;
  onRevealAndResolve: (questionId: string) => void;
  onBack: () => void;
}

const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];

export const Round2MultipleChoice: React.FC<Round2MultipleChoiceProps> = ({
  questions,
  activeTeams,
  onAnswerTurn,
  onAnswerSteal,
  onRevealAndResolve,
  onBack,
}) => {
  const [selectedPackage, setSelectedPackage] = useState(0);
  const [questionIdxInPkg, setQuestionIdxInPkg] = useState(0);
  const [selectedStealTeamId, setSelectedStealTeamId] = useState<string | null>(null);
  const [openedQuestionIds, setOpenedQuestionIds] = useState<Record<string, boolean>>({});

  const safePackageIdx = selectedPackage < activeTeams.length ? selectedPackage : 0;
  const packageQuestions = useMemo(
    () => questions.filter((q) => q.packageIndex === safePackageIdx),
    [questions, safePackageIdx]
  );

  const safeQIdx = Math.min(questionIdxInPkg, Math.max(0, packageQuestions.length - 1));
  const currentQuestion = packageQuestions[safeQIdx] || null;
  const turnTeam = activeTeams[safePackageIdx];

  const isQuestionVisible = Boolean(
    currentQuestion &&
      (currentQuestion.status !== 'unanswered' || openedQuestionIds[currentQuestion.id])
  );

  const handleOpenQuestion = () => {
    if (!currentQuestion) return;
    quizAudio.unlockAndStartBgm();
    quizAudio.playClick();
    setOpenedQuestionIds((prev) => ({ ...prev, [currentQuestion.id]: true }));
  };

  const handleSelectPackage = (pkgIdx: number) => {
    quizAudio.unlockAndStartBgm();
    quizAudio.playClick();
    setSelectedPackage(pkgIdx);
    setQuestionIdxInPkg(0);
    setSelectedStealTeamId(null);
  };

  const handleJumpQuestion = (idx: number) => {
    quizAudio.playClick();
    setQuestionIdxInPkg(idx);
    setSelectedStealTeamId(null);
  };

  const handleOptionClick = (opt: OptionKey) => {
    if (!currentQuestion || !isQuestionVisible || currentQuestion.status === 'resolved') return;
    if (currentQuestion.eliminatedOptions.includes(opt)) return;

    quizAudio.unlockAndStartBgm();

    if (currentQuestion.status === 'unanswered') {
      // Turn team answers
      onAnswerTurn(currentQuestion.id, opt, turnTeam);
      setSelectedStealTeamId(null);
      return;
    }

    if (currentQuestion.status === 'steal_open') {
      if (!selectedStealTeamId) return;
      const stealTeam = activeTeams.find((t) => t.id === selectedStealTeamId);
      if (!stealTeam) return;
      onAnswerSteal(currentQuestion.id, opt, stealTeam);
      setSelectedStealTeamId(null);
    }
  };

  const handleRevealOrNext = () => {
    if (!currentQuestion) return;
    if (!currentQuestion.revealedAnswer) {
      quizAudio.playReveal();
      onRevealAndResolve(currentQuestion.id);
      setSelectedStealTeamId(null);
    } else if (safeQIdx < packageQuestions.length - 1) {
      quizAudio.playClick();
      setQuestionIdxInPkg(safeQIdx + 1);
      setSelectedStealTeamId(null);
    }
  };

  const eligibleStealTeams = currentQuestion
    ? activeTeams.filter(
        (t) =>
          t.id !== turnTeam.id && !currentQuestion.attemptedStealTeamIds.includes(t.id)
      )
    : [];

  const allStealsExhausted =
    currentQuestion?.status === 'steal_open' && eligibleStealTeams.length === 0;

  const activeHighlightTeamId =
    currentQuestion?.status === 'unanswered'
      ? turnTeam?.id
      : currentQuestion?.status === 'steal_open'
      ? selectedStealTeamId
      : currentQuestion?.solvedByTeamId;

  const turnStyle = TEAM_COLOR_STYLES[turnTeam.color];

  return (
    <div className="flex flex-col gap-3 lg:min-h-[calc(100vh-4.5rem-64px)]">
      {/* Row 1: Compact Broadcast HUD Header */}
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
              Babak 2: Pilihan Ganda Berebut
            </h1>
            <p className="mt-0.5 text-xs text-slate-400 truncate">
              Giliran utama (+100 benar, 0 salah) · Rebutan 1× (+100 benar, −50 salah)
            </p>
          </div>
        </div>

        {/* Team Package Selector Tabs */}
        <div className="flex flex-wrap items-center gap-1 rounded-xl border border-slate-800 bg-[#0A1120] p-1 shrink-0">
          {activeTeams.map((team, idx) => {
            const pkgQs = questions.filter((q) => q.packageIndex === idx);
            const done = pkgQs.filter((q) => q.status === 'resolved').length;
            const active = safePackageIdx === idx;
            return (
              <button
                key={team.id}
                type="button"
                onClick={() => handleSelectPackage(idx)}
                className={`rounded-lg px-3 py-1.5 text-xs font-semibold transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  active
                    ? 'bg-amber-400 text-slate-950'
                    : 'text-slate-300 hover:bg-slate-800 hover:text-white'
                }`}
              >
                Paket {team.name} ({done}/{pkgQs.length})
              </button>
            );
          })}
        </div>
      </div>

      {/* Row 2: Live Round-2-Only Score Strip */}
      <div className="shrink-0">
        <ScoreStrip
          teams={activeTeams}
          highlightTeamId={activeHighlightTeamId}
          roundKey="round2"
          compact
        />
      </div>

      {!currentQuestion ? (
        <div className="flex flex-1 min-h-0 flex-col items-center justify-center rounded-2xl border border-slate-800 bg-[#0D1629] p-8 text-center">
          <p className="text-base font-medium text-slate-300">
            Belum ada soal untuk Paket {turnTeam.name}.
          </p>
          <p className="mt-1 text-sm text-slate-400">
            Tambahkan soal melalui Panel Guru di tab Bank Soal Babak 2.
          </p>
        </div>
      ) : (
        <div className="flex flex-1 min-h-0 flex-col gap-2.5">
          {/* Row 3: Compact Question Stepper & Navigation Bar */}
          <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-slate-800 bg-[#0B1426] px-3.5 py-2 shrink-0">
            <div className="flex flex-wrap items-center gap-1.5">
              <span className="text-xs font-semibold text-slate-400 mr-1">Nomor:</span>
              {packageQuestions.map((q, i) => {
                const isCurrent = i === safeQIdx;
                const isDone = q.status === 'resolved';
                const isSteal = q.status === 'steal_open';
                return (
                  <button
                    key={q.id}
                    type="button"
                    onClick={() => handleJumpQuestion(i)}
                    className={`h-8 w-8 rounded-lg font-mono-num text-xs font-bold transition-all ${
                      isCurrent
                        ? 'bg-amber-400 text-slate-950 ring-2 ring-amber-300/60'
                        : isDone
                        ? 'border border-emerald-500/40 bg-emerald-500/15 text-emerald-300 hover:bg-emerald-500/25'
                        : isSteal
                        ? 'border border-rose-500/50 bg-rose-500/15 text-rose-300'
                        : 'border border-slate-700 bg-[#13203A] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {i + 1}
                  </button>
                );
              })}
            </div>

            <div className="flex items-center gap-1.5">
              <button
                type="button"
                disabled={safeQIdx === 0}
                onClick={() => handleJumpQuestion(safeQIdx - 1)}
                className="flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-[#13203A] px-2.5 text-xs font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-40"
              >
                <ChevronLeft className="h-3.5 w-3.5" />
                <span>Sebelumnya</span>
              </button>
              <button
                type="button"
                disabled={safeQIdx >= packageQuestions.length - 1}
                onClick={() => handleJumpQuestion(safeQIdx + 1)}
                className="flex h-8 items-center gap-1 rounded-lg border border-slate-700 bg-[#13203A] px-2.5 text-xs font-semibold text-slate-200 hover:border-slate-500 disabled:opacity-40"
              >
                <span>Berikutnya</span>
                <ChevronRight className="h-3.5 w-3.5" />
              </button>
            </div>
          </div>

          {/* Row 4: Main Stage Panel (scales smoothly with zoom, never clips or overlaps) */}
          <div className="flex flex-1 flex-col gap-3.5 rounded-2xl border border-slate-800 bg-[#0D1629] p-4 sm:p-5 xl:p-6">
            {/* Phase Status Strip + Teacher Reveal Action */}
            <div className="flex flex-wrap items-center justify-between gap-2.5 border-b border-slate-800 pb-2.5 shrink-0">
              <div className="min-w-0">
                <p className="text-[11px] text-slate-400 leading-none">
                  Paket {turnTeam.name} · Soal {safeQIdx + 1} dari {packageQuestions.length}
                </p>
                {currentQuestion.status === 'unanswered' && (
                  <p className="mt-1 text-sm xl:text-base font-bold text-white leading-tight">
                    Giliran Utama:{' '}
                    <span className={turnStyle.text}>{turnTeam.name}</span>{' '}
                    <span className="font-normal text-xs xl:text-sm text-slate-400">
                      (Benar +{currentQuestion.pointsTurnCorrect} · Salah 0)
                    </span>
                  </p>
                )}
                {currentQuestion.status === 'steal_open' && (
                  <p className="mt-1 flex items-center gap-1.5 text-sm xl:text-base font-bold text-amber-300 leading-tight">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-amber-400" />
                    <span>
                      {allStealsExhausted
                        ? 'Kesempatan Rebutan Habis — Tekan Tampilkan Jawaban & Lanjut'
                        : `SOAL REBUTAN TERBUKA! (Benar +${currentQuestion.pointsStealCorrect} · Salah −${currentQuestion.pointsStealWrong})`}
                    </span>
                  </p>
                )}
                {currentQuestion.status === 'resolved' && (
                  <p className="mt-1 flex items-center gap-1.5 text-sm xl:text-base font-bold text-emerald-300 leading-tight">
                    <CheckCircle2 className="h-4 w-4 shrink-0 text-emerald-400" />
                    <span>
                      {currentQuestion.solvedByTeamId
                        ? `Dijawab Benar oleh ${
                            activeTeams.find((t) => t.id === currentQuestion.solvedByTeamId)?.name || 'Tim'
                          }`
                        : 'Soal Selesai · Jawaban Ditampilkan'}
                    </span>
                  </p>
                )}
              </div>

              <button
                type="button"
                onClick={handleRevealOrNext}
                disabled={currentQuestion.revealedAnswer && safeQIdx >= packageQuestions.length - 1}
                className={`inline-flex h-9 items-center gap-1.5 rounded-xl px-4 text-xs sm:text-sm font-bold transition-all whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                  !currentQuestion.revealedAnswer
                    ? allStealsExhausted
                      ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
                      : 'border border-amber-400/50 bg-amber-400/10 text-amber-200 hover:bg-amber-400/20'
                    : 'bg-emerald-500 text-slate-950 hover:bg-emerald-400 disabled:bg-slate-800 disabled:text-slate-500'
                }`}
              >
                <Eye className="h-4 w-4" />
                <span>
                  {!currentQuestion.revealedAnswer
                    ? 'Tampilkan Jawaban & Lanjut'
                    : safeQIdx < packageQuestions.length - 1
                    ? 'Lanjut ke Soal Berikutnya'
                    : 'Paket Soal Selesai'}
                </span>
              </button>
            </div>

            {/* Compact Steal Team Selector (ONLY shown during Steal Phase) */}
            {currentQuestion.status === 'steal_open' && !allStealsExhausted && (
              <div className="flex flex-wrap items-center justify-between gap-2 rounded-xl border border-amber-400/40 bg-amber-500/[0.07] px-3.5 py-2 shrink-0">
                <p className="text-xs font-semibold text-amber-200">
                  Pilih Tim Perebut Terlebih Dahulu (maks. 1× per tim):
                </p>
                <div className="flex flex-wrap gap-2">
                  {activeTeams
                    .filter((t) => t.id !== turnTeam.id)
                    .map((team) => {
                      const alreadyTried = currentQuestion.attemptedStealTeamIds.includes(team.id);
                      const isSelected = selectedStealTeamId === team.id;
                      const style = TEAM_COLOR_STYLES[team.color];
                      return (
                        <button
                          key={team.id}
                          type="button"
                          disabled={alreadyTried}
                          onClick={() => {
                            quizAudio.playTeamSelect();
                            setSelectedStealTeamId(team.id);
                          }}
                          className={`flex items-center gap-2 rounded-lg border px-3 py-1.5 text-xs font-bold transition-all ${
                            alreadyTried
                              ? 'cursor-not-allowed border-slate-800 bg-slate-900/60 text-slate-500 line-through'
                              : isSelected
                              ? `${style.border} ${style.bgSoft} text-white ring-2 ${style.ring}`
                              : 'border-slate-700 bg-[#121F38] text-slate-200 hover:border-amber-400/60'
                          }`}
                        >
                          <span className={`h-2 w-2 rounded-full ${alreadyTried ? 'bg-slate-600' : style.bg}`} />
                          <span>{team.name}</span>
                          {alreadyTried && <span className="text-[11px] font-normal">(Sudah)</span>}
                        </button>
                      );
                    })}
                </div>
              </div>
            )}

            {/* Question + Options Container (blurred until Lihat Soal is clicked) */}
            <div className="relative flex shrink-0 flex-col gap-3.5">
              {/* Question Display Box — scales proportionally with zoom */}
              <div
                className={`flex shrink-0 min-h-[5.5rem] items-center rounded-xl border border-slate-800 bg-[#081020] px-5 py-4 sm:py-5 transition-all duration-300 ${
                  !isQuestionVisible ? 'blur-md select-none pointer-events-none opacity-45' : ''
                }`}
                aria-hidden={!isQuestionVisible}
              >
                <h2 className="text-lg sm:text-xl xl:text-2xl font-semibold text-white leading-relaxed">
                  {currentQuestion.question}
                </h2>
              </div>

              {/* 5 Multiple Choice Options (A - E) — always keeps full intrinsic height, never overlaps explanation */}
              <div
                className={`grid shrink-0 grid-cols-1 gap-2.5 md:grid-cols-2 transition-all duration-300 ${
                  !isQuestionVisible ? 'blur-md select-none pointer-events-none opacity-45' : ''
                }`}
                aria-hidden={!isQuestionVisible}
              >
                {OPTION_KEYS.map((key) => {
                  const isEliminated = currentQuestion.eliminatedOptions.includes(key);
                  const isCorrectRevealed =
                    currentQuestion.revealedAnswer && currentQuestion.correctOption === key;
                  const isStealBlocked =
                    currentQuestion.status === 'steal_open' && !selectedStealTeamId;
                  const isDisabled =
                    !isQuestionVisible ||
                    currentQuestion.status === 'resolved' ||
                    isEliminated ||
                    isStealBlocked ||
                    allStealsExhausted;

                  return (
                    <button
                      key={key}
                      type="button"
                      disabled={isDisabled}
                      tabIndex={isQuestionVisible ? 0 : -1}
                      onClick={() => handleOptionClick(key)}
                      className={`group flex min-h-[3.5rem] items-center gap-3.5 rounded-xl border px-4 py-3 text-left transition-all duration-150 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                        key === 'E' ? 'md:col-span-2' : ''
                      } ${
                        isCorrectRevealed
                          ? 'border-emerald-400 bg-emerald-500/20 text-white ring-1 ring-emerald-400'
                          : isEliminated
                          ? 'cursor-not-allowed border-rose-500/35 bg-rose-950/25 text-slate-500 line-through opacity-70'
                          : isDisabled
                          ? 'cursor-not-allowed border-slate-800 bg-[#0F192E] text-slate-400 opacity-65'
                          : 'border-slate-700/80 bg-[#13203B] text-slate-100 hover:border-amber-400 hover:bg-[#1A2C50] active:scale-[0.99]'
                      }`}
                    >
                      <span
                        className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-display text-lg xl:text-xl font-bold ${
                          isCorrectRevealed
                            ? 'bg-emerald-400 text-slate-950'
                            : isEliminated
                            ? 'bg-rose-900/60 text-rose-300'
                            : 'bg-[#0A1222] text-amber-300 group-hover:bg-amber-400 group-hover:text-slate-950'
                        }`}
                      >
                        {key}
                      </span>
                      <span className="text-sm sm:text-base font-medium leading-snug break-words">
                        {currentQuestion.options[key]}
                      </span>
                    </button>
                  );
                })}
              </div>

              {/* Centered Reveal Question Overlay */}
              {!isQuestionVisible && (
                <div className="absolute inset-0 z-10 flex flex-col items-center justify-center rounded-xl bg-[#070D19]/40 p-4 text-center backdrop-blur-[2px]">
                  <div className="flex flex-col items-center gap-3 rounded-2xl border border-slate-700/90 bg-[#0B1426]/95 px-7 py-5 shadow-2xl">
                    <p className="text-xs font-semibold text-slate-300">
                      Soal #{safeQIdx + 1} · Paket {turnTeam.name}
                    </p>
                    <p className="text-sm text-slate-400 max-w-sm">
                      Soal dan pilihan jawaban masih diburamkan. Tekan tombol di bawah saat tim siap membaca soal.
                    </p>
                    <button
                      type="button"
                      onClick={handleOpenQuestion}
                      className="inline-flex h-11 items-center gap-2 rounded-xl bg-amber-400 px-6 text-sm font-bold text-slate-950 shadow-lg hover:bg-amber-300 active:scale-[0.98] transition-all focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
                    >
                      <Eye className="h-4 w-4" />
                      <span>Lihat Soal</span>
                    </button>
                  </div>
                </div>
              )}
            </div>

            {currentQuestion.status === 'steal_open' && !selectedStealTeamId && !allStealsExhausted && (
              <p className="text-center text-xs font-medium text-amber-300 shrink-0">
                Pilih tim perebut di atas terlebih dahulu agar opsi A–E dapat diklik.
              </p>
            )}

            {/* Explanation strictly below options with clean spacing — never overlaps A–E */}
            {currentQuestion.revealedAnswer && (
              <div className="mt-1 shrink-0 rounded-xl border border-emerald-500/40 bg-emerald-500/10 px-5 py-3.5 space-y-1">
                <p className="text-sm sm:text-base font-bold text-emerald-300">
                  Jawaban Benar: Opsi {currentQuestion.correctOption} ({currentQuestion.options[currentQuestion.correctOption]})
                </p>
                {currentQuestion.explanation && (
                  <p className="text-xs sm:text-sm text-slate-200 leading-relaxed">
                    Pembahasan: {currentQuestion.explanation}
                  </p>
                )}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
