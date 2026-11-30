'use client';

import { useState, useEffect } from 'react';
import {
  X,
  Settings,
  Globe,
  Zap,
  KeyRound,
  ShieldCheck,
  Radio,
  Brain,
  Terminal,
  RotateCcw,
  Copy,
  Check,
  Clock,
} from 'lucide-react';
import { BOLMECHANIC_SYSTEM_PROMPT } from '../lib/systemPrompt';

export default function SettingsModal({
  isOpen,
  initialTab = 'engines',
  onClose,
  voiceEngine,
  onChangeEngine,
  wisprKey,
  onSaveWisprKey,
  serverWisprConfigured,
  llmMode,
  onChangeLlmMode,
  llmKey,
  onSaveLlmKey,
  serverLlmProviders,
  systemPrompt,
  onSaveSystemPrompt,
  garageName,
  onSaveGarageName,
  merchantUpi,
  onSaveMerchantUpi,
  speechLang,
  onChangeSpeechLang,
  autoListen,
  onToggleAutoListen,
  proactiveCheckIns = true,
  onToggleProactiveCheckIns,
  checkInDelay = 60,
  onChangeCheckInDelay,
  isWakeLockActive = false,
}) {
  const [tab, setTab] = useState(initialTab);
  const [wisprInput, setWisprInput] = useState(wisprKey || '');
  const [llmKeyInput, setLlmKeyInput] = useState(llmKey || '');
  const [promptInput, setPromptInput] = useState(systemPrompt || BOLMECHANIC_SYSTEM_PROMPT);
  const [upiInput, setUpiInput] = useState(merchantUpi || 'bolmechanic@upi');
  const [nameInput, setNameInput] = useState(garageName || 'Sharma Auto Works');
  const [copiedPrompt, setCopiedPrompt] = useState(false);

  useEffect(() => {
    if (isOpen) {
      setTab(initialTab);
      setWisprInput(wisprKey || '');
      setLlmKeyInput(llmKey || '');
      setPromptInput(systemPrompt || BOLMECHANIC_SYSTEM_PROMPT);
      setUpiInput(merchantUpi || 'bolmechanic@upi');
      setNameInput(garageName || 'Sharma Auto Works');
    }
  }, [isOpen, initialTab, wisprKey, llmKey, systemPrompt, merchantUpi, garageName]);

  if (!isOpen) return null;

  const hasAnyWisprKey = Boolean(serverWisprConfigured || (wisprInput && wisprInput.trim()));
  const hasServerLlm = Boolean(
    serverLlmProviders?.groq || serverLlmProviders?.openai || serverLlmProviders?.gemini
  );
  const hasAnyLlmKey = Boolean(hasServerLlm || (llmKeyInput && llmKeyInput.trim()));

  const handleSave = () => {
    onSaveWisprKey(wisprInput.trim());
    onSaveLlmKey(llmKeyInput.trim());
    onSaveSystemPrompt(promptInput.trim() || BOLMECHANIC_SYSTEM_PROMPT);
    onSaveMerchantUpi(upiInput.trim() || 'bolmechanic@upi');
    onSaveGarageName(nameInput.trim() || 'BolMechanic Garage');
    onClose();
  };

  const handleCopyPrompt = () => {
    if (navigator?.clipboard) {
      navigator.clipboard.writeText(promptInput).catch(() => {});
      setCopiedPrompt(true);
      setTimeout(() => setCopiedPrompt(false), 2000);
    }
  };

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/75 backdrop-blur-sm p-4 fade-in">
      <div className="bg-[#0e1219] border border-white/10 rounded-2xl w-full max-w-2xl p-5 shadow-2xl max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="flex items-center justify-between mb-3 pb-3 border-b border-white/10 flex-shrink-0">
          <div className="flex items-center gap-2">
            <Settings className="w-4 h-4 text-orange-400" />
            <h3 className="text-white font-bold text-base">
              Voice AI Settings &amp; System Prompt Studio
            </h3>
          </div>
          <button
            type="button"
            onClick={onClose}
            className="text-slate-400 hover:text-white p-1 rounded-lg hover:bg-white/5"
          >
            <X className="w-4 h-4" />
          </button>
        </div>

        {/* Sub-Tabs */}
        <div className="grid grid-cols-3 gap-1.5 bg-[#090c12] p-1 rounded-xl border border-white/10 mb-4 flex-shrink-0">
          <button
            type="button"
            onClick={() => setTab('engines')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
              tab === 'engines' ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Brain className="w-3.5 h-3.5" /> Voice &amp; LLM
          </button>
          <button
            type="button"
            onClick={() => setTab('prompt')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
              tab === 'prompt' ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Terminal className="w-3.5 h-3.5" /> System Prompt
          </button>
          <button
            type="button"
            onClick={() => setTab('garage')}
            className={`py-2 px-3 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
              tab === 'garage' ? 'bg-orange-500 text-white' : 'text-slate-400 hover:text-white'
            }`}
          >
            <Radio className="w-3.5 h-3.5" /> Garage &amp; Loop
          </button>
        </div>

        {/* Tab Body */}
        <div className="flex-1 overflow-y-auto pr-1 space-y-4">
          {tab === 'engines' && (
            <>
              {/* LLM Reasoning Engine */}
              <div className="p-3.5 rounded-xl bg-[#090c12] border border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Brain className="w-4 h-4 text-orange-400" /> Conversational AI LLM Provider
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      llmMode === 'local'
                        ? 'bg-cyan-500/15 text-cyan-300'
                        : hasAnyLlmKey
                          ? 'bg-emerald-500/15 text-emerald-400'
                          : 'bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    {llmMode === 'local'
                      ? 'Local Rule Mode'
                      : hasAnyLlmKey
                        ? 'LLM Key Ready'
                        : 'Key not set (Rule Fallback)'}
                  </span>
                </div>

                <div className="grid grid-cols-3 sm:grid-cols-6 gap-1.5 mb-3">
                  {[
                    { id: 'auto', label: 'Auto' },
                    { id: 'groq', label: 'Groq' },
                    { id: 'openai', label: 'OpenAI' },
                    { id: 'gemini', label: 'Gemini' },
                    { id: 'ollama', label: 'Ollama' },
                    { id: 'local', label: 'Rules' },
                  ].map((p) => (
                    <button
                      key={p.id}
                      type="button"
                      onClick={() => onChangeLlmMode(p.id)}
                      className={`py-1.5 px-2 rounded-lg border text-xs font-semibold transition-all ${
                        llmMode === p.id
                          ? 'border-orange-500 bg-orange-500/15 text-white'
                          : 'border-white/10 bg-[#121722] text-slate-400 hover:text-white'
                      }`}
                    >
                      {p.label}
                    </button>
                  ))}
                </div>

                {llmMode !== 'local' && llmMode !== 'ollama' && (
                  <>
                    <input
                      type="password"
                      value={llmKeyInput}
                      onChange={(e) => setLlmKeyInput(e.target.value)}
                      placeholder={
                        llmMode === 'groq'
                          ? 'Paste Groq API key (gsk_...) — ultra-fast Voice LLM'
                          : llmMode === 'openai'
                            ? 'Paste OpenAI API key (sk-...)'
                            : llmMode === 'gemini'
                              ? 'Paste Google Gemini API key (AIza...)'
                              : 'Paste Groq / OpenAI / Gemini key (optional)'
                      }
                      className="w-full bg-[#121722] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                    />
                    <p className="text-[11px] text-slate-400 mt-1.5">
                      With an API key (via `.env.local` or pasted here), BolMechanic runs full multi-turn LLM generation using your System Prompt. Without a key, it falls back seamlessly to local rules.
                    </p>
                    <div className="flex items-center gap-2 mt-2 pt-2 border-t border-white/5">
                      <span className="text-[10px] text-slate-400 font-medium">Get free API keys:</span>
                      <a
                        href="https://console.groq.com/keys"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-orange-400 hover:underline"
                      >
                        Groq (Free 14,400 req/day) ↗
                      </a>
                      <span className="text-slate-600">•</span>
                      <a
                        href="https://aistudio.google.com/app/apikey"
                        target="_blank"
                        rel="noopener noreferrer"
                        className="text-[10px] text-cyan-400 hover:underline"
                      >
                        Gemini (Free Tier) ↗
                      </a>
                    </div>
                  </>
                )}
              </div>

              {/* Speech-to-Text Engine */}
              <div className="p-3.5 rounded-xl bg-[#090c12] border border-white/10">
                <div className="flex items-center justify-between mb-2">
                  <span className="text-xs font-bold text-white flex items-center gap-1.5">
                    <Zap className="w-4 h-4 text-cyan-400" /> Speech-to-Text (STT) Engine
                  </span>
                  <span
                    className={`text-[10px] px-2 py-0.5 rounded-full font-medium ${
                      hasAnyWisprKey || serverWisprConfigured
                        ? 'bg-emerald-500/15 text-emerald-400'
                        : 'bg-amber-500/15 text-amber-400'
                    }`}
                  >
                    {serverWisprConfigured
                      ? 'Cloud STT Ready (Wispr / Gemini AI)'
                      : wisprInput.trim()
                        ? 'Wispr Session Key'
                        : 'Wispr Key not set'}
                  </span>
                </div>

                <div className="grid grid-cols-2 gap-2 mb-2.5">
                  <button
                    type="button"
                    onClick={() => onChangeEngine('browser')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      voiceEngine === 'browser'
                        ? 'border-orange-500 bg-orange-500/10 text-white'
                        : 'border-white/10 bg-[#121722] text-slate-400 hover:text-white'
                    }`}
                  >
                    <p className="font-semibold text-xs flex items-center gap-1.5">
                      <Globe className="w-3.5 h-3.5 text-cyan-400" /> Browser Web Speech
                    </p>
                    <p className="text-[11px] opacity-80 mt-0.5">Free, real-time streaming</p>
                  </button>

                  <button
                    type="button"
                    onClick={() => onChangeEngine('wispr')}
                    className={`p-2.5 rounded-xl border text-left transition-all ${
                      voiceEngine === 'wispr'
                        ? 'border-orange-500 bg-orange-500/10 text-white'
                        : 'border-white/10 bg-[#121722] text-slate-400 hover:text-white'
                    }`}
                  >
                    <p className="font-semibold text-xs flex items-center gap-1.5">
                      <Zap className="w-3.5 h-3.5 text-orange-400" /> Cloud AI STT (Wispr / Gemini)
                    </p>
                    <p className="text-[11px] opacity-80 mt-0.5">High-precision Hinglish audio model</p>
                  </button>
                </div>

                {!serverWisprConfigured && (
                  <div className="flex items-center gap-2">
                    <KeyRound className="w-3.5 h-3.5 text-slate-500 flex-shrink-0" />
                    <input
                      type="password"
                      value={wisprInput}
                      onChange={(e) => setWisprInput(e.target.value)}
                      placeholder="Optional Wispr Flow API key (platform.wisprflow.ai)"
                      className="w-full bg-[#121722] border border-white/10 rounded-lg px-3 py-1.5 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                    />
                  </div>
                )}
              </div>
            </>
          )}

          {tab === 'prompt' && (
            <div className="space-y-2.5">
              <div className="flex items-center justify-between">
                <p className="text-xs text-slate-300">
                  Live editable <strong className="text-white">System Prompt</strong> sent to the LLM on every turn (saved in browser storage).
                </p>
                <div className="flex items-center gap-1.5">
                  <button
                    type="button"
                    onClick={handleCopyPrompt}
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-[#090c12] border border-white/10 text-slate-300 hover:text-white"
                  >
                    {copiedPrompt ? <Check className="w-3 h-3 text-emerald-400" /> : <Copy className="w-3 h-3" />}
                    {copiedPrompt ? 'Copied' : 'Copy'}
                  </button>
                  <button
                    type="button"
                    onClick={() => setPromptInput(BOLMECHANIC_SYSTEM_PROMPT)}
                    className="inline-flex items-center gap-1 text-[11px] px-2.5 py-1 rounded-lg bg-[#090c12] border border-white/10 text-slate-300 hover:text-orange-400"
                  >
                    <RotateCcw className="w-3 h-3" /> Reset Default
                  </button>
                </div>
              </div>

              <textarea
                value={promptInput}
                onChange={(e) => setPromptInput(e.target.value)}
                rows={14}
                className="w-full bg-[#090c12] border border-white/10 rounded-xl p-3 text-xs font-mono text-slate-200 leading-relaxed focus:outline-none focus:border-orange-500"
              />
            </div>
          )}

          {tab === 'garage' && (
            <div className="space-y-4">
              {/* Ambient 1-3 Hour Copilot & Proactive Check-In Nudges */}
              <div className="p-3.5 rounded-xl bg-[#090c12] border border-white/10 space-y-3">
                <div className="flex items-center justify-between">
                  <div>
                    <span className="text-xs font-bold text-white flex items-center gap-1.5">
                      <Clock className="w-4 h-4 text-orange-400" /> Ambient Work Bay (1–3h Active)
                    </span>
                    <p className="text-[11px] text-slate-400 mt-0.5">
                      Keeps mic listening during long physical repair jobs without timing out.
                    </p>
                  </div>
                  <span className="text-[10px] px-2 py-0.5 rounded-full bg-emerald-500/15 text-emerald-400 font-semibold border border-emerald-500/30">
                    {isWakeLockActive ? 'WakeLock Active' : 'Always Listening'}
                  </span>
                </div>

                <div className="pt-2 border-t border-white/5 space-y-2.5">
                  <div className="flex items-center justify-between">
                    <div>
                      <p className="text-xs font-semibold text-white">Patient Check-In Nudges</p>
                      <p className="text-[11px] text-slate-400">
                        Politely checks in if you are silent while performing physical inspections.
                      </p>
                    </div>
                    <button
                      type="button"
                      onClick={() => onToggleProactiveCheckIns && onToggleProactiveCheckIns(!proactiveCheckIns)}
                      className={`px-3 py-1 rounded-lg text-xs font-semibold border transition-all ${
                        proactiveCheckIns
                          ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                          : 'bg-[#121722] border-white/10 text-slate-400'
                      }`}
                    >
                      {proactiveCheckIns ? 'Nudges ON' : 'Nudges OFF'}
                    </button>
                  </div>

                  {proactiveCheckIns && (
                    <div className="pt-1">
                      <label className="text-[11px] font-semibold text-slate-400 block mb-1">
                        First Nudge Delay (while mechanic checks parts):
                      </label>
                      <div className="grid grid-cols-4 gap-1.5">
                        {[
                          { val: 30, label: '30s' },
                          { val: 60, label: '60s (Default)' },
                          { val: 90, label: '90s' },
                          { val: 120, label: '2 min' },
                        ].map((opt) => (
                          <button
                            key={opt.val}
                            type="button"
                            onClick={() => onChangeCheckInDelay && onChangeCheckInDelay(opt.val)}
                            className={`py-1 rounded-md text-[11px] font-semibold border transition-all ${
                              checkInDelay === opt.val
                                ? 'bg-orange-500/20 border-orange-500 text-orange-300'
                                : 'bg-[#121722] border-white/10 text-slate-400'
                            }`}
                          >
                            {opt.label}
                          </button>
                        ))}
                      </div>
                    </div>
                  )}

                  <div className="bg-[#121722] p-2.5 rounded-lg border border-white/5 text-[11px] text-slate-300">
                    <p className="font-semibold text-slate-200 mb-0.5">Session Dismissal Commands:</p>
                    <p className="text-slate-400">
                      Voice AI stays active for 1–3 hours until you say: <em>&quot;thank you&quot;</em>, <em>&quot;no need of voice&quot;</em>, <em>&quot;you can go&quot;</em>, <em>&quot;thanks for the info&quot;</em>, or <em>&quot;shukriya&quot;</em>.
                    </p>
                  </div>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Spoken Dialect
                  </label>
                  <select
                    value={speechLang}
                    onChange={(e) => onChangeSpeechLang(e.target.value)}
                    className="w-full bg-[#090c12] border border-white/10 rounded-lg px-2.5 py-2 text-xs text-white focus:outline-none focus:border-orange-500"
                  >
                    <option value="auto">Auto (Match My Language)</option>
                    <option value="en">English Only (en-IN)</option>
                    <option value="hi">Hinglish / Hindi (hi-IN)</option>
                  </select>
                </div>

                <div>
                  <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1.5">
                    Hands-Free Loop
                  </label>
                  <button
                    type="button"
                    onClick={() => onToggleAutoListen(!autoListen)}
                    className={`w-full py-2 px-3 rounded-lg border text-xs font-medium flex items-center justify-center gap-1.5 transition-all ${
                      autoListen
                        ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                        : 'bg-[#090c12] border-white/10 text-slate-400'
                    }`}
                  >
                    <Radio className="w-3.5 h-3.5" />
                    {autoListen ? 'Hands-Free Loop ON' : 'Manual Tap Mode'}
                  </button>
                </div>
              </div>

              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                  Workshop Name
                </label>
                <input
                  type="text"
                  value={nameInput}
                  onChange={(e) => setNameInput(e.target.value)}
                  placeholder="Sharma Auto Works"
                  className="w-full bg-[#090c12] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>
              <div>
                <label className="text-[11px] font-semibold uppercase tracking-wider text-slate-400 block mb-1">
                  Garage UPI ID (For QR Bills)
                </label>
                <input
                  type="text"
                  value={upiInput}
                  onChange={(e) => setUpiInput(e.target.value)}
                  placeholder="yourgarage@upi"
                  className="w-full bg-[#090c12] border border-white/10 rounded-lg px-3 py-2 text-xs text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                />
              </div>
            </div>
          )}
        </div>

        {/* Footer */}
        <div className="flex items-center justify-between gap-2 pt-3 mt-3 border-t border-white/10 flex-shrink-0">
          <span className="inline-flex items-center gap-1 text-[11px] text-emerald-400">
            <ShieldCheck className="w-3.5 h-3.5" /> Zero-Key Startup Guaranteed
          </span>
          <div className="flex gap-2">
            <button
              type="button"
              onClick={onClose}
              className="px-4 py-2 rounded-xl border border-white/10 text-slate-300 hover:text-white text-xs font-medium"
            >
              Cancel
            </button>
            <button
              type="button"
              onClick={handleSave}
              className="px-5 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold"
            >
              Save &amp; Apply
            </button>
          </div>
        </div>
      </div>
    </div>
  );
}
