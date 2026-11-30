# 🔧 BolMechanic

**Hands-Free Voice Diagnostic & Billing Copilot for India's Roadside Mechanics**

> *"BolMechanic, Swift Dzire me pickup drop ho raha hai aur code P0401 hai — pehle kya check karein?"*

BolMechanic is a voice-first web application that lets Indian auto mechanics diagnose vehicle faults, follow step-by-step repair guidance, and generate customer bills — all by speaking in natural Hinglish, without ever touching the screen.

🏆 Built for the **Scaler × Wispr Flow "India Runs on Voice"** Hackathon

---

## 🚀 Quick Start & 1-Click Live Deployment

[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https%3A%2F%2Fgithub.com%2FYashRaj1240%2Fbolmechanic)

### Option 1: 1-Click Live Deployment (Vercel)
Click the **Deploy with Vercel** button above or import `YashRaj1240/bolmechanic` on [vercel.com](https://vercel.com). Zero environment variables required — it deploys and provides an instant HTTPS live link in under 60 seconds!

### Option 2: Docker (One Command)
```bash
docker compose up --build
```
Open [http://localhost:3000](http://localhost:3000)

### Option 2: Local Development
```bash
npm install
npm run dev
```
Open [http://localhost:3000](http://localhost:3000)

> **Starts without `.env` or API keys.** By default, BolMechanic runs out of the box using Chrome/Edge's built-in Web Speech API (`hi-IN`) + SpeechSynthesis TTS.  
> Optional: Add `WISPR_API_KEY` in `.env.local` (or paste it inside the in-app **⚙️ Settings** panel) to switch to **Wispr Flow API** with 16kHz PCM WAV encoding and an automotive Hinglish `dictionary_context`. If no key is configured, the UI clearly shows *"Key not set"* and seamlessly uses Browser Voice.

---

## 🎙️ How It Works (End-to-End Flow)

1. **🗣️ Mechanic Speaks the Problem**
   - *"Swift Dzire me pickup drop ho raha hai, code P0401 hai"*
   - App transcribes in real-time, extracts vehicle, symptoms, and OBD-II DTC code.

2. **🔧 AI Gives Spoken Diagnostic Steps**
   - *"Swift Dzire me P0401 ka matlab EGR Valve me flow kam hai. Pin 2 ka voltage multimeter se dekho..."*
   - Interactive checklist appears on screen with normal multimeter reference ranges.

3. **📊 Mechanic Reports Test Readings**
   - *"Pin 2 pe 2.4 volts aa raha hai"*
   - AI evaluates against the normal range (4.5V–5.0V), flags the low-voltage fault, and isolates the root cause.

4. **📋 Mechanic Dictates the Bill**
   - *"EGR cleaning 800, oil filter 250 aur 400 rupaye labour ka bill banao Ramesh ji ke liye"*
   - Extracts customer name, itemized charges, and generates a digital job-card (`₹1450`).

5. **📱 Automated WhatsApp + UPI Dispatch**
   - Mechanic confirms verbally (*"Haan, WhatsApp pe bhej do"*).
   - Generates a WhatsApp bill preview and one-tap UPI deep-link (`upi://pay?...`).

*(Tip: On devices without a microphone, tap any sample phrase on the home screen or click the `⌨️` button in the header to test the full flow via text simulation.)*

---

## 🎯 Why Voice Comes First

A mechanic's hands are **covered in engine oil and grease** while holding spanners or lying under a car chassis. Wiping hands, unlocking a phone, and typing on a greasy glass screen 20 times a day is physically impossible. **Speaking is the only viable, zero-touch interface** for a working mechanic.

---

## 🏗️ Tech Stack & Architecture

| Component | Technology | Highlights |
|---|---|---|
| **Frontend Framework** | Next.js 14 (App Router) + Tailwind CSS | Zero hydration lag, 3-column responsive workshop layout |
| **Conversational Reasoning (LLM)** | Groq (`llama-3.3-70b-versatile`) / Gemini 2.0 Flash / OpenAI | Sub-second reasoning, function calling schema output |
| **Zero-Key Rule Engine** | Deterministic Local NLP (`intentParser.js`, `diagnosticEngine.js`) | Instant zero-config fallback, 100% offline-capable on port 3000 |
| **Ambient 1–3h Bay Mode** | Screen Wake Lock API (`navigator.wakeLock`) + Continuous STT Loop | Keeps device awake without sleep while hands are under the hood |
| **Patience & Proactive Nudges** | Silence Timer + Contextual Check-In Generator | Natural human check-ins (*"Take your time ustaad... target is 4.5–5V"*) |
| **Full-Duplex Barge-In** | Web Audio API + SpeechSynthesis Abort Controller | Any mechanic speech or tap instantly halts bot audio |
| **STT Engine (Default Zero Key)**| Browser Web Speech API (`hi-IN` & `en-IN`) | Free, real-time, zero keys required |
| **STT Engine (Optional Enhanced)** | Wispr Flow REST API | 16kHz mono PCM WAV with automotive Hinglish dictionary context |
| **TTS Speech Synthesis** | Browser SpeechSynthesis API (`hi-IN` / `en-IN`) | Independent state lock avoiding Chromium browser hang bugs |
| **Billing & WhatsApp QR** | Job-Card Generator + Live UPI QR Code | Scannable BharatPe/GPay/PhonePe QR + one-tap WhatsApp dispatch |
| **Deployment** | Docker (`node:20-alpine` standalone) + Vercel ready | `docker compose up` starts production container on port 3000 |

---

## 🕒 Ambient Work Bay (1–3 Hour Continuous Hands-Free Session)

Automobile mechanics perform manual tasks that take **1 minute, 5 minutes, 15 minutes, or up to 3 hours** in a single continuous session:
1. **Never Times Out**: The ambient microphone loop re-arms within 150ms after speech pauses, allowing uninterrupted hands-free interaction for hours.
2. **Screen Wake Lock**: Automatically requests `navigator.wakeLock.request('screen')` so mobile and tablet screens do not sleep or dim while grease-covered hands work under the hood.
3. **Patience Understanding**: Understands delays when mechanics say *"wait"*, *"hold on"*, *"just a minute"*, *"give me 2 minutes"*, *"ruko ek minute"*, or *"thoda time lagega"*, pausing and waiting patiently.
4. **Proactive Check-In Nudges**: If 60 seconds pass during a physical inspection without speech, the copilot provides a gentle, encouraging check-in (*"Take your time ustaad! Were you able to check step 1 with the multimeter? Target is 4.5–5 volts."*).
5. **Conversational Dismissal Recognition**: The session stays active until the mechanic explicitly signs off (*"thank you"*, *"no need of voice"*, *"you can go"*, *"thanks for the info"*, *"shukriya"*, or *"tum ja sakte ho"*).

---

## 📁 Project Structure

```
bolmechanic/
├── docker-compose.yml               # One-command Docker setup (port 3000)
├── Dockerfile                       # Multi-stage Next.js standalone build
├── .env.example                     # Optional WISPR_API_KEY placeholder
├── public/manifest.json             # PWA manifest
└── src/
    ├── app/
    │   ├── api/transcribe/route.js  # Optional Wispr Flow proxy + key_not_set handling
    │   ├── layout.js                # Root layout & telemetry dark grid theme
    │   ├── page.js                  # 3-column Workshop OS command center
    │   └── globals.css              # Glass panels, telemetry grid & animations
    ├── components/
    │   ├── AudioVisualizer.jsx      # 60fps Canvas microphone & TTS waveform
    │   ├── MicButton.jsx            # Voice capture & processing trigger button
    │   ├── DiagnosticCard.jsx       # Guided steps & live multimeter range gauge
    │   ├── JobCardDisplay.jsx       # Itemized bill, WhatsApp preview & UPI QR
    │   ├── ConversationBubble.jsx   # Voice transcript cards + NLP entity chips
    │   ├── WorkshopSidebar.jsx      # Revenue stats, job history & OBD fault index
    │   └── SettingsModal.jsx        # Voice engine switcher, Auto-Listen & UPI config
    ├── lib/
    │   ├── intentParser.js          # Hinglish intent & contextual price extraction
    │   ├── diagnosticEngine.js      # Fault tree & multimeter reading evaluator
    │   ├── billingEngine.js         # Job card & payment link builder
    │   ├── wisprClient.js           # 16kHz PCM WAV resampler & Wispr API client
    │   └── ttsEngine.js             # Hindi/Hinglish speech synthesis wrapper
    └── data/
        └── dtcDatabase.js           # OBD-II DTC codes, vehicles, parts, dictionary
```

---

## 👨‍💻 Built By

**Yash Raj Choudhary**
- Electronics & Communication Engineering Graduate
- Embedded Software Engineer (Automotive BCM & Instrument Cluster)
- Former AI Conversational Engineer (Voice AI, STT/TTS, Low-Latency NLP)

---

## 📄 License

MIT License — Built for Scaler × Wispr Flow Hackathon 2026
