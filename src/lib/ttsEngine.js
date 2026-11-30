// BolMechanic - Text-to-Speech Engine
// Speaks responses in matching English (en-IN) or Hindi (hi-IN) voice with strict persona gender consistency

function isFemaleVoice(v) {
  if (!v || !v.name) return false;
  const n = v.name.toLowerCase();
  if (
    /(female|woman|girl|heera|kalpana|swara|neerja|zira|hazel|susan|catherine|jenny|aria|sonia|aditi|priya|sangeeta|kavya|shruti|ananya|natasha|sita|radha|veena)/i.test(
      n
    )
  ) {
    return true;
  }
  if (/(male|man|boy|ravi|hemant|madhav|david|mark|george|guy|prabhat|richard|james)/i.test(n)) {
    return false;
  }
  if (n.startsWith('google') && !n.includes('male')) {
    return true;
  }
  return false;
}

function isMaleVoice(v) {
  if (!v || !v.name) return false;
  const n = v.name.toLowerCase();
  if (/(male|man|boy|ravi|hemant|madhav|david|mark|george|guy|prabhat|richard|james)/i.test(n)) {
    return true;
  }
  if (isFemaleVoice(v)) {
    return false;
  }
  return false;
}

// Global audio unlocker: un-mutes HTML5 Audio element permissions on first user gesture
if (typeof window !== 'undefined') {
  const unlockAudioPermission = () => {
    try {
      const silent = new Audio(
        'data:audio/wav;base64,UklGRigAAABXQVZFZm10IBIAAAABAAEARKwAAIhYAQACABAAAABkYXRhAgAAAAEA'
      );
      silent.play().catch(() => {});
    } catch {}
    window.removeEventListener('pointerdown', unlockAudioPermission);
    window.removeEventListener('keydown', unlockAudioPermission);
  };
  window.addEventListener('pointerdown', unlockAudioPermission, { passive: true });
  window.addEventListener('keydown', unlockAudioPermission, { passive: true });
}

class TTSEngine {
  constructor() {
    this.synth = typeof window !== 'undefined' ? window.speechSynthesis : null;
    this.currentUtterance = null;
    this.currentAudio = null;
    this.hindiVoice = null;
    this.englishVoice = null;
    this.initialized = false;
    this.speaking = false;
  }

  init() {
    if (this.initialized || !this.synth) return;

    const loadVoices = () => {
      const voices = this.synth.getVoices();
      if (!voices || voices.length === 0) return;

      const hiVoices = voices.filter((v) => v.lang === 'hi-IN' || v.lang.startsWith('hi'));
      const enInVoices = voices.filter((v) => v.lang === 'en-IN');
      const allEnVoices = voices.filter((v) => v.lang.startsWith('en'));

      // 1. Select Hindi voice (Kalpana / Google हिन्दी are female)
      const femaleHi = hiVoices.find(isFemaleVoice);
      this.hindiVoice = femaleHi || hiVoices[0] || voices.find((v) => v.lang.startsWith('hi'));

      // 2. Detect target gender based on selected Hindi voice to ensure 100% persona gender consistency
      const targetFemale = this.hindiVoice ? isFemaleVoice(this.hindiVoice) : true;

      // 3. Select English voice matching the EXACT SAME GENDER (never switch female <-> male mid-flow)
      if (targetFemale) {
        this.englishVoice =
          enInVoices.find(isFemaleVoice) ||
          allEnVoices.find(isFemaleVoice) ||
          voices.find(isFemaleVoice) ||
          enInVoices[0] ||
          allEnVoices[0];
      } else {
        this.englishVoice =
          enInVoices.find(isMaleVoice) ||
          allEnVoices.find(isMaleVoice) ||
          voices.find(isMaleVoice) ||
          enInVoices[0] ||
          allEnVoices[0];
      }

      if (!this.hindiVoice) {
        this.hindiVoice = this.englishVoice;
      }
    };

    loadVoices();
    if (this.synth.onvoiceschanged !== undefined) {
      this.synth.onvoiceschanged = loadVoices;
    }
    this.initialized = true;
  }

  async speak(text, langOrOnEnd = 'hi-IN', maybeOnEnd = null) {
    let lang = 'hi-IN';
    let onEnd = maybeOnEnd;
    if (typeof langOrOnEnd === 'function') {
      onEnd = langOrOnEnd;
    } else if (typeof langOrOnEnd === 'string') {
      lang = langOrOnEnd === 'en' ? 'en-IN' : langOrOnEnd === 'hi' ? 'hi-IN' : langOrOnEnd;
    }

    this.stop();
    this.speaking = true;

    // 1. Primary: Realistic Neural Indian Voice via server proxy (hi-IN-SwaraNeural / en-IN-NeerjaNeural)
    // Delivers 100% human-grade, natural, warm Indian pronunciation without robotic artifacts
    try {
      const res = await fetch('/api/tts', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ text, lang }),
      });

      if (res.ok) {
        const blob = await res.blob();
        if (blob && blob.size > 500) {
          const audioUrl = URL.createObjectURL(blob);
          const audio = new Audio(audioUrl);
          this.currentAudio = audio;

          let settled = false;
          const finishAudio = () => {
            if (settled) return;
            settled = true;
            this.speaking = false;
            this.currentAudio = null;
            URL.revokeObjectURL(audioUrl);
            if (typeof onEnd === 'function') onEnd();
          };

          audio.onended = finishAudio;
          audio.onerror = () => {
            finishAudio();
          };

          await audio.play();
          return;
        }
      }
    } catch (err) {
      console.warn('Neural TTS playback fallback to browser synthesis:', err);
    }

    // 2. Seamless Fallback: Browser Web Speech API
    this.speakWithBrowserSynth(text, lang, onEnd);
  }

  speakWithBrowserSynth(text, lang, onEnd) {
    if (!this.synth) {
      if (typeof onEnd === 'function') onEnd();
      return;
    }
    this.init();

    try {
      this.synth.cancel();
    } catch {}

    const utterance = new SpeechSynthesisUtterance(text);
    utterance.rate = 1.0;
    utterance.pitch = 1.0;
    utterance.volume = 1.0;

    const targetFemale = this.hindiVoice ? isFemaleVoice(this.hindiVoice) : true;

    if (lang.startsWith('en')) {
      if (this.englishVoice) utterance.voice = this.englishVoice;
      utterance.lang = 'en-IN';
      // If female persona is active but system only has male English voice, raise pitch to stay feminine
      if (targetFemale && this.englishVoice && isMaleVoice(this.englishVoice)) {
        utterance.pitch = 1.35;
      }
    } else {
      if (this.hindiVoice) utterance.voice = this.hindiVoice;
      utterance.lang = 'hi-IN';
    }

    this.speaking = true;
    let settled = false;

    const finish = () => {
      if (settled) return;
      settled = true;
      this.speaking = false;
      this.currentUtterance = null;
      if (typeof onEnd === 'function') {
        onEnd();
      }
    };

    utterance.onend = finish;
    utterance.onerror = finish;

    // Safety timeout: In Chrome on Windows, speechSynthesis can get stuck indefinitely.
    const wordCount = String(text || '').split(/\s+/).length;
    const maxDurationMs = Math.max(3500, wordCount * 600);
    setTimeout(() => {
      if (!settled && this.speaking) {
        finish();
      }
    }, maxDurationMs);

    this.currentUtterance = utterance;
    try {
      this.synth.speak(utterance);
    } catch {
      finish();
    }
  }

  stop() {
    this.speaking = false;
    if (this.currentAudio) {
      try {
        this.currentAudio.pause();
        this.currentAudio.currentTime = 0;
      } catch {}
      this.currentAudio = null;
    }
    if (this.synth) {
      try {
        this.synth.cancel();
      } catch {}
    }
    this.currentUtterance = null;
  }

  isSpeaking() {
    return this.speaking;
  }
}

let ttsInstance = null;

export function getTTSEngine() {
  if (!ttsInstance) {
    ttsInstance = new TTSEngine();
  }
  return ttsInstance;
}
