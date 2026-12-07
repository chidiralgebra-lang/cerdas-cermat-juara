import { GameData } from '../types/game';
import {
  DEFAULT_INSTITUTION_NAME,
  DEFAULT_ROUND1_DURATION_SECONDS,
  DEFAULT_ROUND3_ANSWER_DURATION_SECONDS,
  DEFAULT_ROUND3_DURATION_SECONDS,
  GAME_DATA_VERSION,
} from '../data/defaultData';

const API_ENDPOINT = '/api/game-config';

export function sanitizeLoadedGameData(raw: unknown): GameData | null {
  if (!raw || typeof raw !== 'object') return null;
  const parsed = raw as Partial<GameData>;
  if (
    !Array.isArray(parsed.teams) ||
    parsed.teams.length < 4 ||
    !Array.isArray(parsed.round1) ||
    !Array.isArray(parsed.round2) ||
    !Array.isArray(parsed.round3)
  ) {
    return null;
  }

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
    version: GAME_DATA_VERSION,
    teacherPin:
      typeof parsed.teacherPin === 'string' && parsed.teacherPin.trim().length >= 4
        ? parsed.teacherPin.trim()
        : '1234',
    institutionName:
      typeof parsed.institutionName === 'string'
        ? parsed.institutionName
        : DEFAULT_INSTITUTION_NAME,
    teamCount: parsed.teamCount === 2 || parsed.teamCount === 4 ? parsed.teamCount : 3,
    teams: parsed.teams,
    round1DurationSeconds: duration,
    round1RemainingSeconds: remaining,
    round1TimerStatus: hydratedStatus,
    round3DurationSeconds: r3Duration,
    round3AnswerDurationSeconds: r3AnswerDuration,
    round1: parsed.round1,
    round2: parsed.round2,
    round3: parsed.round3.map((q) => ({
      ...q,
      attemptedTeamIds: Array.isArray(q.attemptedTeamIds) ? q.attemptedTeamIds : [],
    })),
  };
}

export function stripScoresForFreshShare(data: GameData): GameData {
  return {
    ...data,
    teams: data.teams.map((t) => ({
      ...t,
      scores: { round1: 0, round2: 0, round3: 0 },
    })),
    round1RemainingSeconds: data.round1DurationSeconds,
    round1TimerStatus: 'idle',
    round1: data.round1.map((q) => ({ ...q, solvedByTeamId: null, locked: false })),
    round2: data.round2.map((q) => ({
      ...q,
      status: 'unanswered',
      eliminatedOptions: [],
      attemptedStealTeamIds: [],
      solvedByTeamId: null,
      revealedAnswer: false,
    })),
    round3: data.round3.map((q) => ({
      ...q,
      status: 'open',
      solvedByTeamId: null,
      revealedAnswer: false,
      wrongAttemptsCount: 0,
      attemptedTeamIds: [],
    })),
  };
}

// --- 1. NETLIFY CLOUD SYNC (NETLIFY BLOBS) ---

export interface CloudFetchResult {
  available: boolean;
  exists: boolean;
  data: GameData | null;
  updatedAt: string | null;
}

export async function fetchNetlifyCloudConfig(): Promise<CloudFetchResult> {
  try {
    const res = await fetch(API_ENDPOINT, {
      method: 'GET',
      headers: { Accept: 'application/json' },
      cache: 'no-store',
    });

    if (!res.ok) {
      return { available: false, exists: false, data: null, updatedAt: null };
    }

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return { available: false, exists: false, data: null, updatedAt: null };
    }

    const json = (await res.json()) as {
      exists?: boolean;
      data?: unknown;
      updatedAt?: string | null;
    };

    const sanitized = json.exists && json.data ? sanitizeLoadedGameData(json.data) : null;
    return {
      available: true,
      exists: Boolean(sanitized),
      data: sanitized,
      updatedAt: json.updatedAt || null,
    };
  } catch {
    return { available: false, exists: false, data: null, updatedAt: null };
  }
}

export interface CloudSaveResult {
  ok: boolean;
  updatedAt?: string;
  error?: string;
}

export async function saveNetlifyCloudConfig(
  data: GameData,
  authPin: string
): Promise<CloudSaveResult> {
  try {
    const res = await fetch(API_ENDPOINT, {
      method: 'PUT',
      headers: {
        'Content-Type': 'application/json',
        'x-teacher-pin': authPin,
      },
      body: JSON.stringify({ data }),
    });

    const contentType = res.headers.get('content-type') || '';
    if (!contentType.includes('application/json')) {
      return {
        ok: false,
        error:
          'Server Netlify Functions belum aktif di lingkungan ini. Gunakan fitur "Salin Link Bagikan" atau deploy proyek via Git/CLI ke Netlify.',
      };
    }

    const json = (await res.json()) as { ok?: boolean; updatedAt?: string; error?: string };
    if (!res.ok || !json.ok) {
      return {
        ok: false,
        error: json.error || 'Gagal menyimpan pengaturan ke server Netlify.',
      };
    }
    return { ok: true, updatedAt: json.updatedAt };
  } catch {
    return {
      ok: false,
      error:
        'Tidak dapat terhubung ke Netlify Functions. Gunakan "Salin Link Bagikan" untuk berbagi secara statis.',
    };
  }
}

// --- 2. COMPRESSED SHAREABLE LINK (#cfg=...) FOR STATIC & NETLIFY DROP HOSTING ---

function uint8ToBase64Url(bytes: Uint8Array): string {
  let binary = '';
  const chunkSize = 0x8000;
  for (let i = 0; i < bytes.length; i += chunkSize) {
    binary += String.fromCharCode(...bytes.subarray(i, i + chunkSize));
  }
  return btoa(binary).replace(/\+/g, '-').replace(/\//g, '_').replace(/=+$/, '');
}

function base64UrlToUint8(base64Url: string): Uint8Array {
  let base64 = base64Url.replace(/-/g, '+').replace(/_/g, '/');
  while (base64.length % 4 !== 0) {
    base64 += '=';
  }
  const binary = atob(base64);
  const bytes = new Uint8Array(binary.length);
  for (let i = 0; i < binary.length; i++) {
    bytes[i] = binary.charCodeAt(i);
  }
  return bytes;
}

async function compressString(input: string): Promise<{ prefix: 'z' | 'p'; encoded: string }> {
  const utf8Bytes = new TextEncoder().encode(input);
  if (typeof CompressionStream !== 'undefined') {
    try {
      const stream = new Blob([utf8Bytes])
        .stream()
        .pipeThrough(new CompressionStream('deflate-raw'));
      const compressedBuf = await new Response(stream).arrayBuffer();
      return {
        prefix: 'z',
        encoded: uint8ToBase64Url(new Uint8Array(compressedBuf)),
      };
    } catch {
      // Fallback to uncompressed Base64URL
    }
  }
  return { prefix: 'p', encoded: uint8ToBase64Url(utf8Bytes) };
}

async function decompressString(prefix: string, encoded: string): Promise<string | null> {
  try {
    const bytes = base64UrlToUint8(encoded);
    if (prefix === 'z' && typeof DecompressionStream !== 'undefined') {
      const copy = new Uint8Array(bytes.length);
      copy.set(bytes);
      const stream = new Blob([copy])
        .stream()
        .pipeThrough(new DecompressionStream('deflate-raw'));
      return await new Response(stream).text();
    }
    return new TextDecoder().decode(bytes);
  } catch {
    return null;
  }
}

export async function buildShareableUrl(
  data: GameData,
  includeScores: boolean
): Promise<string> {
  const payload = includeScores ? data : stripScoresForFreshShare(data);
  const json = JSON.stringify(payload);
  const { prefix, encoded } = await compressString(json);
  const baseUrl = `${window.location.origin}${window.location.pathname}`;
  return `${baseUrl}#cfg=${prefix}:${encoded}`;
}

export async function extractConfigFromUrlHash(): Promise<GameData | null> {
  if (typeof window === 'undefined') return null;
  const hash = window.location.hash || '';
  if (!hash.startsWith('#cfg=')) return null;

  const rawToken = hash.slice(5);
  const colonIdx = rawToken.indexOf(':');
  if (colonIdx === -1) return null;

  const prefix = rawToken.slice(0, colonIdx);
  const encoded = rawToken.slice(colonIdx + 1);
  if (!encoded) return null;

  const jsonText = await decompressString(prefix, encoded);
  if (!jsonText) return null;

  try {
    const parsed = JSON.parse(jsonText);
    return sanitizeLoadedGameData(parsed);
  } catch {
    return null;
  }
}

// --- 3. JSON BACKUP EXPORT / IMPORT ---

export function downloadConfigJson(data: GameData): void {
  const blob = new Blob([JSON.stringify(data, null, 2)], {
    type: 'application/json;charset=utf-8;',
  });
  const url = URL.createObjectURL(blob);
  const link = document.createElement('a');
  link.href = url;
  link.download = 'konfigurasi_cerdas_cermat.json';
  document.body.appendChild(link);
  link.click();
  document.body.removeChild(link);
  URL.revokeObjectURL(url);
}
