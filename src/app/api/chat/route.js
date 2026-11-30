import { NextResponse } from 'next/server';
import { BOLMECHANIC_SYSTEM_PROMPT } from '../../../lib/systemPrompt';
import { getProactiveCheckIn } from '../../../lib/diagnosticEngine';

function getConfiguredServerProviders() {
  return {
    groq: Boolean(process.env.GROQ_API_KEY && process.env.GROQ_API_KEY.trim()),
    openai: Boolean(process.env.OPENAI_API_KEY && process.env.OPENAI_API_KEY.trim()),
    gemini: Boolean(process.env.GEMINI_API_KEY && process.env.GEMINI_API_KEY.trim()),
    ollama: Boolean(process.env.OLLAMA_BASE_URL && process.env.OLLAMA_BASE_URL.trim()),
  };
}

export async function GET() {
  const providers = getConfiguredServerProviders();
  const hasAny = providers.groq || providers.openai || providers.gemini || providers.ollama;
  return NextResponse.json({
    llmConfigured: hasAny,
    providers,
    defaultFallback: 'local-rule-engine',
  });
}

function buildContextMessage(context) {
  return [
    'CURRENT WORKSHOP SESSION STATE:',
    JSON.stringify({
      activeVehicle: context?.vehicle || null,
      activeDiagnostic: context?.diagnostic
        ? {
            code: context.diagnostic.code,
            title: context.diagnostic.title,
            currentStepIndex: context.currentStep || 0,
            currentStepDetail: context.diagnostic.steps?.[context.currentStep || 0] || null,
            rootCauses: context.diagnostic.rootCauses || [],
          }
        : null,
      activeJobCard: context?.jobCard || null,
      goalStage: context?.goalStage || 'understand',
      languagePreference: context?.languageMode || 'auto',
      detectedInputLanguage: context?.detectedInputLanguage || 'auto',
    }),
  ].join('\n');
}

function extractJsonObject(raw) {
  const trimmed = String(raw || '').trim();
  const fenced = trimmed.match(/```(?:json)?\s*([\s\S]*?)```/i);
  const candidate = fenced ? fenced[1].trim() : trimmed;
  try {
    return JSON.parse(candidate);
  } catch {
    const start = candidate.indexOf('{');
    const end = candidate.lastIndexOf('}');
    if (start !== -1 && end > start) {
      return JSON.parse(candidate.slice(start, end + 1));
    }
    throw new Error('LLM returned non-JSON response');
  }
}

async function callOpenAICompatible({ url, apiKey, model, messages }) {
  const headers = { 'Content-Type': 'application/json' };
  if (apiKey) headers.Authorization = `Bearer ${apiKey}`;

  const res = await fetch(url, {
    method: 'POST',
    headers,
    body: JSON.stringify({
      model,
      temperature: 0.25,
      response_format: { type: 'json_object' },
      messages,
    }),
  });

  if (!res.ok) {
    const errText = await res.text();
    throw new Error(`Provider error (${res.status}): ${errText.slice(0, 180)}`);
  }

  const json = await res.json();
  const content = json?.choices?.[0]?.message?.content;
  return extractJsonObject(content);
}

async function callGemini({ apiKey, systemPrompt, history, userMessage, contextMsg }) {
  const contents = [
    ...history.slice(-8).map((m) => ({
      role: m.sender === 'user' ? 'user' : 'model',
      parts: [{ text: m.text }],
    })),
    {
      role: 'user',
      parts: [{ text: `${contextMsg}\n\nUSER SPOKEN INPUT: ${userMessage}` }],
    },
  ];

  // Try ultra-fast modern Gemini Flash models in priority order
  const models = ['gemini-3.5-flash-lite', 'gemini-3-flash-preview'];
  let lastErr = null;

  for (const model of models) {
    const url = `https://generativelanguage.googleapis.com/v1beta/models/${model}:generateContent?key=${encodeURIComponent(apiKey)}`;
    try {
      const res = await fetch(url, {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        signal: AbortSignal.timeout(7000),
        body: JSON.stringify({
          systemInstruction: { parts: [{ text: systemPrompt }] },
          contents,
          generationConfig: {
            temperature: 0.1,
            responseMimeType: 'application/json',
            maxOutputTokens: 320,
          },
        }),
      });

      if (!res.ok) {
        const errText = await res.text();
        lastErr = new Error(`Gemini (${model}) error (${res.status}): ${errText.slice(0, 180)}`);
        continue;
      }

      const json = await res.json();
      const text = json?.candidates?.[0]?.content?.parts?.[0]?.text;
      return extractJsonObject(text);
    } catch (err) {
      lastErr = err;
    }
  }

  throw lastErr || new Error('All Gemini model endpoints failed');
}

export async function POST(request) {
  try {
    const body = await request.json();
    const provider = body?.provider || 'auto';
    const userMessage = String(body?.message || '').trim();
    const history = Array.isArray(body?.history) ? body.history : [];
    const customPrompt =
      typeof body?.systemPrompt === 'string' && body.systemPrompt.trim()
        ? body.systemPrompt.trim()
        : BOLMECHANIC_SYSTEM_PROMPT;

    if (!userMessage && body?.mode !== 'proactive_checkin') {
      return NextResponse.json({ error: 'missing_message', message: 'Empty user input.' }, { status: 400 });
    }

    const effectiveUserMsg =
      userMessage || '[Mechanic is performing a physical inspection under the hood. Check in politely.]';

    const keys = {
      groq: (body?.apiKey && provider === 'groq' ? body.apiKey : process.env.GROQ_API_KEY || '').trim(),
      openai: (body?.apiKey && provider === 'openai' ? body.apiKey : process.env.OPENAI_API_KEY || '').trim(),
      gemini: (body?.apiKey && provider === 'gemini' ? body.apiKey : process.env.GEMINI_API_KEY || '').trim(),
    };

    const ollamaBase = (process.env.OLLAMA_BASE_URL || 'http://127.0.0.1:11434').replace(/\/$/, '');

    let chosen = provider;
    if (provider === 'auto') {
      if (keys.groq) chosen = 'groq';
      else if (keys.openai) chosen = 'openai';
      else if (keys.gemini) chosen = 'gemini';
      else chosen = 'none';
    } else if (body?.apiKey && !keys[provider] && provider !== 'ollama') {
      keys[provider] = body.apiKey.trim();
    }

    // Zero-key fallback for proactive check-in nudges
    if (body?.mode === 'proactive_checkin' && (!keys[chosen] || chosen === 'none' || chosen === 'local')) {
      const fallbackReply = getProactiveCheckIn(
        body?.diagnostic,
        body?.currentStep || 0,
        body?.vehicle,
        body?.languageMode || 'en',
        body?.checkInCount || 1
      );
      return NextResponse.json({
        provider: 'local-rules',
        result: {
          reply_lang: body?.languageMode || 'en',
          spoken_reply: fallbackReply,
          display_reply: fallbackReply,
          goal_stage: 'diagnose',
        },
      });
    }

    const contextMsg = buildContextMessage(body?.context);
    const systemContent =
      body?.mode === 'proactive_checkin'
        ? `${customPrompt}\n\nSPECIAL TASK: PROACTIVE PATIENT WORKSHOP CHECK-IN.\nThe mechanic has been working silently on this physical inspection step for 1-2 minutes. Generate an encouraging, natural, conversational 1-sentence check-in (10-15 words max) in the appropriate language (reply_lang) asking if they found the part or got a reading. Respectful ustaad tone. Return standard JSON schema.\n\n${contextMsg}`
        : `${customPrompt}\n\n${contextMsg}`;

    const messages = [
      { role: 'system', content: systemContent },
      ...history.slice(-8).map((m) => ({
        role: m.sender === 'user' ? 'user' : 'assistant',
        content: m.text,
      })),
      { role: 'user', content: effectiveUserMsg },
    ];

    if (chosen === 'ollama') {
      const parsed = await callOpenAICompatible({
        url: `${ollamaBase}/v1/chat/completions`,
        apiKey: null,
        model: body?.model || process.env.OLLAMA_MODEL || 'llama3.1',
        messages,
      });
      return NextResponse.json({ provider: 'ollama', result: parsed });
    }

    const activeKey = keys[chosen];
    if (!activeKey || chosen === 'none') {
      return NextResponse.json(
        {
          error: 'key_not_set',
          message:
            'LLM API key not set. Add GROQ_API_KEY, OPENAI_API_KEY, or GEMINI_API_KEY (or select Ollama / paste a key in Settings).',
        },
        { status: 400 }
      );
    }

    let parsed;
    if (chosen === 'groq') {
      parsed = await callOpenAICompatible({
        url: 'https://api.groq.com/openai/v1/chat/completions',
        apiKey: activeKey,
        model: body?.model || 'llama-3.3-70b-versatile',
        messages,
      });
    } else if (chosen === 'openai') {
      parsed = await callOpenAICompatible({
        url: 'https://api.openai.com/v1/chat/completions',
        apiKey: activeKey,
        model: body?.model || 'gpt-4o-mini',
        messages,
      });
    } else if (chosen === 'gemini') {
      parsed = await callGemini({
        apiKey: activeKey,
        systemPrompt: customPrompt,
        history,
        userMessage,
        contextMsg,
      });
    } else {
      return NextResponse.json({ error: 'invalid_provider', message: 'Unsupported LLM provider.' }, { status: 400 });
    }

    return NextResponse.json({ provider: chosen, result: parsed });
  } catch (err) {
    return NextResponse.json(
      { error: 'llm_error', message: err?.message || 'LLM generation failed.' },
      { status: 500 }
    );
  }
}
