import { NextResponse } from 'next/server';
import { MsEdgeTTS, OUTPUT_FORMAT } from 'msedge-tts';

// In-memory LRU cache to serve repeated phrases, bill confirmations, and greetings in <1ms
const ttsCache = new Map();
const MAX_CACHE_ITEMS = 150;

export async function POST(request) {
  try {
    const body = await request.json();
    const rawText = String(body?.text || '').trim();
    const lang = String(body?.lang || 'hi').toLowerCase();

    // Strip any residual markdown or symbols for speech
    const text = rawText.replace(/[*#_~`\[\]]/g, ' ').replace(/\s+/g, ' ').trim();

    if (!text) {
      return NextResponse.json({ error: 'empty_text' }, { status: 400 });
    }

    // Select the best realistic Indian Neural Voice:
    // hi-IN-SwaraNeural: Highly realistic, expressive, warm Indian Hindi voice (sounds human, not robotic)
    // en-IN-NeerjaNeural: Realistic, clean, professional Indian English voice
    const isHindi =
      lang.startsWith('hi') ||
      /[\u0900-\u097F]/.test(text) ||
      /\b(hai|hain|karo|batao|dekho|pehle|gaadi|shukriya|rupaye|ustaad|chahiye|mein|kaunsi|kaise|theek)\b/i.test(text);

    const voice = isHindi ? 'hi-IN-SwaraNeural' : 'en-IN-NeerjaNeural';
    const cacheKey = `${voice}:${text}`;

    if (ttsCache.has(cacheKey)) {
      const cachedBuffer = ttsCache.get(cacheKey);
      return new Response(cachedBuffer, {
        status: 200,
        headers: {
          'Content-Type': 'audio/mpeg',
          'Content-Length': String(cachedBuffer.length),
          'Cache-Control': 'public, max-age=3600',
          'X-TTS-Cache': 'HIT',
        },
      });
    }

    const tts = new MsEdgeTTS();
    await tts.setMetadata(voice, OUTPUT_FORMAT.AUDIO_24KHZ_48KBITRATE_MONO_MP3);

    const { audioStream } = tts.toStream(text);

    const chunks = [];
    for await (const chunk of audioStream) {
      chunks.push(chunk);
    }
    const buffer = Buffer.concat(chunks);

    if (buffer.length > 0) {
      if (ttsCache.size >= MAX_CACHE_ITEMS) {
        const oldestKey = ttsCache.keys().next().value;
        ttsCache.delete(oldestKey);
      }
      ttsCache.set(cacheKey, buffer);
    }

    return new Response(buffer, {
      status: 200,
      headers: {
        'Content-Type': 'audio/mpeg',
        'Content-Length': String(buffer.length),
        'Cache-Control': 'public, max-age=3600',
        'X-TTS-Cache': 'MISS',
      },
    });
  } catch (err) {
    console.error('Neural TTS generation error:', err);
    return NextResponse.json(
      { error: 'tts_failed', message: err?.message || 'Neural TTS generation error' },
      { status: 500 }
    );
  }
}
