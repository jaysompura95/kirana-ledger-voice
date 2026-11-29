# KiranaLedger Voice 📒🎙️

> **Bolo, Hisaab Likho** — A mobile-first, voice-first udhar & inventory ledger built for Indian neighborhood kirana shopkeepers, local grocery owners, and small retail stall operators.

## Why KiranaLedger Voice?
Over 12 million+ neighborhood kirana stores in India still manage daily *udhar* (credit) and low-stock tracking in paper notebooks (*bahi-khata*) because typing on small mobile keyboards during peak customer rush is slow and error-prone.

**KiranaLedger Voice** lets shopkeepers speak naturally in **Hindi, Hinglish, and regional accents (UP / Bhojpuri)** with code-switched English words (`"udhar"`, `"payment"`, `"Maggi"`, `"sugar"`, `"packet"`).

## Key Features
- **Tap-or-Hold Voice Entry**: Speak compound entries in one breath, e.g. *"Ramesh Sharma ke 350 rupaye udhar likh lo aur 8 packet Maggi bachi hai."*
- **Language Mode Toggle**: Switch between **हिन्दी (Hindi)**, **Hinglish**, and **UP / Bhojpuri** read-back styles.
- **Voice Read-Back & Confirmation**: Reads back the updated running balance (*"Ramesh Sharma ka udhar ab 1,250 rupaye, Maggi 8 bachi hai. Save karoon?"*) and accepts *"Haan"* / *"Sahi hai"* or *"Nahi"* / *"Badlo"*.
- **Voice Lookup & Settlement**: Ask *"Ramesh Sharma ka kitna baaki hai?"* or record payments with *"Ramesh Sharma ne 500 de diye"*.
- **Smart Disambiguation**: If a name matches multiple customers (*Ramesh Sharma* vs *Ramesh Yadav*), asks only the uncertain field (*"Kaunsa Ramesh—Sharma ya Yadav?"*) without losing the rest of the entry.
- **Shop Noise Resilience**: Detects low-confidence audio and prompts *"Dukaan mein shor hai, kripya thoda saaf ya mic ke paas bolen"* while highlighting the mic button.
- **One-Tap Manual Edit & Demo Simulator**: Quick edit modal fallback + built-in demo scenarios for testing without a microphone.

## Quick Start
Run any static file server from the project root:

```bash
python -m http.server 8123
```

Then open:
- **App**: `http://localhost:8123/`
- **Pitch Deck**: `http://localhost:8123/pitch-deck.html`

## Project Structure
- `index.html` — Mobile-first app shell
- `styles.css` — High-contrast Kirana UI theme
- `js/parser.js` — Hindi/Hinglish/Regional number normalizer & intent/entity parser
- `js/speech.js` — Web Speech API (`SpeechRecognition` + `SpeechSynthesis`) wrapper
- `js/store.js` — `localStorage`-backed customer udhar & stock ledger
- `js/app.js` — Voice state machine & UI controller
- `pitch-deck.html` — Interactive 8-slide investor/product pitch deck
