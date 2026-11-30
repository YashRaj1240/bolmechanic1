# 🎬 BolMechanic — 2-Minute Demo Video Script
**Scaler × Wispr Flow Hackathon ("India Runs on Voice")**
**Target Duration:** 2 minutes to 2 minutes 30 seconds (Requirement: $\le 3$ minutes)
**Video Visibility:** Unlisted or Public on YouTube

---

### 🎥 Setup Before Recording:
1. Have `http://localhost:3000` open in your Chrome / Edge browser on your screen.
2. Ensure your microphone is enabled.
3. Open Windows Game Bar (`Win + G` or `Win + Alt + R`), OBS Studio, or Loom to record your screen + microphone.
4. Have your garage name set to "Sharma Auto Works" and your UPI set to your UPI ID in Settings.

---

### ⏱️ Minute-by-Minute Script

#### [0:00 - 0:25] The Hook & Problem
**Visual:** Show BolMechanic dashboard on screen (`http://localhost:3000`).
**You Say:**
> *"Namaste judges! In India, over 5 million roadside mechanics work across local garages. Their hands are constantly covered in black engine oil, grease, and rust while holding heavy spanners. When a modern sensor-heavy car comes in, wiping their hands, unlocking a phone, and typing on a greasy screen to search manuals or calculate bills is physically impossible.*
> 
> *Meet **BolMechanic** — the hands-free, ambient voice copilot built for India's auto workshops. A mechanic places a budget phone on the workbench, taps the mic once, and speaks naturally in English or Hinglish throughout a 2-hour repair session without ever touching the screen."*

---

#### [0:25 - 1:15] Demo 1: Spoken OBD-II Fault Diagnosis
**Visual:** Click the microphone button once (it glows pulsing red/orange).
**You Say (into mic):**
> *"BolMechanic, Swift Dzire me pickup drop ho raha hai aur code P0401 hai"*

**Visual:** 
- The live transcript shows your speech in real-time.
- The Diagnostic Card updates immediately to **P0401 - Exhaust Gas Recirculation (EGR) Flow Malfunction**.
- BolMechanic's neural voice speaks back aloud:
  > *"Swift Dzire me P0401 ka matlab EGR Valve me flow kam hai. Step 1: Multimeter ko Pin 2 pe lagakar reference voltage check karo (Target: 4.5 se 5.0 Volts)."*

**You Say (into mic to report the multimeter reading):**
> *"Pin 2 pe 2.4 volts aa raha hai"*

**Visual:**
- Live multimeter gauge animates and flags `2.4V (LOW VOLTAGE FAULT)`.
- The copilot announces the isolated root cause:
  > *"Reading 2.4V low voltage detect hua. EGR valve wiring short hai ya valve carbon clogged hai. Isse clean ya replace karein."*

---

#### [1:15 - 1:50] Demo 2: Hands-Free Voice Billing & Instant UPI QR
**Visual:** Keep the mic active. Dictate the parts and labour charges.
**You Say (into mic):**
> *"EGR cleaning 800, oil filter 250, aur 400 rupaye labour ka bill banao Ramesh ji ke liye"*

**Visual:**
- The right panel automatically switches to the **Job Card & Billing** workbench.
- It extracts Customer: **Ramesh**, itemized items:
  - EGR cleaning: ₹800
  - Oil filter: ₹250
  - Labour charges: ₹400
  - **Total: ₹1,450**.
- The copilot speaks aloud:
  > *"Ramesh ji ka 1450 rupaye ka job card ban gaya hai. WhatsApp pe bhejne ke liye bolo 'bhej do'."*

**You Say (into mic):**
> *"Haan, WhatsApp pe bhej do"*

**Visual:**
- Job card status turns green (`Sent`).
- An active scannable **UPI QR Code** appears with the exact amount `₹1450` and deep-link preview.
- A one-click WhatsApp dispatch button is ready.

---

#### [1:50 - 2:20] Tech Architecture & "Anti-Fragile" Resilience
**Visual:** Show the Settings modal or Terminal running Docker.
**You Say:**
> *"Here is why BolMechanic is production-ready for India:*
> 1. *It starts in a single command with **Docker** on port 3000 with **Zero API keys required**.*
> 2. *It has an **Anti-Fragile Hybrid Architecture**: It uses Wispr Flow for noisy garage audio, but if the internet drops or keys expire, it falls back 100% to local browser speech and a deterministic rule engine without downtime.*
> 3. *It features **Ambient Bay Mode** with Screen Wake Lock API and full-duplex barge-in so mechanics can interrupt anytime while holding tools under the hood.*
> 
> *India runs on voice, and BolMechanic empowers India's auto mechanics to work hands-free. Thank you!"*

---

### 💡 Tips for Recording:
- Speak clearly into your mic.
- Don't worry about minor stumbles; judges love seeing the raw, working software interact with voice.
- Keep the video under 2.5 minutes!
