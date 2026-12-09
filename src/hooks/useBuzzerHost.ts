import { useCallback, useEffect, useRef, useState } from 'react';
import Peer, { DataConnection } from 'peerjs';
import { Team, TeamColorKey } from '../types/game';
import { quizAudio } from '../utils/audio';

export type BuzzerConnectionStatus = 'connecting' | 'ready' | 'reconnecting' | 'error';

export interface ActiveBuzzEvent {
  id: string;
  teamId: number;
  teamName: string;
  teamColor: TeamColorKey;
  timestamp: number;
  lockedUntil: number;
}

interface IncomingBuzzPayload {
  type?: string;
  teamId?: number | string;
  teamName?: string;
  timestamp?: number;
}

const ROOM_CODE_STORAGE_KEY = 'arena_juara_buzzer_room_code_v1';
const LOCKOUT_DURATION_MS = 5000;
const FALLBACK_COLORS: TeamColorKey[] = ['amber', 'sky', 'emerald', 'rose'];

function generateShortRoomCode(): string {
  const num = Math.floor(1000 + Math.random() * 9000);
  return `CC-${num}`;
}

function sanitizeRoomCode(raw: string): string {
  const cleaned = raw
    .trim()
    .toUpperCase()
    .replace(/[^A-Z0-9-]/g, '')
    .slice(0, 16);
  return cleaned;
}

function loadInitialRoomCode(): string {
  try {
    const saved = window.sessionStorage.getItem(ROOM_CODE_STORAGE_KEY);
    if (saved) {
      const cleaned = sanitizeRoomCode(saved);
      if (cleaned.length >= 3) return cleaned;
    }
  } catch {
    // Ignore storage access restrictions
  }
  const fresh = generateShortRoomCode();
  try {
    window.sessionStorage.setItem(ROOM_CODE_STORAGE_KEY, fresh);
  } catch {
    // Ignore storage write errors
  }
  return fresh;
}

function parseIncomingPayload(data: unknown): IncomingBuzzPayload | null {
  if (!data) return null;
  if (typeof data === 'string') {
    try {
      const parsed = JSON.parse(data);
      return parsed && typeof parsed === 'object' ? (parsed as IncomingBuzzPayload) : null;
    } catch {
      return null;
    }
  }
  if (typeof data === 'object') {
    return data as IncomingBuzzPayload;
  }
  return null;
}

export function useBuzzerHost(activeTeams: Team[]) {
  const [roomCode, setRoomCode] = useState<string>(() => loadInitialRoomCode());
  const [status, setStatus] = useState<BuzzerConnectionStatus>('connecting');
  const [statusError, setStatusError] = useState<string | null>(null);
  const [connectedCount, setConnectedCount] = useState<number>(0);
  const [activeBuzz, setActiveBuzz] = useState<ActiveBuzzEvent | null>(null);
  const [remainingMs, setRemainingMs] = useState<number>(0);

  const activeTeamsRef = useRef<Team[]>(activeTeams);
  useEffect(() => {
    activeTeamsRef.current = activeTeams;
  }, [activeTeams]);

  const peerRef = useRef<Peer | null>(null);
  const connectionsRef = useRef<Map<string, DataConnection>>(new Map());
  const lockoutUntilRef = useRef<number>(0);
  const unlockTimeoutRef = useRef<number | null>(null);
  const countdownIntervalRef = useRef<number | null>(null);
  const isManualCodeRef = useRef<boolean>(false);
  const retryCountRef = useRef<number>(0);

  const broadcastToClients = useCallback((message: Record<string, unknown>) => {
    connectionsRef.current.forEach((conn) => {
      if (conn.open) {
        try {
          conn.send(message);
        } catch {
          // Ignore transient send errors on closing channels
        }
      }
    });
  }, []);

  const clearLockoutTimers = useCallback(() => {
    if (unlockTimeoutRef.current !== null) {
      window.clearTimeout(unlockTimeoutRef.current);
      unlockTimeoutRef.current = null;
    }
    if (countdownIntervalRef.current !== null) {
      window.clearInterval(countdownIntervalRef.current);
      countdownIntervalRef.current = null;
    }
  }, []);

  const resetBuzzer = useCallback(
    (playSfx = true) => {
      clearLockoutTimers();
      lockoutUntilRef.current = 0;
      setActiveBuzz(null);
      setRemainingMs(0);
      if (playSfx) {
        quizAudio.playClick();
      }
      broadcastToClients({ type: 'UNLOCKED', timestamp: Date.now() });
    },
    [broadcastToClients, clearLockoutTimers]
  );

  const handleIncomingBuzz = useCallback(
    (payload: IncomingBuzzPayload) => {
      if (payload.type !== 'BUZZ') return;

      const now = Date.now();
      // Strict First-Press rule: ignore all signals while locked for 5 seconds
      if (now < lockoutUntilRef.current) {
        return;
      }

      // Immediately lock synchronously to prevent multi-device race conditions
      const lockedUntil = now + LOCKOUT_DURATION_MS;
      lockoutUntilRef.current = lockedUntil;

      // Resolve team identity and color from configured active teams
      const teams = activeTeamsRef.current;
      const numericTeamId =
        typeof payload.teamId === 'number'
          ? payload.teamId
          : typeof payload.teamId === 'string'
          ? parseInt(payload.teamId.replace(/[^0-9]/g, ''), 10)
          : NaN;

      const rawName = typeof payload.teamName === 'string' ? payload.teamName.trim() : '';

      let matchedTeam: Team | undefined;
      if (Number.isFinite(numericTeamId) && numericTeamId >= 1 && numericTeamId <= teams.length) {
        matchedTeam = teams[numericTeamId - 1];
      } else if (typeof payload.teamId === 'string') {
        matchedTeam = teams.find((t) => t.id === payload.teamId);
      }
      if (!matchedTeam && rawName) {
        matchedTeam = teams.find((t) => t.name.toLowerCase() === rawName.toLowerCase());
      }

      const resolvedTeamId = Number.isFinite(numericTeamId) && numericTeamId > 0 ? numericTeamId : 1;
      const resolvedName = rawName || matchedTeam?.name || `Tim ${resolvedTeamId}`;
      const resolvedColor: TeamColorKey =
        matchedTeam?.color ||
        FALLBACK_COLORS[(Math.max(1, resolvedTeamId) - 1) % FALLBACK_COLORS.length];

      // Play distinctive high-pitch electronic buzzer SFX right away
      quizAudio.playHighPitchBuzzer();

      const event: ActiveBuzzEvent = {
        id: `${now}-${resolvedTeamId}`,
        teamId: resolvedTeamId,
        teamName: resolvedName,
        teamColor: resolvedColor,
        timestamp: typeof payload.timestamp === 'number' ? payload.timestamp : now,
        lockedUntil,
      };

      setActiveBuzz(event);
      setRemainingMs(LOCKOUT_DURATION_MS);

      broadcastToClients({
        type: 'LOCKED',
        teamId: resolvedTeamId,
        teamName: resolvedName,
        lockoutMs: LOCKOUT_DURATION_MS,
        lockedUntil,
      });

      clearLockoutTimers();

      countdownIntervalRef.current = window.setInterval(() => {
        const left = Math.max(0, lockoutUntilRef.current - Date.now());
        setRemainingMs(left);
        if (left <= 0 && countdownIntervalRef.current !== null) {
          window.clearInterval(countdownIntervalRef.current);
          countdownIntervalRef.current = null;
        }
      }, 100);

      unlockTimeoutRef.current = window.setTimeout(() => {
        clearLockoutTimers();
        lockoutUntilRef.current = 0;
        setActiveBuzz(null);
        setRemainingMs(0);
        broadcastToClients({ type: 'UNLOCKED', timestamp: Date.now() });
      }, LOCKOUT_DURATION_MS);
    },
    [broadcastToClients, clearLockoutTimers]
  );

  // Initialize and maintain PeerJS Host for the active roomCode
  useEffect(() => {
    let isDisposed = false;
    let reconnectTimer: number | null = null;

    setStatus('connecting');
    setStatusError(null);
    connectionsRef.current.clear();
    setConnectedCount(0);

    try {
      window.sessionStorage.setItem(ROOM_CODE_STORAGE_KEY, roomCode);
    } catch {
      // Ignore storage write errors
    }

    const peer = new Peer(roomCode, {
      debug: 0,
      config: {
        iceServers: [
          { urls: 'stun:stun.l.google.com:19302' },
          { urls: 'stun:stun1.l.google.com:19302' },
          { urls: 'stun:stun2.l.google.com:19302' },
          { urls: 'stun:global.stun.twilio.com:3478' },
        ],
      },
    });
    peerRef.current = peer;

    const syncConnectionCount = () => {
      let openCount = 0;
      connectionsRef.current.forEach((conn) => {
        if (conn.open) openCount += 1;
      });
      setConnectedCount(openCount);
    };

    peer.on('open', () => {
      if (isDisposed) return;
      retryCountRef.current = 0;
      setStatus('ready');
      setStatusError(null);
    });

    peer.on('connection', (conn) => {
      if (isDisposed) {
        conn.close();
        return;
      }

      const connKey = conn.connectionId || conn.peer;

      const handleOpen = () => {
        if (isDisposed) return;
        connectionsRef.current.set(connKey, conn);
        syncConnectionCount();
        // Send current lock state to newly joined buzzer device
        const now = Date.now();
        try {
          if (now < lockoutUntilRef.current) {
            conn.send({
              type: 'LOCKED',
              lockoutMs: lockoutUntilRef.current - now,
              lockedUntil: lockoutUntilRef.current,
            });
          } else {
            conn.send({ type: 'READY', roomCode, timestamp: now });
          }
        } catch {
          // Ignore send failure
        }
      };

      const handleClose = () => {
        connectionsRef.current.delete(connKey);
        if (!isDisposed) {
          syncConnectionCount();
        }
      };

      conn.on('open', handleOpen);
      conn.on('data', (rawData) => {
        if (isDisposed) return;
        // Ensure connection is tracked if data arrives right after open
        if (!connectionsRef.current.has(connKey)) {
          connectionsRef.current.set(connKey, conn);
          syncConnectionCount();
        }
        const payload = parseIncomingPayload(rawData);
        if (payload) {
          handleIncomingBuzz(payload);
        }
      });
      conn.on('close', handleClose);
      conn.on('error', handleClose);

      if (conn.open) {
        handleOpen();
      }
    });

    peer.on('disconnected', () => {
      if (isDisposed || peer.destroyed) return;
      setStatus('reconnecting');
      reconnectTimer = window.setTimeout(() => {
        if (!isDisposed && !peer.destroyed && peer.disconnected) {
          try {
            peer.reconnect();
          } catch {
            // Handled by peer error event
          }
        }
      }, 2000);
    });

    peer.on('error', (err) => {
      if (isDisposed) return;
      const errType = (err as { type?: string })?.type;

      if (errType === 'unavailable-id') {
        if (!isManualCodeRef.current && retryCountRef.current < 5) {
          retryCountRef.current += 1;
          setRoomCode(generateShortRoomCode());
          return;
        }
        setStatus('error');
        setStatusError('Kode ruang sedang dipakai perangkat lain. Coba kode lain.');
        return;
      }

      if (errType === 'network' || errType === 'server-error' || errType === 'socket-error') {
        setStatus('reconnecting');
        setStatusError('Menghubungkan ulang ke server bel...');
        reconnectTimer = window.setTimeout(() => {
          if (!isDisposed && !peer.destroyed && peer.disconnected) {
            try {
              peer.reconnect();
            } catch {
              // Ignore reconnect error
            }
          }
        }, 3000);
        return;
      }

      setStatus('error');
      setStatusError('Koneksi penerima bel terganggu.');
    });

    return () => {
      isDisposed = true;
      if (reconnectTimer !== null) {
        window.clearTimeout(reconnectTimer);
      }
      connectionsRef.current.forEach((conn) => {
        try {
          conn.close();
        } catch {
          // Ignore close errors
        }
      });
      connectionsRef.current.clear();
      try {
        peer.destroy();
      } catch {
        // Ignore destroy errors
      }
      if (peerRef.current === peer) {
        peerRef.current = null;
      }
    };
  }, [roomCode, handleIncomingBuzz]);

  // Clean up lockout timers on unmount
  useEffect(() => {
    return () => {
      clearLockoutTimers();
    };
  }, [clearLockoutTimers]);

  const changeRoomCode = useCallback((nextRawCode: string): boolean => {
    const cleaned = sanitizeRoomCode(nextRawCode);
    if (cleaned.length < 3) return false;
    isManualCodeRef.current = true;
    retryCountRef.current = 0;
    setRoomCode(cleaned);
    return true;
  }, []);

  const regenerateRoomCode = useCallback(() => {
    isManualCodeRef.current = false;
    retryCountRef.current = 0;
    setRoomCode(generateShortRoomCode());
  }, []);

  return {
    roomCode,
    status,
    statusError,
    connectedCount,
    activeBuzz,
    remainingMs,
    lockoutDurationMs: LOCKOUT_DURATION_MS,
    resetBuzzer,
    changeRoomCode,
    regenerateRoomCode,
  };
}
