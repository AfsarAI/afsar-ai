# Production Deployment Guide ($0/Month)

Follow this step-by-step guide to deploy the AI-Native Agentic Portfolio to **Vercel** on the 100% free Hobby tier.

---

## 1. Create Required Accounts
1. **GitHub Account**: If not already logged in, sign in to [GitHub](https://github.com).
2. **Vercel Account**: Sign up at [vercel.com](https://vercel.com) using your GitHub credentials.
3. **Groq Cloud Account**: Register for free at [console.groq.com](https://console.groq.com) and create an API Key (named e.g. `Portfolio-Agent`).

---

## 2. Push Code to GitHub
Initialize and push the repository to GitHub:
```bash
git add .
git commit -m "feat: update AI-native agentic portfolio"
git push origin main
```

---

## 3. Deploy on Vercel
1. Log in to [Vercel Dashboard](https://vercel.com/dashboard).
2. Click **"Add New Project"** and select your repository: `AfsarAI/afsar-ai`.
3. In **Build & Development Settings**:
   - Framework Preset: `Next.js`
   - Root Directory: `./`
   - Build Command: `npm run build`
   - Output Directory: `.next`
4. Expand **Environment Variables** and add:
   - **AI & Site**:
     - `GROQ_API_KEY`: Your Groq API key (`gsk_...`)
     - `AI_PROVIDER`: `groq`
     - `NEXT_PUBLIC_SITE_URL`: `https://afsar-ai.vercel.app` (your live Vercel URL)
   - **Owner-Protected `/admin` Studio & Git-as-a-Database**:
     - `ADMIN_PASSWORD`: Strong owner passphrase (min 8 chars)
     - `ADMIN_SESSION_SECRET`: 32+ char random hex string (`openssl rand -hex 32`)
     - `ADMIN_GITHUB_OWNER`: `AfsarAI`
     - `GITHUB_TOKEN`: Fine-grained GitHub PAT scoped strictly to `AfsarAI/afsar-ai` with **Contents: Read and write** (plus optional **Deployments: Read-only** to show deploy status in `/admin`)
     - `GITHUB_OWNER`: `AfsarAI`
     - `GITHUB_REPO`: `afsar-ai`
     - `GITHUB_BRANCH`: `main`
     - *(Optional)* `GITHUB_OAUTH_CLIENT_ID` and `GITHUB_OAUTH_CLIENT_SECRET` with Authorization callback URL set to `https://afsar-ai.vercel.app/api/admin/auth/github/callback`
5. Click **"Deploy"**.

---

## 4. Configure Database & Vector Store
- **None Required!** Git (`content/` in `AfsarAI/afsar-ai`) acts as the database (`₹0/mo`). On every deploy, `npm run build` automatically executes `prebuild` (`npm run knowledge:sync` -> `knowledge:validate && knowledge:index`), validating all Markdown/frontmatter schemas and regenerating the 384-dim dense embeddings + BM25 index (`data/knowledge-index.json`) and typed manifest (`data/portfolio-manifest.json`).

---

## 5. Verify Deployment
Once the build completes:
1. Visit your live `.vercel.app` URL.
2. Verify the AI Chat:
   - Ask: *"Who is Afsar?"* -> Check that grounded response streams back with `Grounded Sources` citations.
   - Ask: *"Tell me about RedactVision Agent"* followed by *"What tech stack did he use in that project?"* -> Check multi-turn follow-up context and tool action cards.
   - Ask: *"Open his projects"* -> Check that the UI navigates to projects and persists the tool confirmation card.
   - Ask: *"Who is the president of France?"* -> Check that the out-of-scope refusal triggers.
   - Refresh the page -> Check that the active session, `Grounded Sources` pills, tool-action cards, and left `Recent Chats` sidebar restore cleanly with zero hydration warnings.
3. Check mobile view on your smartphone to ensure zero horizontal overflow, responsive slide-over session drawer, and clean chat HUD.

---

## 6. Configure Custom Domain (Optional)
1. Go to Project Settings > **Domains** in Vercel.
2. Enter your domain (e.g. `mohadafsar.dev` or `afsar.ai`).
3. Follow the DNS instructions (add CNAME `cname.vercel-dns.com` or A record `76.76.21.21`).
4. Update `NEXT_PUBLIC_SITE_URL` in your Vercel Environment Variables.

---

## 7. Future Content Updates (Two Zero-Friction Workflows)
Whenever you want to add a weekly project, update your CGPA, or edit an internship:
1. **Option A — Owner `/admin` Studio (Live Browser UI):**
   - Navigate directly to `https://afsar-ai.vercel.app/admin` and sign in as owner.
   - Use **Visual Form** (e.g., quick CGPA update in Education), **Import from GitHub Repo** (paste any repo URL to auto-generate a project draft), **Upload `.md`/`.txt` or Raw Notes**, or **Update `resume.pdf`**.
   - Click **Validate & Publish to GitHub** -> commits directly to `main` via GitHub REST API.
2. **Option B — Direct GitHub Web / Local Git Edit:**
   - Edit any Markdown file under `content/projects/` or `content/profile/` and commit/push to `main`:
   ```bash
   git add content/
   git commit -m "content: update project details"
   git push origin main
   ```
3. In both options, Vercel automatically triggers `npm run build` (which runs `prebuild` -> `knowledge:validate` -> `knowledge:index` -> `next build`) and updates the live UI, Agentic Tools, and Hybrid RAG index within ~60 seconds!

---

## 8. Troubleshooting Common Deployment & Local Build Failures
- **Build fails on type check**: Stop any running `npm run dev` server first (so `.next/` is not overwritten concurrently), then run `rm -rf .next && npm run build` locally to verify TypeScript and Next.js compilation cleanly.
- **AI returns "Something went wrong"**: Verify that `GROQ_API_KEY` is set in Vercel Environment Variables and that the key is valid on [console.groq.com](https://console.groq.com).
- **Tool calls not firing**: Verify that the browser console has no JavaScript errors and that the active model supports structured outputs.

---

## 9. Live Production Status & Monitoring

- **Live URL**: [https://afsar-ai.vercel.app/](https://afsar-ai.vercel.app/)
- **Vercel Project Dashboard**: [afsar-ai on Vercel](https://vercel.com/afsarais-projects/afsar-ai)
- **Vercel Agent Plugin**: Integrated via `npx plugins add vercel/vercel-plugin` to enable 36 development skills, deployment diagnostic agents, and real-time guardrails for AI coding agents.

### ⚠️ Public URL Downtime & Feedback Policy
Agar deployed link kabhi down ho, DNS resolve na ho, ya technical issue aaye:
- Email: `23f2002023@ds.study.iitm.ac.in` / `mohammadafsar786921@gmail.com`
- WhatsApp: `+91 8604766241` (Direct link: https://wa.me/918604766241)
- Interactive Feedback: Available directly on the portfolio [Contact Section](https://afsar-ai.vercel.app/#contact) with instant dispatch to WhatsApp and Email.

### 🔒 Secrets & Security Hygiene
- Local environment files (`.env`, `.env.local`), Vercel cache (`.vercel/`), and AI agent configs (`.claude/`, `.codex/`, `.grok/`, `.copilot/`) are strictly listed in `.gitignore`. They must **NEVER** be committed or pushed to GitHub.
