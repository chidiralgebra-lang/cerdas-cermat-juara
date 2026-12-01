import { getStore } from '@netlify/blobs';

const STORE_NAME = 'cerdas-cermat-matematika';
const CONFIG_KEY = 'active-game-config';
const MAX_PAYLOAD_BYTES = 1_500_000;

interface StoredPayload {
  updatedAt: string;
  data: {
    teacherPin?: string;
    teams?: unknown[];
    round1?: unknown[];
    round2?: unknown[];
    round3?: unknown[];
    [key: string]: unknown;
  };
}

function jsonResponse(body: unknown, status = 200): Response {
  return new Response(JSON.stringify(body), {
    status,
    headers: {
      'Content-Type': 'application/json; charset=utf-8',
      'Cache-Control': 'no-store, no-cache, must-revalidate',
    },
  });
}

export default async function handler(req: Request): Promise<Response> {
  if (req.method === 'OPTIONS') {
    return new Response(null, { status: 204 });
  }

  let store;
  try {
    store = getStore(STORE_NAME);
  } catch (err) {
    return jsonResponse(
      {
        error: 'Netlify Blobs tidak tersedia pada lingkungan ini.',
        detail: err instanceof Error ? err.message : 'Unknown error',
      },
      503
    );
  }

  if (req.method === 'GET') {
    try {
      const existing = (await store.get(CONFIG_KEY, { type: 'json' })) as StoredPayload | null;
      if (!existing || !existing.data) {
        return jsonResponse({ exists: false, data: null, updatedAt: null }, 200);
      }
      return jsonResponse(
        {
          exists: true,
          data: existing.data,
          updatedAt: existing.updatedAt || null,
        },
        200
      );
    } catch {
      return jsonResponse({ error: 'Gagal memuat konfigurasi dari Netlify Blobs.' }, 500);
    }
  }

  if (req.method === 'PUT' || req.method === 'POST') {
    try {
      const rawText = await req.text();
      if (!rawText || rawText.length > MAX_PAYLOAD_BYTES) {
        return jsonResponse({ error: 'Ukuran data konfigurasi tidak valid atau terlalu besar.' }, 400);
      }

      const parsed = JSON.parse(rawText) as { data?: StoredPayload['data'] };
      const payloadData = parsed?.data;

      if (
        !payloadData ||
        typeof payloadData !== 'object' ||
        !Array.isArray(payloadData.teams) ||
        !Array.isArray(payloadData.round1) ||
        !Array.isArray(payloadData.round2) ||
        !Array.isArray(payloadData.round3)
      ) {
        return jsonResponse({ error: 'Struktur data permainan tidak valid.' }, 400);
      }

      // Verify Teacher PIN against existing stored PIN (default 1234 if first publish)
      const providedPin = (req.headers.get('x-teacher-pin') || '').trim();
      const existing = (await store.get(CONFIG_KEY, { type: 'json' })) as StoredPayload | null;
      const expectedPin =
        existing?.data?.teacherPin && typeof existing.data.teacherPin === 'string'
          ? existing.data.teacherPin
          : '1234';

      if (providedPin !== expectedPin) {
        return jsonResponse(
          { error: 'PIN Guru tidak cocok dengan PIN yang tersimpan di server Netlify.' },
          403
        );
      }

      const updatedAt = new Date().toISOString();
      const toSave: StoredPayload = {
        updatedAt,
        data: payloadData,
      };

      await store.setJSON(CONFIG_KEY, toSave);
      return jsonResponse({ ok: true, updatedAt }, 200);
    } catch {
      return jsonResponse({ error: 'Gagal menyimpan konfigurasi ke Netlify Blobs.' }, 500);
    }
  }

  return jsonResponse({ error: 'Method tidak diizinkan.' }, 405);
}

export const config = {
  path: '/api/game-config',
};
