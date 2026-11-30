# 🔧 BolMechanic — Pitch Deck
**India Runs on Voice | Scaler × Wispr Flow Hackathon 2026**
**Author:** Yash Raj Choudhary (Embedded Automotive Software Engineer & Conversational AI Engineer)

---

## Slide 1: Executive Summary & The Core Problem

### The User: India's Unorganized Auto Repair Workforce
India has over **5 million roadside mechanics and independent garage technicians** working across 800,000+ local workshops. 

### The Problem: The "Greasy Screen" Dilemma
- **Physical Barrier:** Mechanics work with engine oil, grease, rust, and carbon on their hands while holding wrenches or lying under car chassis. Wiping hands, taking off gloves, and unlocking a smartphone 25 times a day to search diagnostic manuals or create bills is physically impossible.
- **Lost Revenue from Unbilled Parts:** Mechanics verbally quote prices to customers, forget small replacement clips, O-rings, and fluids by evening, and face payment disputes because they lack itemized printed bills.
- **Diagnostic Trial-and-Error:** Modern vehicles rely on electronic sensors and OBD-II diagnostics. Roadside mechanics often replace expensive parts on guesswork because factory diagnostic flowcharts are complex, dense PDFs written in academic English.

### The Solution: BolMechanic
**BolMechanic** is a hands-free, ambient voice diagnostic and billing copilot engineered specifically for auto repair workshops. A mechanic places a budget phone or tablet on the workbench, taps the mic once, and speaks naturally in **Hinglish or English** throughout a 1-to-3-hour repair session without touching the screen.

---

## Slide 2: Who It Is For & Market Size (TAM, SAM, SOM)

### Target User Persona
- **Primary:** Independent multi-brand car and 2-wheeler mechanics (Ustaads and Chhotas) in Tier-1, Tier-2, and Tier-3 Indian cities.
- **Secondary:** Authorised service center technicians seeking faster DTC (Diagnostic Trouble Code) guidance, and mobile roadside assistance (RSA) mechanics.

### Market Sizing
- **Total Addressable Market (TAM):** 
  - **₹28,000 Crore ($3.4B USD)** Indian automotive aftermarket service and spare parts industry.
  - Over **5 Million mechanics** servicing 300+ Million registered motorized vehicles in India.
- **Serviceable Available Market (SAM):**
  - **1.8 Million independent mechanics** in Tier 1–3 cities who own a smartphone and accept UPI digital payments for customer billing.
- **Serviceable Obtainable Market (SOM) — First 24 Months:**
  - **50,000 workshops** across key automotive clusters (Delhi-NCR, Pune-Mumbai, Bengaluru, Chennai, Jaipur, and Ahmedabad).
  - Revenue model: Freemium SaaS (₹299/month per garage for unlimited WhatsApp billing, custom GST invoices, and garage ledger sync).

---

## Slide 3: What BolMechanic Depends On & The "Anti-Fragile" Fallback Architecture

Judges specifically evaluate: *"What voice tools, AI models, or services you use, and what happens if they get costly or stop working?"*

BolMechanic is built with an **Anti-Fragile, Zero-Vendor-Lock-In Hybrid Architecture**:

| Capability | Primary Tool / Service | Fallback / Zero-Cost Architecture | What Happens If Service Goes Down / Too Costly? |
|---|---|---|---|
| **Voice-to-Text (STT)** | **Wispr Flow REST API** (16kHz PCM WAV with automotive Hinglish dictionary context) | **Browser Web Speech API** (`en-IN` & `hi-IN` Latin/Devanagari) built into Chromium | **Zero Downtime.** If Wispr key is not set or network fails, app seamlessly falls back to local browser speech. Zero API cost, zero cloud latency. |
| **Reasoning & Diagnostic Brain** | **Groq Llama-3.3-70B / Google Gemini 2.0 Flash / OpenAI** (Function calling schema) | **Deterministic Local Rule & NLP Engine** (`intentParser.js`, `diagnosticEngine.js`) | **Zero Downtime.** The full OBD-II diagnostic tree, multimeter threshold gauge, and itemized billing parser run 100% locally in JavaScript. The app runs completely offline without any internet or LLM keys. |
| **Speech Output (TTS)** | **Edge Neural TTS** (`hi-IN-SwaraNeural`, `en-IN-NeerjaNeural`) with LRU caching | **HTML5 Web SpeechSynthesis API** (built-in OS voices) | **Instant Local Fallback.** Audio cache saves 85% bandwidth; if network drops, native browser speech synthesis plays aloud. |
| **Payment & Billing Dispatch** | **UPI Deep-Linking (`upi://pay`) & WhatsApp Web Protocol** | **Local Browser Storage & Printable Job Card** | **Zero Gateway Fees.** Uses India's open NPCI UPI rail and WhatsApp deep-links. No payment gateway merchant commissions (0% take rate). |

### Anti-Fragile Highlights:
1. **Zero Secret Keys to Start:** The application boots cleanly on `http://localhost:3000` via Docker without requiring a single API key.
2. **Infinite Hands-Free Ambient Bay Mode:** Includes Screen Wake Lock API (`navigator.wakeLock`) and patient turn debouncing (1500–2200ms) with proactive check-in nudges.
3. **Full-Duplex Barge-In & Acoustic Echo Cancellation:** Mechanics can interrupt the bot anytime while speaking; acoustic speaker bleed is automatically rejected using substring and word-overlap filters.

---

## Slide 4: Go-To-Market & Launch Plan

### Phase 1: Grassroots Onboarding (Months 1–3) — "Garage to Garage"
- **Auto Parts Distribution Partnerships:** Partner with local spare parts wholesale markets (e.g., Kashmiri Gate in Delhi, Opera House in Mumbai, JC Road in Bengaluru). Provide QR counter flyers: *"Apni workshop me Bol ke bill aur diagnosis banao"*.
- **YouTube & Instagram Mechanic Influencers:** Collaborate with vernacular automotive content creators who teach car diagnostics to independent mechanics in Hindi and Hinglish.
- **WhatsApp PWA Distribution:** Progressive Web App (PWA) requires zero app-store download; mechanics open a simple web link and add it to their home screen with 1 tap.

### Phase 2: Viral Organic Expansion (Months 4–9) — "The Digital Job-Card Flywheel"
- **Customer Viral Loop:** Every customer receiving a professional WhatsApp bill with itemized parts and a UPI QR code sees: *"Powered by BolMechanic — Download free for your workshop"*.
- **Distributor Inventory Integration:** Mechanics can verbally order parts from nearby local distributors directly when a diagnostic fault is isolated.

### Phase 3: Monetization & B2B Expansion (Months 10+)
- **Garage Pro Tier (₹299/mo):** Multi-mechanic team sync, GST compliant tax invoices, daily workshop revenue dashboard, and SMS reminders.
- **OEM & Insurance Telematics API:** License aggregated anonymized repair and parts failure statistics to automotive OEMs and fleet operators.

---

## Slide 5: Hackathon Traction & Technical Demonstration Highlights

- **8,700+ Lines of Custom Code Written** during the hackathon across Next.js 14, Tailwind CSS, Web Audio, and Docker.
- **100% Working Prototype:** Spoken fault diagnosis (`P0401`, `P0300`, `P0171`, `P0500`, etc.), real-time multimeter voltage range evaluation, voice-driven billing extraction, and UPI QR code generation.
- **Docker-Ready:** Starts in a single command (`docker compose up`) on port 3000.
