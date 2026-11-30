# BolSetu

**Voice-First Khata, Billing & Stock Ledger for Kirana & Retail**

BolSetu lets shopkeepers record sales, customer credit (*udhaar*), payments, and inventory changes simply by speaking or typing in **English, Hinglish, or Hindi** — available as an offline-ready **Progressive Web App (PWA)**, an interactive **CLI**, and a native **Android** app.

**Live App:** [bolsetu-green.vercel.app](https://bolsetu-green.vercel.app)

---

## Features

- **Multilingual Voice & Text Understanding** — Parses natural phrases across English, Romanized Hindi (Hinglish), and Devanagari Hindi (`"2 दूध, 1 kilo cheeni"`, `"Ramesh ne 450 ka udhaar liya"`).
- **Append-Only Ledger** — Every sale, credit entry, payment, and reversal is recorded as an immutable transaction; customer balances, stock levels, and profit metrics are derived from the log.
- **Instant Undo / Reversal** — Saying or typing `"galat"` (or `"undo"`) creates a compensating reversal transaction and restores stock and customer balances.
- **Business Insights by Voice** — Ask questions like `"What is my profit today?"` or `"Where am I losing money?"` to query live ledger numbers.
- **Offline-First PWA** — Installable standalone web app (`manifest.json`, `sw.js`) with local persistence (`store.js`).
- **Native Android Speech Bridge** — Wraps the bundled UI (`android/app/src/main/assets/bolsetu.html`) in a Kotlin `WebView` (`MainActivity.kt`) with runtime `RECORD_AUDIO` permissions and a native `SpeechRecognizer` bridge, plus Web Speech API fallback on browsers.

---

## Example Commands

| Input | Intent | Result |
| --- | --- | --- |
| `Sold 2 litres of milk` | Cash Sale | Records ₹120 sale, reduces Milk stock by 2 |
| `2 दूध, 1 kilo cheeni` | Multi-item Sale | Creates a combined ₹165 bill, updates Milk & Sugar stock |
| `Ramesh took groceries worth ₹450 on credit` | Credit (*Udhaar*) | Records ₹450 credit sale, updates Ramesh's balance to ₹450 |
| `Ramesh ne 450 ka udhaar liya.` | Credit (*Udhaar*) | Same structured credit entry in Hinglish |
| `Ramesh paid ₹200` | Payment | Reduces Ramesh's credit balance by ₹200 |
| `galat` | Undo | Reverses the last transaction and restores stock/balance |
| `What is my profit today?` | Question | Returns calculated profit from the ledger |
| `Where am I losing money?` | Question | Identifies products/areas with losses |

---

## Project Structure

```text
BolSetu/
├── index.html              # Main PWA entry point
├── ui.js                   # UI rendering and ledger bindings
├── input.js                # Voice/text input handler (Android bridge + Web Speech fallback)
├── store.js                # Local storage persistence
├── manifest.json           # PWA manifest
├── sw.js                   # Service worker for offline caching
├── engine/
│   ├── dictionary.js       # Product catalog, Hindi/Hinglish/English synonyms, number words
│   ├── parser.js           # Natural-language intent & entity parser
│   └── ledger.js           # Append-only ledger, derived state, reversals, P&L
├── dev/
│   ├── cli.js              # Interactive CLI runner
│   └── bundle.js           # Development bundle
├── dist/
│   └── bolsetu.html        # Single-file built web bundle
├── ui/                     # UI assets & PWA icons (192x192, 512x512)
├── tests/
│   ├── dictionary.test.js  # Dictionary & normalization tests
│   ├── parser.test.js      # Intent & entity parsing tests
│   ├── ledger.test.js      # Ledger, stock & P&L tests
│   └── engine.test.js      # End-to-end engine & store reload scenarios
└── android/                # Native Android WebView + SpeechRecognizer app (Kotlin / Gradle)
    └── app/src/main/java/com/bolsetu/app/MainActivity.kt
```

---

## Getting Started

### 1. Run the Web App (PWA)

Serve the repository root with any static server:

```bash
# Using npm
npm run serve

# Or explicitly on port 5199
npx serve . -p 5199

# Or using Python 3
python3 -m http.server 5199
```

Then open [http://localhost:5199](http://localhost:5199) in your browser.

### 2. Run the Interactive CLI

Requires Node.js (ES Modules):

```bash
npm start
```

### 3. Run Unit Tests

```bash
npm test
```

Runs `node --test tests/*.test.js` (25 tests covering dictionary normalization, Hinglish/Hindi/English parsing, append-only ledger reversals, profit/loss queries, and store reload).

### 4. Build the Android App

Open the `android/` directory in Android Studio or build from the command line:

```bash
cd android
./gradlew assembleDebug
```

---

## Deployment

The web app is a zero-build static PWA deployed on Vercel at [bolsetu-green.vercel.app](https://bolsetu-green.vercel.app) from the `main` branch.
