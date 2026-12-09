import React, { useEffect, useRef, useState } from 'react';
import {
  ArrowLeft,
  Lock,
  Users,
  Grid3X3,
  ListChecks,
  Zap,
  Plus,
  Pencil,
  Trash2,
  RotateCcw,
  Check,
  X,
  KeyRound,
  AlertTriangle,
  Clock,
  Upload,
  Download,
  Share2,
  Cloud,
  Copy,
  FileJson,
  Building2,
} from 'lucide-react';
import {
  DifficultyLevel,
  GameData,
  OptionKey,
  Round1Question,
  Round2Question,
  Round3Question,
  TeamColorKey,
} from '../types/game';
import { TEAM_COLOR_STYLES } from '../data/defaultData';
import { quizAudio } from '../utils/audio';
import {
  CSV_TEMPLATE_ROUND1,
  CSV_TEMPLATE_ROUND2,
  CSV_TEMPLATE_ROUND3,
  downloadCsvTemplate,
  exportRound1ToCsv,
  exportRound2ToCsv,
  exportRound3ToCsv,
  importRound1FromCsv,
  importRound2FromCsv,
  importRound3FromCsv,
} from '../utils/csvHelper';
import {
  buildShareableUrl,
  CloudSaveResult,
  downloadConfigJson,
  sanitizeLoadedGameData,
} from '../utils/shareSync';

interface TeacherPanelProps {
  data: GameData;
  isUnlocked: boolean;
  netlifyAvailable: boolean;
  cloudUpdatedAt: string | null;
  isCloudSyncing: boolean;
  onPublishToNetlify: (resetScoresOnPublish: boolean) => Promise<CloudSaveResult>;
  onUnlock: () => void;
  onLock: () => void;
  onUpdateData: (updater: (prev: GameData) => GameData) => void;
  onResetScoresAndProgress: () => void;
  onFactoryReset: () => void;
  onBack: () => void;
}

type TeacherTab = 'teams' | 'round1' | 'round2' | 'round3' | 'share';

const COLOR_KEYS: TeamColorKey[] = ['amber', 'sky', 'emerald', 'rose'];
const OPTION_KEYS: OptionKey[] = ['A', 'B', 'C', 'D', 'E'];

export const TeacherPanel: React.FC<TeacherPanelProps> = ({
  data,
  isUnlocked,
  netlifyAvailable,
  cloudUpdatedAt,
  isCloudSyncing,
  onPublishToNetlify,
  onUnlock,
  onLock,
  onUpdateData,
  onResetScoresAndProgress,
  onFactoryReset,
  onBack,
}) => {
  // PIN Gate state
  const [pinInput, setPinInput] = useState('');
  const [pinError, setPinError] = useState(false);

  // Active tab
  const [activeTab, setActiveTab] = useState<TeacherTab>('teams');

  // Share & Netlify state
  const [resetScoresOnShare, setResetScoresOnShare] = useState(true);
  const [generatedShareUrl, setGeneratedShareUrl] = useState<string>('');
  const jsonImportInputRef = useRef<HTMLInputElement | null>(null);

  // Toast message inside panel
  const [notice, setNotice] = useState<{ text: string; tone: 'success' | 'error' } | null>(null);
  const showNotice = (text: string, tone: 'success' | 'error' = 'success') => {
    setNotice({ text, tone });
    window.setTimeout(() => setNotice(null), 3600);
  };

  // Change PIN form
  const [newPin, setNewPin] = useState('');

  // Round 1 Time Limit form (minutes & seconds)
  const [r1Minutes, setR1Minutes] = useState<number>(() =>
    Math.floor(data.round1DurationSeconds / 60)
  );
  const [r1Seconds, setR1Seconds] = useState<number>(() => data.round1DurationSeconds % 60);

  // Round 3 Time Limit forms (seconds): waiting for team vs team typing answer
  const [r3WaitDurationInput, setR3WaitDurationInput] = useState<number>(
    () => data.round3DurationSeconds
  );
  const [r3AnswerDurationInput, setR3AnswerDurationInput] = useState<number>(
    () => data.round3AnswerDurationSeconds
  );

  useEffect(() => {
    setR3WaitDurationInput(data.round3DurationSeconds);
    setR3AnswerDurationInput(data.round3AnswerDurationSeconds);
  }, [data.round3DurationSeconds, data.round3AnswerDurationSeconds]);

  // Reset & Delete All confirmations (inline, no window.confirm)
  const [confirmAction, setConfirmAction] = useState<'scores' | 'factory' | null>(null);
  const [confirmDeleteBank, setConfirmDeleteBank] = useState<
    'round1' | 'round2' | 'round3' | null
  >(null);

  // CSV file input refs
  const r1CsvInputRef = useRef<HTMLInputElement | null>(null);
  const r2CsvInputRef = useRef<HTMLInputElement | null>(null);
  const r3CsvInputRef = useRef<HTMLInputElement | null>(null);

  // Round 1 Bank state
  const [r1Filter, setR1Filter] = useState<'all' | DifficultyLevel>('all');
  const [editingR1, setEditingR1] = useState<Round1Question | null>(null);
  const [isNewR1, setIsNewR1] = useState(false);

  // Round 2 Bank state
  const [r2PkgFilter, setR2PkgFilter] = useState<number>(0);
  const [editingR2, setEditingR2] = useState<Round2Question | null>(null);
  const [isNewR2, setIsNewR2] = useState(false);

  // Round 3 Bank state
  const [editingR3, setEditingR3] = useState<Round3Question | null>(null);
  const [isNewR3, setIsNewR3] = useState(false);

  const handlePinSubmit = (e?: React.FormEvent) => {
    if (e) e.preventDefault();
    if (pinInput.trim() === data.teacherPin) {
      quizAudio.playCorrect();
      setPinError(false);
      setPinInput('');
      onUnlock();
    } else {
      quizAudio.playWrong();
      setPinError(true);
      setPinInput('');
    }
  };

  // PIN Lock Screen
  if (!isUnlocked) {
    return (
      <div className="mx-auto max-w-md py-10">
        <button
          type="button"
          onClick={() => {
            quizAudio.playClick();
            onBack();
          }}
          className="mb-6 inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-amber-300"
        >
          <ArrowLeft className="h-3.5 w-3.5" />
          <span>Kembali ke Beranda</span>
        </button>

        <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-8 text-center shadow-xl">
          <div className="mx-auto flex h-14 w-14 items-center justify-center rounded-2xl border border-amber-400/30 bg-amber-400/10 text-amber-400">
            <Lock className="h-7 w-7" />
          </div>
          <h1 className="mt-4 font-display text-3xl font-bold text-white">Akses Panel Guru</h1>
          <p className="mt-1.5 text-sm text-slate-400">
            Masukkan PIN Guru untuk mengatur tim, bank soal, dan reset pertandingan. (Default: <span className="font-mono-num text-amber-300">1234</span>)
          </p>

          <form onSubmit={handlePinSubmit} className="mt-6 space-y-4">
            <input
              type="password"
              inputMode="numeric"
              value={pinInput}
              onChange={(e) => {
                setPinError(false);
                setPinInput(e.target.value);
              }}
              placeholder="Masukkan PIN..."
              autoFocus
              className={`w-full rounded-xl border bg-[#070D19] px-4 py-3.5 text-center font-mono-num text-2xl tracking-[0.4em] text-white placeholder:text-base placeholder:tracking-normal placeholder:text-slate-600 focus:outline-none focus:ring-2 focus:ring-amber-400 ${
                pinError ? 'border-rose-500 animate-quiz-shake' : 'border-slate-700'
              }`}
            />

            {pinError && (
              <p className="text-xs font-semibold text-rose-400">
                PIN salah. Silakan coba lagi.
              </p>
            )}

            <button
              type="submit"
              className="w-full rounded-xl bg-amber-400 py-3.5 text-sm font-bold text-slate-950 transition-colors hover:bg-amber-300"
            >
              Buka Panel Guru
            </button>
          </form>
        </div>
      </div>
    );
  }

  // Handlers for Teams & Settings
  const handleSetTeamCount = (count: 2 | 3 | 4) => {
    quizAudio.playClick();
    onUpdateData((prev) => ({ ...prev, teamCount: count }));
    showNotice(`Jumlah tim aktif diubah menjadi ${count} tim.`);
  };

  const handleTeamNameChange = (id: string, name: string) => {
    onUpdateData((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => (t.id === id ? { ...t, name } : t)),
    }));
  };

  const handleTeamColorChange = (id: string, color: TeamColorKey) => {
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => (t.id === id ? { ...t, color } : t)),
    }));
  };

  const handleTeamScoreEdit = (
    id: string,
    roundKey: 'round1' | 'round2' | 'round3',
    value: number
  ) => {
    onUpdateData((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === id ? { ...t, scores: { ...t.scores, [roundKey]: Number.isNaN(value) ? 0 : value } } : t
      ),
    }));
  };

  const handleChangePin = (e: React.FormEvent) => {
    e.preventDefault();
    const cleaned = newPin.trim();
    if (cleaned.length < 4) {
      showNotice('PIN minimal terdiri dari 4 karakter.');
      return;
    }
    quizAudio.playClick();
    onUpdateData((prev) => ({ ...prev, teacherPin: cleaned }));
    setNewPin('');
    showNotice('PIN Guru berhasil diperbarui.');
  };

  const applyRound1Duration = (totalSeconds: number, resetTimerToo = false) => {
    const clamped = Math.max(10, Math.min(3600, Math.floor(totalSeconds)));
    setR1Minutes(Math.floor(clamped / 60));
    setR1Seconds(clamped % 60);
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round1DurationSeconds: clamped,
      round1RemainingSeconds:
        resetTimerToo || prev.round1TimerStatus === 'idle'
          ? clamped
          : Math.min(prev.round1RemainingSeconds, clamped),
      round1TimerStatus: resetTimerToo ? 'idle' : prev.round1TimerStatus,
    }));
    const mins = Math.floor(clamped / 60);
    const secs = clamped % 60;
    const label = secs > 0 ? `${mins} menit ${secs} detik` : `${mins} menit`;
    showNotice(
      resetTimerToo
        ? `Batas waktu Babak 1 diatur ke ${label} dan waktu direset.`
        : `Batas waktu Babak 1 disimpan (${label}).`
    );
  };

  const handleSaveRound1Timer = (e: React.FormEvent) => {
    e.preventDefault();
    const total = Math.max(0, r1Minutes) * 60 + Math.max(0, r1Seconds);
    if (total < 10) {
      showNotice('Batas waktu minimal 10 detik.');
      return;
    }
    applyRound1Duration(total, false);
  };

  const applyRound3WaitDuration = (seconds: number) => {
    const clamped = Math.max(5, Math.min(300, Math.floor(seconds)));
    setR3WaitDurationInput(clamped);
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round3DurationSeconds: clamped,
    }));
    showNotice(`Waktu menunggu tim Babak 3 disimpan (${clamped} detik).`);
  };

  const applyRound3AnswerDuration = (seconds: number) => {
    const clamped = Math.max(5, Math.min(300, Math.floor(seconds)));
    setR3AnswerDurationInput(clamped);
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round3AnswerDurationSeconds: clamped,
    }));
    showNotice(`Waktu mengetik jawaban Babak 3 disimpan (${clamped} detik).`);
  };

  const handleSaveRound3Timers = (e: React.FormEvent) => {
    e.preventDefault();
    if (r3WaitDurationInput < 5 || r3AnswerDurationInput < 5) {
      showNotice('Kedua batas waktu Babak 3 minimal 5 detik.', 'error');
      return;
    }
    const clampedWait = Math.max(5, Math.min(300, Math.floor(r3WaitDurationInput)));
    const clampedAnswer = Math.max(5, Math.min(300, Math.floor(r3AnswerDurationInput)));
    setR3WaitDurationInput(clampedWait);
    setR3AnswerDurationInput(clampedAnswer);
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round3DurationSeconds: clampedWait,
      round3AnswerDurationSeconds: clampedAnswer,
    }));
    showNotice(
      `Waktu Babak 3 disimpan: Menunggu tim ${clampedWait} detik, mengetik jawaban ${clampedAnswer} detik.`
    );
  };

  // Handlers for Round 1 CRUD + CSV + Delete All
  const openCreateR1 = () => {
    quizAudio.playClick();
    setIsNewR1(true);
    setEditingR1({
      id: data.round1.length + 1,
      question: '',
      answer: '',
      difficulty: 'mudah',
      points: 100,
      solvedByTeamId: null,
      locked: false,
    });
  };

  const handleSaveR1 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingR1 || !editingR1.question.trim() || !editingR1.answer.trim()) return;
    quizAudio.playClick();
    if (isNewR1) {
      onUpdateData((prev) => ({
        ...prev,
        round1: [...prev.round1, { ...editingR1, id: prev.round1.length + 1 }],
      }));
      showNotice(`Soal baru Babak 1 (#${data.round1.length + 1}) berhasil ditambahkan.`);
    } else {
      onUpdateData((prev) => ({
        ...prev,
        round1: prev.round1.map((q) => (q.id === editingR1.id ? { ...editingR1 } : q)),
      }));
      showNotice(`Soal Babak 1 Kotak #${editingR1.id} berhasil disimpan.`);
    }
    setEditingR1(null);
    setIsNewR1(false);
  };

  const handleDeleteR1 = (id: number) => {
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round1: prev.round1
        .filter((q) => q.id !== id)
        .map((q, index) => ({ ...q, id: index + 1 })),
    }));
    showNotice('Soal Babak 1 dihapus dan nomor soal dirapikan.');
  };

  const handleDeleteAllR1 = () => {
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round1: [],
      round1TimerStatus: 'idle',
      round1RemainingSeconds: prev.round1DurationSeconds,
    }));
    setConfirmDeleteBank(null);
    showNotice('Semua soal Babak 1 berhasil dihapus.');
  };

  const handleImportR1Csv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const { items, skipped } = importRound1FromCsv(text, data.round1.length + 1);
      if (items.length === 0) {
        quizAudio.playWrong();
        showNotice(
          'Tidak ada baris valid yang ditemukan pada file CSV Babak 1. Pastikan format: soal,jawaban,poin,tingkat.',
          'error'
        );
        return;
      }
      quizAudio.playCorrect();
      onUpdateData((prev) => ({
        ...prev,
        round1: [
          ...prev.round1,
          ...items.map((item, idx) => ({ ...item, id: prev.round1.length + idx + 1 })),
        ],
      }));
      showNotice(
        `Berhasil mengimpor ${items.length} soal Babak 1 dari CSV${
          skipped > 0 ? ` (${skipped} baris dilewati)` : ''
        }.`
      );
    } catch {
      quizAudio.playWrong();
      showNotice('Gagal membaca file CSV. Pastikan file berformat .csv UTF-8.', 'error');
    }
  };

  const handleExportR1Csv = () => {
    if (data.round1.length === 0) return;
    quizAudio.playClick();
    downloadCsvTemplate('soal_babak_1.csv', exportRound1ToCsv(data.round1));
    showNotice(`Berhasil mengekspor ${data.round1.length} soal Babak 1 ke file CSV.`);
  };

  const handleReopenR1Tile = (id: number) => {
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round1: prev.round1.map((q) =>
        q.id === id ? { ...q, solvedByTeamId: null, locked: false } : q
      ),
    }));
    showNotice(`Kotak #${id} dibuka kembali.`);
  };

  // Handlers for Round 2 CRUD
  const openCreateR2 = () => {
    quizAudio.playClick();
    setIsNewR2(true);
    setEditingR2({
      id: `r2-custom-${Date.now()}`,
      packageIndex: r2PkgFilter,
      question: '',
      options: { A: '', B: '', C: '', D: '', E: '' },
      correctOption: 'A',
      pointsTurnCorrect: 100,
      pointsStealCorrect: 100,
      pointsStealWrong: 50,
      explanation: '',
      status: 'unanswered',
      eliminatedOptions: [],
      attemptedStealTeamIds: [],
      solvedByTeamId: null,
      revealedAnswer: false,
    });
  };

  const handleSaveR2 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingR2 || !editingR2.question.trim()) return;
    quizAudio.playClick();
    if (isNewR2) {
      onUpdateData((prev) => ({ ...prev, round2: [...prev.round2, editingR2] }));
      showNotice('Soal baru Babak 2 berhasil ditambahkan.');
    } else {
      onUpdateData((prev) => ({
        ...prev,
        round2: prev.round2.map((q) => (q.id === editingR2.id ? editingR2 : q)),
      }));
      showNotice('Perubahan soal Babak 2 berhasil disimpan.');
    }
    setEditingR2(null);
    setIsNewR2(false);
  };

  const handleDeleteR2 = (id: string) => {
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round2: prev.round2.filter((q) => q.id !== id),
    }));
    showNotice('Soal Babak 2 dihapus.');
  };

  const handleDeleteAllR2 = (onlyCurrentPackage: boolean) => {
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round2: onlyCurrentPackage
        ? prev.round2.filter((q) => q.packageIndex !== r2PkgFilter)
        : [],
    }));
    setConfirmDeleteBank(null);
    showNotice(
      onlyCurrentPackage
        ? `Semua soal Paket ${r2PkgFilter + 1} Babak 2 berhasil dihapus.`
        : 'Semua soal Babak 2 (seluruh paket) berhasil dihapus.'
    );
  };

  const handleImportR2Csv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const { items, skipped } = importRound2FromCsv(text, r2PkgFilter);
      if (items.length === 0) {
        quizAudio.playWrong();
        showNotice(
          'Tidak ada baris valid pada file CSV Babak 2. Gunakan template CSV untuk format kolom yang tepat.',
          'error'
        );
        return;
      }
      quizAudio.playCorrect();
      onUpdateData((prev) => ({
        ...prev,
        round2: [...prev.round2, ...items],
      }));
      showNotice(
        `Berhasil mengimpor ${items.length} soal Babak 2 dari CSV${
          skipped > 0 ? ` (${skipped} baris dilewati)` : ''
        }.`
      );
    } catch {
      quizAudio.playWrong();
      showNotice('Gagal membaca file CSV. Pastikan file berformat .csv UTF-8.', 'error');
    }
  };

  const handleExportR2Csv = () => {
    if (data.round2.length === 0) return;
    quizAudio.playClick();
    downloadCsvTemplate('soal_babak_2.csv', exportRound2ToCsv(data.round2));
    showNotice(`Berhasil mengekspor ${data.round2.length} soal Babak 2 ke file CSV.`);
  };

  // Handlers for Round 3 CRUD
  const openCreateR3 = () => {
    quizAudio.playClick();
    setIsNewR3(true);
    setEditingR3({
      id: `r3-custom-${Date.now()}`,
      question: '',
      answer: '',
      pointsCorrect: 200,
      pointsWrong: 100,
      explanation: '',
      status: 'open',
      solvedByTeamId: null,
      revealedAnswer: false,
      wrongAttemptsCount: 0,
      attemptedTeamIds: [],
    });
  };

  const handleSaveR3 = (e: React.FormEvent) => {
    e.preventDefault();
    if (!editingR3 || !editingR3.question.trim() || !editingR3.answer.trim()) return;
    quizAudio.playClick();
    if (isNewR3) {
      onUpdateData((prev) => ({ ...prev, round3: [...prev.round3, editingR3] }));
      showNotice('Soal baru Babak 3 berhasil ditambahkan.');
    } else {
      onUpdateData((prev) => ({
        ...prev,
        round3: prev.round3.map((q) => (q.id === editingR3.id ? editingR3 : q)),
      }));
      showNotice('Perubahan soal Babak 3 berhasil disimpan.');
    }
    setEditingR3(null);
    setIsNewR3(false);
  };

  const handleDeleteR3 = (id: string) => {
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round3: prev.round3.filter((q) => q.id !== id),
    }));
    showNotice('Soal Babak 3 dihapus.');
  };

  const handleDeleteAllR3 = () => {
    quizAudio.playClick();
    onUpdateData((prev) => ({
      ...prev,
      round3: [],
    }));
    setConfirmDeleteBank(null);
    showNotice('Semua soal Babak 3 berhasil dihapus.');
  };

  const handleImportR3Csv = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const { items, skipped } = importRound3FromCsv(text);
      if (items.length === 0) {
        quizAudio.playWrong();
        showNotice(
          'Tidak ada baris valid pada file CSV Babak 3. Pastikan format: soal,jawaban,poin_benar,potongan_salah,pembahasan.',
          'error'
        );
        return;
      }
      quizAudio.playCorrect();
      onUpdateData((prev) => ({
        ...prev,
        round3: [...prev.round3, ...items],
      }));
      showNotice(
        `Berhasil mengimpor ${items.length} soal Babak 3 dari CSV${
          skipped > 0 ? ` (${skipped} baris dilewati)` : ''
        }.`
      );
    } catch {
      quizAudio.playWrong();
      showNotice('Gagal membaca file CSV. Pastikan file berformat .csv UTF-8.', 'error');
    }
  };

  const handleExportR3Csv = () => {
    if (data.round3.length === 0) return;
    quizAudio.playClick();
    downloadCsvTemplate('soal_babak_3.csv', exportRound3ToCsv(data.round3));
    showNotice(`Berhasil mengekspor ${data.round3.length} soal Babak 3 ke file CSV.`);
  };

  const handleCopyText = async (text: string, successMessage: string) => {
    try {
      await navigator.clipboard.writeText(text);
      quizAudio.playCorrect();
      showNotice(successMessage);
    } catch {
      showNotice('Salin tautan secara manual dari kotak di bawah.', 'error');
    }
  };

  const handleManualNetlifyPublish = async () => {
    quizAudio.playClick();
    const res = await onPublishToNetlify(resetScoresOnShare);
    if (res.ok) {
      quizAudio.playCorrect();
      showNotice(
        'Pengaturan dan seluruh soal berhasil dipublikasikan ke server Netlify! Link utama Anda siap dibagikan.'
      );
    } else {
      quizAudio.playWrong();
      showNotice(res.error || 'Gagal menyimpan ke server Netlify.', 'error');
    }
  };

  const handleGenerateAndCopyShareLink = async () => {
    quizAudio.playClick();
    const url = await buildShareableUrl(data, !resetScoresOnShare);
    setGeneratedShareUrl(url);
    await handleCopyText(
      url,
      'Link bagikan berisi seluruh soal & pengaturan berhasil disalin ke clipboard!'
    );
  };

  const handleImportJsonBackup = async (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    e.target.value = '';
    if (!file) return;
    try {
      const text = await file.text();
      const parsed = JSON.parse(text);
      const valid = sanitizeLoadedGameData(parsed);
      if (!valid) {
        quizAudio.playWrong();
        showNotice('File JSON bukan format konfigurasi Cerdas Cermat yang valid.', 'error');
        return;
      }
      quizAudio.playCorrect();
      onUpdateData(() => valid);
      showNotice('Konfigurasi dan seluruh bank soal berhasil dimuat dari file JSON.');
    } catch {
      quizAudio.playWrong();
      showNotice('Gagal membaca file JSON.', 'error');
    }
  };

  const filteredR1 =
    r1Filter === 'all' ? data.round1 : data.round1.filter((q) => q.difficulty === r1Filter);
  const filteredR2 = data.round2.filter((q) => q.packageIndex === r2PkgFilter);

  return (
    <div className="space-y-6">
      {/* Header */}
      <div className="flex flex-wrap items-center justify-between gap-4">
        <div>
          <button
            type="button"
            onClick={() => {
              quizAudio.playClick();
              onBack();
            }}
            className="inline-flex items-center gap-1.5 text-xs font-medium text-slate-400 hover:text-amber-300"
          >
            <ArrowLeft className="h-3.5 w-3.5" />
            <span>Kembali ke Papan Skor</span>
          </button>
          <h1 className="mt-1 font-display text-3xl sm:text-4xl font-extrabold text-white">
            Panel Guru & Bank Soal
          </h1>
          <p className="mt-1 text-sm text-slate-400">
            Seluruh perubahan tim, skor, dan bank soal tersimpan otomatis di browser (localStorage).
          </p>
        </div>

        <button
          type="button"
          onClick={() => {
            quizAudio.playClick();
            onLock();
          }}
          className="inline-flex items-center gap-2 rounded-xl border border-slate-700 bg-[#13203A] px-4 py-2.5 text-xs font-semibold text-slate-200 hover:border-amber-400/50 hover:text-white"
        >
          <Lock className="h-4 w-4 text-amber-400" />
          <span>Kunci Panel Guru</span>
        </button>
      </div>

      {/* Inline Status Notice */}
      {notice && (
        <div
          className={`flex items-center gap-2 rounded-xl border px-4 py-3 text-sm font-medium ${
            notice.tone === 'error'
              ? 'border-rose-500/40 bg-rose-500/15 text-rose-200'
              : 'border-emerald-500/40 bg-emerald-500/15 text-emerald-200'
          }`}
        >
          {notice.tone === 'error' ? (
            <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
          ) : (
            <Check className="h-4 w-4 shrink-0 text-emerald-400" />
          )}
          <span>{notice.text}</span>
        </div>
      )}

      {/* Navigation Tabs */}
      <div className="flex flex-wrap items-center gap-1.5 rounded-xl border border-slate-800 bg-[#0A1120] p-1.5">
        {[
          { key: 'teams', label: 'Tim & Pengaturan', icon: Users },
          { key: 'round1', label: `Bank Soal Babak 1 (${data.round1.length})`, icon: Grid3X3 },
          { key: 'round2', label: `Bank Soal Babak 2 (${data.round2.length})`, icon: ListChecks },
          { key: 'round3', label: `Bank Soal Babak 3 (${data.round3.length})`, icon: Zap },
          { key: 'share', label: 'Bagikan & Netlify', icon: Share2 },
        ].map(({ key, label, icon: Icon }) => {
          const active = activeTab === key;
          return (
            <button
              key={key}
              type="button"
              onClick={() => {
                quizAudio.playClick();
                setActiveTab(key as TeacherTab);
                setConfirmDeleteBank(null);
              }}
              className={`inline-flex items-center gap-2 rounded-lg px-4 py-2.5 text-xs sm:text-sm font-semibold transition-all whitespace-nowrap shrink-0 ${
                active
                  ? 'bg-amber-400 text-slate-950'
                  : 'text-slate-300 hover:bg-slate-800 hover:text-white'
              }`}
            >
              <Icon className="h-4 w-4" />
              <span>{label}</span>
            </button>
          );
        })}
      </div>

      {/* TAB 1: TEAMS & SETTINGS */}
      {activeTab === 'teams' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <div className="space-y-6 lg:col-span-8">
            {/* School / Institution Name Editor */}
            <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-6 space-y-3">
              <div className="flex items-center gap-2.5">
                <Building2 className="h-5 w-5 text-amber-400" />
                <div>
                  <h2 className="text-lg font-bold text-white">Nama Sekolah / Instansi</h2>
                  <p className="text-xs text-slate-400">
                    Ditampilkan langsung pada halaman utama kompetisi dan ikut tersimpan saat link dibagikan.
                  </p>
                </div>
              </div>
              <input
                type="text"
                value={data.institutionName}
                onChange={(e) =>
                  onUpdateData((prev) => ({ ...prev, institutionName: e.target.value }))
                }
                placeholder="Contoh: SMA Negeri 1 Kendari / SMPN 2 Makassar / Universitas ..."
                className="w-full rounded-xl border border-slate-700 bg-[#070D19] px-4 py-3 text-sm sm:text-base font-semibold text-white placeholder:font-normal placeholder:text-slate-600 focus:border-amber-400 focus:outline-none"
              />
            </div>

            {/* Team Count Selector */}
            <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-4">
                <div>
                  <h2 className="text-lg font-bold text-white">Jumlah Tim Bertanding</h2>
                  <p className="text-xs text-slate-400">
                    Pilih 2, 3, atau 4 tim. Paket soal Babak 2 akan menyesuaikan jumlah tim aktif.
                  </p>
                </div>
                <div className="flex items-center gap-1.5 rounded-lg bg-[#081020] p-1 border border-slate-800">
                  {([2, 3, 4] as const).map((cnt) => (
                    <button
                      key={cnt}
                      type="button"
                      onClick={() => handleSetTeamCount(cnt)}
                      className={`rounded-md px-4 py-2 text-sm font-bold transition-colors ${
                        data.teamCount === cnt
                          ? 'bg-amber-400 text-slate-950'
                          : 'text-slate-300 hover:text-white'
                      }`}
                    >
                      {cnt} Tim
                    </button>
                  ))}
                </div>
              </div>

              {/* Team Editor Rows */}
              <div className="divide-y divide-slate-800/80 pt-2">
                {data.teams.slice(0, data.teamCount).map((team, idx) => (
                  <div key={team.id} className="py-4 first:pt-2 last:pb-0 space-y-3">
                    <div className="grid grid-cols-1 gap-3 sm:grid-cols-12 sm:items-center">
                      <div className="sm:col-span-6">
                        <label className="block text-xs font-medium text-slate-400 mb-1">
                          Nama Tim {idx + 1}
                        </label>
                        <input
                          type="text"
                          value={team.name}
                          onChange={(e) => handleTeamNameChange(team.id, e.target.value)}
                          className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3.5 py-2 text-sm font-semibold text-white focus:border-amber-400 focus:outline-none"
                        />
                      </div>

                      <div className="sm:col-span-6">
                        <label className="block text-xs font-medium text-slate-400 mb-1">
                          Warna Identitas Tim
                        </label>
                        <div className="flex items-center gap-2">
                          {COLOR_KEYS.map((cKey) => {
                            const st = TEAM_COLOR_STYLES[cKey];
                            const selected = team.color === cKey;
                            return (
                              <button
                                key={cKey}
                                type="button"
                                onClick={() => handleTeamColorChange(team.id, cKey)}
                                className={`flex items-center gap-1.5 rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-all ${
                                  selected
                                    ? `${st.border} ${st.bgSoft} text-white`
                                    : 'border-slate-700 bg-[#0A1222] text-slate-400 hover:text-slate-200'
                                }`}
                              >
                                <span className={`h-2.5 w-2.5 rounded-full ${st.bg}`} />
                                <span>{st.label}</span>
                              </button>
                            );
                          })}
                        </div>
                      </div>
                    </div>

                    {/* Manual Score Override */}
                    <div className="grid grid-cols-3 gap-3">
                      {(['round1', 'round2', 'round3'] as const).map((rk, rIdx) => (
                        <div key={rk}>
                          <label className="block text-xs text-slate-400 mb-1">
                            Skor Babak {rIdx + 1}
                          </label>
                          <input
                            type="number"
                            value={team.scores[rk]}
                            onChange={(e) =>
                              handleTeamScoreEdit(team.id, rk, parseInt(e.target.value, 10))
                            }
                            className="w-full rounded-lg border border-slate-800 bg-[#081020] px-3 py-1.5 font-mono-num text-sm font-semibold text-slate-200 focus:border-amber-400 focus:outline-none"
                          />
                        </div>
                      ))}
                    </div>
                  </div>
                ))}
              </div>
            </div>
          </div>

          {/* Right Column: Round 1 Time Limit, PIN & Reset Game */}
          <div className="space-y-6 lg:col-span-4">
            {/* Round 1 Time Limit Settings */}
            <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Clock className="h-5 w-5 text-sky-400" />
                <h2 className="text-lg font-bold text-white">Batas Waktu Babak 1</h2>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Saat waktu habis, seluruh soal Babak 1 otomatis ditutup dan tidak dapat dilanjutkan kembali.
              </p>

              {/* Quick Presets */}
              <div className="flex flex-wrap gap-1.5">
                {[
                  { label: '1 Mnt', secs: 60 },
                  { label: '2 Mnt', secs: 120 },
                  { label: '3 Mnt', secs: 180 },
                  { label: '5 Mnt', secs: 300 },
                  { label: '10 Mnt', secs: 600 },
                ].map((preset) => (
                  <button
                    key={preset.secs}
                    type="button"
                    onClick={() => applyRound1Duration(preset.secs, false)}
                    className={`rounded-lg border px-2.5 py-1.5 text-xs font-semibold transition-colors ${
                      data.round1DurationSeconds === preset.secs
                        ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                        : 'border-slate-700 bg-[#081020] text-slate-300 hover:border-slate-500'
                    }`}
                  >
                    {preset.label}
                  </button>
                ))}
              </div>

              <form onSubmit={handleSaveRound1Timer} className="space-y-3">
                <div className="grid grid-cols-2 gap-2.5">
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Menit</label>
                    <input
                      type="number"
                      min={0}
                      max={60}
                      value={r1Minutes}
                      onChange={(e) =>
                        setR1Minutes(Math.max(0, Math.min(60, parseInt(e.target.value, 10) || 0)))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 font-mono-num text-sm font-bold text-white focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                  <div>
                    <label className="block text-xs text-slate-400 mb-1">Detik</label>
                    <input
                      type="number"
                      min={0}
                      max={59}
                      value={r1Seconds}
                      onChange={(e) =>
                        setR1Seconds(Math.max(0, Math.min(59, parseInt(e.target.value, 10) || 0)))
                      }
                      className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 font-mono-num text-sm font-bold text-white focus:border-sky-400 focus:outline-none"
                    />
                  </div>
                </div>

                <div className="flex items-center justify-between text-xs text-slate-400">
                  <span>
                    Status:{' '}
                    <strong className="text-slate-200">
                      {data.round1TimerStatus === 'finished'
                        ? 'Selesai / Tertutup'
                        : data.round1TimerStatus === 'running'
                        ? 'Berjalan'
                        : data.round1TimerStatus === 'paused'
                        ? 'Dijeda'
                        : 'Siap Dimulai'}
                    </strong>
                  </span>
                  <span className="font-mono-num text-sky-300">
                    Sisa {Math.floor(data.round1RemainingSeconds / 60)}:
                    {String(data.round1RemainingSeconds % 60).padStart(2, '0')}
                  </span>
                </div>

                <div className="grid grid-cols-1 gap-2">
                  <button
                    type="submit"
                    className="w-full rounded-xl bg-sky-500 py-2.5 text-xs font-bold text-slate-950 hover:bg-sky-400 transition-colors"
                  >
                    Simpan Batas Waktu
                  </button>
                  {data.round1TimerStatus !== 'idle' && (
                    <button
                      type="button"
                      onClick={() =>
                        applyRound1Duration(
                          Math.max(10, r1Minutes * 60 + r1Seconds),
                          true
                        )
                      }
                      className="w-full rounded-xl border border-slate-700 bg-[#0A1222] py-2 text-xs font-semibold text-slate-300 hover:border-amber-400/50 hover:text-amber-200 transition-colors"
                    >
                      Reset Waktu & Buka Ulang Babak 1
                    </button>
                  )}
                </div>
              </form>
            </div>

            {/* Round 3 Dual Time Limit Settings (Wait for Team + Team Typing Answer) */}
            <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Clock className="h-5 w-5 text-amber-400" />
                <h2 className="text-lg font-bold text-white">Batas Waktu Babak 3</h2>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Atur durasi berbeda untuk waktu menunggu tim maju menjawab dan waktu saat tim mengetikkan jawaban.
              </p>

              <form onSubmit={handleSaveRound3Timers} className="space-y-4">
                {/* 1. Waiting for team timer */}
                <div className="space-y-2 rounded-xl border border-slate-800 bg-[#091224] p-3.5">
                  <label className="block text-xs font-semibold text-sky-300">
                    1. Waktu Menunggu Tim Maju (detik)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[10, 15, 20, 30, 45, 60].map((secs) => (
                      <button
                        key={`wait-${secs}`}
                        type="button"
                        onClick={() => applyRound3WaitDuration(secs)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          data.round3DurationSeconds === secs
                            ? 'border-sky-400 bg-sky-500/20 text-sky-200'
                            : 'border-slate-700 bg-[#081020] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {secs} Dtk
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={r3WaitDurationInput}
                    onChange={(e) =>
                      setR3WaitDurationInput(
                        Math.max(0, Math.min(300, parseInt(e.target.value, 10) || 0))
                      )
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 font-mono-num text-sm font-bold text-white focus:border-sky-400 focus:outline-none"
                  />
                </div>

                {/* 2. Team typing answer timer */}
                <div className="space-y-2 rounded-xl border border-slate-800 bg-[#091224] p-3.5">
                  <label className="block text-xs font-semibold text-amber-300">
                    2. Waktu Mengetik Jawaban Tim (detik)
                  </label>
                  <div className="flex flex-wrap gap-1.5">
                    {[5, 10, 15, 20, 30, 45].map((secs) => (
                      <button
                        key={`ans-${secs}`}
                        type="button"
                        onClick={() => applyRound3AnswerDuration(secs)}
                        className={`rounded-lg border px-2.5 py-1 text-xs font-semibold transition-colors ${
                          data.round3AnswerDurationSeconds === secs
                            ? 'border-amber-400 bg-amber-500/20 text-amber-200'
                            : 'border-slate-700 bg-[#081020] text-slate-300 hover:border-slate-500'
                        }`}
                      >
                        {secs} Dtk
                      </button>
                    ))}
                  </div>
                  <input
                    type="number"
                    min={5}
                    max={300}
                    value={r3AnswerDurationInput}
                    onChange={(e) =>
                      setR3AnswerDurationInput(
                        Math.max(0, Math.min(300, parseInt(e.target.value, 10) || 0))
                      )
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 font-mono-num text-sm font-bold text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>

                <button
                  type="submit"
                  className="w-full rounded-xl bg-amber-400 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300 transition-colors"
                >
                  Simpan Waktu Babak 3
                </button>
              </form>
            </div>

            {/* Change PIN */}
            <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <KeyRound className="h-5 w-5 text-amber-400" />
                <h2 className="text-lg font-bold text-white">Ubah PIN Guru</h2>
              </div>
              <p className="text-xs text-slate-400">
                PIN saat ini: <span className="font-mono-num font-bold text-amber-300">{data.teacherPin}</span>
              </p>
              <form onSubmit={handleChangePin} className="space-y-3">
                <input
                  type="text"
                  value={newPin}
                  onChange={(e) => setNewPin(e.target.value)}
                  placeholder="PIN baru (min. 4 digit)"
                  className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3.5 py-2.5 font-mono-num text-sm text-white focus:border-amber-400 focus:outline-none"
                />
                <button
                  type="submit"
                  className="w-full rounded-xl border border-amber-400/50 bg-amber-400/15 py-2.5 text-sm font-bold text-amber-200 hover:bg-amber-400/25"
                >
                  Simpan PIN Baru
                </button>
              </form>
            </div>

            {/* Reset Game Controls */}
            <div className="rounded-2xl border border-rose-500/30 bg-[#161020] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <RotateCcw className="h-5 w-5 text-rose-400" />
                <h2 className="text-lg font-bold text-white">Reset Pertandingan</h2>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Gunakan Reset Skor untuk memulai pertandingan baru tanpa menghapus soal yang sudah Anda buat.
              </p>

              {confirmAction === null ? (
                <div className="space-y-2.5">
                  <button
                    type="button"
                    onClick={() => {
                      quizAudio.playClick();
                      setConfirmAction('scores');
                    }}
                    className="w-full rounded-xl bg-rose-600 py-3 text-sm font-bold text-white hover:bg-rose-500 transition-colors"
                  >
                    Reset Skor & Status Soal
                  </button>
                  <button
                    type="button"
                    onClick={() => {
                      quizAudio.playClick();
                      setConfirmAction('factory');
                    }}
                    className="w-full rounded-xl border border-slate-700 bg-[#0D1629] py-2.5 text-xs font-semibold text-slate-300 hover:border-rose-400/50 hover:text-rose-200 transition-colors"
                  >
                    Kembalikan Semua ke Default Pabrik
                  </button>
                </div>
              ) : (
                <div className="rounded-xl border border-rose-500/50 bg-rose-950/40 p-4 space-y-3">
                  <p className="flex items-start gap-2 text-xs font-semibold text-rose-200">
                    <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400 mt-0.5" />
                    <span>
                      {confirmAction === 'scores'
                        ? 'Yakin ingin mereset seluruh skor tim menjadi 0 dan membuka ulang semua soal?'
                        : 'Yakin ingin mengembalikan seluruh bank soal, tim, dan PIN ke setelan awal?'}
                    </span>
                  </p>
                  <div className="flex items-center gap-2">
                    <button
                      type="button"
                      onClick={() => {
                        quizAudio.playClick();
                        if (confirmAction === 'scores') {
                          onResetScoresAndProgress();
                          showNotice('Skor dan progres pertandingan berhasil direset.');
                        } else {
                          onFactoryReset();
                          showNotice('Seluruh data dikembalikan ke setelan awal.');
                        }
                        setConfirmAction(null);
                      }}
                      className="flex-1 rounded-lg bg-rose-500 py-2 text-xs font-bold text-white hover:bg-rose-400"
                    >
                      Ya, Lanjutkan
                    </button>
                    <button
                      type="button"
                      onClick={() => setConfirmAction(null)}
                      className="flex-1 rounded-lg border border-slate-700 bg-slate-900 py-2 text-xs font-semibold text-slate-300 hover:text-white"
                    >
                      Batal
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        </div>
      )}

      {/* TAB 2: ROUND 1 QUESTION BANK (DYNAMIC COUNT + CSV IMPORT + DELETE ALL) */}
      {activeTab === 'round1' && (
        <div className="space-y-4">
          <input
            ref={r1CsvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportR1Csv}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0A1120] p-1">
              {(
                [
                  { id: 'all', label: `Semua (${data.round1.length})` },
                  { id: 'mudah', label: 'Mudah' },
                  { id: 'sedang', label: 'Sedang' },
                  { id: 'sulit', label: 'Sulit' },
                ] as const
              ).map((f) => (
                <button
                  key={f.id}
                  type="button"
                  onClick={() => setR1Filter(f.id)}
                  className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                    r1Filter === f.id
                      ? 'bg-amber-400 text-slate-950'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {f.label}
                </button>
              ))}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openCreateR1}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Soal</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  quizAudio.playClick();
                  r1CsvInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25 whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                <span>Impor CSV</span>
              </button>
              <button
                type="button"
                disabled={data.round1.length === 0}
                onClick={handleExportR1Csv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                <span>Ekspor CSV</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  quizAudio.playClick();
                  downloadCsvTemplate('template_soal_babak_1.csv', CSV_TEMPLATE_ROUND1);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#13203A] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Template CSV</span>
              </button>
              <button
                type="button"
                disabled={data.round1.length === 0}
                onClick={() => {
                  quizAudio.playClick();
                  setConfirmDeleteBank('round1');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-950/40 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-900/55 disabled:opacity-40 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus Semua Soal</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-400">
            Format kolom CSV Babak 1:{' '}
            <code className="font-mono-num text-amber-300">soal,jawaban,poin,tingkat</code> · Mendukung pemisah koma (Google Sheets) atau titik koma (Excel).
          </p>

          {confirmDeleteBank === 'round1' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-3">
              <p className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>Yakin ingin menghapus seluruh {data.round1.length} soal Babak 1?</span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDeleteAllR1}
                  className="rounded-lg bg-rose-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-400"
                >
                  Ya, Hapus Semua
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteBank(null)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          <div className="overflow-hidden rounded-2xl border border-slate-800 bg-[#0D1629]">
            {filteredR1.length === 0 ? (
              <div className="p-10 text-center text-sm text-slate-400">
                Belum ada soal Babak 1. Klik <strong className="text-slate-200">Tambah Soal</strong> atau{' '}
                <strong className="text-sky-300">Impor CSV</strong> untuk menambahkan soal sesuai jumlah yang diinginkan.
              </div>
            ) : (
              <div className="overflow-x-auto">
                <table className="w-full min-w-[700px] border-collapse text-left text-sm">
                  <thead>
                    <tr className="border-b border-slate-800 bg-[#0A1120] text-xs font-semibold text-slate-400">
                      <th className="py-3.5 pl-5 pr-2 w-16">Nomor</th>
                      <th className="py-3.5 px-3">Pertanyaan</th>
                      <th className="py-3.5 px-3 w-32">Jawaban</th>
                      <th className="py-3.5 px-3 w-24 text-right">Poin</th>
                      <th className="py-3.5 px-3 w-28">Status</th>
                      <th className="py-3.5 pl-2 pr-5 w-36 text-right">Aksi</th>
                    </tr>
                  </thead>
                  <tbody className="divide-y divide-slate-800/70">
                    {filteredR1.map((q) => (
                      <tr key={q.id} className="hover:bg-slate-800/30">
                        <td className="py-3 pl-5 pr-2 font-mono-num font-bold text-amber-300">
                          #{q.id}
                        </td>
                        <td className="py-3 px-3 text-slate-100">{q.question}</td>
                        <td className="py-3 px-3 font-mono-num font-semibold text-emerald-300">
                          {q.answer}
                        </td>
                        <td className="py-3 px-3 text-right font-mono-num font-bold text-slate-200">
                          +{q.points}
                        </td>
                        <td className="py-3 px-3 text-xs">
                          {q.solvedByTeamId || q.locked ? (
                            <button
                              type="button"
                              onClick={() => handleReopenR1Tile(q.id)}
                              className="text-amber-300 underline hover:text-amber-200"
                            >
                              Buka Lagi
                            </button>
                          ) : (
                            <span className="text-slate-400">Terbuka</span>
                          )}
                        </td>
                        <td className="py-3 pl-2 pr-5 text-right">
                          <div className="inline-flex items-center gap-1.5">
                            <button
                              type="button"
                              onClick={() => {
                                quizAudio.playClick();
                                setIsNewR1(false);
                                setEditingR1({ ...q });
                              }}
                              className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#13203A] px-2.5 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400 hover:text-white"
                            >
                              <Pencil className="h-3.5 w-3.5" />
                              <span>Edit</span>
                            </button>
                            <button
                              type="button"
                              onClick={() => handleDeleteR1(q.id)}
                              className="inline-flex items-center rounded-lg border border-rose-500/40 bg-rose-950/30 p-1.5 text-rose-300 hover:bg-rose-900/50"
                              aria-label={`Hapus soal #${q.id}`}
                            >
                              <Trash2 className="h-3.5 w-3.5" />
                            </button>
                          </div>
                        </td>
                      </tr>
                    ))}
                  </tbody>
                </table>
              </div>
            )}
          </div>
        </div>
      )}

      {/* TAB 3: ROUND 2 QUESTION BANK (5-OPTION MULTIPLE CHOICE + CSV + DELETE ALL) */}
      {activeTab === 'round2' && (
        <div className="space-y-4">
          <input
            ref={r2CsvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportR2Csv}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <div className="flex flex-wrap items-center gap-1.5 rounded-lg border border-slate-800 bg-[#0A1120] p-1">
              {[0, 1, 2, 3].map((pkgIdx) => {
                const count = data.round2.filter((q) => q.packageIndex === pkgIdx).length;
                const teamName = data.teams[pkgIdx]?.name || `Tim ${pkgIdx + 1}`;
                return (
                  <button
                    key={pkgIdx}
                    type="button"
                    onClick={() => setR2PkgFilter(pkgIdx)}
                    className={`rounded-md px-3 py-1.5 text-xs font-semibold ${
                      r2PkgFilter === pkgIdx
                        ? 'bg-amber-400 text-slate-950'
                        : 'text-slate-300 hover:text-white'
                    }`}
                  >
                    Paket {pkgIdx + 1}: {teamName} ({count})
                  </button>
                );
              })}
            </div>

            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openCreateR2}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Soal</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  quizAudio.playClick();
                  r2CsvInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25 whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                <span>Impor CSV</span>
              </button>
              <button
                type="button"
                disabled={data.round2.length === 0}
                onClick={handleExportR2Csv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                <span>Ekspor CSV</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  quizAudio.playClick();
                  downloadCsvTemplate('template_soal_babak_2.csv', CSV_TEMPLATE_ROUND2);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#13203A] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Template CSV</span>
              </button>
              <button
                type="button"
                disabled={data.round2.length === 0}
                onClick={() => {
                  quizAudio.playClick();
                  setConfirmDeleteBank('round2');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-950/40 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-900/55 disabled:opacity-40 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus Semua Soal</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-400">
            Format kolom CSV Babak 2:{' '}
            <code className="font-mono-num text-amber-300">
              paket_tim,soal,opsi_a,opsi_b,opsi_c,opsi_d,opsi_e,jawaban_benar,poin_giliran,poin_rebutan,potongan_salah,pembahasan
            </code>
          </p>

          {confirmDeleteBank === 'round2' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-3">
              <p className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>Pilih cakupan penghapusan soal Babak 2:</span>
              </p>
              <div className="flex flex-wrap items-center gap-2">
                {filteredR2.length > 0 && (
                  <button
                    type="button"
                    onClick={() => handleDeleteAllR2(true)}
                    className="rounded-lg border border-rose-400/60 bg-rose-900/60 px-3 py-1.5 text-xs font-bold text-rose-100 hover:bg-rose-800"
                  >
                    Hapus Paket {r2PkgFilter + 1} ({filteredR2.length})
                  </button>
                )}
                <button
                  type="button"
                  onClick={() => handleDeleteAllR2(false)}
                  className="rounded-lg bg-rose-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-400"
                >
                  Hapus Semua Babak 2 ({data.round2.length})
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteBank(null)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {filteredR2.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-10 text-center text-sm text-slate-400">
                Belum ada soal di Paket {r2PkgFilter + 1}. Klik tombol Tambah Soal atau Impor CSV di atas.
              </div>
            ) : (
              filteredR2.map((q, idx) => (
                <div
                  key={q.id}
                  className="rounded-2xl border border-slate-800 bg-[#0D1629] p-5 space-y-3"
                >
                  <div className="flex items-start justify-between gap-4">
                    <div className="space-y-1">
                      <p className="text-xs text-slate-400">
                        Soal #{idx + 1} · Kunci:{' '}
                        <strong className="text-emerald-300">{q.correctOption}</strong> · Giliran +
                        {q.pointsTurnCorrect} · Rebutan +{q.pointsStealCorrect} / −
                        {q.pointsStealWrong}
                      </p>
                      <h3 className="text-base font-semibold text-white">{q.question}</h3>
                    </div>

                    <div className="flex items-center gap-2 shrink-0">
                      <button
                        type="button"
                        onClick={() => {
                          quizAudio.playClick();
                          setIsNewR2(false);
                          setEditingR2({
                            ...q,
                            options: { ...q.options },
                          });
                        }}
                        className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#13203A] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400"
                      >
                        <Pencil className="h-3.5 w-3.5" />
                        <span>Edit</span>
                      </button>
                      <button
                        type="button"
                        onClick={() => handleDeleteR2(q.id)}
                        className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/30 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-900/50"
                        aria-label="Hapus soal"
                      >
                        <Trash2 className="h-3.5 w-3.5" />
                      </button>
                    </div>
                  </div>

                  <div className="grid grid-cols-1 gap-2 sm:grid-cols-5 text-xs">
                    {OPTION_KEYS.map((opt) => (
                      <div
                        key={opt}
                        className={`rounded-lg border px-3 py-2 ${
                          q.correctOption === opt
                            ? 'border-emerald-500/50 bg-emerald-500/10 text-emerald-200 font-semibold'
                            : 'border-slate-800 bg-[#081020] text-slate-300'
                        }`}
                      >
                        <span className="font-bold mr-1.5">{opt}.</span>
                        {q.options[opt]}
                      </div>
                    ))}
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 4: ROUND 3 QUESTION BANK (SHORT ANSWER BUZZER + CSV + DELETE ALL) */}
      {activeTab === 'round3' && (
        <div className="space-y-4">
          <input
            ref={r3CsvInputRef}
            type="file"
            accept=".csv,text/csv"
            onChange={handleImportR3Csv}
            className="hidden"
          />

          <div className="flex flex-wrap items-center justify-between gap-3">
            <p className="text-sm text-slate-400">
              Total <strong className="text-slate-200">{data.round3.length}</strong> soal isian rebutan.
            </p>
            <div className="flex flex-wrap items-center gap-2">
              <button
                type="button"
                onClick={openCreateR3}
                className="inline-flex items-center gap-1.5 rounded-xl bg-amber-400 px-3.5 py-2 text-xs font-bold text-slate-950 hover:bg-amber-300 whitespace-nowrap"
              >
                <Plus className="h-4 w-4" />
                <span>Tambah Soal</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  quizAudio.playClick();
                  r3CsvInputRef.current?.click();
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-sky-400/50 bg-sky-500/15 px-3.5 py-2 text-xs font-bold text-sky-200 hover:bg-sky-500/25 whitespace-nowrap"
              >
                <Upload className="h-4 w-4" />
                <span>Impor CSV</span>
              </button>
              <button
                type="button"
                disabled={data.round3.length === 0}
                onClick={handleExportR3Csv}
                className="inline-flex items-center gap-1.5 rounded-xl border border-emerald-400/50 bg-emerald-500/15 px-3.5 py-2 text-xs font-bold text-emerald-200 hover:bg-emerald-500/25 disabled:opacity-40 whitespace-nowrap"
              >
                <Download className="h-4 w-4" />
                <span>Ekspor CSV</span>
              </button>
              <button
                type="button"
                onClick={() => {
                  quizAudio.playClick();
                  downloadCsvTemplate('template_soal_babak_3.csv', CSV_TEMPLATE_ROUND3);
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-slate-700 bg-[#13203A] px-3 py-2 text-xs font-semibold text-slate-200 hover:border-slate-500 whitespace-nowrap"
              >
                <Download className="h-3.5 w-3.5" />
                <span>Template CSV</span>
              </button>
              <button
                type="button"
                disabled={data.round3.length === 0}
                onClick={() => {
                  quizAudio.playClick();
                  setConfirmDeleteBank('round3');
                }}
                className="inline-flex items-center gap-1.5 rounded-xl border border-rose-500/45 bg-rose-950/40 px-3.5 py-2 text-xs font-bold text-rose-300 hover:bg-rose-900/55 disabled:opacity-40 whitespace-nowrap"
              >
                <Trash2 className="h-3.5 w-3.5" />
                <span>Hapus Semua Soal</span>
              </button>
            </div>
          </div>

          <p className="text-xs text-slate-400">
            Format kolom CSV Babak 3:{' '}
            <code className="font-mono-num text-amber-300">
              soal,jawaban,poin_benar,potongan_salah,pembahasan
            </code>{' '}
            · Pisahkan beberapa variasi jawaban benar dengan tanda <code className="font-mono-num text-amber-300">|</code>.
          </p>

          {confirmDeleteBank === 'round3' && (
            <div className="flex flex-wrap items-center justify-between gap-3 rounded-xl border border-rose-500/50 bg-rose-950/40 px-4 py-3">
              <p className="flex items-center gap-2 text-xs sm:text-sm font-semibold text-rose-200">
                <AlertTriangle className="h-4 w-4 shrink-0 text-rose-400" />
                <span>Yakin ingin menghapus seluruh {data.round3.length} soal Babak 3?</span>
              </p>
              <div className="flex items-center gap-2">
                <button
                  type="button"
                  onClick={handleDeleteAllR3}
                  className="rounded-lg bg-rose-500 px-3.5 py-1.5 text-xs font-bold text-white hover:bg-rose-400"
                >
                  Ya, Hapus Semua
                </button>
                <button
                  type="button"
                  onClick={() => setConfirmDeleteBank(null)}
                  className="rounded-lg border border-slate-700 bg-slate-900 px-3.5 py-1.5 text-xs font-semibold text-slate-300 hover:text-white"
                >
                  Batal
                </button>
              </div>
            </div>
          )}

          <div className="space-y-3">
            {data.round3.length === 0 ? (
              <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-10 text-center text-sm text-slate-400">
                Belum ada soal Babak 3. Klik tombol Tambah Soal atau Impor CSV di atas.
              </div>
            ) : (
              data.round3.map((q, idx) => (
                <div
                  key={q.id}
                  className="flex flex-col sm:flex-row sm:items-center justify-between gap-4 rounded-2xl border border-slate-800 bg-[#0D1629] p-5"
                >
                  <div className="space-y-1">
                    <p className="text-xs text-slate-400">
                      Soal #{idx + 1} · Benar{' '}
                      <span className="font-mono-num text-emerald-300">+{q.pointsCorrect}</span> · Salah{' '}
                      <span className="font-mono-num text-rose-300">−{q.pointsWrong}</span> · Jawaban:{' '}
                      <strong className="font-mono-num text-amber-300">{q.answer}</strong>
                    </p>
                    <h3 className="text-base font-semibold text-white">{q.question}</h3>
                    {q.explanation && <p className="text-xs text-slate-400">{q.explanation}</p>}
                  </div>

                  <div className="flex items-center gap-2 shrink-0">
                    <button
                      type="button"
                      onClick={() => {
                        quizAudio.playClick();
                        setIsNewR3(false);
                        setEditingR3({ ...q });
                      }}
                      className="inline-flex items-center gap-1 rounded-lg border border-slate-700 bg-[#13203A] px-3 py-1.5 text-xs font-semibold text-slate-200 hover:border-amber-400"
                    >
                      <Pencil className="h-3.5 w-3.5" />
                      <span>Edit</span>
                    </button>
                    <button
                      type="button"
                      onClick={() => handleDeleteR3(q.id)}
                      className="inline-flex items-center gap-1 rounded-lg border border-rose-500/40 bg-rose-950/30 px-2.5 py-1.5 text-xs font-semibold text-rose-300 hover:bg-rose-900/50"
                      aria-label="Hapus soal"
                    >
                      <Trash2 className="h-3.5 w-3.5" />
                    </button>
                  </div>
                </div>
              ))
            )}
          </div>
        </div>
      )}

      {/* TAB 5: BAGIKAN & SINKRONISASI NETLIFY */}
      {activeTab === 'share' && (
        <div className="grid grid-cols-1 gap-6 lg:grid-cols-12">
          <input
            ref={jsonImportInputRef}
            type="file"
            accept=".json,application/json"
            onChange={handleImportJsonBackup}
            className="hidden"
          />

          {/* Card 1: Netlify Cloud Sync (Primary URL) */}
          <div className="space-y-5 lg:col-span-7">
            <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-6 space-y-4">
              <div className="flex flex-wrap items-center justify-between gap-3">
                <div className="flex items-center gap-2.5">
                  <Cloud className="h-5 w-5 text-sky-400" />
                  <h2 className="text-lg font-bold text-white">
                    Sinkronisasi Server Netlify (Link Utama)
                  </h2>
                </div>
                <span
                  className={`text-xs font-semibold ${
                    netlifyAvailable ? 'text-emerald-300' : 'text-amber-300'
                  }`}
                >
                  {isCloudSyncing
                    ? 'Menyimpan ke server...'
                    : netlifyAvailable
                    ? 'Server Netlify Aktif'
                    : 'Siap untuk Deploy Netlify'}
                </span>
              </div>

              <p className="text-sm text-slate-300 leading-relaxed">
                Saat aplikasi ini di-hosting di <strong>Netlify</strong> (melalui GitHub/Git atau Netlify CLI), seluruh pengaturan tim, batas waktu, dan bank soal otomatis disimpan ke <strong>Netlify Blobs</strong>. Cukup bagikan link utama Netlify Anda, maka perangkat lain akan langsung memuat soal dan pengaturan yang sama.
              </p>

              {/* Main Base URL Display */}
              <div className="rounded-xl border border-slate-800 bg-[#081020] p-3.5 flex flex-wrap items-center justify-between gap-3">
                <div className="min-w-0">
                  <p className="text-[11px] text-slate-400">Link Utama Aplikasi Saat Ini</p>
                  <p className="mt-0.5 truncate font-mono-num text-xs sm:text-sm text-amber-300">
                    {typeof window !== 'undefined'
                      ? `${window.location.origin}${window.location.pathname}`
                      : ''}
                  </p>
                </div>
                <button
                  type="button"
                  onClick={() =>
                    handleCopyText(
                      `${window.location.origin}${window.location.pathname}`,
                      'Link utama berhasil disalin!'
                    )
                  }
                  className="inline-flex items-center gap-1.5 rounded-lg border border-slate-700 bg-[#13203A] px-3 py-2 text-xs font-semibold text-slate-100 hover:border-amber-400 whitespace-nowrap shrink-0"
                >
                  <Copy className="h-3.5 w-3.5" />
                  <span>Salin Link Utama</span>
                </button>
              </div>

              {/* Option: Start fresh from 0 when publishing/sharing */}
              <label className="flex items-center gap-2.5 text-xs sm:text-sm text-slate-300 cursor-pointer select-none">
                <input
                  type="checkbox"
                  checked={resetScoresOnShare}
                  onChange={(e) => setResetScoresOnShare(e.target.checked)}
                  className="h-4 w-4 rounded border-slate-600 bg-[#070D19] accent-amber-400"
                />
                <span>
                  Mulai skor dari 0 & buka semua soal saat dipublikasikan / dibagikan
                </span>
              </label>

              <div className="flex flex-wrap items-center justify-between gap-3 pt-1">
                <button
                  type="button"
                  disabled={isCloudSyncing}
                  onClick={handleManualNetlifyPublish}
                  className="inline-flex items-center gap-2 rounded-xl bg-sky-500 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-sky-400 disabled:opacity-50 transition-colors"
                >
                  <Cloud className="h-4 w-4" />
                  <span>
                    {isCloudSyncing
                      ? 'Menyimpan...'
                      : 'Publikasikan ke Link Utama Netlify'}
                  </span>
                </button>

                {cloudUpdatedAt && (
                  <p className="text-xs text-slate-400">
                    Terakhir sinkron:{' '}
                    <span className="font-mono-num text-slate-200">
                      {new Date(cloudUpdatedAt).toLocaleString('id-ID')}
                    </span>
                  </p>
                )}
              </div>
            </div>

            {/* Card 2: Compressed Shareable Link (Works on Netlify Drop / Static Hosting too) */}
            <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <Share2 className="h-5 w-5 text-amber-400" />
                <h2 className="text-lg font-bold text-white">
                  Link Bagikan Instan (Untuk Netlify Drop / Hosting Statis)
                </h2>
              </div>
              <p className="text-xs sm:text-sm text-slate-400 leading-relaxed">
                Jika Anda mengunggah folder build secara manual (Netlify Drop tanpa server Functions), gunakan tombol ini untuk membuat link Netlify khusus yang sudah membawa seluruh soal dan pengaturan Anda di dalamnya.
              </p>

              <button
                type="button"
                onClick={handleGenerateAndCopyShareLink}
                className="inline-flex items-center gap-2 rounded-xl bg-amber-400 px-5 py-3 text-sm font-bold text-slate-950 hover:bg-amber-300 transition-colors"
              >
                <Copy className="h-4 w-4" />
                <span>Buat & Salin Link Bagikan</span>
              </button>

              {generatedShareUrl && (
                <div className="space-y-1.5">
                  <p className="text-xs text-slate-400">
                    Link siap dibagikan (siapa pun yang membuka link ini otomatis memuat soal & pengaturan Anda):
                  </p>
                  <input
                    type="text"
                    readOnly
                    value={generatedShareUrl}
                    onFocus={(e) => e.currentTarget.select()}
                    className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 font-mono-num text-xs text-emerald-300 focus:border-amber-400 focus:outline-none"
                  />
                </div>
              )}
            </div>
          </div>

          {/* Right Column: JSON Backup + Netlify Deploy Guide */}
          <div className="space-y-5 lg:col-span-5">
            <div className="rounded-2xl border border-slate-800 bg-[#0D1629] p-6 space-y-4">
              <div className="flex items-center gap-2.5">
                <FileJson className="h-5 w-5 text-emerald-400" />
                <h2 className="text-lg font-bold text-white">Cadangan Konfigurasi (.json)</h2>
              </div>
              <p className="text-xs text-slate-400 leading-relaxed">
                Simpan seluruh pengaturan tim, batas waktu, dan soal Babak 1–3 ke file JSON atau muat kembali di perangkat lain.
              </p>
              <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
                <button
                  type="button"
                  onClick={() => {
                    quizAudio.playClick();
                    downloadConfigJson(data);
                    showNotice('File konfigurasi JSON berhasil diunduh.');
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#13203A] px-4 py-2.5 text-xs font-bold text-slate-100 hover:border-emerald-400"
                >
                  <Download className="h-4 w-4 text-emerald-400" />
                  <span>Ekspor JSON</span>
                </button>
                <button
                  type="button"
                  onClick={() => {
                    quizAudio.playClick();
                    jsonImportInputRef.current?.click();
                  }}
                  className="inline-flex items-center justify-center gap-2 rounded-xl border border-slate-700 bg-[#13203A] px-4 py-2.5 text-xs font-bold text-slate-100 hover:border-sky-400"
                >
                  <Upload className="h-4 w-4 text-sky-400" />
                  <span>Impor JSON</span>
                </button>
              </div>
            </div>

            <div className="rounded-2xl border border-slate-800 bg-[#0B1324] p-6 space-y-3">
              <h3 className="text-sm font-bold text-white">Panduan Singkat Deploy ke Netlify</h3>
              <ol className="list-decimal pl-4 space-y-2 text-xs text-slate-300 leading-relaxed">
                <li>
                  Unggah proyek ini ke GitHub, lalu pilih <strong>Import an existing project</strong> di dashboard Netlify (file <code className="font-mono-num text-amber-300">netlify.toml</code> dan fungsi penyimpanan sudah siap otomatis).
                </li>
                <li>
                  Buka link Netlify Anda, masuk ke <strong>Panel Guru</strong>, atur tim dan soal, lalu klik <strong>Publikasikan ke Link Utama Netlify</strong>.
                </li>
                <li>
                  Bagikan link utama Netlify Anda — seluruh perangkat otomatis menampilkan soal dan pengaturan terbaru Anda.
                </li>
              </ol>
            </div>
          </div>
        </div>
      )}

      {/* MODAL ADD/EDIT ROUND 1 */}
      {editingR1 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040811]/85 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveR1}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0D1629] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-white">
                {isNewR1 ? `Tambah Soal Babak 1 (#${editingR1.id})` : `Edit Babak 1 · Soal #${editingR1.id}`}
              </h3>
              <button
                type="button"
                onClick={() => {
                  setEditingR1(null);
                  setIsNewR1(false);
                }}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Pertanyaan</label>
              <input
                type="text"
                required
                value={editingR1.question}
                onChange={(e) => setEditingR1({ ...editingR1, question: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3.5 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Kunci Jawaban (pisahkan alternatif dengan |)
              </label>
              <input
                type="text"
                required
                value={editingR1.answer}
                onChange={(e) => setEditingR1({ ...editingR1, answer: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3.5 py-2.5 font-mono-num text-sm text-emerald-300 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Tingkat Kesulitan
                </label>
                <select
                  value={editingR1.difficulty}
                  onChange={(e) => {
                    const diff = e.target.value as DifficultyLevel;
                    const defaultPts = diff === 'mudah' ? 100 : diff === 'sedang' ? 200 : 300;
                    setEditingR1({ ...editingR1, difficulty: diff, points: defaultPts });
                  }}
                  className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2.5 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  <option value="mudah">Mudah</option>
                  <option value="sedang">Sedang</option>
                  <option value="sulit">Sulit</option>
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Poin Benar</label>
                <input
                  type="number"
                  required
                  value={editingR1.points}
                  onChange={(e) =>
                    setEditingR1({ ...editingR1, points: parseInt(e.target.value, 10) || 0 })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3.5 py-2.5 font-mono-num text-sm text-white focus:border-amber-400 focus:outline-none"
                />
              </div>
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingR1(null)}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Simpan Perubahan
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL ADD/EDIT ROUND 2 */}
      {editingR2 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040811]/85 p-4 backdrop-blur-sm overflow-y-auto">
          <form
            onSubmit={handleSaveR2}
            className="my-auto w-full max-w-2xl rounded-2xl border border-slate-700 bg-[#0D1629] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-white">
                {isNewR2 ? 'Tambah Soal Babak 2' : 'Edit Soal Babak 2'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingR2(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div className="grid grid-cols-1 gap-3 sm:grid-cols-2">
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">Paket Tim</label>
                <select
                  value={editingR2.packageIndex}
                  onChange={(e) =>
                    setEditingR2({ ...editingR2, packageIndex: parseInt(e.target.value, 10) })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                >
                  {[0, 1, 2, 3].map((idx) => (
                    <option key={idx} value={idx}>
                      Paket Tim {idx + 1} ({data.teams[idx]?.name})
                    </option>
                  ))}
                </select>
              </div>
              <div>
                <label className="block text-xs font-medium text-slate-400 mb-1">
                  Opsi Jawaban Benar
                </label>
                <select
                  value={editingR2.correctOption}
                  onChange={(e) =>
                    setEditingR2({ ...editingR2, correctOption: e.target.value as OptionKey })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 text-sm font-bold text-emerald-300 focus:border-amber-400 focus:outline-none"
                >
                  {OPTION_KEYS.map((k) => (
                    <option key={k} value={k}>
                      Opsi {k}
                    </option>
                  ))}
                </select>
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Pertanyaan</label>
              <textarea
                rows={2}
                required
                value={editingR2.question}
                onChange={(e) => setEditingR2({ ...editingR2, question: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3.5 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-1 gap-2.5 sm:grid-cols-2">
              {OPTION_KEYS.map((opt) => (
                <div key={opt}>
                  <label className="block text-xs font-medium text-slate-400 mb-1">
                    Opsi {opt}
                  </label>
                  <input
                    type="text"
                    required
                    value={editingR2.options[opt]}
                    onChange={(e) =>
                      setEditingR2({
                        ...editingR2,
                        options: { ...editingR2.options, [opt]: e.target.value },
                      })
                    }
                    className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
                  />
                </div>
              ))}
            </div>

            <div className="grid grid-cols-3 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Poin Benar Giliran (+)</label>
                <input
                  type="number"
                  value={editingR2.pointsTurnCorrect}
                  onChange={(e) =>
                    setEditingR2({
                      ...editingR2,
                      pointsTurnCorrect: parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 font-mono-num text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Poin Benar Rebutan (+)</label>
                <input
                  type="number"
                  value={editingR2.pointsStealCorrect}
                  onChange={(e) =>
                    setEditingR2({
                      ...editingR2,
                      pointsStealCorrect: parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 font-mono-num text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Potongan Salah Rebutan (−)</label>
                <input
                  type="number"
                  value={editingR2.pointsStealWrong}
                  onChange={(e) =>
                    setEditingR2({
                      ...editingR2,
                      pointsStealWrong: Math.abs(parseInt(e.target.value, 10) || 0),
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 font-mono-num text-sm text-rose-300"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Pembahasan Singkat (Opsional)
              </label>
              <input
                type="text"
                value={editingR2.explanation || ''}
                onChange={(e) => setEditingR2({ ...editingR2, explanation: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3.5 py-2 text-sm text-slate-200 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingR2(null)}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Simpan Soal
              </button>
            </div>
          </form>
        </div>
      )}

      {/* MODAL ADD/EDIT ROUND 3 */}
      {editingR3 && (
        <div className="fixed inset-0 z-50 flex items-center justify-center bg-[#040811]/85 p-4 backdrop-blur-sm">
          <form
            onSubmit={handleSaveR3}
            className="w-full max-w-lg rounded-2xl border border-slate-700 bg-[#0D1629] p-6 space-y-4 shadow-2xl"
          >
            <div className="flex items-center justify-between">
              <h3 className="font-display text-2xl font-bold text-white">
                {isNewR3 ? 'Tambah Soal Babak 3' : 'Edit Soal Babak 3'}
              </h3>
              <button
                type="button"
                onClick={() => setEditingR3(null)}
                className="rounded-lg p-1.5 text-slate-400 hover:text-white"
              >
                <X className="h-5 w-5" />
              </button>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">Pertanyaan Isian</label>
              <textarea
                rows={3}
                required
                value={editingR3.question}
                onChange={(e) => setEditingR3({ ...editingR3, question: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3.5 py-2 text-sm text-white focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Kunci Jawaban (pisahkan variasi dengan |)
              </label>
              <input
                type="text"
                required
                value={editingR3.answer}
                onChange={(e) => setEditingR3({ ...editingR3, answer: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3.5 py-2.5 font-mono-num text-sm text-emerald-300 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="grid grid-cols-2 gap-3">
              <div>
                <label className="block text-xs text-slate-400 mb-1">Poin Benar (+)</label>
                <input
                  type="number"
                  value={editingR3.pointsCorrect}
                  onChange={(e) =>
                    setEditingR3({
                      ...editingR3,
                      pointsCorrect: parseInt(e.target.value, 10) || 0,
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 font-mono-num text-sm text-white"
                />
              </div>
              <div>
                <label className="block text-xs text-slate-400 mb-1">Potongan Salah (−)</label>
                <input
                  type="number"
                  value={editingR3.pointsWrong}
                  onChange={(e) =>
                    setEditingR3({
                      ...editingR3,
                      pointsWrong: Math.abs(parseInt(e.target.value, 10) || 0),
                    })
                  }
                  className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3 py-2 font-mono-num text-sm text-rose-300"
                />
              </div>
            </div>

            <div>
              <label className="block text-xs font-medium text-slate-400 mb-1">
                Pembahasan Singkat (Opsional)
              </label>
              <input
                type="text"
                value={editingR3.explanation || ''}
                onChange={(e) => setEditingR3({ ...editingR3, explanation: e.target.value })}
                className="w-full rounded-lg border border-slate-700 bg-[#070D19] px-3.5 py-2 text-sm text-slate-200 focus:border-amber-400 focus:outline-none"
              />
            </div>

            <div className="flex justify-end gap-2 pt-2">
              <button
                type="button"
                onClick={() => setEditingR3(null)}
                className="rounded-xl border border-slate-700 px-4 py-2.5 text-xs font-semibold text-slate-300 hover:text-white"
              >
                Batal
              </button>
              <button
                type="submit"
                className="rounded-xl bg-amber-400 px-5 py-2.5 text-xs font-bold text-slate-950 hover:bg-amber-300"
              >
                Simpan Soal
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
