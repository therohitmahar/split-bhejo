# Free Vision API Setup Guide (Gemini + Groq)

Tab works out of the box with **zero API keys** using free on-device OCR (`Tesseract.js`). Adding free **Gemini** (primary) and **Groq** (backup) keys upgrades multi-photo receipt scanning to ~98% accuracy while still costing **\$0/month**.

The backend route at `src/app/api/scan-bill/route.ts` automatically runs:
1. **Gemini Vision** (primary free tier)
2. **Groq Vision** (automatic backup if Gemini hits quota or errors)
3. **On-device Tesseract.js** (automatic unlimited fallback if both keys are unset or daily IP limit is reached)

---

## 1. Get Your Free Gemini API Key (2 minutes, no credit card)

1. Go to [Google AI Studio — API Keys](https://aistudio.google.com/apikey) and sign in with your Google account.
2. Click **Create API key** → choose (or create) a Google Cloud project.
3. Copy the generated key (starts with `AIza...`).
4. Add it to your local `.env.local` file (or Vercel Environment Variables):
   ```bash
   GEMINI_API_KEY=AIza...
   GEMINI_MODEL=gemini-3.5-flash-lite
   ```
5. **Free-tier notes:**
   - **Cost:** \$0 (no billing account required).
   - **Limits:** Project-level RPM / TPM / RPD managed dynamically in your [AI Studio Rate Limit Dashboard](https://aistudio.google.com/).
   - **Privacy:** On the free tier, Google may use submitted data to improve products.

---

## 2. Get Your Free Groq API Key (Backup — 1 minute, no credit card)

1. Go to [Groq Console — API Keys](https://console.groq.com/keys) and sign in (Google or GitHub).
2. Click **Create API Key**, name it `tab-bill-splitter`, and copy the key (starts with `gsk_...`).
3. Add it to `.env.local`:
   ```bash
   GROQ_API_KEY=gsk_...
   GROQ_VISION_MODEL=qwen/qwen3.8-27b
   ```
4. **Free-tier notes:**
   - **Cost:** \$0 (no credit card required).
   - **Limits:** Organization-level RPM / RPD (e.g., ~10–30 RPM, 100+ RPD depending on active vision model; check live limits in Groq Console → Limits).
   - Supports up to 3 receipt images per request.

---

## 3. Configure Your Local `.env.local`

Copy `.env.example` to `.env.local` in the project root:

```bash
cp .env.example .env.local
```

Then fill in one or both keys:

```bash
GEMINI_API_KEY=AIza...
GEMINI_MODEL=gemini-2.5-flash

GROQ_API_KEY=gsk_...
GROQ_VISION_MODEL=meta-llama/llama-4-scout-17b-16e-instruct

# Protects your free quota (default: 8 AI scans/day per IP; falls back to on-device OCR after)
DAILY_SCAN_LIMIT=8
```

Restart `npm run dev` after saving `.env.local`.

---

## 4. Deploying Free on Vercel

1. Push `tab-bill-splitter` to GitHub and import it in [Vercel](https://vercel.com/new).
2. Under **Environment Variables**, add `GEMINI_API_KEY`, `GROQ_API_KEY`, and `DAILY_SCAN_LIMIT=8`.
3. Deploy — your keys stay strictly server-side in `/api/scan-bill` and are never exposed to the browser.
