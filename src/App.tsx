import { useCallback, useEffect, useMemo, useRef, useState } from 'react';
import {
  Volume2,
  VolumeX,
  Music,
  ZoomIn,
  ZoomOut,
  RotateCcw,
  Maximize2,
  Minimize2,
} from 'lucide-react';
import {
  ActiveRoute,
  FeedbackBannerState,
  GameData,
  OptionKey,
  Team,
} from './types/game';
import {
  createDefaultGameData,
  DEFAULT_INSTITUTION_NAME,
  DEFAULT_ROUND1_DURATION_SECONDS,
  DEFAULT_ROUND1_QUESTIONS,
  DEFAULT_ROUND3_ANSWER_DURATION_SECONDS,
  DEFAULT_ROUND3_DURATION_SECONDS,
  GAME_DATA_VERSION,
} from './data/defaultData';
import { Dashboard } from './components/Dashboard';
import { Round1Matrix } from './components/Round1Matrix';
import { Round2MultipleChoice } from './components/Round2MultipleChoice';
import { Round3ShortAnswer } from './components/Round3ShortAnswer';
import { TeacherPanel } from './components/TeacherPanel';
import { FeedbackOverlay } from './components/FeedbackOverlay';
import { BuzzerOverlay } from './components/BuzzerOverlay';
import { BuzzerStatusControl } from './components/BuzzerStatusControl';
import { useBuzzerHost } from './hooks/useBuzzerHost';
import { quizAudio } from './utils/audio';
import {
  extractConfigFromUrlHash,
  fetchNetlifyCloudConfig,
  saveNetlifyCloudConfig,
  stripScoresForFreshShare,
} from './utils/shareSync';

const STORAGE_KEY = 'arena_cerdas_cermat_matematika_v1';

function loadInitialGameData(): GameData {
  try {
    const raw = localStorage.getItem(STORAGE_KEY);
    if (!raw) return createDefaultGameData();
    const parsed = JSON.parse(raw) as GameData;
    if (
      !parsed ||
      !Array.isArray(parsed.teams) ||
      parsed.teams.length < 4 ||
      !Array.isArray(parsed.round1) ||
      !Array.isArray(parsed.round2) ||
      !Array.isArray(parsed.round3)
    ) {
      return createDefaultGameData();
    }

    // Smooth v1 -> v2 migration: update default 36-question Round 1 bank to 30 questions
    const migratedRound1 =
      (parsed.version ?? 1) < GAME_DATA_VERSION && parsed.round1.length === 36
        ? DEFAULT_ROUND1_QUESTIONS.map((q) => ({ ...q }))
        : parsed.round1;

    const duration =
      typeof parsed.round1DurationSeconds === 'number' && parsed.round1DurationSeconds >= 10
        ? parsed.round1DurationSeconds
        : DEFAULT_ROUND1_DURATION_SECONDS;
    const remaining =
      typeof parsed.round1RemainingSeconds === 'number' && parsed.round1RemainingSeconds >= 0
        ? parsed.round1RemainingSeconds
        : duration;
    const rawStatus = parsed.round1TimerStatus;
    const hydratedStatus =
      rawStatus === 'finished' || remaining <= 0
        ? 'finished'
        : rawStatus === 'running'
        ? 'paused'
        : rawStatus === 'paused'
        ? 'paused'
        : 'idle';

    const r3Duration =
      typeof parsed.round3DurationSeconds === 'number' &&
      parsed.round3DurationSeconds >= 5 &&
      parsed.round3DurationSeconds <= 300
        ? Math.floor(parsed.round3DurationSeconds)
        : DEFAULT_ROUND3_DURATION_SECONDS;

    const r3AnswerDuration =
      typeof parsed.round3AnswerDurationSeconds === 'number' &&
      parsed.round3AnswerDurationSeconds >= 5 &&
      parsed.round3AnswerDurationSeconds <= 300
        ? Math.floor(parsed.round3AnswerDurationSeconds)
        : DEFAULT_ROUND3_ANSWER_DURATION_SECONDS;

    return {
      ...parsed,
      version: GAME_DATA_VERSION,
      institutionName:
        typeof parsed.institutionName === 'string'
          ? parsed.institutionName
          : DEFAULT_INSTITUTION_NAME,
      round1: migratedRound1,
      round1DurationSeconds: duration,
      round1RemainingSeconds: remaining,
      round1TimerStatus: hydratedStatus,
      round3DurationSeconds: r3Duration,
      round3AnswerDurationSeconds: r3AnswerDuration,
      round3: parsed.round3.map((q) => ({
        ...q,
        attemptedTeamIds: Array.isArray(q.attemptedTeamIds) ? q.attemptedTeamIds : [],
      })),
    };
  } catch {
    return createDefaultGameData();
  }
}

export default function App() {
  const [gameData, setGameData] = useState<GameData>(() => loadInitialGameData());
  const [route, setRoute] = useState<ActiveRoute>('dashboard');
  const [teacherUnlocked, setTeacherUnlocked] = useState(false);
  const [feedback, setFeedback] = useState<FeedbackBannerState | null>(null);
  const [isMuted, setIsMuted] = useState(false);
  const [bgmOn, setBgmOn] = useState(true);

  // Display scale (default 70% of original size, adjustable 50%–130%)
  const [uiScale, setUiScale] = useState<number>(() => {
    try {
      const saved = window.localStorage.getItem('arena_juara_ui_scale_v1');
      if (saved) {
        const num = Number(saved);
        if (Number.isFinite(num) && num >= 50 && num <= 130) {
          return Math.round(num);
        }
      }
    } catch {
      // Ignore storage access errors
    }
    return 70;
  });

  useEffect(() => {
    document.documentElement.style.fontSize = `${uiScale}%`;
    try {
      window.localStorage.setItem('arena_juara_ui_scale_v1', String(uiScale));
    } catch {
      // Ignore storage write errors
    }
  }, [uiScale]);

  const handleZoomOut = () => {
    quizAudio.playClick();
    setUiScale((prev) => Math.max(50, prev - 10));
  };

  const handleZoomIn = () => {
    quizAudio.playClick();
    setUiScale((prev) => Math.min(130, prev + 10));
  };

  const handleZoomReset = () => {
    quizAudio.playClick();
    setUiScale(70);
  };

  // Fullscreen state & toggle
  const [isFullscreen, setIsFullscreen] = useState(false);

  useEffect(() => {
    const syncFullscreen = () => {
      const doc = document as Document & { webkitFullscreenElement?: Element | null };
      setIsFullscreen(Boolean(document.fullscreenElement || doc.webkitFullscreenElement));
    };
    syncFullscreen();
    document.addEventListener('fullscreenchange', syncFullscreen);
    document.addEventListener('webkitfullscreenchange', syncFullscreen);
    return () => {
      document.removeEventListener('fullscreenchange', syncFullscreen);
      document.removeEventListener('webkitfullscreenchange', syncFullscreen);
    };
  }, []);

  const handleToggleFullscreen = async () => {
    quizAudio.playClick();
    const doc = document as Document & {
      webkitFullscreenElement?: Element | null;
      webkitExitFullscreen?: () => Promise<void> | void;
    };
    const rootEl = document.documentElement as HTMLElement & {
      webkitRequestFullscreen?: () => Promise<void> | void;
    };

    try {
      if (document.fullscreenElement || doc.webkitFullscreenElement) {
        if (document.exitFullscreen) {
          await document.exitFullscreen();
        } else if (doc.webkitExitFullscreen) {
          await doc.webkitExitFullscreen();
        }
      } else {
        if (rootEl.requestFullscreen) {
          await rootEl.requestFullscreen();
        } else if (rootEl.webkitRequestFullscreen) {
          await rootEl.webkitRequestFullscreen();
        }
      }
    } catch {
      // Ignore if fullscreen is blocked by embedded iframe permissions
    }
  };

  // Netlify Cloud Sync state
  const [netlifyAvailable, setNetlifyAvailable] = useState(false);
  const [cloudUpdatedAt, setCloudUpdatedAt] = useState<string | null>(null);
  const [isCloudSyncing, setIsCloudSyncing] = useState(false);
  const serverAuthPinRef = useRef<string>('1234');
  const skipNextAutoSyncRef = useRef<boolean>(true);

  // 1. Hydrate from Shareable URL Hash (#cfg=...) OR Netlify Blobs cloud storage on load
  useEffect(() => {
    let cancelled = false;

    const hydrateSharedOrCloud = async () => {
      // Priority 1: Shared URL hash (#cfg=...) works on any static host including Netlify Drop
      const hashConfig = await extractConfigFromUrlHash();
      if (cancelled) return;
      if (hashConfig) {
        skipNextAutoSyncRef.current = true;
        setGameData(hashConfig);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
        // Still check if Netlify Functions are available in the background
        const probe = await fetchNetlifyCloudConfig();
        if (!cancelled) {
          setNetlifyAvailable(probe.available);
          setCloudUpdatedAt(probe.updatedAt);
          if (probe.data?.teacherPin) {
            serverAuthPinRef.current = probe.data.teacherPin;
          }
        }
        return;
      }

      // Priority 2: Netlify Blobs cloud storage (automatic for Netlify Git/CLI deploys)
      const cloudRes = await fetchNetlifyCloudConfig();
      if (cancelled) return;
      setNetlifyAvailable(cloudRes.available);
      setCloudUpdatedAt(cloudRes.updatedAt);
      if (cloudRes.exists && cloudRes.data) {
        serverAuthPinRef.current = cloudRes.data.teacherPin;
        skipNextAutoSyncRef.current = true;
        setGameData(cloudRes.data);
      }
    };

    hydrateSharedOrCloud();

    const onHashChange = async () => {
      const nextHashConfig = await extractConfigFromUrlHash();
      if (nextHashConfig && !cancelled) {
        skipNextAutoSyncRef.current = true;
        setGameData(nextHashConfig);
        window.history.replaceState(null, '', window.location.pathname + window.location.search);
      }
    };
    window.addEventListener('hashchange', onHashChange);

    return () => {
      cancelled = true;
      window.removeEventListener('hashchange', onHashChange);
    };
  }, []);

  // Persist every state change to localStorage
  useEffect(() => {
    try {
      localStorage.setItem(STORAGE_KEY, JSON.stringify(gameData));
    } catch {
      // Ignore quota errors cleanly
    }
  }, [gameData]);

  // Auto-sync Teacher Panel edits to Netlify Blobs when deployed on Netlify
  useEffect(() => {
    if (!netlifyAvailable || !teacherUnlocked || route !== 'teacher') return;
    if (skipNextAutoSyncRef.current) {
      skipNextAutoSyncRef.current = false;
      return;
    }

    const timer = window.setTimeout(async () => {
      setIsCloudSyncing(true);
      const res = await saveNetlifyCloudConfig(gameData, serverAuthPinRef.current);
      if (res.ok) {
        serverAuthPinRef.current = gameData.teacherPin;
        if (res.updatedAt) setCloudUpdatedAt(res.updatedAt);
      }
      setIsCloudSyncing(false);
    }, 1200);

    return () => window.clearTimeout(timer);
  }, [gameData, netlifyAvailable, teacherUnlocked, route]);

  const handlePublishToNetlify = useCallback(
    async (resetScoresOnPublish: boolean) => {
      setIsCloudSyncing(true);
      const payload = resetScoresOnPublish ? stripScoresForFreshShare(gameData) : gameData;
      const res = await saveNetlifyCloudConfig(payload, serverAuthPinRef.current);
      if (res.ok) {
        serverAuthPinRef.current = payload.teacherPin;
        if (res.updatedAt) setCloudUpdatedAt(res.updatedAt);
      }
      setIsCloudSyncing(false);
      return res;
    },
    [gameData]
  );

  // Unlock Web Audio API on first user click anywhere
  useEffect(() => {
    const handleFirstGesture = () => {
      quizAudio.unlockAndStartBgm();
      window.removeEventListener('pointerdown', handleFirstGesture);
    };
    window.addEventListener('pointerdown', handleFirstGesture);
    return () => window.removeEventListener('pointerdown', handleFirstGesture);
  }, []);

  const activeTeams = useMemo(
    () => gameData.teams.slice(0, gameData.teamCount),
    [gameData.teams, gameData.teamCount]
  );

  // Real-time PeerJS Buzzer Receiver Host
  const {
    roomCode: buzzerRoomCode,
    status: buzzerStatus,
    statusError: buzzerStatusError,
    connectedCount: buzzerConnectedCount,
    activeBuzz,
    remainingMs: buzzerRemainingMs,
    lockoutDurationMs: buzzerLockoutDurationMs,
    resetBuzzer,
    changeRoomCode: changeBuzzerRoomCode,
    regenerateRoomCode: regenerateBuzzerRoomCode,
  } = useBuzzerHost(activeTeams);

  const triggerFeedback = useCallback(
    (type: 'correct' | 'wrong', teamName: string, pointDelta: number, subtitle?: string) => {
      setFeedback({
        id: Date.now(),
        type,
        teamName,
        pointDelta,
        subtitle,
      });
    },
    []
  );

  // --- BABAK 1 COUNTDOWN TIMER ---
  useEffect(() => {
    if (route !== 'round1' || gameData.round1TimerStatus !== 'running') return;

    const interval = window.setInterval(() => {
      setGameData((prev) => {
        if (prev.round1TimerStatus !== 'running') return prev;
        const nextRemaining = prev.round1RemainingSeconds - 1;
        if (nextRemaining <= 0) {
          quizAudio.setRound1FinalCountdown(false);
          quizAudio.setRound1AudioState(true, 'stopped');
          quizAudio.playTimeUp();
          return {
            ...prev,
            round1RemainingSeconds: 0,
            round1TimerStatus: 'finished',
          };
        }
        if (nextRemaining <= 10) {
          quizAudio.setRound1FinalCountdown(true);
          quizAudio.playCountdownTick(nextRemaining <= 5, true);
        }
        return {
          ...prev,
          round1RemainingSeconds: nextRemaining,
        };
      });
    }, 1000);

    return () => window.clearInterval(interval);
  }, [route, gameData.round1TimerStatus]);

  // --- BABAK 1 CUSTOM BGM AUDIO SYNC ---
  useEffect(() => {
    const inRound1 = route === 'round1';
    const musicState =
      inRound1 && gameData.round1TimerStatus === 'running'
        ? 'playing'
        : gameData.round1TimerStatus === 'paused'
        ? 'paused'
        : 'stopped';
    const isFinal10 =
      inRound1 &&
      gameData.round1TimerStatus === 'running' &&
      gameData.round1RemainingSeconds > 0 &&
      gameData.round1RemainingSeconds <= 10;
    quizAudio.setRound1FinalCountdown(isFinal10);
    quizAudio.setRound1AudioState(inRound1, musicState);
  }, [route, gameData.round1TimerStatus, gameData.round1RemainingSeconds]);

  const navigate = (next: ActiveRoute) => {
    const nextInRound1 = next === 'round1';
    if (nextInRound1) {
      const musicState =
        gameData.round1TimerStatus === 'running'
          ? 'playing'
          : gameData.round1TimerStatus === 'paused'
          ? 'paused'
          : 'stopped';
      quizAudio.setRound1AudioState(true, musicState);
    } else if (route === 'round1') {
      const nextStatus =
        gameData.round1TimerStatus === 'running' ? 'paused' : gameData.round1TimerStatus;
      quizAudio.setRound1AudioState(false, nextStatus === 'paused' ? 'paused' : 'stopped');
    }

    quizAudio.unlockAndStartBgm();
    quizAudio.playClick();
    // Pause Round 1 timer cleanly if navigating away while active
    if (route === 'round1' && next !== 'round1' && gameData.round1TimerStatus === 'running') {
      setGameData((prev) =>
        prev.round1TimerStatus === 'running' ? { ...prev, round1TimerStatus: 'paused' } : prev
      );
    }
    setRoute(next);
    window.scrollTo({ top: 0, behavior: 'smooth' });
  };

  // --- BABAK 1 HANDLERS ---
  const handleR1StartTimer = () => {
    if (gameData.round1TimerStatus !== 'finished' && gameData.round1RemainingSeconds > 0) {
      // Start Babak 1 looping MP3 synchronously inside the user gesture
      quizAudio.setRound1AudioState(true, 'playing');
    }
    setGameData((prev) => {
      if (prev.round1TimerStatus === 'finished' || prev.round1RemainingSeconds <= 0) {
        return prev;
      }
      return { ...prev, round1TimerStatus: 'running' };
    });
  };

  const handleR1PauseTimer = () => {
    quizAudio.setRound1AudioState(true, 'paused');
    setGameData((prev) =>
      prev.round1TimerStatus === 'running' ? { ...prev, round1TimerStatus: 'paused' } : prev
    );
  };

  const handleR1Solve = (questionId: number, teamId: string, points: number) => {
    const team = activeTeams.find((t) => t.id === teamId);
    setGameData((prev) => {
      const updatedRound1 = prev.round1.map((q) =>
        q.id === questionId ? { ...q, solvedByTeamId: teamId } : q
      );
      const allDone =
        updatedRound1.length > 0 &&
        updatedRound1.every((q) => q.solvedByTeamId !== null || q.locked);
      return {
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === teamId
            ? { ...t, scores: { ...t.scores, round1: t.scores.round1 + points } }
            : t
        ),
        round1: updatedRound1,
        round1TimerStatus: allDone ? 'finished' : prev.round1TimerStatus,
      };
    });
    triggerFeedback('correct', team?.name || 'Tim', points, `Kotak #${questionId} berhasil diselesaikan!`);
  };

  const handleR1LockSkip = (questionId: number) => {
    setGameData((prev) => {
      const updatedRound1 = prev.round1.map((q) =>
        q.id === questionId ? { ...q, locked: true } : q
      );
      const allDone =
        updatedRound1.length > 0 &&
        updatedRound1.every((q) => q.solvedByTeamId !== null || q.locked);
      return {
        ...prev,
        round1: updatedRound1,
        round1TimerStatus: allDone ? 'finished' : prev.round1TimerStatus,
      };
    });
  };

  const handleR1Wrong = (teamName: string) => {
    triggerFeedback('wrong', teamName, 0, 'Kotak masih terbuka untuk dicoba kembali.');
  };

  // --- BABAK 2 HANDLERS ---
  const handleR2AnswerTurn = (questionId: string, option: OptionKey, turnTeam: Team) => {
    const question = gameData.round2.find((q) => q.id === questionId);
    if (!question || question.status !== 'unanswered') return;

    const isCorrect = option === question.correctOption;
    if (isCorrect) {
      quizAudio.playAnswerCorrect();
      setGameData((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === turnTeam.id
            ? {
                ...t,
                scores: { ...t.scores, round2: t.scores.round2 + question.pointsTurnCorrect },
              }
            : t
        ),
        round2: prev.round2.map((q) =>
          q.id === questionId
            ? {
                ...q,
                status: 'resolved',
                solvedByTeamId: turnTeam.id,
                revealedAnswer: true,
              }
            : q
        ),
      }));
      triggerFeedback('correct', turnTeam.name, question.pointsTurnCorrect, 'Giliran utama terjawab tepat!');
    } else {
      quizAudio.playAnswerWrong();
      // IMPORTANT: Do NOT reveal correct answer; open for steal by other teams with 0 penalty for turn team
      setGameData((prev) => ({
        ...prev,
        round2: prev.round2.map((q) =>
          q.id === questionId
            ? {
                ...q,
                status: 'steal_open',
                eliminatedOptions: q.eliminatedOptions.includes(option)
                  ? q.eliminatedOptions
                  : [...q.eliminatedOptions, option],
              }
            : q
        ),
      }));
      triggerFeedback(
        'wrong',
        turnTeam.name,
        0,
        'Soal terbuka untuk direbut oleh tim lain!'
      );
    }
  };

  const handleR2AnswerSteal = (questionId: string, option: OptionKey, stealTeam: Team) => {
    const question = gameData.round2.find((q) => q.id === questionId);
    if (!question || question.status !== 'steal_open') return;

    const isCorrect = option === question.correctOption;
    if (isCorrect) {
      quizAudio.playAnswerCorrect();
      setGameData((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === stealTeam.id
            ? {
                ...t,
                scores: { ...t.scores, round2: t.scores.round2 + question.pointsStealCorrect },
              }
            : t
        ),
        round2: prev.round2.map((q) =>
          q.id === questionId
            ? {
                ...q,
                status: 'resolved',
                solvedByTeamId: stealTeam.id,
                revealedAnswer: true,
              }
            : q
        ),
      }));
      triggerFeedback('correct', stealTeam.name, question.pointsStealCorrect, 'Rebutan berhasil!');
    } else {
      quizAudio.playAnswerWrong();
      // IMPORTANT: Do NOT reveal correct answer; deduct penalty and record this team's single attempt
      setGameData((prev) => ({
        ...prev,
        teams: prev.teams.map((t) =>
          t.id === stealTeam.id
            ? {
                ...t,
                scores: { ...t.scores, round2: t.scores.round2 - question.pointsStealWrong },
              }
            : t
        ),
        round2: prev.round2.map((q) =>
          q.id === questionId
            ? {
                ...q,
                eliminatedOptions: q.eliminatedOptions.includes(option)
                  ? q.eliminatedOptions
                  : [...q.eliminatedOptions, option],
                attemptedStealTeamIds: q.attemptedStealTeamIds.includes(stealTeam.id)
                  ? q.attemptedStealTeamIds
                  : [...q.attemptedStealTeamIds, stealTeam.id],
              }
            : q
        ),
      }));
      triggerFeedback(
        'wrong',
        stealTeam.name,
        -question.pointsStealWrong,
        'Kesempatan rebutan tim ini selesai.'
      );
    }
  };

  const handleR2RevealResolve = (questionId: string) => {
    setGameData((prev) => ({
      ...prev,
      round2: prev.round2.map((q) =>
        q.id === questionId ? { ...q, status: 'resolved', revealedAnswer: true } : q
      ),
    }));
  };

  // --- BABAK 3 HANDLERS ---
  const handleR3Correct = (questionId: string, team: Team, points: number) => {
    setGameData((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === team.id
          ? { ...t, scores: { ...t.scores, round3: t.scores.round3 + points } }
          : t
      ),
      round3: prev.round3.map((q) =>
        q.id === questionId
          ? { ...q, status: 'resolved', solvedByTeamId: team.id, revealedAnswer: true }
          : q
      ),
    }));
    triggerFeedback('correct', team.name, points, 'Poin besar Babak Rebutan diraih!');
  };

  const handleR3Wrong = (
    questionId: string,
    team: Team,
    penalty: number,
    reason: 'wrong' | 'timeout' = 'wrong'
  ) => {
    const targetQuestion = gameData.round3.find((q) => q.id === questionId);
    const prevAttempted = targetQuestion?.attemptedTeamIds ?? [];
    const nextAttempted = prevAttempted.includes(team.id)
      ? prevAttempted
      : [...prevAttempted, team.id];
    const hasRemainingTeam = activeTeams.some((t) => !nextAttempted.includes(t.id));

    setGameData((prev) => ({
      ...prev,
      teams: prev.teams.map((t) =>
        t.id === team.id
          ? { ...t, scores: { ...t.scores, round3: t.scores.round3 - penalty } }
          : t
      ),
      round3: prev.round3.map((q) => {
        if (q.id !== questionId) return q;
        const existingAttempted = q.attemptedTeamIds ?? [];
        return {
          ...q,
          wrongAttemptsCount: q.wrongAttemptsCount + 1,
          attemptedTeamIds: existingAttempted.includes(team.id)
            ? existingAttempted
            : [...existingAttempted, team.id],
        };
      }),
    }));

    const subtitle =
      reason === 'timeout'
        ? hasRemainingTeam
          ? 'Waktu mengetik habis! Kesempatan diberikan kepada tim lain.'
          : 'Waktu mengetik habis! Seluruh tim telah mencoba soal ini.'
        : hasRemainingTeam
        ? 'Kesempatan tim ini selesai. Soal masih terbuka untuk tim lain.'
        : 'Seluruh tim telah mencoba menjawab soal ini.';

    triggerFeedback('wrong', team.name, -penalty, subtitle);
  };

  const handleR3RevealResolve = (questionId: string) => {
    setGameData((prev) => ({
      ...prev,
      round3: prev.round3.map((q) =>
        q.id === questionId ? { ...q, status: 'resolved', revealedAnswer: true } : q
      ),
    }));
  };

  // --- TEACHER RESET HANDLERS ---
  const handleResetScoresAndProgress = () => {
    setGameData((prev) => ({
      ...prev,
      teams: prev.teams.map((t) => ({
        ...t,
        scores: { round1: 0, round2: 0, round3: 0 },
      })),
      round1RemainingSeconds: prev.round1DurationSeconds,
      round1TimerStatus: 'idle',
      round1: prev.round1.map((q) => ({ ...q, solvedByTeamId: null, locked: false })),
      round2: prev.round2.map((q) => ({
        ...q,
        status: 'unanswered',
        eliminatedOptions: [],
        attemptedStealTeamIds: [],
        solvedByTeamId: null,
        revealedAnswer: false,
      })),
      round3: prev.round3.map((q) => ({
        ...q,
        status: 'open',
        solvedByTeamId: null,
        revealedAnswer: false,
        wrongAttemptsCount: 0,
        attemptedTeamIds: [],
      })),
    }));
  };

  const handleFactoryReset = () => {
    const fresh = createDefaultGameData();
    setGameData(fresh);
  };

  const handleToggleMute = () => {
    quizAudio.unlockAndStartBgm();
    const nextMuted = quizAudio.toggleMute();
    setIsMuted(nextMuted);
    if (!nextMuted) {
      quizAudio.playClick();
    }
  };

  const handleToggleBgm = () => {
    quizAudio.unlockAndStartBgm();
    const nextBgm = !bgmOn;
    quizAudio.setBgmEnabled(nextBgm);
    setBgmOn(nextBgm);
    quizAudio.playClick();
  };

  return (
    <div className="min-h-screen bg-[#070D19] text-slate-100 flex flex-col">
      {/* Strict 3-Zone Top Navigation Bar */}
      <header className="sticky top-0 z-30 border-b border-slate-800/90 bg-[#070D19]/92 backdrop-blur-md">
        <div className="mx-auto flex w-full max-w-[1560px] items-center justify-between gap-8 px-4 py-3 sm:px-6 lg:px-8">
          {/* Zone 1: Single-line Brand Wordmark */}
          <button
            type="button"
            onClick={() => navigate('dashboard')}
            className="font-display text-2xl font-extrabold tracking-tight text-white hover:text-amber-300 transition-colors whitespace-nowrap shrink-0"
          >
            Arena Para Juara
          </button>

          {/* Zone 2: Concise Single-Line Navigation Links */}
          <nav aria-label="Navigasi utama" className="hidden md:flex items-center gap-7 text-sm font-medium">
            {(
              [
                { id: 'dashboard', label: 'Beranda' },
                { id: 'round1', label: 'Babak 1' },
                { id: 'round2', label: 'Babak 2' },
                { id: 'round3', label: 'Babak 3' },
              ] as const
            ).map((item) => {
              const active = route === item.id;
              return (
                <button
                  key={item.id}
                  type="button"
                  onClick={() => navigate(item.id)}
                  className={`relative py-1 transition-colors whitespace-nowrap shrink-0 ${
                    active
                      ? 'text-amber-300 font-semibold'
                      : 'text-slate-300 hover:text-white'
                  }`}
                >
                  {item.label}
                  {active && (
                    <span className="absolute inset-x-0 -bottom-[0.85rem] h-0.5 bg-amber-400" />
                  )}
                </button>
              );
            })}
          </nav>

          {/* Zone 3: Real-Time Buzzer Room Code & Panel Guru Action */}
          <div className="flex items-center gap-2.5 shrink-0">
            <BuzzerStatusControl
              roomCode={buzzerRoomCode}
              status={buzzerStatus}
              statusError={buzzerStatusError}
              connectedCount={buzzerConnectedCount}
              isLocked={Boolean(activeBuzz)}
              onChangeRoomCode={changeBuzzerRoomCode}
              onRegenerateRoomCode={regenerateBuzzerRoomCode}
              onResetBuzzer={() => resetBuzzer(true)}
            />
            <button
              type="button"
              onClick={() => navigate('teacher')}
              className={`rounded-lg px-4 py-2 text-xs sm:text-sm font-bold transition-colors whitespace-nowrap shrink-0 focus-visible:outline-none focus-visible:ring-2 focus-visible:ring-amber-400 ${
                route === 'teacher'
                  ? 'bg-amber-400 text-slate-950'
                  : 'border border-amber-400/50 bg-amber-400/10 text-amber-300 hover:bg-amber-400 hover:text-slate-950'
              }`}
            >
              Panel Guru
            </button>
          </div>
        </div>

        {/* Mobile Quick Round Links */}
        <div className="flex md:hidden items-center justify-around border-t border-slate-800/80 px-2 py-2 text-xs font-semibold">
          {(
            [
              { id: 'dashboard', label: 'Beranda' },
              { id: 'round1', label: 'Babak 1' },
              { id: 'round2', label: 'Babak 2' },
              { id: 'round3', label: 'Babak 3' },
            ] as const
          ).map((item) => (
            <button
              key={item.id}
              type="button"
              onClick={() => navigate(item.id)}
              className={`px-3 py-1.5 rounded-md whitespace-nowrap shrink-0 ${
                route === item.id ? 'bg-amber-400/15 text-amber-300' : 'text-slate-400'
              }`}
            >
              {item.label}
            </button>
          ))}
        </div>
      </header>

      {/* Main Content Stage */}
      <main
        className={`mx-auto w-full flex-1 px-4 sm:px-6 lg:px-8 ${
          route === 'round1' || route === 'round2' || route === 'round3'
            ? 'max-w-[1560px] pt-2.5 pb-[64px]'
            : 'max-w-[1560px] py-6 pb-[80px]'
        }`}
      >
        {route === 'dashboard' && (
          <Dashboard data={gameData} activeTeams={activeTeams} onNavigate={navigate} />
        )}

        {route === 'round1' && (
          <Round1Matrix
            questions={gameData.round1}
            activeTeams={activeTeams}
            durationSeconds={gameData.round1DurationSeconds}
            remainingSeconds={gameData.round1RemainingSeconds}
            timerStatus={gameData.round1TimerStatus}
            onStartTimer={handleR1StartTimer}
            onPauseTimer={handleR1PauseTimer}
            onSolveQuestion={handleR1Solve}
            onLockSkipQuestion={handleR1LockSkip}
            onWrongAttempt={handleR1Wrong}
            onBack={() => navigate('dashboard')}
            onGoToRound2={() => navigate('round2')}
          />
        )}

        {route === 'round2' && (
          <Round2MultipleChoice
            questions={gameData.round2}
            activeTeams={activeTeams}
            onAnswerTurn={handleR2AnswerTurn}
            onAnswerSteal={handleR2AnswerSteal}
            onRevealAndResolve={handleR2RevealResolve}
            onBack={() => navigate('dashboard')}
          />
        )}

        {route === 'round3' && (
          <Round3ShortAnswer
            questions={gameData.round3}
            activeTeams={activeTeams}
            waitDurationSeconds={gameData.round3DurationSeconds}
            answerDurationSeconds={gameData.round3AnswerDurationSeconds}
            onCorrectAnswer={handleR3Correct}
            onWrongAnswer={handleR3Wrong}
            onRevealAndResolve={handleR3RevealResolve}
            onBack={() => navigate('dashboard')}
          />
        )}

        {route === 'teacher' && (
          <TeacherPanel
            data={gameData}
            isUnlocked={teacherUnlocked}
            netlifyAvailable={netlifyAvailable}
            cloudUpdatedAt={cloudUpdatedAt}
            isCloudSyncing={isCloudSyncing}
            onPublishToNetlify={handlePublishToNetlify}
            onUnlock={() => setTeacherUnlocked(true)}
            onLock={() => setTeacherUnlocked(false)}
            onUpdateData={setGameData}
            onResetScoresAndProgress={handleResetScoresAndProgress}
            onFactoryReset={handleFactoryReset}
            onBack={() => navigate('dashboard')}
          />
        )}
      </main>

      {/* Floating Corner Display Controls (Zoom 50%–130%, Default 70% + Fullscreen) */}
      <div
        className="fixed bottom-[10px] left-[16px] z-30 flex items-center gap-[4px] rounded-[12px] border border-slate-700/80 bg-[#0B1426]/95 p-[4px] shadow-xl backdrop-blur-md"
        role="group"
        aria-label="Pengaturan ukuran tampilan dan layar penuh"
      >
        <button
          type="button"
          onClick={handleZoomOut}
          disabled={uiScale <= 50}
          title="Perkecil tampilan layar (−10%)"
          aria-label="Perkecil tampilan layar"
          className="flex h-[34px] w-[34px] items-center justify-center rounded-[8px] text-slate-200 transition-colors hover:bg-slate-800 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ZoomOut className="h-[15px] w-[15px]" />
        </button>

        <button
          type="button"
          onClick={handleZoomReset}
          title="Klik untuk mengembalikan ke ukuran default 70%"
          className={`flex h-[34px] min-w-[54px] items-center justify-center gap-[4px] rounded-[8px] px-[8px] font-mono-num text-[12px] font-bold transition-colors ${
            uiScale === 70
              ? 'bg-amber-400/15 text-amber-300'
              : 'bg-slate-800/80 text-slate-100 hover:bg-slate-700'
          }`}
        >
          <span>{uiScale}%</span>
          {uiScale !== 70 && <RotateCcw className="h-[11px] w-[11px] text-slate-400" />}
        </button>

        <button
          type="button"
          onClick={handleZoomIn}
          disabled={uiScale >= 130}
          title="Perbesar tampilan layar (+10%)"
          aria-label="Perbesar tampilan layar"
          className="flex h-[34px] w-[34px] items-center justify-center rounded-[8px] text-slate-200 transition-colors hover:bg-slate-800 hover:text-amber-300 disabled:cursor-not-allowed disabled:opacity-35"
        >
          <ZoomIn className="h-[15px] w-[15px]" />
        </button>

        <div className="mx-[2px] h-[20px] w-[1px] bg-slate-700/80" aria-hidden="true" />

        <button
          type="button"
          onClick={handleToggleFullscreen}
          title={isFullscreen ? 'Keluar dari mode Layar Penuh (Esc)' : 'Tampilkan dalam mode Layar Penuh'}
          aria-label={isFullscreen ? 'Keluar dari layar penuh' : 'Masuk ke layar penuh'}
          className={`flex h-[34px] items-center gap-[6px] rounded-[8px] px-[10px] text-[12px] font-semibold transition-colors whitespace-nowrap shrink-0 ${
            isFullscreen
              ? 'bg-amber-400 text-slate-950 hover:bg-amber-300'
              : 'text-slate-200 hover:bg-slate-800 hover:text-amber-300'
          }`}
        >
          {isFullscreen ? (
            <Minimize2 className="h-[15px] w-[15px]" />
          ) : (
            <Maximize2 className="h-[15px] w-[15px]" />
          )}
          <span className="hidden sm:inline">
            {isFullscreen ? 'Keluar Penuh' : 'Layar Penuh'}
          </span>
        </button>
      </div>

      {/* Floating Corner Audio Control (BGM & Mute/Unmute) */}
      <div className="fixed bottom-[10px] right-[16px] z-30 flex items-center gap-[6px] rounded-[12px] border border-slate-700/80 bg-[#0B1426]/95 p-[4px] shadow-xl backdrop-blur-md">
        <button
          type="button"
          onClick={handleToggleBgm}
          disabled={isMuted}
          title={bgmOn ? 'Matikan Musik Latar' : 'Nyalakan Musik Latar'}
          className={`flex h-[34px] items-center gap-[6px] rounded-[8px] px-[10px] text-[12px] font-semibold transition-colors disabled:opacity-40 whitespace-nowrap shrink-0 ${
            bgmOn && !isMuted
              ? 'bg-amber-400/15 text-amber-300 hover:bg-amber-400/25'
              : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
          }`}
        >
          <Music className="h-[15px] w-[15px]" />
          <span className="hidden sm:inline">{bgmOn ? 'Musik Aktif' : 'Musik Mati'}</span>
        </button>

        <button
          type="button"
          onClick={handleToggleMute}
          aria-label={isMuted ? 'Aktifkan suara' : 'Bisukan suara'}
          className={`flex h-[34px] items-center gap-[6px] rounded-[8px] px-[10px] text-[12px] font-bold transition-colors whitespace-nowrap shrink-0 ${
            isMuted
              ? 'bg-rose-500/20 text-rose-300 hover:bg-rose-500/30'
              : 'bg-slate-800 text-slate-100 hover:bg-slate-700'
          }`}
        >
          {isMuted ? (
            <VolumeX className="h-[15px] w-[15px]" />
          ) : (
            <Volume2 className="h-[15px] w-[15px] text-emerald-400" />
          )}
          <span>{isMuted ? 'Bisukan' : 'Suara Aktif'}</span>
        </button>
      </div>

      {/* Global Real-Time First-Press Buzzer Banner (visible above all rounds) */}
      <BuzzerOverlay
        activeBuzz={activeBuzz}
        remainingMs={buzzerRemainingMs}
        lockoutDurationMs={buzzerLockoutDurationMs}
        onResetBuzzer={() => resetBuzzer(true)}
      />

      {/* Dramatic Full-Screen Broadcast Answer Feedback Overlay */}
      <FeedbackOverlay feedback={feedback} onDismiss={() => setFeedback(null)} />
    </div>
  );
}
