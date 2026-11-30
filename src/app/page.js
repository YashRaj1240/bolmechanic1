'use client';

import { useState, useRef, useCallback, useEffect } from 'react';
import {
  Wrench,
  Settings,
  Keyboard,
  RotateCcw,
  Radio,
  VolumeX,
  Sparkles,
  Play,
  Cpu,
  FileText,
  Mic,
  ShieldCheck,
  Send,
  Zap,
  Globe,
  CheckCircle2,
  Target,
  Brain,
  Terminal,
  Clock,
} from 'lucide-react';
import MicButton from '../components/MicButton';
import AudioVisualizer from '../components/AudioVisualizer';
import DiagnosticCard from '../components/DiagnosticCard';
import JobCardDisplay from '../components/JobCardDisplay';
import ConversationBubble from '../components/ConversationBubble';
import SettingsModal from '../components/SettingsModal';
import WorkshopSidebar from '../components/WorkshopSidebar';
import { parseIntent } from '../lib/intentParser';
import {
  getDiagnosticResponse,
  evaluateReading,
  answerDiagnosticQuestion,
  getProactiveCheckIn,
} from '../lib/diagnosticEngine';
import { createJobCard, getJobCardSummaryText } from '../lib/billingEngine';
import { getTTSEngine } from '../lib/ttsEngine';
import { transcribeWithWispr } from '../lib/wisprClient';
import { BOLMECHANIC_SYSTEM_PROMPT } from '../lib/systemPrompt';
import { dtcDatabase } from '../data/dtcDatabase';

const DEMO_SCRIPTS = {
  en: [
    { step: '1. Diagnose', text: 'Swift Dzire has pickup drop and code P0401' },
    { step: '2. Wait', text: 'Hold on, checking under hood' },
    { step: '3. Reading', text: 'Pin 2 voltage is 2.4 volts' },
    { step: '4. Bill', text: 'Create a bill for Ramesh, EGR cleaning 800, oil filter 250 and 400 labour' },
    { step: '5. Send', text: 'Yes, send it on WhatsApp' },
    { step: '6. Dismiss', text: 'No need of voice now, thank you' },
  ],
  hi: [
    { step: '1. Diagnose', text: 'Swift Dzire me pickup drop ho raha hai, code P0401 hai' },
    { step: '2. Wait', text: 'Ruko ek minute, multimeter laga raha hoon' },
    { step: '3. Reading', text: 'Pin 2 pe 2.4 volts aa raha hai' },
    { step: '4. Bill', text: 'EGR cleaning 800, oil filter 250 aur 400 rupaye labour ka bill banao Ramesh ji ke liye' },
    { step: '5. Send', text: 'Haan, WhatsApp pe bhej do' },
    { step: '6. Dismiss', text: 'Ab zaroorat nahi hai, shukriya' },
  ],
};

const GOAL_STEPS = [
  { id: 'understand', label: '1. Understand Intent' },
  { id: 'diagnose', label: '2. Guide & Verify' },
  { id: 'bill', label: '3. Bill & Dispatch' },
  { id: 'closed', label: '4. Goal Achieved' },
];

export default function Home() {
  const [isListening, setIsListening] = useState(false);
  const [isSpeaking, setIsSpeaking] = useState(false);
  const [isProcessingWispr, setIsProcessingWispr] = useState(false);
  const [isGeneratingLlm, setIsGeneratingLlm] = useState(false);
  const [liveTranscript, setLiveTranscript] = useState('');
  const [conversation, setConversation] = useState([]);
  const [currentDiagnostic, setCurrentDiagnostic] = useState(null);
  const [sessionVehicle, setSessionVehicle] = useState(null);
  const [currentStep, setCurrentStep] = useState(0);
  const [faultOutcome, setFaultOutcome] = useState('');
  const [lastReading, setLastReading] = useState(null);
  const [jobCard, setJobCard] = useState(null);
  const [jobHistory, setJobHistory] = useState([]);
  const [isSpeechSupported, setIsSpeechSupported] = useState(true);
  const [sessionActive, setSessionActive] = useState(false);
  const [goalStage, setGoalStage] = useState('understand');
  const [textInput, setTextInput] = useState('');
  const [showTextBar, setShowTextBar] = useState(false);
  const [mobileTab, setMobileTab] = useState('copilot');
  const [inspectorTab, setInspectorTab] = useState('diagnostic');
  const [mediaStream, setMediaStream] = useState(null);
  const [demoLangTab, setDemoLangTab] = useState('en');

  // Voice, LLM & Prompt Studio Settings
  const [settingsOpen, setSettingsOpen] = useState(false);
  const [settingsTab, setSettingsTab] = useState('engines');
  const [voiceEngine, setVoiceEngine] = useState('browser');
  const [wisprKey, setWisprKey] = useState('');
  const [serverWisprConfigured, setServerWisprConfigured] = useState(false);

  const [llmMode, setLlmMode] = useState('auto'); // 'auto' | 'groq' | 'openai' | 'gemini' | 'local'
  const [llmKey, setLlmKey] = useState('');
  const [serverLlmProviders, setServerLlmProviders] = useState({ groq: false, openai: false, gemini: false });
  const [activeReasoningLabel, setActiveReasoningLabel] = useState('Local Rules');
  const [systemPrompt, setSystemPrompt] = useState(BOLMECHANIC_SYSTEM_PROMPT);

  const [garageName, setGarageName] = useState('Sharma Auto Works');
  const [merchantUpi, setMerchantUpi] = useState('bolmechanic@upi');
  const [languageMode, setLanguageMode] = useState('auto');
  const [lastActiveLang, setLastActiveLang] = useState('en');
  const [autoListen, setAutoListen] = useState(true);

  // Ambient 1-3 Hour Session & Proactive Check-In State
  const [proactiveCheckIns, setProactiveCheckIns] = useState(true);
  const [checkInDelay, setCheckInDelay] = useState(60); // 60s default
  const [ambientDuration, setAmbientDuration] = useState(0); // seconds
  const [isWakeLockActive, setIsWakeLockActive] = useState(false);

  const recognitionRef = useRef(null);
  const mediaRecorderRef = useRef(null);
  const audioChunksRef = useRef([]);
  const conversationEndRef = useRef(null);
  const ttsRef = useRef(null);
  const processInputRef = useRef(null);
  const autoListenRef = useRef(true);
  const goalStageRef = useRef('understand');
  const startListeningRef = useRef(null);
  const noSpeechRetriesRef = useRef(0);
  const warnedLlmKeyRef = useRef(false);
  const lastBotSpokenTextRef = useRef('');
  const lastBotEndedAtRef = useRef(0);
  const consecutiveUnknownRef = useRef(0);
  const turnDebounceTimerRef = useRef(null);
  const speechBufferRef = useRef('');
  const isSpeakingRef = useRef(false);
  const isBargeInActiveRef = useRef(false);
  const isRestartingRecognitionRef = useRef(false);
  const hasUserStartedVoiceRef = useRef(false);
  const isManuallyStoppedRef = useRef(true);
  const isStartingRecognitionRef = useRef(false);
  const mediaStreamRef = useRef(null);
  const processedResultIndexRef = useRef(0);
  const lastSeenResultIndexRef = useRef(0);
  const lastProcessedTextRef = useRef('');
  const lastProcessedAtRef = useRef(0);
  const recognitionStartedAtRef = useRef(0);
  const rapidRestartCountRef = useRef(0);
  const restartTimerRef = useRef(null);
  const languageModeRef = useRef(languageMode);

  useEffect(() => {
    isSpeakingRef.current = isSpeaking;
  }, [isSpeaking]);

  // Hands-Free Voice Watchdog: ONLY acts if the user has explicitly started voice by clicking mic
  useEffect(() => {
    const watchdog = setInterval(() => {
      if (
        hasUserStartedVoiceRef.current &&
        autoListenRef.current &&
        !isManuallyStoppedRef.current &&
        !isSpeakingRef.current &&
        !recognitionRef.current &&
        !isStartingRecognitionRef.current &&
        startListeningRef.current
      ) {
        try {
          startListeningRef.current();
        } catch {
          // ignore
        }
      }
    }, 2000);

    return () => clearInterval(watchdog);
  }, []);

  const checkInTimerRef = useRef(null);
  const checkInCountRef = useRef(0);
  const isWaitingForMechanicRef = useRef(false);
  const wakeLockRef = useRef(null);
  const proactiveCheckInsRef = useRef(true);
  const checkInDelayRef = useRef(60);

  useEffect(() => {
    proactiveCheckInsRef.current = proactiveCheckIns;
  }, [proactiveCheckIns]);

  useEffect(() => {
    checkInDelayRef.current = checkInDelay;
  }, [checkInDelay]);

  // Ambient 1-3 Hour Session Active Counter
  useEffect(() => {
    let interval = null;
    if (sessionActive && goalStage !== 'closed') {
      interval = setInterval(() => {
        setAmbientDuration((prev) => prev + 1);
      }, 1000);
    } else {
      setAmbientDuration(0);
    }
    return () => {
      if (interval) clearInterval(interval);
    };
  }, [sessionActive, goalStage]);

  useEffect(() => {
    autoListenRef.current = autoListen;
  }, [autoListen]);

  useEffect(() => {
    goalStageRef.current = goalStage;
  }, [goalStage]);

  useEffect(() => {
    languageModeRef.current = languageMode;
    if (languageMode === 'en' || languageMode === 'hi') {
      setDemoLangTab(languageMode);
    }
    // Cleanly cycle active recognition if user changed language while listening
    if (recognitionRef.current && hasUserStartedVoiceRef.current && !isManuallyStoppedRef.current) {
      const targetLang = languageMode === 'hi' ? 'hi-IN' : 'en-IN';
      if (recognitionRef.current.lang !== targetLang) {
        try {
          recognitionRef.current.abort();
        } catch {}
      }
    }
  }, [languageMode]);

  useEffect(() => {
    if (typeof window !== 'undefined') {
      ttsRef.current = getTTSEngine();
      ttsRef.current.init();

      const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
      if (!SpeechRecognition) {
        setIsSpeechSupported(false);
      }

      const savedUpi = localStorage.getItem('bolmechanic_upi');
      if (savedUpi) setMerchantUpi(savedUpi);

      const savedGarage = localStorage.getItem('bolmechanic_garage');
      if (savedGarage) setGarageName(savedGarage);

      const savedPrompt = localStorage.getItem('bolmechanic_system_prompt');
      if (savedPrompt) setSystemPrompt(savedPrompt);

      const savedLlmKey = localStorage.getItem('bolmechanic_llm_key');
      if (savedLlmKey) setLlmKey(savedLlmKey);

      const savedLlmMode = localStorage.getItem('bolmechanic_llm_mode');
      if (savedLlmMode) setLlmMode(savedLlmMode);

      try {
        const savedJobs = JSON.parse(localStorage.getItem('bolmechanic_jobs') || '[]');
        if (Array.isArray(savedJobs)) setJobHistory(savedJobs);
      } catch {
        // ignore storage errors
      }

      fetch('/api/transcribe')
        .then((r) => r.json())
        .then((data) => {
          if (data?.wisprConfigured || data?.cloudSttConfigured) setServerWisprConfigured(true);
        })
        .catch(() => {});

      fetch('/api/chat')
        .then((r) => r.json())
        .then((data) => {
          if (data?.providers) {
            setServerLlmProviders(data.providers);
            if (data.providers.groq) setActiveReasoningLabel('Groq LLM');
            else if (data.providers.openai) setActiveReasoningLabel('OpenAI LLM');
            else if (data.providers.gemini) setActiveReasoningLabel('Gemini LLM');
          }
        })
        .catch(() => {});
    }
  }, []);

  const saveJobToHistory = useCallback((card) => {
    if (!card || card.items.length === 0) return;
    setJobHistory((prev) => {
      const idx = prev.findIndex((j) => j.id === card.id);
      const next = idx !== -1 ? prev.map((j, i) => (i === idx ? card : j)) : [card, ...prev];
      const trimmed = next.slice(0, 15);
      try {
        localStorage.setItem('bolmechanic_jobs', JSON.stringify(trimmed));
      } catch {
        // ignore quota errors
      }
      return trimmed;
    });
  }, []);

  useEffect(() => {
    conversationEndRef.current?.scrollIntoView({ behavior: 'smooth' });
  }, [conversation, liveTranscript, goalStage, isGeneratingLlm]);

  const addMessage = useCallback((sender, text, intent = null, lang = 'en') => {
    const id = `msg-${Date.now()}-${Math.random().toString(36).substring(2, 8)}`;
    setConversation((prev) => [
      ...prev,
      { id, sender, text, intent, lang, timestamp: new Date().toISOString() },
    ]);
  }, []);

  const stopSpeaking = useCallback(() => {
    if (ttsRef.current) ttsRef.current.stop();
    setIsSpeaking(false);
    isSpeakingRef.current = false;
  }, []);

  const speak = useCallback((text, lang = 'en', keepListening = true) => {
    if (!ttsRef.current) return;

    lastBotSpokenTextRef.current = String(text || '').toLowerCase();
    setIsSpeaking(true);
    isSpeakingRef.current = true;

    // Safety language coherence check: If the text is pure English, NEVER use a Hindi TTS voice!
    const isHindiText =
      /[\u0900-\u097F]/.test(text) ||
      /\b(hai|hain|karo|batao|dekho|pehle|gaadi|shukriya|rupaye|ustaad|chahiye|mein|kaunsi|kaise|theek)\b/i.test(
        text
      );
    const effectiveLang = lang === 'hi' && !isHindiText ? 'en' : lang === 'en' && isHindiText ? 'hi' : lang;
    const ttsLocale = effectiveLang === 'en' ? 'en-IN' : 'hi-IN';

    // In hands-free mode, ensure recognition stays active so the mechanic can barge in anytime!
    if (
      hasUserStartedVoiceRef.current &&
      !isManuallyStoppedRef.current &&
      keepListening &&
      autoListenRef.current &&
      goalStageRef.current !== 'closed' &&
      !recognitionRef.current &&
      startListeningRef.current
    ) {
      try {
        startListeningRef.current();
      } catch {
        // ignore
      }
    }

    ttsRef.current.speak(text, ttsLocale, () => {
      setIsSpeaking(false);
      isSpeakingRef.current = false;
      lastBotEndedAtRef.current = Date.now();
      setTimeout(() => {
        lastBotSpokenTextRef.current = '';
      }, 4000);

      // Cleanly clear transcripts without violently tearing down the active SpeechRecognition stream
      setLiveTranscript('');
      speechBufferRef.current = '';

      if (
        !isManuallyStoppedRef.current &&
        keepListening &&
        autoListenRef.current &&
        !recognitionRef.current &&
        startListeningRef.current
      ) {
        startListeningRef.current();
      }
    });
  }, []);

  const resolveResponseLang = useCallback(
    (detectedLang) => {
      if (languageMode === 'en') return 'en';
      if (languageMode === 'hi') return 'hi';
      return detectedLang || 'en';
    },
    [languageMode]
  );

  const formatAmbientDuration = (secs) => {
    const h = Math.floor(secs / 3600);
    const m = Math.floor((secs % 3600) / 60);
    const s = secs % 60;
    const pad = (n) => String(n).padStart(2, '0');
    if (h > 0) return `${pad(h)}:${pad(m)}:${pad(s)}`;
    return `${pad(m)}:${pad(s)}`;
  };

  const requestScreenWakeLock = useCallback(async () => {
    if (typeof window !== 'undefined' && 'wakeLock' in navigator) {
      try {
        if (!wakeLockRef.current) {
          wakeLockRef.current = await navigator.wakeLock.request('screen');
          setIsWakeLockActive(true);
          wakeLockRef.current.addEventListener('release', () => {
            setIsWakeLockActive(false);
            wakeLockRef.current = null;
          });
        }
      } catch {
        // wakeLock rejected (e.g. low battery / unfocused window)
      }
    }
  }, []);

  const releaseScreenWakeLock = useCallback(() => {
    if (wakeLockRef.current) {
      try {
        wakeLockRef.current.release();
      } catch {
        // ignore
      }
      wakeLockRef.current = null;
    }
    setIsWakeLockActive(false);
  }, []);

  const clearCheckInTimer = useCallback(() => {
    if (checkInTimerRef.current) {
      clearTimeout(checkInTimerRef.current);
      checkInTimerRef.current = null;
    }
  }, []);

  const scheduleCheckIn = useCallback(
    (delaySeconds) => {
      clearCheckInTimer();
      if (!proactiveCheckInsRef.current) return;
      if (goalStageRef.current === 'closed') return;

      const delayMs = (delaySeconds || checkInDelayRef.current || 60) * 1000;
      checkInTimerRef.current = setTimeout(async () => {
        if (goalStageRef.current === 'closed' || !proactiveCheckInsRef.current) return;
        if (ttsRef.current?.isSpeaking()) return;

        checkInCountRef.current += 1;
        const count = checkInCountRef.current;
        const activeDiag = currentDiagnostic;
        const activeStep = currentStep;
        const activeLang = lastActiveLang || 'en';

        let nudgeText = '';
        const serverHasAny = Boolean(
          serverLlmProviders.groq ||
            serverLlmProviders.openai ||
            serverLlmProviders.gemini ||
            serverLlmProviders.ollama
        );
        const canUseLlm =
          llmMode === 'ollama' ||
          (llmMode !== 'local' && (serverHasAny || Boolean(llmKey && llmKey.trim())));

        if (canUseLlm) {
          try {
            const res = await fetch('/api/chat', {
              method: 'POST',
              headers: { 'Content-Type': 'application/json' },
              body: JSON.stringify({
                mode: 'proactive_checkin',
                provider: llmMode,
                apiKey: llmKey || undefined,
                systemPrompt,
                checkInCount: count,
                diagnostic: activeDiag,
                currentStep: activeStep,
                languageMode: activeLang,
                vehicle: sessionVehicle,
              }),
            });
            const data = await res.json();
            if (res.ok && data?.result?.spoken_reply) {
              nudgeText = data.result.spoken_reply;
            }
          } catch {
            // fallback to local rule checkin
          }
        }

        if (!nudgeText && activeDiag) {
          nudgeText = getProactiveCheckIn(activeDiag, activeStep, sessionVehicle, activeLang, count);
        } else if (!nudgeText) {
          nudgeText =
            activeLang === 'en'
              ? 'Still here in the bay with you, ustaad. Take your time, or speak your reading when ready.'
              : 'Main yahi bay me sun raha hoon ustaad. Aaram se check karo, check ho jaaye toh reading bolo.';
        }

        if (nudgeText && goalStageRef.current !== 'closed') {
          addMessage('bot', nudgeText, null, activeLang);
          speak(nudgeText, activeLang, true);

          // Follow-up after first nudge if mechanic is still silent for 3 minutes
          if (count === 1) {
            scheduleCheckIn(180);
          }
        }
      }, delayMs);
    },
    [
      clearCheckInTimer,
      currentDiagnostic,
      currentStep,
      lastActiveLang,
      serverLlmProviders,
      llmMode,
      llmKey,
      systemPrompt,
      sessionVehicle,
      addMessage,
      speak,
    ]
  );

  // =============================================
  //  LOCAL DETERMINISTIC FALLBACK HANDLERS
  // =============================================
  const handleLocalFallback = useCallback(
    (text, intent, lang) => {
      switch (intent.type) {
        case 'confirm_and_close': {
          clearCheckInTimer();
          releaseScreenWakeLock();
          if (jobCard && jobCard.items.length > 0) {
            const updatedCard = { ...jobCard, status: 'sent' };
            setJobCard(updatedCard);
            saveJobToHistory(updatedCard);
            setInspectorTab('billing');
            setGoalStage('closed');
            goalStageRef.current = 'closed';
            const msg =
              lang === 'en'
                ? `Done! Job card for ${jobCard.customer || 'the customer'} (₹${jobCard.total}) is dispatched on WhatsApp with UPI QR. Ambient session closed now—thank you!`
                : `Ho gaya! ${jobCard.customer ? `${jobCard.customer} ji` : 'Customer'} ka ${jobCard.total} rupaye ka bill WhatsApp pe bhej diya. Ambient session close kar raha hoon, shukriya!`;
            addMessage('bot', msg, null, lang);
            speak(msg, lang, false);
          }
          break;
        }
        case 'close': {
          clearCheckInTimer();
          releaseScreenWakeLock();
          hasUserStartedVoiceRef.current = false;
          isManuallyStoppedRef.current = true;
          if (restartTimerRef.current) {
            clearTimeout(restartTimerRef.current);
            restartTimerRef.current = null;
          }
          rapidRestartCountRef.current = 0;
          if (recognitionRef.current) {
            try {
              recognitionRef.current.stop();
            } catch {}
            recognitionRef.current = null;
          }
          setIsListening(false);
          setLiveTranscript('');
          setGoalStage('closed');
          goalStageRef.current = 'closed';
          const hasUnsentDraft = jobCard && jobCard.items.length > 0 && jobCard.status === 'draft';
          const closingMsg = hasUnsentDraft
            ? lang === 'en'
              ? `You're welcome! Your ₹${jobCard.total} draft job card is saved in the workbench. Ambient workshop session closed—tap mic anytime for next vehicle.`
              : `Shukriya ustaad! Aapka ₹${jobCard.total} ka draft bill workbench me save hai. Ambient session close kar raha hoon—agli gaadi ke liye mic dabana.`
            : lang === 'en'
              ? "You're welcome! Ambient workshop session closed. Whenever you need assistance with the next car, just tap the mic."
              : 'Shukriya ustaad! Kaam poora hua, ambient session close kar raha hoon. Agli gaadi aane par mic dabana.';
          addMessage('bot', closingMsg, null, lang);
          speak(closingMsg, lang, false);
          break;
        }
        case 'decline': {
          scheduleCheckIn(checkInDelayRef.current);
          const msg =
            lang === 'en'
              ? 'Understood ustaad. What would you like to inspect or do next on the vehicle?'
              : 'Theek hai ustaad. Gaadi me aage kya check karna hai batao?';
          addMessage('bot', msg, null, lang);
          speak(msg, lang, true);
          break;
        }
        case 'thank_you_ack': {
          scheduleCheckIn(checkInDelayRef.current);
          const msg =
            lang === 'en'
              ? "You're welcome, ustaad! Tell me your multimeter reading or say next step when ready."
              : 'Shukriya ustaad! Multimeter reading batao ya check hone par agla step bolo.';
          addMessage('bot', msg, null, lang);
          speak(msg, lang, true);
          break;
        }
        case 'hold_on': {
          scheduleCheckIn(210); // Wait 3.5 minutes before next proactive check-in
          const holdMsg =
            lang === 'en'
              ? 'No rush ustaad, take your time! I am listening right here in the bay. Tell me whenever you are ready.'
              : 'Haan bilkul ustaad, aaram se check karo! Main yahi bay me sun raha hoon, jab ho jaaye toh batao.';
          addMessage('bot', holdMsg, null, lang);
          speak(holdMsg, lang, true);
          break;
        }
        case 'diagnostic': {
          if (intent.vehicle) setSessionVehicle(intent.vehicle);
          const response = getDiagnosticResponse(intent, lang);
          if (response.type === 'diagnostic') {
            setCurrentDiagnostic(response);
            setCurrentStep(0);
            setFaultOutcome('');
            setLastReading(null);
            setGoalStage('diagnose');
            setInspectorTab('diagnostic');
            scheduleCheckIn(checkInDelayRef.current);
            const firstStep =
              lang === 'en' ? response.steps[0].instructionEn : response.steps[0].instructionHi;
            addMessage('bot', `${response.greeting} ${firstStep}`, null, lang);
            speak(response.spokenResponse, lang, true);
          } else {
            setGoalStage('understand');
            addMessage('bot', response.message, null, lang);
            speak(response.spokenResponse, lang, true);
          }
          break;
        }
        case 'reading': {
          setLastReading(intent.reading);
          const response = evaluateReading(
            intent.reading,
            currentDiagnostic ? { ...currentDiagnostic, currentStep } : null,
            lang
          );
          addMessage('bot', response.message, null, lang);
          setInspectorTab('diagnostic');
          if (response.advanceStep && currentDiagnostic) {
            const nextStep = currentStep + 1;
            if (nextStep < currentDiagnostic.steps.length) {
              setCurrentStep(nextStep);
              setGoalStage('diagnose');
              scheduleCheckIn(checkInDelayRef.current);
            } else {
              setGoalStage('bill');
              clearCheckInTimer();
            }
          } else if (response.faultConfirmed && currentDiagnostic) {
            setFaultOutcome(response.rootCause || 'Measurement out of normal OEM range');
            setGoalStage('bill');
            clearCheckInTimer();
          }
          speak(response.spokenResponse, lang, true);
          break;
        }
        case 'step_complete': {
          if (currentDiagnostic) {
            const nextStep = currentStep + 1;
            if (nextStep < currentDiagnostic.steps.length) {
              setCurrentStep(nextStep);
              scheduleCheckIn(checkInDelayRef.current);
              const stepObj = currentDiagnostic.steps[nextStep];
              const msg =
                lang === 'en'
                  ? `Great. Step ${nextStep + 1}: ${stepObj.instructionEn} Tell me what you find.`
                  : `Theek hai. Step ${nextStep + 1}: ${stepObj.instructionHi} Check karke batao.`;
              addMessage('bot', msg, null, lang);
              speak(msg, lang, true);
            } else {
              setGoalStage('bill');
              clearCheckInTimer();
              const msg =
                lang === 'en'
                  ? 'All diagnostic steps are complete! Would you like to create a customer bill, or inspect anything else?'
                  : 'Saare diagnostic steps poore ho gaye! Bill banana hai toh parts aur charge bolo, ya kuch aur check karna hai?';
              addMessage('bot', msg, null, lang);
              speak(msg, lang, true);
            }
          }
          break;
        }
        case 'repeat_step': {
          if (currentDiagnostic) {
            scheduleCheckIn(checkInDelayRef.current);
            const stepObj = currentDiagnostic.steps[currentStep];
            const msg = lang === 'en' ? stepObj.instructionEn : stepObj.instructionHi;
            addMessage('bot', msg, null, lang);
            speak(msg, lang, true);
          }
          break;
        }
        case 'diagnostic_question': {
          const answer = answerDiagnosticQuestion(text, currentDiagnostic, currentStep, lang);
          addMessage('bot', answer, null, lang);
          speak(answer, lang, true);
          break;
        }
        case 'billing': {
          const updatedCard = createJobCard(intent, jobCard);
          if (!updatedCard.vehicle && currentDiagnostic?.vehicle) {
            updatedCard.vehicle = currentDiagnostic.vehicle;
          }
          setJobCard(updatedCard);
          saveJobToHistory(updatedCard);
          setGoalStage('bill');
          setInspectorTab('billing');
          const summary = getJobCardSummaryText(updatedCard, lang);
          const prefix =
            intent.items?.length === 1 && !intent.customer && jobCard?.items?.length
              ? (lang === 'en' ? `Added ${intent.items[0].name} (₹${intent.items[0].price}) to the bill. ` : `Bill me ${intent.items[0].name} (₹${intent.items[0].price}) jod diya. `)
              : '';
          addMessage('bot', `${prefix}${summary}`, null, lang);
          speak(`${prefix}${summary}`, lang, true);
          break;
        }
        case 'confirm': {
          if (jobCard && jobCard.items.length > 0) {
            const updatedCard = { ...jobCard, status: 'sent' };
            setJobCard(updatedCard);
            saveJobToHistory(updatedCard);
            setInspectorTab('billing');
            const confirmMsg =
              lang === 'en'
                ? `Job card ${jobCard.customer ? `for ${jobCard.customer} ` : ''}totalling ${jobCard.total} rupees has been dispatched on WhatsApp with a UPI QR code. Anything else you need today, ustaad?`
                : `${jobCard.customer ? `${jobCard.customer} ji` : 'Customer'} ka ${jobCard.total} rupaye ka bill WhatsApp pe UPI QR ke saath bhej diya gaya hai. Aur koi kaam hai ustaad?`;
            addMessage('bot', confirmMsg, null, lang);
            speak(confirmMsg, lang, true);
          } else {
            const emptyMsg =
              lang === 'en'
                ? 'Please dictate the bill items and charges first before sending.'
                : 'Pehle bill items bolo — kya repair hua aur kitna charge hai.';
            addMessage('bot', emptyMsg, null, lang);
            speak(emptyMsg, lang, true);
          }
          break;
        }
        case 'correction': {
          if (jobCard && intent.items.length > 0) {
            const updatedCard = createJobCard(intent, jobCard);
            setJobCard(updatedCard);
            saveJobToHistory(updatedCard);
            setInspectorTab('billing');
            const summary = getJobCardSummaryText(updatedCard, lang);
            const prefix = lang === 'en' ? 'Updated the job card. ' : 'Correction kar diya. ';
            addMessage('bot', `${prefix}${summary}`, null, lang);
            speak(`${prefix}${summary}`, lang, true);
          } else {
            const msg =
              lang === 'en'
                ? 'What should I update? Speak the item name and corrected amount.'
                : 'Kya correction karna hai? Item aur sahi amount bolo.';
            addMessage('bot', msg, null, lang);
            speak(msg, lang, true);
          }
          break;
        }
        case 'mic_check': {
          const micMsg =
            lang === 'en'
              ? "Yes ustaad, I can hear you loud and clear! I'm BolMechanic, your workshop copilot. What vehicle are you working on or what issue are you seeing?"
              : "Haan bilkul ustaad, aawaz ekdum saaf aa rahi hai! Main BolMechanic hoon, aapka workshop copilot. Kaunsi gaadi hai aur kya problem aa rahi hai batao.";
          addMessage('bot', micMsg, null, lang);
          speak(micMsg, lang, true);
          break;
        }
        case 'bot_identity': {
          const idMsg =
            lang === 'en'
              ? "I am BolMechanic! Your hands-free garage copilot. I guide you step-by-step through vehicle diagnostics and generate instant WhatsApp bills with live UPI QR."
              : "Mera naam BolMechanic hai ustaad! Main aapka hands-free workshop copilot hoon. Gaadi ke faults troubleshoot karne aur WhatsApp bill banane me aapki madad karta hoon.";
          addMessage('bot', idMsg, null, lang);
          speak(idMsg, lang, true);
          break;
        }
        case 'bot_feedback': {
          const fbMsg =
            lang === 'en'
              ? "Haha, pardon the robotic voice, ustaad! That's just the browser's speech synthesizer. But my automotive diagnostics and job cards are 100% human-grade. What are you seeing under the hood?"
              : "Haha, thodi robotic aawaz browser ke speech engine ki wajah se lag rahi hai ustaad! Lekin gaadi ki jaankari aur multimeter steps bilkul asli mechanic wale hain. Batao gaadi me kya dikh raha hai?";
          addMessage('bot', fbMsg, null, lang);
          speak(fbMsg, lang, true);
          break;
        }
        case 'greeting': {
          const msg =
            lang === 'en'
              ? 'Hello! Tell me which vehicle you are repairing and the symptom or OBD code—or dictate items to build a bill.'
              : 'Namaste ustaad! Kaunsi gaadi hai aur kya problem aa rahi hai batao, ya bill banana ho toh parts bolo.';
          addMessage('bot', msg, null, lang);
          speak(msg, lang, true);
          break;
        }
        case 'help': {
          const helpMsg =
            lang === 'en'
              ? 'I am BolMechanic, your voice copilot! Speak a vehicle fault like "Swift Dzire pickup drop P0401", give multimeter readings like "2.4 volts", or dictate parts to create a WhatsApp bill with UPI QR.'
              : 'Main BolMechanic hoon, aapka hands-free garage copilot! Gaadi ki problem bolo (jaise "Swift pickup drop P0401"), multimeter reading bolo ("2.4 volts"), ya parts aur labour bolkar WhatsApp bill aur UPI QR banao.';
          addMessage('bot', helpMsg, null, lang);
          speak(helpMsg, lang, true);
          break;
        }
        case 'ack': {
          const ackMsg =
            lang === 'en'
              ? 'Great! Whenever you are ready, speak your multimeter reading, say next step, or dictate bill items.'
              : 'Badiya ustaad! Jab check ho jaaye toh reading batao, agla step bolo, ya bill ke liye parts bolo.';
          addMessage('bot', ackMsg, null, lang);
          speak(ackMsg, lang, true);
          break;
        }
        case 'no_scanner': {
          const vLabel = sessionVehicle ? `${sessionVehicle.brand || ''} ${sessionVehicle.name}`.trim() : '';
          const msg =
            lang === 'en'
              ? `No scanner needed${vLabel ? ` for ${vLabel}` : ''}. Just describe the symptom—like rough idle, starting trouble, overheating, brake noise, clutch slip, or AC issue.`
              : `Scanner ki zaroorat nahi hai${vLabel ? ` ${vLabel} ke liye` : ''}. Bas symptom batao—jaise start nahi ho rahi, pickup kam hai, brake awaaz, ya overheat ho rahi hai.`;
          addMessage('bot', msg, null, lang);
          speak(msg, lang, true);
          break;
        }
        case 'request_diagnosis': {
          scheduleCheckIn(checkInDelayRef.current);
          const vLabel = sessionVehicle ? `${sessionVehicle.brand || ''} ${sessionVehicle.name}`.trim() : '';
          const msg =
            lang === 'en'
              ? `Sure, let's diagnose${vLabel ? ` the ${vLabel}` : ''}! What symptom or OBD code are you seeing—like pickup drop, misfire, or code P0401?`
              : `Theek hai, diagnosis karte hain${vLabel ? ` ${vLabel} ka` : ''}! Kya symptom ya code aa raha hai—jaise pickup drop, miss fire, ya code P0401?`;
          addMessage('bot', msg, null, lang);
          speak(msg, lang, true);
          break;
        }
        case 'request_billing': {
          const vLabel = sessionVehicle ? `${sessionVehicle.brand || ''} ${sessionVehicle.name}`.trim() : '';
          const msg =
            lang === 'en'
              ? `Ready to make a bill${vLabel ? ` for ${vLabel}` : ''}! Dictate customer name, parts, and labour—for example: "Bill for Ramesh, oil filter 250 and 400 labour".`
              : `Bill banane ke liye taiyyar hoon${vLabel ? ` ${vLabel} ka` : ''}! Customer ka naam, parts aur labour charges bolo—jaise: "Ramesh ji ka bill, oil filter 250 aur 400 labour".`;
          addMessage('bot', msg, null, lang);
          speak(msg, lang, true);
          break;
        }
        case 'request_both': {
          const vLabel = sessionVehicle ? `${sessionVehicle.brand || ''} ${sessionVehicle.name}`.trim() : '';
          const msg =
            lang === 'en'
              ? `Great! We will diagnose first, then create the customer bill${vLabel ? ` for ${vLabel}` : ''}. What issue is the vehicle having?`
              : `Badiya! Pehle diagnosis karte hain, phir customer ka bill banayenge${vLabel ? ` ${vLabel} ka` : ''}. Gaadi me kya problem aa rahi hai?`;
          addMessage('bot', msg, null, lang);
          speak(msg, lang, true);
          break;
        }
        case 'vehicle_category': {
          const msg =
            lang === 'en'
              ? `Got it! What is the model name of the car or bike—like Swift, i20, Scorpio, or Splendor?`
              : `Theek hai! Kaunsa model hai gaadi ka—jaise Swift, i20, Scorpio, ya Splendor?`;
          addMessage('bot', msg, null, lang);
          speak(msg, lang, true);
          break;
        }
        case 'query': {
          if (jobCard && jobCard.items.length > 0) {
            const summary = getJobCardSummaryText(jobCard, lang);
            addMessage('bot', summary, null, lang);
            speak(summary, lang, true);
          } else {
            const msg =
              lang === 'en'
                ? 'No active job card right now. Speak a vehicle fault or bill items to get started.'
                : 'Abhi koi active job card nahi hai. Pehle diagnosis ya billing start karo.';
            addMessage('bot', msg, null, lang);
            speak(msg, lang, true);
          }
          break;
        }
        default: {
          consecutiveUnknownRef.current += 1;

          let response;
          if (currentDiagnostic && !jobCard) {
            const stepObj = currentDiagnostic.steps?.[currentStep];
            const targetHint = stepObj?.normalRange ? ` (Target: ${stepObj.normalRange.min}–${stepObj.normalRange.max} ${stepObj.unit})` : '';
            const rotEn = [
              `Got it. We are on step ${currentStep + 1} for ${currentDiagnostic.code}${targetHint}. Speak what you find on the multimeter, say "wait" if you need time under the hood, or dictate parts to start the bill.`,
              `Understood ustaad. For ${currentDiagnostic.code}, whenever you test step ${currentStep + 1}, speak your value or tell me what part needs replacement.`,
              `I'm listening in the bay. If you need a moment, say "wait 2 minutes"—or tell me what reading you see on step ${currentStep + 1}.`,
            ];
            const rotHi = [
              `Theek hai ustaad. Hum ${currentDiagnostic.code} ka step ${currentStep + 1} dekh rahe hain. Multimeter reading bolo, thoda time chahiye toh "ruko" bolo, ya parts bolkar bill banao.`,
              `Sun raha hoon ustaad. ${currentDiagnostic.code} ke step ${currentStep + 1} pe jo reading mile batana, ya koi part badalna ho toh naam bolo.`,
              `Aaram se check karo ustaad. Step ${currentStep + 1} check hone par voltage batao ya agla step bolo.`,
            ];
            const arr = lang === 'en' ? rotEn : rotHi;
            response = arr[consecutiveUnknownRef.current % arr.length];
          } else if (jobCard && jobCard.items.length > 0) {
            response =
              lang === 'en'
                ? `Current bill total is ₹${jobCard.total}. Say "send on WhatsApp" to dispatch with UPI QR, or dictate more parts.`
                : `Abhi bill total ₹${jobCard.total} hai. WhatsApp bhejne ke liye "send karo" bolo, ya aur parts bolo.`;
          } else {
            const rotEn = [
              'Which car or bike are you repairing today? Tell me the model name and whether you want diagnosis or a customer bill.',
              'Tell me the vehicle and what symptom or OBD code you see—like "Swift Dzire pickup drop P0401", "brake noise", or "AC not cooling".',
            ];
            const rotHi = [
              'Kaunsi gaadi aayi hai workshop me? Model aur symptom batao, ya bill banana ho toh parts aur labour bolo.',
              'Gaadi ka naam aur problem batao ustaad—jaise "Swift pickup drop P0401", "brake awaaz", ya bill ke liye parts bolo.',
            ];
            const arr = lang === 'en' ? rotEn : rotHi;
            response = arr[consecutiveUnknownRef.current % arr.length];
          }

          addMessage('bot', response, null, lang);
          speak(response, lang, true);
          break;
        }
      }
    },
    [
      jobCard,
      currentDiagnostic,
      currentStep,
      saveJobToHistory,
      addMessage,
      speak,
      clearCheckInTimer,
      releaseScreenWakeLock,
      scheduleCheckIn,
    ]
  );

  // =============================================
  //  LLM STRUCTURED RESPONSE APPLIER
  // =============================================
  const applyLlmResult = useCallback(
    (result, providerName, fallbackLang) => {
      const candidateReply = result?.spoken_reply || result?.display_reply || '';
      const isCandidateHindi =
        /[\u0900-\u097F]/.test(candidateReply) ||
        /\b(hai|hain|karo|batao|dekho|pehle|gaadi|shukriya|rupaye|ustaad|chahiye|mein|kaunsi|kaise|theek)\b/i.test(
          candidateReply
        );
      const textBasedLang = candidateReply.length > 5 ? (isCandidateHindi ? 'hi' : 'en') : null;

      const lang =
        languageMode === 'en'
          ? 'en'
          : languageMode === 'hi'
            ? 'hi'
            : textBasedLang ||
              (result?.reply_lang === 'en' || result?.reply_lang === 'hi' ? result.reply_lang : fallbackLang);

      setLastActiveLang(lang);
      setActiveReasoningLabel(`${providerName.toUpperCase()} LLM`);

      if (result?.vehicle?.name) {
        setSessionVehicle(result.vehicle);
      }

      // Sync DTC Diagnostic Card
      if (result?.dtc_code && dtcDatabase[result.dtc_code.toUpperCase()]) {
        const dtc = dtcDatabase[result.dtc_code.toUpperCase()];
        const vLabel = result?.vehicle?.name
          ? `${result.vehicle.brand || ''} ${result.vehicle.name} ${result.vehicle.fuel || ''}`.trim()
          : sessionVehicle?.name || (lang === 'en' ? 'Vehicle' : 'Gaadi');

        if (!currentDiagnostic || currentDiagnostic.code !== dtc.code) {
          setCurrentDiagnostic({
            type: 'diagnostic',
            lang,
            code: dtc.code,
            title: lang === 'en' ? dtc.title : dtc.titleHi,
            titleEn: dtc.title,
            severity: dtc.severity,
            vehicle: vLabel,
            steps: dtc.steps,
            rootCauses: dtc.rootCauses,
          });
          setCurrentStep(0);
          setFaultOutcome('');
          setLastReading(null);
          setInspectorTab('diagnostic');
        }
      }

      if (result?.reading && typeof result.reading.value === 'number') {
        setLastReading(result.reading);
        setInspectorTab('diagnostic');
      }

      if (result?.advance_step && currentDiagnostic) {
        setCurrentStep((prev) => Math.min(currentDiagnostic.steps.length - 1, prev + 1));
      }

      if (result?.fault_isolated) {
        setFaultOutcome(result.fault_isolated);
        setInspectorTab('diagnostic');
      }

      // Sync Job Card
      if (result?.billing_update?.items?.length > 0 || result?.dispatch_whatsapp) {
        const nextItems = result?.billing_update?.items?.length
          ? result.billing_update.replace_all
            ? result.billing_update.items
            : null
          : null;

        let updatedCard;
        if (nextItems) {
          updatedCard = {
            id: jobCard?.id || 'JC-' + Date.now().toString(36).toUpperCase(),
            customer: result.billing_update.customer || jobCard?.customer || '',
            vehicle: result?.vehicle?.name || jobCard?.vehicle || currentDiagnostic?.vehicle || '',
            items: nextItems,
            total: nextItems.reduce((s, it) => s + (it.price || 0), 0),
            timestamp: jobCard?.timestamp || new Date().toISOString(),
            status: result.dispatch_whatsapp ? 'sent' : jobCard?.status || 'draft',
          };
        } else {
          updatedCard = createJobCard(
            {
              customer: result?.billing_update?.customer,
              vehicle: result?.vehicle,
              items: result?.billing_update?.items || [],
            },
            jobCard
          );
          if (result?.dispatch_whatsapp) {
            updatedCard.status = 'sent';
          }
        }
        if (!updatedCard.vehicle && currentDiagnostic?.vehicle) {
          updatedCard.vehicle = currentDiagnostic.vehicle;
        }
        setJobCard(updatedCard);
        saveJobToHistory(updatedCard);
        setInspectorTab('billing');
      }

      const nextStage = result?.should_close_session
        ? 'closed'
        : result?.goal_stage || goalStage;
      setGoalStage(nextStage);
      goalStageRef.current = nextStage;

      const displayText = result?.display_reply || result?.spoken_reply || 'Done.';
      const spokenText = result?.spoken_reply || displayText;

      addMessage('bot', displayText, null, lang);

      if (result?.should_close_session) {
        clearCheckInTimer();
        releaseScreenWakeLock();
        // In Hands-Free workshop mode, keep listening alive so mechanic can speak the next car
        speak(spokenText, lang, autoListenRef.current);
      } else {
        if (result?.dtc_code || currentDiagnostic || result?.advance_step) {
          scheduleCheckIn(checkInDelayRef.current);
        }
        speak(spokenText, lang, true);
      }
    },
    [
      languageMode,
      sessionVehicle,
      currentDiagnostic,
      jobCard,
      goalStage,
      saveJobToHistory,
      addMessage,
      speak,
      clearCheckInTimer,
      releaseScreenWakeLock,
      scheduleCheckIn,
    ]
  );

  // =============================================
  //  PROCESS INPUT (LLM FIRST, RULE ENGINE FALLBACK)
  // =============================================
  const isSpeakerEcho = (incoming, source = 'voice') => {
    if (source !== 'voice') return false;
    const prev = (lastBotSpokenTextRef.current || '')
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!prev) return false;

    // Check if within echo window (bot actively speaking or ended within last 4500ms)
    const timeSinceEnd = Date.now() - lastBotEndedAtRef.current;
    if (timeSinceEnd > 4500 && !isSpeakingRef.current && !ttsRef.current?.isSpeaking()) {
      return false;
    }

    const cleanIn = incoming
      .toLowerCase()
      .replace(/[^a-z0-9\s]/g, ' ')
      .replace(/\s+/g, ' ')
      .trim();
    if (!cleanIn) return true;

    // 1. Direct or substring containment (e.g. bot said "5050 rupees", mic hears "5050" or "rupees")
    if (prev.includes(cleanIn) || cleanIn.includes(prev)) {
      console.warn('[EchoRejection] Substring match suppressed:', cleanIn);
      return true;
    }

    // 2. Word-level acoustic overlap:
    const inWords = cleanIn.split(/\s+/).filter((w) => w.length >= 2);
    if (inWords.length > 0) {
      const botWords = new Set(prev.split(/\s+/).filter((w) => w.length >= 2));
      const matched = inWords.filter((w) => botWords.has(w)).length;
      if (matched / inWords.length >= 0.5) {
        console.warn('[EchoRejection] Word overlap suppressed:', cleanIn, `${matched}/${inWords.length}`);
        return true;
      }
    }

    return false;
  };

  const processInput = useCallback(
    async (text, source = 'voice') => {
      if (!text || !text.trim()) return;

      // Full-duplex barge-in: stop any active speech when user interacts
      stopSpeaking();

      if (isSpeakerEcho(text, source)) {
        if (autoListenRef.current && goalStageRef.current !== 'closed' && startListeningRef.current) {
          setTimeout(() => startListeningRef.current?.(), 300);
        }
        return;
      }

      const normalizedInput = text.trim().toLowerCase();
      // Rapid-fire duplicate / loop suppressor:
      // Prevents the same phrase (like "5000" or "rupees") from triggering back-to-back within 5 seconds
      if (
        normalizedInput === lastProcessedTextRef.current &&
        Date.now() - lastProcessedAtRef.current < 5000
      ) {
        console.warn('[LoopProtection] Rapid duplicate input suppressed:', text);
        return;
      }
      lastProcessedTextRef.current = normalizedInput;
      lastProcessedAtRef.current = Date.now();

      setSessionActive(true);
      clearCheckInTimer();
      checkInCountRef.current = 0;
      requestScreenWakeLock();

      if (goalStageRef.current === 'closed') {
        setGoalStage('understand');
        goalStageRef.current = 'understand';
      }

      // Run lightweight local entity parse for instant UI chips
      const localIntent = parseIntent(text, {
        hasDiagnostic: Boolean(currentDiagnostic),
        hasDraftBill: Boolean(jobCard && jobCard.items.length > 0 && jobCard.status === 'draft'),
        vehicle: sessionVehicle,
      });

      if (localIntent.type !== 'unknown') {
        consecutiveUnknownRef.current = 0;
      }

      const lang = resolveResponseLang(localIntent.lang);
      setLastActiveLang(lang);
      addMessage('user', text, localIntent, lang);

      // Instant fast-path for conversational utility intents (<5ms local latency)
      const isInstantUtility =
        localIntent.type === 'mic_check' ||
        localIntent.type === 'hold_on' ||
        localIntent.type === 'bot_identity' ||
        localIntent.type === 'bot_feedback' ||
        localIntent.type === 'repeat_step' ||
        localIntent.type === 'decline' ||
        localIntent.type === 'thank_you_ack';

      if (isInstantUtility) {
        setActiveReasoningLabel('Instant Fast-Path');
        handleLocalFallback(text, localIntent, lang);
        return;
      }

      const serverHasAny = Boolean(
        serverLlmProviders.groq ||
          serverLlmProviders.openai ||
          serverLlmProviders.gemini ||
          serverLlmProviders.ollama
      );
      const shouldTryLlm =
        llmMode === 'ollama' ||
        (llmMode !== 'local' && (serverHasAny || Boolean(llmKey && llmKey.trim())));

      if (shouldTryLlm) {
        setIsGeneratingLlm(true);
        try {
          const res = await fetch('/api/chat', {
            method: 'POST',
            headers: { 'Content-Type': 'application/json' },
            body: JSON.stringify({
              provider: llmMode,
              apiKey: llmKey || undefined,
              systemPrompt,
              message: text,
              history: conversation.slice(-8),
              context: {
                vehicle: sessionVehicle,
                diagnostic: currentDiagnostic,
                currentStep,
                jobCard,
                goalStage: goalStageRef.current,
                languageMode,
                detectedInputLanguage: lang,
              },
            }),
          });

          const data = await res.json();
          if (res.ok && data?.result) {
            setIsGeneratingLlm(false);
            applyLlmResult(data.result, data.provider, lang);
            return;
          }

          if (data?.error === 'key_not_set' && llmMode !== 'auto' && !warnedLlmKeyRef.current) {
            warnedLlmKeyRef.current = true;
            addMessage(
              'system',
              'LLM API key not set — falling back to local rule engine. Add your key in Settings -> Voice & LLM.'
            );
          } else if (res.status >= 500) {
            addMessage('system', `LLM notice: ${data?.message || 'Falling back to local rules.'}`);
          }
        } catch {
          // Network or server fallback
        } finally {
          setIsGeneratingLlm(false);
        }
      } else if (llmMode !== 'local' && llmMode !== 'auto' && !warnedLlmKeyRef.current) {
        warnedLlmKeyRef.current = true;
        addMessage(
          'system',
          `${llmMode.toUpperCase()} API key not set — running on local rule engine. Add key in Settings -> Voice & LLM.`
        );
      }

      setActiveReasoningLabel('Local Rules');
      handleLocalFallback(text, localIntent, lang);
    },
    [
      currentDiagnostic,
      jobCard,
      sessionVehicle,
      resolveResponseLang,
      addMessage,
      serverLlmProviders,
      llmMode,
      llmKey,
      systemPrompt,
      conversation,
      currentStep,
      languageMode,
      applyLlmResult,
      handleLocalFallback,
    ]
  );

  useEffect(() => {
    processInputRef.current = processInput;
  }, [processInput]);

  // =============================================
  //  VOICE CAPTURE (CONTINUOUS HANDS-FREE)
  // =============================================
  const releaseMicStream = useCallback(() => {
    if (mediaStreamRef.current) {
      try {
        mediaStreamRef.current.getTracks().forEach((t) => t.stop());
      } catch {}
      mediaStreamRef.current = null;
    }
    setMediaStream(null);
  }, []);

  const startBrowserListening = useCallback(() => {
    hasUserStartedVoiceRef.current = true;
    isManuallyStoppedRef.current = false;
    const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
    if (!SpeechRecognition) {
      addMessage('system', 'Browser Speech API unavailable. Use Chrome/Edge or click Simulator below.');
      return;
    }

    // Mutex lock: Never allow duplicate parallel recognition instances to be started
    if (recognitionRef.current || isStartingRecognitionRef.current) {
      return;
    }
    isStartingRecognitionRef.current = true;
    processedResultIndexRef.current = 0;
    lastSeenResultIndexRef.current = 0;

    if (goalStageRef.current === 'closed') {
      setGoalStage('understand');
      goalStageRef.current = 'understand';
    }

    stopSpeaking();

    // Release any lingering mediaStream from prior recordings so browser recognition has exclusive mic access
    releaseMicStream();

    const recognition = new SpeechRecognition();
    recognition.continuous = true; // Continuous listening prevents premature cutoff and flicker
    recognition.interimResults = true;
    // In Indian workshops, en-IN (Indian English) cleanly transcribes both English and Hinglish in Latin script.
    // Use hi-IN (Devanagari) ONLY if user explicitly selects 'hi' mode.
    recognition.lang = languageModeRef.current === 'hi' ? 'hi-IN' : 'en-IN';
    recognition.maxAlternatives = 1;

    recognition.onstart = () => {
      isStartingRecognitionRef.current = false;
      recognitionStartedAtRef.current = Date.now();
      setIsListening(true);
      setSessionActive(true);
      isRestartingRecognitionRef.current = false;
    };

    recognition.onresult = (event) => {
      lastSeenResultIndexRef.current = event.results.length;
      let finalTranscript = '';
      let interimTranscript = '';

      // Only iterate results from the current turn onwards (prevents accumulating past sentences)
      const startIndex = Math.min(processedResultIndexRef.current, event.results.length);
      for (let i = startIndex; i < event.results.length; i++) {
        const result = event.results[i];
        if (result.isFinal) {
          finalTranscript += result[0].transcript + ' ';
        } else {
          interimTranscript += result[0].transcript;
        }
      }

      const fullCandidate = (finalTranscript + interimTranscript).replace(/\s+/g, ' ').trim();
      if (!fullCandidate) return;

      // ==========================================================
      // 1. FULL-DUPLEX BARGE-IN & ECHO REJECTION
      // If the mechanic speaks while the bot is speaking aloud:
      // ==========================================================
      if (isSpeakingRef.current || ttsRef.current?.isSpeaking()) {
        const cleanSpoken = fullCandidate.toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();
        const cleanBot = (lastBotSpokenTextRef.current || '').toLowerCase().replace(/[^a-z0-9\s]/g, ' ').replace(/\s+/g, ' ').trim();

        // Echo check: test if incoming words simply echo the bot's own speaker output
        const spokenWords = cleanSpoken.split(/\s+/).filter((w) => w.length >= 2);
        const botWords = new Set(cleanBot.split(/\s+/).filter((w) => w.length >= 2));
        const matchCount = spokenWords.filter((w) => botWords.has(w)).length;
        const isEcho =
          cleanBot.includes(cleanSpoken) ||
          cleanSpoken.includes(cleanBot) ||
          (spokenWords.length > 0 && matchCount / spokenWords.length >= 0.5);

        if (!isEcho && spokenWords.length >= 1) {
          // Mechanic spoke a genuine new command! Immediately stop bot speech (barge-in priority)
          stopSpeaking();
          isBargeInActiveRef.current = true;
        } else {
          // Ignore acoustic speaker bleed
          return;
        }
      }

      // Update live visual transcript in real-time
      setLiveTranscript(fullCandidate);

      // ==========================================================
      // 2. PATIENT END-OF-THOUGHT TURN DEBOUNCE
      // Ensures the bot waits until the mechanic finishes saying
      // their complete thought, rather than cutting in prematurely.
      // ==========================================================
      if (turnDebounceTimerRef.current) {
        clearTimeout(turnDebounceTimerRef.current);
      }

      // If sentence ends with a dangling connector, preposition, or short fragment, allow generous breathing room
      const trimmedCandidate = fullCandidate.trim();
      const wordCount = trimmedCandidate ? trimmedCandidate.split(/\s+/).length : 0;
      const isShortFragment =
        wordCount <= 3 &&
        !/^(haan|nahi|ha|nahin|yes|no|wait|ruko|next|aage|shukriya|thanks|done)$/i.test(trimmedCandidate);
      const hasDanglingConnector = /\b(aur|to|ki|ke|ka|bhi|par|pe|lekin|ya|and|or|then|because|so|if|but|mera|iska|meri|iske|me|mein|hai|hoon|ko)\s*$/i.test(
        trimmedCandidate
      );

      // Patient turn debounce:
      // - 2200ms when sentence has trailing connectors or is a short phrase so mechanic can pause and continue speaking
      // - 1500ms for complete thoughts so speech is never cut off prematurely
      const debounceDelay = hasDanglingConnector || isShortFragment ? 2200 : 1500;

      turnDebounceTimerRef.current = setTimeout(() => {
        const committedText = fullCandidate.trim();
        speechBufferRef.current = '';
        setLiveTranscript('');
        turnDebounceTimerRef.current = null;

        // Advance index pointer so previous turns are NEVER re-read
        processedResultIndexRef.current = lastSeenResultIndexRef.current;

        if (committedText && committedText.length >= 2 && processInputRef.current) {
          noSpeechRetriesRef.current = 0;
          // Keep recognition alive across conversational turns without destroying audio handles
          processInputRef.current(committedText, 'voice');
          isBargeInActiveRef.current = false;
        }
      }, debounceDelay);
    };

    recognition.onerror = (event) => {
      // In Web Speech API, onerror is always followed by onend.
      // We do NOT trigger restart timers from onerror to eliminate duplicate restart storms!
      if (event.error === 'no-speech' || event.error === 'aborted') {
        return;
      }
      if (event.error === 'not-allowed') {
        hasUserStartedVoiceRef.current = false;
        isManuallyStoppedRef.current = true;
        isStartingRecognitionRef.current = false;
        rapidRestartCountRef.current = 0;
        setIsListening(false);
        setLiveTranscript('');
        addMessage('system', 'Microphone access denied. Allow mic access in browser settings.');
        return;
      }
      console.warn('[SpeechRecognition] Error encountered:', event.error);
    };

    recognition.onend = () => {
      recognitionRef.current = null;
      isStartingRecognitionRef.current = false;

      // If user hasn't clicked mic yet, clicked Stop manually, closed session, or turned off hands-free mode, cleanly stay stopped
      if (
        !hasUserStartedVoiceRef.current ||
        isManuallyStoppedRef.current ||
        !autoListenRef.current ||
        goalStageRef.current === 'closed'
      ) {
        setIsListening(false);
        setLiveTranscript('');
        rapidRestartCountRef.current = 0;
        return;
      }

      // Lifespan check to protect against rapid crash loops & screen flickering
      const lifespan = Date.now() - recognitionStartedAtRef.current;
      if (lifespan < 1200) {
        rapidRestartCountRef.current = (rapidRestartCountRef.current || 0) + 1;
      } else {
        rapidRestartCountRef.current = 0;
      }

      // If recognition crashed rapidly 3 times, gracefully halt to prevent screen flickering
      if (rapidRestartCountRef.current >= 3) {
        console.error('[SpeechRecognition] Rapid crash loop detected. Halting auto-restart.');
        hasUserStartedVoiceRef.current = false;
        isManuallyStoppedRef.current = true;
        rapidRestartCountRef.current = 0;
        setIsListening(false);
        setLiveTranscript('');
        addMessage('system', 'Microphone paused due to connection reset. Tap mic anytime to resume.');
        return;
      }

      // Throttled restart: back off to 1000ms if a rapid restart occurred; 350ms for normal quiet intervals
      const restartDelay = rapidRestartCountRef.current > 0 ? 1000 : 350;

      if (restartTimerRef.current) {
        clearTimeout(restartTimerRef.current);
      }

      isRestartingRecognitionRef.current = true;
      restartTimerRef.current = setTimeout(() => {
        isRestartingRecognitionRef.current = false;
        restartTimerRef.current = null;
        if (
          hasUserStartedVoiceRef.current &&
          !isManuallyStoppedRef.current &&
          autoListenRef.current &&
          goalStageRef.current !== 'closed'
        ) {
          try {
            if (startListeningRef.current) {
              startListeningRef.current();
            }
          } catch {
            // ignore
          }
        }
      }, restartDelay);
    };

    recognitionRef.current = recognition;
    try {
      recognition.start();
    } catch (err) {
      console.warn('[SpeechRecognition] Sync start error:', err);
      isStartingRecognitionRef.current = false;
      recognitionRef.current = null;
    }
  }, [addMessage, stopSpeaking, releaseMicStream]);

  const startWisprListening = useCallback(async () => {
    const hasKey = Boolean(serverWisprConfigured || (wisprKey && wisprKey.trim()));
    if (!hasKey) {
      setSessionActive(true);
      addMessage(
        'system',
        'Cloud STT is not configured. Falling back to built-in Browser Voice — or add a key in Settings.'
      );
      startBrowserListening();
      return;
    }

    try {
      stopSpeaking();
      const stream = await navigator.mediaDevices.getUserMedia({
        audio: { noiseSuppression: true, echoCancellation: true, autoGainControl: true },
      });
      setMediaStream(stream);

      const recorder = new MediaRecorder(stream);
      audioChunksRef.current = [];

      recorder.ondataavailable = (e) => {
        if (e.data.size > 0) audioChunksRef.current.push(e.data);
      };

      recorder.onstop = async () => {
        releaseMicStream();
        const blob = new Blob(audioChunksRef.current, { type: recorder.mimeType || 'audio/webm' });
        if (blob.size === 0) return;

        setIsProcessingWispr(true);
        try {
          const transcript = await transcribeWithWispr(blob, wisprKey);
          if (transcript && processInputRef.current) {
            processInputRef.current(transcript.trim());
          } else {
            addMessage('system', 'No speech detected by Wispr Flow. Try speaking closer to the mic.');
          }
        } catch (err) {
          addMessage('system', err.message);
        } finally {
          setIsProcessingWispr(false);
        }
      };

      mediaRecorderRef.current = recorder;
      recorder.start();
      setIsListening(true);
      setSessionActive(true);
    } catch {
      addMessage('system', 'Microphone permission denied for Wispr Flow recording.');
    }
  }, [serverWisprConfigured, wisprKey, addMessage, stopSpeaking, releaseMicStream, startBrowserListening]);

  const stopListening = useCallback(() => {
    hasUserStartedVoiceRef.current = false;
    isManuallyStoppedRef.current = true;
    noSpeechRetriesRef.current = 99;
    if (restartTimerRef.current) {
      clearTimeout(restartTimerRef.current);
      restartTimerRef.current = null;
    }
    rapidRestartCountRef.current = 0;
    isStartingRecognitionRef.current = false;
    isRestartingRecognitionRef.current = false;

    if (turnDebounceTimerRef.current) {
      clearTimeout(turnDebounceTimerRef.current);
      turnDebounceTimerRef.current = null;
    }
    speechBufferRef.current = '';
    if (recognitionRef.current) {
      try {
        recognitionRef.current.abort();
      } catch {}
      recognitionRef.current = null;
    }
    if (mediaRecorderRef.current && mediaRecorderRef.current.state !== 'inactive') {
      try {
        mediaRecorderRef.current.stop();
      } catch {}
      mediaRecorderRef.current = null;
    }
    setIsListening(false);
    setLiveTranscript('');
    processedResultIndexRef.current = 0;
    lastSeenResultIndexRef.current = 0;
    releaseMicStream();
  }, [releaseMicStream]);

  const toggleListening = useCallback(() => {
    noSpeechRetriesRef.current = 0;
    consecutiveUnknownRef.current = 0;
    if (isListening || isStartingRecognitionRef.current) {
      stopListening();
    } else {
      hasUserStartedVoiceRef.current = true;
      isManuallyStoppedRef.current = false;
      if (voiceEngine === 'wispr') startWisprListening();
      else startBrowserListening();
    }
  }, [isListening, voiceEngine, stopListening, startWisprListening, startBrowserListening]);

  useEffect(() => {
    startListeningRef.current = voiceEngine === 'wispr' ? startWisprListening : startBrowserListening;
  }, [voiceEngine, startWisprListening, startBrowserListening]);

  const startNewSession = useCallback(() => {
    stopListening();
    stopSpeaking();
    clearCheckInTimer();
    releaseScreenWakeLock();
    checkInCountRef.current = 0;
    setAmbientDuration(0);
    consecutiveUnknownRef.current = 0;
    setConversation([]);
    setCurrentDiagnostic(null);
    setSessionVehicle(null);
    setCurrentStep(0);
    setFaultOutcome('');
    setLastReading(null);
    setJobCard(null);
    setSessionActive(false);
    setGoalStage('understand');
    goalStageRef.current = 'understand';
    setLiveTranscript('');
  }, [stopListening, stopSpeaking, clearCheckInTimer, releaseScreenWakeLock]);

  const handleSelectDtcFromSidebar = (code) => {
    const dtc = dtcDatabase[code];
    if (!dtc) return;
    const useEn = languageMode === 'en' || (languageMode === 'auto' && lastActiveLang === 'en');
    processInput(
      useEn
        ? `Vehicle has check engine light and code ${code}`
        : `Gaadi me check engine light aa rahi hai aur code ${code} hai`
    );
    setMobileTab('workbench');
  };

  const handleSelectJobFromSidebar = (savedJob) => {
    setJobCard(savedJob);
    setInspectorTab('billing');
    setMobileTab('workbench');
    setSessionActive(true);
  };

  const handleRemoveBillItem = (idx) => {
    if (!jobCard) return;
    const nextItems = jobCard.items.filter((_, i) => i !== idx);
    const nextTotal = nextItems.reduce((sum, item) => sum + (item.price || 0), 0);
    const updated = { ...jobCard, items: nextItems, total: nextTotal };
    setJobCard(updated);
    saveJobToHistory(updated);
  };

  const handleTextSubmit = (e) => {
    e.preventDefault();
    if (!textInput.trim()) return;
    const txt = textInput.trim();
    setTextInput('');
    processInput(txt, 'keyboard');
  };

  const handleSaveUpi = (upi) => {
    setMerchantUpi(upi);
    localStorage.setItem('bolmechanic_upi', upi);
  };

  const handleSaveGarage = (name) => {
    setGarageName(name);
    localStorage.setItem('bolmechanic_garage', name);
  };

  const handleSaveLlmMode = (mode) => {
    setLlmMode(mode);
    warnedLlmKeyRef.current = false;
    localStorage.setItem('bolmechanic_llm_mode', mode);
  };

  const handleSaveLlmKey = (key) => {
    setLlmKey(key);
    warnedLlmKeyRef.current = false;
    localStorage.setItem('bolmechanic_llm_key', key);
  };

  const handleSaveSystemPrompt = (prompt) => {
    setSystemPrompt(prompt);
    localStorage.setItem('bolmechanic_system_prompt', prompt);
  };

  const statusInfo =
    goalStage === 'closed'
      ? { label: 'Goal Achieved (Closed)', color: 'text-emerald-400', dot: 'bg-emerald-400' }
      : isGeneratingLlm
        ? { label: 'LLM Reasoning...', color: 'text-amber-400', dot: 'bg-amber-400 animate-pulse' }
        : isListening
          ? { label: 'Listening (Hands-Free)', color: 'text-red-400', dot: 'bg-red-500 animate-ping' }
          : isProcessingWispr
            ? { label: 'Transcribing', color: 'text-orange-400', dot: 'bg-orange-400 animate-pulse' }
            : isSpeaking
              ? { label: 'Speaking', color: 'text-cyan-400', dot: 'bg-cyan-400 animate-pulse' }
              : { label: 'Ready', color: 'text-emerald-400', dot: 'bg-emerald-400' };

  const activeDemoItems = DEMO_SCRIPTS[demoLangTab] || DEMO_SCRIPTS.en;
  const activeGoalIdx = GOAL_STEPS.findIndex((s) => s.id === goalStage);
  const hasAnyLlm = Boolean(
    llmMode !== 'local' &&
      (serverLlmProviders.groq ||
        serverLlmProviders.openai ||
        serverLlmProviders.gemini ||
        (llmKey && llmKey.trim()))
  );

  return (
    <div className="min-h-screen lg:h-screen flex flex-col lg:overflow-hidden">
      {/* Top Command Header */}
      <header className="sticky top-0 z-40 h-14 flex-shrink-0 bg-[#07090d]/90 backdrop-blur-md border-b border-white/10">
        <div className="max-w-[1440px] mx-auto h-full px-4 flex items-center justify-between gap-3">
          {/* Brand */}
          <div className="flex items-center gap-2.5">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-br from-orange-500 to-amber-600 flex items-center justify-center shadow-lg shadow-orange-500/20">
              <Wrench className="w-4 h-4 text-white" />
            </div>
            <div>
              <div className="flex items-center gap-1.5">
                <h1 className="text-white font-bold text-sm sm:text-base tracking-tight">BolMechanic</h1>
                <span className="hidden sm:inline-block text-[10px] font-semibold px-1.5 py-0.5 rounded bg-orange-500/15 text-orange-400 border border-orange-500/30">
                  WORKSHOP OS
                </span>
              </div>
              <p className="text-[11px] text-slate-400 leading-none truncate max-w-[150px] sm:max-w-none">
                {garageName} • Zero-Touch Copilot
              </p>
            </div>
          </div>

          {/* Controls */}
          <div className="flex items-center gap-2">
            {/* Ambient Work Bay Active Badge */}
            {sessionActive && goalStage !== 'closed' && (
              <div
                className="hidden md:inline-flex items-center gap-1.5 px-2.5 py-1 rounded-lg bg-emerald-500/10 border border-emerald-500/30 text-emerald-300 text-xs font-mono"
                title="Ambient 1–3 Hour Session Active: Screen WakeLock on, continuous hands-free listening"
              >
                <span className="w-2 h-2 rounded-full bg-emerald-400 animate-pulse" />
                <Clock className="w-3 h-3 text-emerald-400" />
                <span>Bay: {formatAmbientDuration(ambientDuration)}</span>
                {isWakeLockActive && (
                  <span className="text-[9px] px-1 py-0.5 rounded bg-emerald-400/20 text-emerald-200 uppercase font-semibold">
                    WakeLock
                  </span>
                )}
              </div>
            )}

            {/* Quick Language Switcher Pill */}
            <div className="inline-flex items-center bg-[#0e1219] border border-white/10 rounded-lg p-0.5 text-[11px] font-semibold">
              {[
                { id: 'auto', label: 'Auto' },
                { id: 'en', label: 'EN' },
                { id: 'hi', label: 'HI' },
              ].map((opt) => (
                <button
                  key={opt.id}
                  type="button"
                  onClick={() => setLanguageMode(opt.id)}
                  className={`px-2 py-1 rounded-md transition-all ${
                    languageMode === opt.id
                      ? 'bg-orange-500 text-white'
                      : 'text-slate-400 hover:text-white'
                  }`}
                >
                  {opt.label}
                </button>
              ))}
            </div>

            {/* LLM Status Pill */}
            <button
              type="button"
              onClick={() => {
                setSettingsTab('engines');
                setSettingsOpen(true);
              }}
              className={`hidden lg:inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border transition-all ${
                hasAnyLlm
                  ? 'bg-emerald-500/10 border-emerald-500/30 text-emerald-300'
                  : 'bg-[#0e1219] border-white/10 text-slate-300 hover:border-orange-500/40'
              }`}
            >
              <Brain className="w-3.5 h-3.5 text-orange-400" />
              <span>{hasAnyLlm ? activeReasoningLabel : 'LLM: Add Key (Rules Active)'}</span>
            </button>

            {/* Prompt Studio Quick Button */}
            <button
              type="button"
              onClick={() => {
                setSettingsTab('prompt');
                setSettingsOpen(true);
              }}
              title="Inspect and edit System Prompt"
              className="hidden md:inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg bg-[#0e1219] border border-white/10 hover:border-orange-500/40 text-slate-200 transition-all"
            >
              <Terminal className="w-3.5 h-3.5 text-cyan-400" />
              <span>Prompt Studio</span>
            </button>

            <button
              type="button"
              onClick={() => setAutoListen((v) => !v)}
              title="Automatically re-open mic until conversation goal is achieved"
              className={`hidden sm:inline-flex items-center gap-1.5 text-xs px-2.5 py-1.5 rounded-lg border transition-all ${
                autoListen
                  ? 'bg-emerald-500/15 border-emerald-500/40 text-emerald-300'
                  : 'bg-[#0e1219] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Radio className="w-3.5 h-3.5" />
              <span>Hands-Free: {autoListen ? 'ON' : 'OFF'}</span>
            </button>

            {sessionActive && (
              <button
                type="button"
                onClick={startNewSession}
                className="inline-flex items-center gap-1 text-xs px-2.5 py-1.5 rounded-lg bg-[#0e1219] border border-white/10 text-slate-300 hover:text-white hover:border-orange-500/40 transition-all"
              >
                <RotateCcw className="w-3.5 h-3.5" />
                <span className="hidden sm:inline">New Vehicle</span>
              </button>
            )}

            <button
              type="button"
              onClick={() => setShowTextBar((v) => !v)}
              title="Toggle keyboard simulator"
              className={`p-2 rounded-lg border transition-all ${
                showTextBar
                  ? 'bg-orange-500/15 border-orange-500/50 text-orange-400'
                  : 'bg-[#0e1219] border-white/10 text-slate-400 hover:text-white'
              }`}
            >
              <Keyboard className="w-4 h-4" />
            </button>

            <button
              type="button"
              onClick={() => {
                setSettingsTab('engines');
                setSettingsOpen(true);
              }}
              title="Voice, LLM & Prompt Settings"
              className="p-2 rounded-lg bg-[#0e1219] border border-white/10 text-slate-400 hover:text-white transition-all"
            >
              <Settings className="w-4 h-4" />
            </button>
          </div>
        </div>
      </header>

      {/* Mobile Tab Switcher */}
      <div className="lg:hidden sticky top-14 z-30 bg-[#07090d]/95 border-b border-white/10 px-3 py-2 grid grid-cols-3 gap-1.5">
        <button
          type="button"
          onClick={() => setMobileTab('copilot')}
          className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
            mobileTab === 'copilot' ? 'bg-orange-500 text-white' : 'bg-[#0e1219] text-slate-400'
          }`}
        >
          <Mic className="w-3.5 h-3.5" /> Voice
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('workbench')}
          className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
            mobileTab === 'workbench' ? 'bg-orange-500 text-white' : 'bg-[#0e1219] text-slate-400'
          }`}
        >
          <Cpu className="w-3.5 h-3.5" /> Bay ({currentDiagnostic || jobCard ? '1' : '0'})
        </button>
        <button
          type="button"
          onClick={() => setMobileTab('garage')}
          className={`py-1.5 rounded-lg text-xs font-semibold flex items-center justify-center gap-1.5 ${
            mobileTab === 'garage' ? 'bg-orange-500 text-white' : 'bg-[#0e1219] text-slate-400'
          }`}
        >
          <FileText className="w-3.5 h-3.5" /> OBD &amp; Log
        </button>
      </div>

      {/* Main 3-Column Command Center */}
      <div className="flex-1 max-w-[1440px] w-full mx-auto px-3 sm:px-4 py-4 grid grid-cols-1 lg:grid-cols-[280px_1fr_390px] gap-4 lg:overflow-hidden min-h-0">
        {/* LEFT COLUMN */}
        <div
          className={`${
            mobileTab === 'garage' ? 'flex flex-col' : 'hidden'
          } lg:flex lg:flex-col lg:overflow-y-auto min-h-0`}
        >
          <WorkshopSidebar
            jobHistory={jobHistory}
            activeDtcCode={currentDiagnostic?.code}
            onSelectDtc={handleSelectDtcFromSidebar}
            onSelectJob={handleSelectJobFromSidebar}
          />
        </div>

        {/* CENTER COLUMN */}
        <section
          className={`${
            mobileTab === 'copilot' ? 'flex' : 'hidden'
          } lg:flex flex-col glass-panel rounded-2xl overflow-hidden min-h-[72vh] lg:min-h-0`}
        >
          {/* Voice Stream Header */}
          <div className="px-4 py-2.5 border-b border-white/10 bg-[#0b0e14] flex items-center justify-between">
            <div className="flex items-center gap-2 flex-wrap">
              <span className={`w-2 h-2 rounded-full ${statusInfo.dot}`} />
              <span className={`text-xs font-semibold ${statusInfo.color}`}>{statusInfo.label}</span>
              <span className="text-slate-600">•</span>
              <span className="text-[11px] text-slate-400 inline-flex items-center gap-1">
                <ShieldCheck className="w-3 h-3 text-emerald-400" />
                {languageMode === 'auto'
                  ? `Auto-Match (${lastActiveLang === 'en' ? 'English' : 'Hinglish'})`
                  : languageMode === 'en'
                    ? 'English (en-IN)'
                    : 'Hinglish (hi-IN)'}
              </span>
              <span className="text-slate-600 hidden sm:inline">•</span>
              <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-slate-400">
                {voiceEngine === 'wispr' ? (
                  <Zap className="w-3 h-3 text-orange-400" />
                ) : (
                  <Globe className="w-3 h-3 text-cyan-400" />
                )}
                {voiceEngine === 'wispr' ? 'Wispr STT' : 'Web Speech'}
              </span>
              {sessionActive && goalStage !== 'closed' && (
                <>
                  <span className="text-slate-600 hidden sm:inline">•</span>
                  <span className="hidden sm:inline-flex items-center gap-1 text-[11px] text-emerald-400 font-mono">
                    <Clock className="w-3 h-3 text-emerald-400" />
                    <span>Bay: {formatAmbientDuration(ambientDuration)} (1–3h mode)</span>
                  </span>
                </>
              )}
            </div>

            {isSpeaking && (
              <button
                type="button"
                onClick={stopSpeaking}
                className="inline-flex items-center gap-1 text-[11px] px-2 py-1 rounded-md bg-red-500/15 text-red-400 border border-red-500/30 hover:bg-red-500/25"
              >
                <VolumeX className="w-3 h-3" /> Stop Audio
              </button>
            )}
          </div>

          {/* Goal Progress Strip */}
          {sessionActive && (
            <div className="px-4 py-2 border-b border-white/10 bg-[#090c12] flex items-center justify-between gap-2 overflow-x-auto">
              <span className="inline-flex items-center gap-1 text-[10px] font-semibold uppercase tracking-wider text-slate-400 flex-shrink-0">
                <Target className="w-3 h-3 text-orange-400" /> Session Goal:
              </span>
              <div className="flex items-center gap-1.5">
                {GOAL_STEPS.map((gs, idx) => {
                  const isDone = idx < activeGoalIdx || goalStage === 'closed';
                  const isCurrent = idx === activeGoalIdx && goalStage !== 'closed';
                  return (
                    <span
                      key={gs.id}
                      className={`text-[10px] font-medium px-2 py-0.5 rounded-full whitespace-nowrap border ${
                        isDone
                          ? 'bg-emerald-500/15 border-emerald-500/30 text-emerald-300'
                          : isCurrent
                            ? 'bg-orange-500/15 border-orange-500/40 text-orange-300'
                            : 'bg-white/[0.03] border-white/5 text-slate-500'
                      }`}
                    >
                      {isDone ? '✓ ' : ''}
                      {gs.label}
                    </span>
                  );
                })}
              </div>
            </div>
          )}

          {/* Conversation Scroll Area */}
          <div className="flex-1 overflow-y-auto p-4 space-y-1">
            {!sessionActive ? (
              <div className="h-full flex flex-col items-center justify-center text-center py-6 fade-in">
                <div className="w-14 h-14 rounded-2xl bg-gradient-to-br from-orange-500/20 to-amber-500/10 border border-orange-500/30 flex items-center justify-center mb-4">
                  <Sparkles className="w-7 h-7 text-orange-400" />
                </div>
                <h2 className="text-white text-xl sm:text-2xl font-bold tracking-tight mb-2">
                  Continuous Hands-Free Copilot
                </h2>
                <p className="text-slate-400 text-xs sm:text-sm max-w-md mb-5 leading-relaxed">
                  Tap the mic once and speak in <strong>English</strong> or <strong>Hinglish</strong>. Supports live LLM reasoning (Groq / OpenAI / Gemini) with your editable System Prompt, or zero-key local rules.
                </p>

                {!isSpeechSupported && (
                  <div className="bg-amber-500/10 border border-amber-500/30 rounded-xl px-4 py-2.5 mb-5 max-w-md">
                    <p className="text-amber-300 text-xs">
                      Browser speech API unavailable here. Use Chrome/Edge for mic input, or click any step below to simulate the full live flow.
                    </p>
                  </div>
                )}

                <div className="w-full max-w-lg bg-[#090c12] border border-white/10 rounded-2xl p-4 text-left">
                  <div className="flex items-center justify-between mb-3">
                    <p className="text-[11px] font-semibold uppercase tracking-wider text-orange-400 flex items-center gap-1.5">
                      <Play className="w-3 h-3" /> End-to-End Voice Flow (Speak or Click)
                    </p>
                    <div className="inline-flex bg-[#111622] rounded-lg p-0.5 text-[10px] font-semibold">
                      <button
                        type="button"
                        onClick={() => setDemoLangTab('en')}
                        className={`px-2 py-0.5 rounded-md ${
                          demoLangTab === 'en' ? 'bg-orange-500 text-white' : 'text-slate-400'
                        }`}
                      >
                        English
                      </button>
                      <button
                        type="button"
                        onClick={() => setDemoLangTab('hi')}
                        className={`px-2 py-0.5 rounded-md ${
                          demoLangTab === 'hi' ? 'bg-orange-500 text-white' : 'text-slate-400'
                        }`}
                      >
                        Hinglish
                      </button>
                    </div>
                  </div>
                  <div className="space-y-2">
                    {activeDemoItems.map((item, i) => (
                      <button
                        key={i}
                        type="button"
                        onClick={() => processInput(item.text, 'sample')}
                        className="w-full text-left p-2.5 rounded-xl bg-[#111622] hover:bg-white/[0.06] border border-white/5 hover:border-orange-500/40 transition-all flex items-start gap-3 group"
                      >
                        <span className="text-[10px] font-mono font-bold px-2 py-0.5 rounded bg-orange-500/15 text-orange-400 flex-shrink-0 mt-0.5">
                          {item.step}
                        </span>
                        <span className="text-xs sm:text-sm text-slate-200 group-hover:text-white">
                          &ldquo;{item.text}&rdquo;
                        </span>
                      </button>
                    ))}
                  </div>
                </div>
              </div>
            ) : (
              <div className="space-y-2.5" translate="no">
                <div className="space-y-2">
                  {conversation.map((msg, index) => (
                    <ConversationBubble
                      key={msg.id || `msg-${index}`}
                      message={msg}
                      onReplay={(txt, msgLang) => speak(txt, msgLang || 'en', false)}
                    />
                  ))}
                </div>

                {goalStage === 'closed' && (
                  <div key="goal-closed-banner" className="mt-4 p-4 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-between gap-3 slide-up">
                    <div className="flex items-center gap-2.5">
                      <CheckCircle2 className="w-5 h-5 text-emerald-400 flex-shrink-0" />
                      <div>
                        <p className="text-sm font-bold text-emerald-300">
                          <span>Goal Achieved — Hands-Free Session Closed</span>
                        </p>
                        <p className="text-xs text-slate-300 mt-0.5">
                          <span>Tap the mic anytime to start a new vehicle, or reset the bay.</span>
                        </p>
                      </div>
                    </div>
                    <button
                      type="button"
                      onClick={startNewSession}
                      className="px-3 py-1.5 rounded-xl bg-emerald-500 hover:bg-emerald-600 text-white text-xs font-semibold flex-shrink-0"
                    >
                      Next Vehicle
                    </button>
                  </div>
                )}
              </div>
            )}

            <div className="mt-2 min-h-0" translate="no">
              {(liveTranscript || isProcessingWispr || isGeneratingLlm) ? (
                <div className="p-3 rounded-xl bg-orange-500/10 border border-orange-500/30 slide-up">
                  <p className="text-orange-400 text-[11px] font-semibold uppercase tracking-wider mb-1">
                    <span>
                      {isGeneratingLlm
                        ? 'Generating Conversational AI Response...'
                        : isProcessingWispr
                          ? 'Transcribing via Wispr Flow...'
                          : 'Live Transcript'}
                    </span>
                  </p>
                  {liveTranscript ? (
                    <p className="text-white text-sm italic">
                      <span>{liveTranscript}</span>
                    </p>
                  ) : null}
                </div>
              ) : null}
            </div>

            <div ref={conversationEndRef} />
          </div>

          {/* Bottom Voice Dock */}
          <div className="p-3 sm:p-4 border-t border-white/10 bg-[#0b0e14]">
            {showTextBar && (
              <div className="mb-3 space-y-2">
                {sessionActive && (
                  <div className="flex flex-wrap gap-1.5">
                    {activeDemoItems.map((item, idx) => (
                      <button
                        key={idx}
                        type="button"
                        onClick={() => processInput(item.text, 'sample')}
                        className="text-[11px] px-2.5 py-1 rounded-full bg-[#121722] border border-white/10 text-slate-300 hover:text-white hover:border-orange-500/50"
                      >
                        {item.step}
                      </button>
                    ))}
                  </div>
                )}
                <form onSubmit={handleTextSubmit} className="flex gap-2">
                  <input
                    type="text"
                    value={textInput}
                    onChange={(e) => setTextInput(e.target.value)}
                    placeholder="Type English or Hinglish command to test..."
                    className="flex-1 bg-[#121722] border border-white/10 rounded-xl px-3 py-2 text-xs sm:text-sm text-white placeholder-slate-500 focus:outline-none focus:border-orange-500"
                  />
                  <button
                    type="submit"
                    className="px-4 py-2 rounded-xl bg-orange-500 hover:bg-orange-600 text-white text-xs font-semibold inline-flex items-center gap-1.5"
                  >
                    <Send className="w-3.5 h-3.5" /> Send
                  </button>
                </form>
              </div>
            )}

            <div className="flex items-center justify-center gap-3 sm:gap-6">
              <div className="hidden sm:block">
                <AudioVisualizer
                  isListening={isListening}
                  isSpeaking={isSpeaking}
                  mediaStream={voiceEngine === 'wispr' ? mediaStream : null}
                />
              </div>

              <div className="flex flex-col items-center">
                <MicButton
                  isListening={isListening}
                  isProcessing={isProcessingWispr || isGeneratingLlm}
                  onClick={toggleListening}
                  disabled={!isSpeechSupported && voiceEngine === 'browser'}
                />
                <span className="text-[11px] text-slate-400 mt-1.5 font-medium text-center">
                  {isListening
                    ? isSpeaking
                      ? 'Copilot speaking — speak anytime to interrupt'
                      : 'Listening in bay — speak English or Hinglish'
                    : isGeneratingLlm
                      ? 'Thinking...'
                      : isProcessingWispr
                        ? 'Processing audio...'
                        : autoListen
                          ? 'Tap once for continuous hands-free mode'
                          : 'Tap mic & speak English or Hinglish'}
                </span>
              </div>

              <div className="hidden sm:block transform scale-x-[-1]">
                <AudioVisualizer
                  isListening={isListening}
                  isSpeaking={isSpeaking}
                  mediaStream={voiceEngine === 'wispr' ? mediaStream : null}
                />
              </div>
            </div>
          </div>
        </section>

        {/* RIGHT COLUMN: Diagnostic & Job Card Workbench */}
        <aside
          className={`${
            mobileTab === 'workbench' ? 'flex' : 'hidden'
          } lg:flex flex-col gap-3 lg:overflow-y-auto min-h-0`}
        >
          <div className="glass-panel rounded-2xl p-1.5 grid grid-cols-2 gap-1.5 flex-shrink-0">
            <button
              type="button"
              onClick={() => setInspectorTab('diagnostic')}
              className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                inspectorTab === 'diagnostic'
                  ? 'bg-orange-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <Cpu className="w-3.5 h-3.5" />
              Diagnostics
              {currentDiagnostic && <span className="w-1.5 h-1.5 rounded-full bg-cyan-300" />}
            </button>
            <button
              type="button"
              onClick={() => setInspectorTab('billing')}
              className={`py-2 px-3 rounded-xl text-xs font-semibold flex items-center justify-center gap-1.5 transition-all ${
                inspectorTab === 'billing'
                  ? 'bg-orange-500 text-white shadow'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <FileText className="w-3.5 h-3.5" />
              Job Card {jobCard?.items?.length ? `(₹${jobCard.total})` : ''}
            </button>
          </div>

          {inspectorTab === 'diagnostic' && (
            <>
              {currentDiagnostic && currentDiagnostic.type === 'diagnostic' ? (
                <DiagnosticCard
                  diagnostic={currentDiagnostic}
                  currentStep={currentStep}
                  faultOutcome={faultOutcome}
                  lastReading={lastReading}
                  onStepClick={(step) => setCurrentStep(step)}
                  onSpeakStep={(txt, lang) => speak(txt, lang || currentDiagnostic.lang || 'en', false)}
                />
              ) : (
                <div className="glass-panel rounded-2xl p-5 text-center">
                  <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3">
                    <Cpu className="w-5 h-5 text-slate-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">Diagnostic Workbench Ready</h3>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    Speak a vehicle symptom or OBD-II code (or click a fault from the left index) to launch guided inspection steps and live multimeter telemetry.
                  </p>
                </div>
              )}
            </>
          )}

          {inspectorTab === 'billing' && (
            <>
              {jobCard && jobCard.items.length > 0 ? (
                <JobCardDisplay
                  jobCard={jobCard}
                  garageName={garageName}
                  merchantUpi={merchantUpi}
                  onSendWhatsApp={() => {
                    const updated = { ...jobCard, status: 'sent' };
                    setJobCard(updated);
                    saveJobToHistory(updated);
                  }}
                  onRemoveItem={handleRemoveBillItem}
                />
              ) : (
                <div className="glass-panel rounded-2xl p-5 text-center">
                  <div className="w-11 h-11 rounded-xl bg-white/5 border border-white/10 flex items-center justify-center mx-auto mb-3">
                    <FileText className="w-5 h-5 text-slate-400" />
                  </div>
                  <h3 className="text-sm font-semibold text-white">Job Card &amp; UPI Stand-by</h3>
                  <p className="text-xs text-slate-400 mt-1.5 leading-relaxed">
                    Dictate replaced parts, customer name, and labour charges to generate an itemized WhatsApp receipt with a live scannable UPI QR code.
                  </p>
                </div>
              )}
            </>
          )}
        </aside>
      </div>

      {/* Settings & Prompt Studio Modal */}
      <SettingsModal
        isOpen={settingsOpen}
        initialTab={settingsTab}
        onClose={() => setSettingsOpen(false)}
        voiceEngine={voiceEngine}
        onChangeEngine={setVoiceEngine}
        wisprKey={wisprKey}
        onSaveWisprKey={setWisprKey}
        serverWisprConfigured={serverWisprConfigured}
        llmMode={llmMode}
        onChangeLlmMode={handleSaveLlmMode}
        llmKey={llmKey}
        onSaveLlmKey={handleSaveLlmKey}
        serverLlmProviders={serverLlmProviders}
        systemPrompt={systemPrompt}
        onSaveSystemPrompt={handleSaveSystemPrompt}
        garageName={garageName}
        onSaveGarageName={handleSaveGarage}
        merchantUpi={merchantUpi}
        onSaveMerchantUpi={handleSaveUpi}
        speechLang={languageMode}
        onChangeSpeechLang={setLanguageMode}
        autoListen={autoListen}
        onToggleAutoListen={setAutoListen}
        proactiveCheckIns={proactiveCheckIns}
        onToggleProactiveCheckIns={setProactiveCheckIns}
        checkInDelay={checkInDelay}
        onChangeCheckInDelay={setCheckInDelay}
        isWakeLockActive={isWakeLockActive}
      />
    </div>
  );
}
