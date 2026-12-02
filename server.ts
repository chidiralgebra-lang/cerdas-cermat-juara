import 'dotenv/config';
import express from 'express';
import http from 'node:http';
import path from 'node:path';
import { fileURLToPath } from 'node:url';
import { GoogleGenAI } from '@google/genai';

const __filename = fileURLToPath(import.meta.url);
const __dirname = path.dirname(__filename);

type VoiceCue = 'correct' | 'wrong';

const CUE_PROMPTS: Record<VoiceCue, { text: string; style: string }> = {
  correct: {
    text: 'Jawaban benar!',
    style:
      'Pembawa acara kuis televisi Indonesia yang antusias, ramah, ceria, dan jelas, dengan logat serta pelafalan Bahasa Indonesia asli yang fasih tanpa aksen bahasa Inggris.',
  },
  wrong: {
    text: 'Jawaban salah!',
    style:
      'Pembawa acara kuis televisi Indonesia yang tegas, berwibawa, dan jelas, dengan logat serta pelafalan Bahasa Indonesia asli yang fasih tanpa aksen bahasa Inggris.',
  },
};

const ttsCache = new Map<VoiceCue, Buffer>();
const ttsInFlight = new Map<VoiceCue, Promise<Buffer>>();

function createGeminiClient(): GoogleGenAI | null {
  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) return null;
  return new GoogleGenAI({
    apiKey,
    httpOptions: {
      headers: {
        'User-Agent': 'aistudio-build',
      },
    },
  });
}

async function generateIndonesianVoiceWav(cue: VoiceCue): Promise<Buffer> {
  const cached = ttsCache.get(cue);
  if (cached) return cached;

  const existing = ttsInFlight.get(cue);
  if (existing) return existing;

  const task = (async () => {
    const ai = createGeminiClient();
    if (!ai) {
      throw new Error('GEMINI_API_KEY is not configured');
    }

    const prompt = CUE_PROMPTS[cue];
    const response = await ai.models.generateContent({
      model: 'gemini-3.8-flash-lite-tts',
      contents: [
        {
          role: 'user',
          parts: [
            {
              text: prompt.text,
              speechMetadata: {
                style: prompt.style,
              },
            },
          ],
        },
      ],
      config: {
        responseModalities: ['AUDIO'],
        speechConfig: {
          voiceConfig: {
            prebuiltVoiceConfig: { voiceName: 'Kore' },
          },
        },
      },
    });

    const base64Audio =
      response.candidates?.[0]?.content?.parts?.[0]?.inlineData?.data;
    if (!base64Audio) {
      throw new Error('Empty audio response from Gemini TTS');
    }

    // Unary Gemini 3.8 TTS returns a complete 24kHz mono 16-bit WAV file
    const wavBuffer = Buffer.from(base64Audio, 'base64');
    ttsCache.set(cue, wavBuffer);
    return wavBuffer;
  })();

  ttsInFlight.set(cue, task);
  try {
    return await task;
  } finally {
    ttsInFlight.delete(cue);
  }
}

async function startServer() {
  const app = express();
  const httpServer = http.createServer(app);
  const PORT = Number(process.env.PORT) || 3000;

  // Native Indonesian accent TTS endpoint for "Jawaban Benar" & "Jawaban Salah"
  app.get('/api/tts', async (req, res) => {
    const cueParam = String(req.query.cue || '').toLowerCase();
    if (cueParam !== 'correct' && cueParam !== 'wrong') {
      res.status(400).json({ error: 'Invalid cue parameter. Use correct or wrong.' });
      return;
    }

    try {
      const wavBuffer = await generateIndonesianVoiceWav(cueParam);
      res.setHeader('Content-Type', 'audio/wav');
      res.setHeader('Content-Length', String(wavBuffer.length));
      res.setHeader('Cache-Control', 'public, max-age=604800');
      res.status(200).send(wavBuffer);
    } catch (err) {
      const message = err instanceof Error ? err.message : 'TTS generation failed';
      res.status(503).json({ error: message });
    }
  });

  if (process.env.NODE_ENV !== 'production') {
    const { createServer: createViteServer } = await import('vite');
    const vite = await createViteServer({
      server: {
        middlewareMode: { server: httpServer },
        ws: { server: httpServer },
        hmr: process.env.DISABLE_HMR === 'true' ? false : { server: httpServer },
      },
      appType: 'spa',
    });
    app.use(vite.middlewares);
  } else {
    const distDir = path.resolve(__dirname, 'dist');
    app.use(express.static(distDir));
    app.get('*', (_req, res) => {
      res.sendFile(path.join(distDir, 'index.html'));
    });
  }

  httpServer.listen(PORT, '0.0.0.0', () => {
    console.log(`Server running on http://0.0.0.0:${PORT}`);
  });
}

startServer();
