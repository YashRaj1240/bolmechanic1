import { NextResponse } from 'next/server';

const WISPR_ENDPOINT = 'https://platform-api.wisprflow.ai/api/v1/dash/api';

export async function GET() {
  const hasWisprKey = Boolean(process.env.WISPR_API_KEY && process.env.WISPR_API_KEY.trim());
  const hasGeminiKey = Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim());
  return NextResponse.json({
    wisprConfigured: hasWisprKey,
    geminiConfigured: hasGeminiKey,
    cloudSttConfigured: hasWisprKey || hasGeminiKey,
    sttEngine: hasWisprKey ? 'wispr-flow' : hasGeminiKey ? 'gemini-stt' : 'browser-web-speech',
    fallbackEngine: 'browser-web-speech',
  });
}

export async function POST(request) {
  try {
    const body = await request.json();
    const wisprKey = (body?.apiKey || process.env.WISPR_API_KEY || '').trim();
    const geminiKey = (process.env.GEMINI_API_KEY || '').trim();

    if (!body?.audio) {
      return NextResponse.json(
        { error: 'missing_audio', message: 'No audio payload received.' },
        { status: 400 }
      );
    }

    // 1. If Wispr Key is configured or provided, route to Wispr Flow API
    if (wisprKey) {
      try {
        const wisprResponse = await fetch(WISPR_ENDPOINT, {
          method: 'POST',
          headers: {
            'Content-Type': 'application/json',
            Authorization: `Bearer ${wisprKey}`,
          },
          body: JSON.stringify({
            audio: body.audio,
            language: ['hi', 'en'],
            context: {
              app: { type: 'ai' },
              dictionary_context: Array.isArray(body.dictionaryContext) ? body.dictionaryContext : [],
              textbox_contents: {
                before_text: '',
                selected_text: '',
                after_text: '',
              },
            },
          }),
        });

        if (wisprResponse.ok) {
          const result = await wisprResponse.json();
          return NextResponse.json({
            text: result.text || result.transcript || '',
            engine: 'wispr-flow',
          });
        }
      } catch (err) {
        // Fall through to Gemini if Wispr fails
        console.warn('Wispr Flow request failed, attempting Gemini STT fallback:', err.message);
      }
    }

    // 2. If Gemini Key is configured, use Gemini Multimodal Audio STT (high precision Hindi/Hinglish/English)
    if (geminiKey) {
      const models = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview'];
      for (const model of models) {
        try {
          const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(geminiKey)}`;
          const geminiRes = await fetch(url, {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            signal: AbortSignal.timeout(8000),
            body: JSON.stringify({
              contents: [
                {
                  role: 'user',
                  parts: [
                    {
                      inlineData: {
                        mimeType: 'audio/wav',
                        data: body.audio,
                      },
                    },
                    {
                      text: 'You are an accurate Speech-to-Text transcription engine for Indian automotive garage mechanics. Transcribe the audio verbatim in Latin script (natural Hinglish or English). Keep car models, OBD codes, multimeter numbers, and parts accurate. Do not add conversational replies, timestamps, or formatting. Output only the plain transcribed text.',
                    },
                  ],
                },
              ],
              generationConfig: {
                temperature: 0.1,
                maxOutputTokens: 120,
              },
            }),
          });

          if (geminiRes.ok) {
            const data = await geminiRes.json();
            const text = data?.candidates?.[0]?.content?.parts?.[0]?.text?.trim() || '';
            return NextResponse.json({
              text,
              engine: 'gemini-stt',
            });
          }
        } catch {
          // try next model
        }
      }
    }

    return NextResponse.json(
      {
        error: 'no_stt_provider',
        message: 'No cloud STT provider configured. Set WISPR_API_KEY or GEMINI_API_KEY in .env.local.',
      },
      { status: 500 }
    );
  } catch (err) {
    return NextResponse.json(
      { error: 'server_error', message: err?.message || 'Unexpected error calling Speech-to-Text API.' },
      { status: 500 }
    );
  }
}
