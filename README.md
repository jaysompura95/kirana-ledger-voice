<div align="center">

# 📒🎙️ KiranaLedger Voice
### **बोलो, हिसाब लिखो** — *Mobile-First Voice Udhar & Stock Ledger for Bharat's Kiranas*

[![Live App](https://img.shields.io/badge/Live%20Demo-GitHub%20Pages-15803d?style=for-the-badge&logo=github)](https://jaysompura95.github.io/kirana-ledger-voice/)
[![Pitch Deck](https://img.shields.io/badge/View-Pitch%20Deck-d9531e?style=for-the-badge)](https://jaysompura95.github.io/kirana-ledger-voice/pitch-deck.html)
[![Deploy with Vercel](https://vercel.com/button)](https://vercel.com/new/clone?repository-url=https://github.com/jaysompura95/kirana-ledger-voice)

![PWA Ready](https://img.shields.io/badge/PWA-Installable-orange?style=flat-square)
![Languages](https://img.shields.io/badge/Voice-Hindi%20%7C%20Hinglish%20%7C%20Bhojpuri-blue?style=flat-square)
![Zero Dependencies](https://img.shields.io/badge/Build-Zero%20Dependencies-brightgreen?style=flat-square)

</div>

---

## 💡 Overview

Over **12 million+ neighborhood kirana stores** in India still manage daily *udhar* (credit) and inventory in paper notebooks (*bahi-khata*) because typing on mobile keyboards during peak customer rush is slow and error-prone.

**KiranaLedger Voice** lets shopkeepers tap or hold a single mic button and speak naturally in **Hindi, Hinglish, or regional accents (UP / Bhojpuri)** with code-switched English words (`"udhar"`, `"payment"`, `"Maggi"`, `"sugar"`, `"packet"`).

---

## ✨ Key Capabilities

| Feature | How It Works |
| :--- | :--- |
| **🎙️ Tap-or-Hold Voice Entry** | Speak compound entries in one breath, e.g., *"Ramesh Sharma ke 350 rupaye udhar likh lo aur 8 packet Maggi bachi hai."* |
| **🌐 3-Mode Language Toggle** | Switch between **हिन्दी (Hindi)**, **Hinglish**, and **UP / Bhojpuri** voice read-back styles. |
| **🔊 Voice Read-Back & Confirm** | Speaks back the updated running balance (*"Ramesh Sharma ka udhar ab 1,250 rupaye, Maggi 8 bachi hai. Save karoon?"*) and accepts *"Haan"* or *"Nahi"*. |
| **🤔 Targeted Disambiguation** | If *"Ramesh bhai"* matches multiple customers, asks only *"Kaunsa Ramesh—Sharma ya Yadav?"* without resetting the amount or item. |
| **🔇 Shop Noise Recovery** | Detects low-confidence audio and prompts *"Dukaan mein shor hai, kripya thoda saaf ya mic ke paas bolen"* with an amber mic highlight. |
| **📲 1-Tap WhatsApp Remind** | Send polite Hindi/Hinglish udhar reminders directly from **Udhar Khata** via WhatsApp. |
| **✏️ One-Tap Manual Edit** | Instant quick-edit modal fallback on every confirmation card + live search filter. |

---

## 🔄 Voice Flow Architecture

```mermaid
flowchart LR
    A[Tap / Hold Mic] --> B{Audio Confidence}
    B -- Low / Shor --> C[Amber Retry Prompt]
    B -- Clear --> D[Hindi/Hinglish Parser]
    D --> E{Ambiguous Name?}
    E -- Yes --> F[Ask 1-Line Question]
    F --> G[Confirmation Card + Read-Back]
    E -- No --> G
    G -- "Haan / Save" --> H[(Update Ledger & Stock)]
    G -- "Nahi / Edit" --> I[Quick Edit Modal]
```

---

## 🗣️ Sample Voice Commands You Can Try

- **Compound Credit + Stock**: `"Ramesh Sharma ke 350 rupaye udhar likh lo aur 8 packet Maggi bachi hai"`
- **Ambiguous Customer**: `"Ramesh bhai ke 350 rupaye udhar likh lo"` → triggers *"Kaunsa Ramesh—Sharma ya Yadav?"*
- **Payment Settlement**: `"Ramesh Sharma ne 500 de diye"`
- **Balance Lookup**: `"Ramesh Sharma ka kitna baaki hai?"`
- **UP / Bhojpuri Regional**: `"Sunita didi ke teen sau pachas rupaiya udhaar likh da aur chini paanch kilo bachal ba"`

---

## 🚀 Run Locally or Deploy

### Local Server
```bash
git clone https://github.com/jaysompura95/kirana-ledger-voice.git
cd kirana-ledger-voice
python -m http.server 8123
```
Open `http://localhost:8123/` for the app and `http://localhost:8123/pitch-deck.html` for the 8-slide Pitch Deck.

### Deploy to Vercel (1 Click)
Click the **Deploy with Vercel** button at the top—`vercel.json` is pre-configured for instant static deployment.

---

## 📁 Project Structure

```text
kirana-ledger-voice/
├── index.html          # Mobile-first PWA shell + Demo Scenarios drawer
├── styles.css          # High-contrast Kirana UI theme & waveform animations
├── manifest.json       # PWA installability manifest
├── vercel.json         # Zero-config Vercel deployment
├── pitch-deck.html     # Interactive 8-slide investor/product pitch deck
└── js/
    ├── parser.js       # Hindi/Hinglish/Regional number & intent/entity parser
    ├── speech.js       # Web Speech API (Recognition + Synthesis) wrapper
    ├── store.js        # localStorage-backed Udhar & Stock ledger
    └── app.js          # Voice state machine, search, & WhatsApp reminders
```
