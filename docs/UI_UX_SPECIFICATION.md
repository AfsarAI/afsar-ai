# UI / UX Specification & Design System

## 1. Product & UX Philosophy

The product is an **AI-Native Portfolio Assistant**:
- **Primary Experience**: A ChatGPT/Gemini-like conversational interface designed specifically to answer questions about Mohd Afsar and assist visitors in exploring his portfolio.
- **Secondary Experience**: A high-impact, recruiter-ready traditional developer portfolio (`Explore Portfolio`) accessible via navigation or AI agentic tool calls.
- **Above-the-Fold Principle (Ask AI)**: Generous whitespace, centered AI interaction, zero clutter. The initial Ask AI viewport contains only the brand header, greeting, prominent chat input, and dynamic suggestion chips.

---

## 2. Visual Design System

### 2.1 Color Palette
- **Canvas / Background**: `#090a0f` (Refined deep obsidian; calm and distraction-free)
- **Surface Elevation 1 (Panels & Message Bubbles)**: `#13161c`
- **Surface Elevation 2 (Inputs & Cards)**: `#1a1e26`
- **Surface Elevation 3 (Hover States & Active Pills)**: `#242934`
- **Borders & Dividers**: Subtle slate `#222733` / `rgba(255,255,255,0.08)`, hover `#323846`
- **Primary Accent (Indigo/Blue-Violet)**: `#6366f1` / `#818cf8` (Restrained, modern AI accent)
- **Secondary Accents**: Emerald `#10b981` / `#34d399` and Cyan `#0ea5e9` / `#38bdf8`
- **Text Primary**: `#f3f4f6` (Crisp, high-contrast off-white)
- **Text Muted**: `#949ca8` (Slate gray for comfortable reading)

### 2.2 Typography
- **Headings & Body**: `Inter`, system-ui, sans-serif
- **Code & Metadata**: `JetBrains Mono`, monospace
- **Typographic Scale (Explore Portfolio & Admin Studio)**:
  - Section headings: `text-3xl sm:text-4xl lg:text-[2.6rem]` (`font-extrabold`, tight tracking)
  - Card titles: `text-xl sm:text-2xl`
  - Body prose & highlights: `text-[15px] sm:text-base` (`16px–17px` comfortable reading scale, `leading-[1.7]`)
  - Tags & metadata: `text-xs sm:text-[13px]` (never tiny unreadable text)

---

## 3. Interaction Modes & Views

### 3.1 Mode 1: ASK AI (Primary)
- **Initial Landing View**:
  - Greeting Badge: `Afsar AI · Interactive Portfolio Assistant`
  - Heading: `Hi, I'm Afsar 👋`
  - Subtitle: Driven dynamically from `content/profile/about.md` (`tagline`)
  - Central Input: Auto-resizing textarea with clean send button, `Enter` to send, `Shift+Enter` for newline.
  - Suggestion Chips: Dynamically built from `data/portfolio-manifest.json`.
  - Discrete Explore Link: `Prefer browsing normally? Explore Portfolio ↓`
- **Active Chat View & Session Sidebar**:
  - Collapsible `#090a0f` glassmorphic left sidebar (docked panel on desktop, slide-over drawer with backdrop on mobile) toggled via a fixed top-left control (`+ New Chat`, `Recent Chats` sorted by recency, individual session delete, and `Clear History` with confirmation).
  - Expands smoothly into full viewport chat stream while remaining mounted across mode switches so streaming responses and persistence never drop.
  - Assistant message formatting: streaming pulse cursor, full Markdown rendering (headings, GFM tables, blockquotes, copyable language-badged code blocks), and copy action.
  - Tool action confirmation cards: `Opened project: RedactVision Agent`, `Navigated to Projects section`, with one-click re-trigger buttons preserved across page refreshes.
  - Source citations: Clickable `Grounded Sources` pills persisted per session in `IndexedDB`.

### 3.2 Mode 2: EXPLORE PORTFOLIO (Secondary)
- **Top Navbar (`max-w-7xl`)**:
  - Wide `#090a0f` glassmorphic bar preventing any brand, mode switcher, or navigation link wrapping across desktop breakpoints (`whitespace-nowrap`), with aligned `lg` drawer breakpoint for mobile/tablet.
  - Active **Scroll-Spy** indicator highlighting the currently visible section, plus `scroll-padding-top: 7rem` / `scroll-mt-28` preventing anchor clipping under the sticky header.
- **Section Progression Order**:
  1. **About (`#about` — High-Impact Profile Hero)**: Leads Explore mode for a 5–10 second recruiter scan: verified availability pill, Mohd Afsar name & target role headline (derived from `about.md`), studio-enhanced portrait (`public/images/profile.jpg`), primary CTAs (`View Resume`, `GitHub`, `LinkedIn`, `Ask Afsar AI`), dynamic 5-signal Highlight Strip (IIT Madras + CGPA, SGBC Full-Stack Intern, SIH/ISRO RedactVision, 300+ DSA, Systems count), biography, engineering philosophy, and Core Technical Focus pillars.
  2. **Codolio (`#codolio` — Coding & Developer Profile)**: Interactive tabbed showcase (`Problem Solving` | `Development`) for `@afsarai` with verified platform links (`LeetCode`, `CodeForces`, `GeeksforGeeks`, `CodeChef`, `HackerRank`, `AtCoder`, `GitHub`), `#` focus tags, saved local card previews (`codolio-problem-solving-card.png`, `codolio-dev-card.png`), and a toggle between the default `Obsidian Card` and `Live Codolio Card` iframe with external links.
  3. **Projects (`#projects`)**: Dynamic category/tag filters + scaling search filter (`6+` projects), non-duplicated descriptions, readable tech pills, and viewport-portaled `ProjectModal` (`createPortal(..., document.body)`) so deep-dive architecture dialogs always center cleanly above the sticky navbar.
  4. **Experience (`#experience`)**: Work history and student leadership with readable highlights and tech tags.
  5. **Education (`#education`)**: IIT Madras B.S. in Data Science (with prominent CGPA card) and JNV.
  6. **Skills (`#skills`)**: Categorized technology cards with high-contrast pills.
  7. **Achievements (`#achievements`)**: Competitive programming, national hackathons (ISRO SIH), and academic/leadership milestones.
  8. **Contact (`#contact`)**: Copyable verified emails, social profile cards, an accessible Obsidian Topic Dropdown (`General Feedback`, `Project / Collaboration`, `Hiring / Role Opportunity`, `Broken Link / Issue`, `Just Saying Hi`), and dual delivery via background **`POST /api/contact`** (Resend API with Zod validation, honeypot, and IP rate limiting) or pre-filled **WhatsApp** redirect.
- **Progressive Scroll Reveal & Unified Progress Track**:
  - GPU-accelerated `ScrollReveal` (`IntersectionObserver` + `prefers-reduced-motion` support + instant force-reveal on anchor jumps and AI `openSection`/`openProject` navigation).
  - Enlarged desktop `SectionProgressTrack` (`min-w-[195px]`, `text-sm` labels, `h-3 w-3` glowing active dots, `lg+`) sharing a single unified scroll-spy source of truth (with smooth-scroll navigation locking) alongside `Navbar`.
  - Floating bottom-right `Ask Afsar AI` button to return to chat anytime without losing session state.

---

## 4. Protected `/admin` Obsidian Content Studio

- **Safe Default Read-Only Live Preview**:
  - Selecting any existing section or project opens in **Read-Only Mode** first, rendering the exact public UI components (`AdminPublicPreview`) so the owner sees a 1:1 mirror of the live portfolio with destructive buttons hidden.
- **Explicit Edit Unlock & Dirty-State Protection**:
  - Clicking **`Edit`** unlocks Editing Mode (`Visual Form`, `Raw Markdown`, `Live Preview`, plus optional desktop `Split Preview`).
  - **`Save & Publish`** remains disabled until actual edits exist (`isDirty === true`).
  - **`Cancel / Discard`** and navigation away with unsaved edits are guarded by `DiscardChangesModal`.
- **Pre-Publish Diff & Destructive Confirmation Modals**:
  - Clicking **`Save & Publish`** validates against canonical Zod schemas (`validateAndSerializeDocument` / `validateRawMarkdownForPreview`) and opens **`PublishConfirmModal`** showing target file path, modified metadata badges, editable commit message, and a line-by-line diff preview (`+added` / `-removed`).
  - Deleting a project file or removing any structured entry (`StructuredProfileEditor`) requires explicit confirmation in **`DestructiveConfirmModal`** naming the exact target item/file.
- **Prioritized Daily Workflows**:
  1. **Upload `.md`/`.txt` or Paste Markdown** (Primary workflow: drag-and-drop dropzone, direct paste box, live frontmatter/schema indicator, opens directly into Live Public Preview before commit confirmation).
  2. **Import from GitHub Repo** (Secondary primary workflow: fetches repo metadata + README server-side and opens Live Public Preview before publishing).
  3. **Update `resume.pdf` & New Manual Project Entry**.
