import React from 'react';
import { Trophy, Grid3X3, ListChecks, Zap, ArrowRight, ShieldCheck, Building2 } from 'lucide-react';
import { ActiveRoute, GameData, Team } from '../types/game';
import { TEAM_COLOR_STYLES } from '../data/defaultData';
import { quizAudio } from '../utils/audio';

interface DashboardProps {
  data: GameData;
  activeTeams: Team[];
  onNavigate: (route: ActiveRoute) => void;
}

export const Dashboard: React.FC<DashboardProps> = ({ data, activeTeams, onNavigate }) => {
  const rankedTeams = [...activeTeams].sort((a, b) => {
    const totalA = a.scores.round1 + a.scores.round2 + a.scores.round3;
    const totalB = b.scores.round1 + b.scores.round2 + b.scores.round3;
    return totalB - totalA;
  });

  const highestScore = rankedTeams.length
    ? rankedTeams[0].scores.round1 + rankedTeams[0].scores.round2 + rankedTeams[0].scores.round3
    : 0;

  const r1Solved = data.round1.filter((q) => q.solvedByTeamId !== null || q.locked).length;
  const r2Relevant = data.round2.filter((q) => q.packageIndex < data.teamCount);
  const r2Resolved = r2Relevant.filter((q) => q.status === 'resolved').length;
  const r3Resolved = data.round3.filter((q) => q.status === 'resolved').length;

  const handleNav = (route: ActiveRoute) => {
    quizAudio.unlockAndStartBgm();
    quizAudio.playClick();
    onNavigate(route);
  };

  return (
    <div className="space-y-10">
      {/* Studio Stage Hero Banner */}
      <section className="relative overflow-hidden rounded-2xl border border-slate-800/90 bg-[#0B1426]">
        <div className="absolute inset-0">
          <img
            src="/src/assets/images/quiz_studio_stage_1796148696213.jpg"
            alt="Panggung Studio Cerdas Cermat Penguasa Pengetahuan"
            referrerPolicy="no-referrer"
            className="h-full w-full object-cover object-center opacity-55"
          />
          <div className="absolute inset-0 bg-gradient-to-r from-[#070D19]/95 via-[#070D19]/80 to-[#070D19]/45" />
          <div className="absolute inset-0 bg-gradient-to-t from-[#070D19] via-transparent to-transparent" />
        </div>

        <div className="relative z-10 flex flex-col gap-6 px-6 py-10 sm:px-10 sm:py-12 lg:flex-row lg:items-end lg:justify-between">
          <div className="max-w-2xl">
            <p className="text-xs font-semibold tracking-wider text-amber-400">
              Kompetisi Pengetahuan Umum · {data.teamCount} Tim Bertanding
            </p>
            <h1
              className="mt-2 font-display text-4xl sm:text-5xl lg:text-6xl font-extrabold tracking-tight text-white leading-[1.02]"
              style={{ textWrap: 'balance' }}
            >
              Cerdas Cermat Penguasa Pengetahuan
            </h1>
            {data.institutionName.trim() && (
              <div className="mt-3 flex items-center gap-2 text-sm sm:text-base font-semibold text-amber-200">
                <Building2 className="h-4 w-4 shrink-0 text-amber-400" />
                <span>{data.institutionName}</span>
              </div>
            )}
            <p className="mt-3 max-w-xl text-sm sm:text-base text-slate-300 leading-relaxed">
              Tiga babak penuh adrenalin: Matriks {data.round1.length} Hitungan Cepat, Pilihan Ganda Berebut 5 Opsi, dan Soal Isian Rebutan dengan papan skor langsung.
            </p>
          </div>

          <div className="flex flex-wrap items-center gap-3 shrink-0">
            <button
              type="button"
              onClick={() => handleNav('round1')}
              className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-6 py-3.5 text-sm font-bold text-slate-950 transition-all duration-150 hover:bg-amber-300 active:scale-95 whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-300"
            >
              <span>Mulai Babak 1</span>
              <ArrowRight className="h-4 w-4" />
            </button>
            <button
              type="button"
              onClick={() => handleNav('teacher')}
              className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#0F1B33]/90 px-5 py-3.5 text-sm font-semibold text-slate-100 transition-all duration-150 hover:border-amber-400/50 hover:bg-[#162748] whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
            >
              <ShieldCheck className="h-4 w-4 text-amber-400" />
              <span>Panel Guru</span>
            </button>
          </div>
        </div>
      </section>

      {/* Real-time Leaderboard (Papan Skor) */}
      <section aria-labelledby="leaderboard-heading" className="space-y-4">
        <div className="flex flex-wrap items-baseline justify-between gap-4">
          <div>
            <h2 id="leaderboard-heading" className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
              Papan Skor Langsung
            </h2>
            <p className="mt-1 text-sm text-slate-400">
              Perolehan poin real-time seluruh tim pada Babak 1, Babak 2, Babak 3, dan Total Skor.
            </p>
          </div>
          <p className="text-xs text-slate-400">
            Urutan berdasarkan total skor tertinggi · Diperbarui otomatis
          </p>
        </div>

        <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0D1629]">
          <div className="overflow-x-auto">
            <table className="w-full min-w-[640px] border-collapse text-left">
              <thead>
                <tr className="border-b border-slate-800/90 bg-[#0A1120] text-xs font-semibold text-slate-400">
                  <th className="py-4 pl-6 pr-3 w-20">Peringkat</th>
                  <th className="py-4 px-4">Nama Tim</th>
                  <th className="py-4 px-4 text-right">Babak 1</th>
                  <th className="py-4 px-4 text-right">Babak 2</th>
                  <th className="py-4 px-4 text-right">Babak 3</th>
                  <th className="py-4 pl-4 pr-6 text-right text-amber-300">Total Skor</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800/70">
                {rankedTeams.map((team, index) => {
                  const total = team.scores.round1 + team.scores.round2 + team.scores.round3;
                  const style = TEAM_COLOR_STYLES[team.color];
                  const isLeader = index === 0 && highestScore > 0;
                  const teamIndex = activeTeams.findIndex((t) => t.id === team.id) + 1;

                  return (
                    <tr
                      key={team.id}
                      className={`transition-colors ${
                        isLeader ? 'bg-amber-500/[0.06]' : 'hover:bg-slate-800/30'
                      }`}
                    >
                      <td className="py-4 pl-6 pr-3">
                        <div className="flex items-center gap-2">
                          <span
                            className={`font-mono-num text-lg font-bold ${
                              index === 0 ? 'text-amber-300' : 'text-slate-400'
                            }`}
                          >
                            #{index + 1}
                          </span>
                          {isLeader && <Trophy className="h-4 w-4 text-amber-400" aria-label="Pimpinan klasemen" />}
                        </div>
                      </td>

                      <td className="py-4 px-4">
                        <div className="flex items-center gap-3">
                          <span
                            className={`flex h-9 w-9 shrink-0 items-center justify-center rounded-lg font-display text-lg font-bold text-slate-950 ${style.bg}`}
                          >
                            T{teamIndex}
                          </span>
                          <div>
                            <p className="font-semibold text-slate-100 text-base">{team.name}</p>
                            <p className="text-xs text-slate-400">
                              Tim {teamIndex} · Warna {style.label}
                            </p>
                          </div>
                        </div>
                      </td>

                      <td className="py-4 px-4 text-right font-mono-num text-base font-semibold text-slate-200">
                        {team.scores.round1}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-num text-base font-semibold text-slate-200">
                        {team.scores.round2}
                      </td>
                      <td className="py-4 px-4 text-right font-mono-num text-base font-semibold text-slate-200">
                        {team.scores.round3}
                      </td>
                      <td className="py-4 pl-4 pr-6 text-right">
                        <span className={`font-mono-num text-2xl font-bold ${style.text}`}>
                          {total}
                        </span>
                      </td>
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>
        </div>
      </section>

      {/* 3 Rounds Selection Grid */}
      <section aria-labelledby="rounds-heading" className="space-y-4">
        <div>
          <h2 id="rounds-heading" className="font-display text-2xl sm:text-3xl font-bold tracking-tight text-white">
            Pilih Babak Permainan
          </h2>
          <p className="mt-1 text-sm text-slate-400">
            Masuk ke masing-masing arena babak sesuai urutan pertandingan.
          </p>
        </div>

        <div className="grid grid-cols-1 gap-5 lg:grid-cols-3">
          {/* Babak 1 */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0D1629] p-6 transition-colors hover:border-amber-400/50">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-amber-400">
                  Babak 1 · {data.round1.length} Soal · {Math.floor(data.round1DurationSeconds / 60)}:
                  {String(data.round1DurationSeconds % 60).padStart(2, '0')}
                </span>
                <Grid3X3 className="h-5 w-5 text-amber-400" />
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-white">
                Matriks Hitungan Cepat
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                {data.round1.length} kotak soal langsung tampil beserta poinnya. Selesaikan sebanyak mungkin sebelum batas waktu habis.
              </p>
            </div>

            <div className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    {data.round1TimerStatus === 'finished' ? 'Babak Selesai (Tertutup)' : 'Progres Papan'}
                  </span>
                  <span className="font-mono-num font-semibold text-slate-200">
                    {r1Solved} / {data.round1.length} Terjawab
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className={`h-full transition-all duration-300 ${
                      data.round1TimerStatus === 'finished' ? 'bg-rose-400' : 'bg-amber-400'
                    }`}
                    style={{
                      width: data.round1.length ? `${(r1Solved / data.round1.length) * 100}%` : '0%',
                    }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleNav('round1')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-[#13213D] px-4 py-3 text-sm font-semibold text-slate-100 transition-all duration-150 hover:border-amber-400 hover:bg-amber-400 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400"
              >
                <span>
                  {data.round1TimerStatus === 'finished' ? 'Lihat Hasil Babak 1' : 'Masuk Babak 1'}
                </span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Babak 2 */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0D1629] p-6 transition-colors hover:border-sky-400/50">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-sky-400">
                  Babak 2 · {data.teamCount} Paket Tim
                </span>
                <ListChecks className="h-5 w-5 text-sky-400" />
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-white">
                Pilihan Ganda Berebut
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                5 opsi jawaban (A–E) per paket tim. Salah pada giliran sendiri bernilai 0 dan langsung terbuka untuk direbut tim lain (−50 jika salah).
              </p>
            </div>

            <div className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Progres Paket Aktif</span>
                  <span className="font-mono-num font-semibold text-slate-200">
                    {r2Resolved} / {r2Relevant.length} Selesai
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-sky-400 transition-all duration-300"
                    style={{ width: r2Relevant.length ? `${(r2Resolved / r2Relevant.length) * 100}%` : '0%' }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleNav('round2')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-[#13213D] px-4 py-3 text-sm font-semibold text-slate-100 transition-all duration-150 hover:border-sky-400 hover:bg-sky-400 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-sky-400"
              >
                <span>Masuk Babak 2</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>

          {/* Babak 3 */}
          <div className="flex flex-col justify-between rounded-2xl border border-slate-800 bg-[#0D1629] p-6 transition-colors hover:border-emerald-400/50">
            <div>
              <div className="flex items-center justify-between gap-2">
                <span className="text-xs font-semibold text-emerald-400">
                  Babak 3 · {data.round3.length} Soal Rebutan
                </span>
                <Zap className="h-5 w-5 text-emerald-400" />
              </div>
              <h3 className="mt-2 font-display text-2xl font-bold text-white">
                Soal Isian Rebutan
              </h3>
              <p className="mt-2 text-sm text-slate-400 leading-relaxed">
                Adu cepat semua tim dengan papan ketik lengkap huruf, angka, dan simbol matematika. Poin besar +200 jika benar, −100 jika salah.
              </p>
            </div>

            <div className="mt-6 space-y-4">
              <div className="space-y-1.5">
                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>Progres Soal</span>
                  <span className="font-mono-num font-semibold text-slate-200">
                    {r3Resolved} / {data.round3.length} Selesai
                  </span>
                </div>
                <div className="h-1.5 w-full overflow-hidden rounded-full bg-slate-800">
                  <div
                    className="h-full bg-emerald-400 transition-all duration-300"
                    style={{ width: data.round3.length ? `${(r3Resolved / data.round3.length) * 100}%` : '0%' }}
                  />
                </div>
              </div>

              <button
                type="button"
                onClick={() => handleNav('round3')}
                className="flex w-full items-center justify-between rounded-xl border border-slate-700 bg-[#13213D] px-4 py-3 text-sm font-semibold text-slate-100 transition-all duration-150 hover:border-emerald-400 hover:bg-emerald-400 hover:text-slate-950 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-emerald-400"
              >
                <span>Masuk Babak 3</span>
                <ArrowRight className="h-4 w-4" />
              </button>
            </div>
          </div>
        </div>
      </section>

      {/* Developer Attribution Footer */}
      <footer className="border-t border-slate-800/80 pt-6 pb-2 flex flex-col gap-4 sm:flex-row sm:items-center sm:justify-between">
        <div className="flex items-center gap-4">
          <div className="relative h-16 w-16 shrink-0 overflow-hidden rounded-full border-2 border-amber-400/65 bg-[#121E36] shadow-lg">
            <img
              src="/assets/aistudio/IMG20250604101340_62fa01e5.jpg"
              alt="Foto Pengembang Gim La Chidir., S.Mat., Gr."
              referrerPolicy="no-referrer"
              className="h-full w-full object-cover object-[50%_20%]"
            />
          </div>
          <div>
            <p className="text-xs text-slate-400">Dikembangkan oleh</p>
            <p className="mt-0.5 text-base font-bold text-white">La Chidir., S.Mat., Gr.</p>
            <p className="text-xs sm:text-sm text-amber-300/90">
              Guru Matematika · Pengembang Media Pembelajaran Interaktif
            </p>
          </div>
        </div>
        <p className="text-xs text-slate-500 sm:text-right">
          Arena Para Juara · Cerdas Cermat Penguasa Pengetahuan
        </p>
      </footer>
    </div>
  );
};
