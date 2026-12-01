import { GoogleGenAI } from '@google/genai';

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

const ttsCache = new Map<VoiceCue, Uint8Array>();

export default async (req: Request): Promise<Response> => {
  const url = new URL(req.url);
  const cueParam = (url.searchParams.get('cue') || '').toLowerCase();

  if (cueParam !== 'correct' && cueParam !== 'wrong') {
    return new Response(
      JSON.stringify({ error: 'Invalid cue parameter. Use correct or wrong.' }),
      { status: 400, headers: { 'Content-Type': 'application/json' } }
    );
  }

  const cached = ttsCache.get(cueParam);
  if (cached) {
    return new Response(new Uint8Array(cached), {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Cache-Control': 'public, max-age=604800',
      },
    });
  }

  const apiKey = process.env.GEMINI_API_KEY;
  if (!apiKey) {
    return new Response(
      JSON.stringify({ error: 'GEMINI_API_KEY is not configured' }),
      { status: 503, headers: { 'Content-Type': 'application/json' } }
    );
  }

  try {
    const ai = new GoogleGenAI({
      apiKey,
      httpOptions: {
        headers: {
          'User-Agent': 'aistudio-build',
        },
      },
    });

    const prompt = CUE_PROMPTS[cueParam];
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
      return new Response(
        JSON.stringify({ error: 'Empty audio response from Gemini TTS' }),
        { status: 502, headers: { 'Content-Type': 'application/json' } }
      );
    }

    const wavBytes = Uint8Array.from(Buffer.from(base64Audio, 'base64'));
    ttsCache.set(cueParam, wavBytes);

    return new Response(new Uint8Array(wavBytes), {
      status: 200,
      headers: {
        'Content-Type': 'audio/wav',
        'Cache-Control': 'public, max-age=604800',
      },
    });
  } catch (err) {
    const message = err instanceof Error ? err.message : 'TTS generation failed';
    return new Response(JSON.stringify({ error: message }), {
      status: 503,
      headers: { 'Content-Type': 'application/json' },
    });
  }
};
