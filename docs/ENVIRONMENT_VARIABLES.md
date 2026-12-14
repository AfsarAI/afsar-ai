# Environment Variables Reference

## 1. Overview
All secrets and provider configurations are loaded securely via server-side environment variables (`process.env`). Never commit `.env` or `.env.local`, and never prefix sensitive secrets with `NEXT_PUBLIC_`.

| Variable | Purpose | Required? | Where to Obtain | Free Tier? | Sensitivity |
| :--- | :--- | :--- | :--- | :--- | :--- |
| `AI_PROVIDER_PRIORITY` | Comma-separated fallback order (default: `groq,gemini,openrouter`) | No | Local / Vercel choice | Yes | Non-sensitive |
| `AI_PROVIDER` | Optional primary override; set `mock` for offline CI / `npm run test:ai` (leave blank in prod for fallback chain) | No | Local / Vercel choice | Yes | Non-sensitive |
| `AI_PROVIDER_TIMEOUT_MS` | Per-provider connect + first-chunk timeout in ms (default: `15000`) | No | Tuning | Yes | Non-sensitive |
| `AI_PROVIDER_COOLDOWN_MS` | In-memory circuit-breaker cooldown duration in ms after `429`/`5xx`/timeout (default: `60000`) | No | Tuning | Yes | Non-sensitive |
| `GROQ_API_KEY` | Powers primary Groq inference | Optional (recommended) | [console.groq.com](https://console.groq.com) | Yes (free tier) | Secret |
| `GROQ_MODEL` | Custom Groq model name (default: `qwen/qwen3.8-27b`) | No | [Groq Models](https://console.groq.com/docs/models) | Yes | Non-sensitive |
| `GEMINI_API_KEY` | Powers Google Gemini fallback & GitHub repo AI synthesis | Optional | [aistudio.google.com](https://aistudio.google.com) | Yes (free tier) | Secret |
| `GEMINI_MODEL` | Custom Gemini model (default: `gemini-2.5-flash`) | No | Google AI Studio | Yes | Non-sensitive |
| `OPENROUTER_API_KEY` | Powers OpenRouter fallback provider | Optional | [openrouter.ai/keys](https://openrouter.ai/keys) | Yes (free router) | Secret |
| `OPENROUTER_MODEL` | OpenRouter model ID (default: `openrouter/free`) | No | OpenRouter Models | Yes | Non-sensitive |
| `OPENROUTER_BASE_URL` | OpenRouter API base URL (default: `https://openrouter.ai/api/v1`) | No | OpenRouter | Yes | Non-sensitive |
| `NEXT_PUBLIC_SITE_URL` | Canonical site URL for metadata, OG tags, and OAuth callbacks | No (default: `http://localhost:3000`) | Vercel dashboard | Yes | Non-sensitive |
| `ADMIN_PASSWORD` | Owner passphrase for `/admin` (minimum 8 characters) | Required for `/admin` passphrase login | Your chosen secret | Yes | Secret |
| `ADMIN_SESSION_SECRET` | 32+ char random secret for signing `HttpOnly` session cookies (`openssl rand -hex 32`) | Required for `/admin` | Generated locally | Yes | Secret |
| `ADMIN_GITHUB_OWNER` | GitHub username allowed to access `/admin` (default: `AfsarAI`) | Recommended | GitHub username | Yes | Non-sensitive |
| `GITHUB_TOKEN` | Fine-grained GitHub PAT with **Contents: Read and Write** (and optional **Metadata: Read**) on `AfsarAI/afsar-ai` | Required to publish from `/admin` | [GitHub Settings > Fine-grained tokens](https://github.com/settings/tokens?type=beta) | Yes | Secret |
| `GITHUB_OWNER` | Target GitHub repository owner (default: `AfsarAI`) | No | GitHub repo | Yes | Non-sensitive |
| `GITHUB_REPO` | Target GitHub repository name (default: `afsar-ai`) | No | GitHub repo | Yes | Non-sensitive |
| `GITHUB_BRANCH` | Target branch for commits (default: `main`) | No | GitHub repo | Yes | Non-sensitive |
| `GITHUB_OAUTH_CLIENT_ID` | Optional 1-click GitHub OAuth login for `/admin` | Optional | GitHub Developer Settings > OAuth Apps | Yes | Non-sensitive |
| `GITHUB_OAUTH_CLIENT_SECRET` | Optional GitHub OAuth client secret | Optional | GitHub Developer Settings > OAuth Apps | Yes | Secret |
| `RESEND_API_KEY` | Powers automatic background email delivery for `POST /api/contact` | Required for Contact form email | [resend.com/api-keys](https://resend.com/api-keys) | Yes (100/day, 3,000/mo) | Secret |
| `CONTACT_TO_EMAIL` | Destination inbox for Contact form submissions (default: `mohammadafsar786921@gmail.com`) | No | Your email address | Yes | Non-sensitive |
| `CONTACT_FROM_EMAIL` | Sender address for Contact emails (default: `Afsar AI Portfolio <onboarding@resend.dev>`) | No | Resend verified domain / onboarding | Yes | Non-sensitive |

---

## 2. Setting Up Locally
Create a `.env.local` file in the project root:
```bash
cp .env.example .env.local
```
Add `ADMIN_PASSWORD`, `ADMIN_SESSION_SECRET`, `GITHUB_TOKEN`, and optionally `GROQ_API_KEY`. If AI keys are left blank, the chat engine uses `MockProvider` automatically so local development and CI tests run completely offline.
