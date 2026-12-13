# Agent Tools Specification

## 1. Overview
A core differentiator of the AI-Native Agentic Portfolio is the assistant's ability to **act as an interactive interface controller**. Rather than merely generating static text, the AI invokes allowlisted client tools that manipulate the portfolio UI in real time.

---

## 2. Tool Definitions & Schemas

### 2.1 `openSection`
Navigates or smooth-scrolls the browser viewport to a specified portfolio section.

- **Parameters**:
  - `section` (string, dynamically derived enum from `content/profile/*` + `projects`, e.g. `"projects"`, `"about"`, `"experience"`, `"education"`, `"skills"`, `"achievements"`, `"contact"`, plus any custom profile file).
- **Client Execution**:
  - Highlights the section in the UI.
  - Smooth-scrolls the section into focus.
  - Renders an action badge: *[Navigated to {Section}]*.

### 2.2 `openProject`
Opens the deep-dive modal for a specific project.

- **Parameters**:
  - `projectId` (string, dynamically derived enum from all `content/projects/*.md` file IDs via `getPortfolioTools()` and `data/portfolio-manifest.json`).
- **Client Execution**:
  - Triggers the dialog modal for the given project ID with architectural breakdown and links.
  - Renders an action badge: *[Opened Project Modal: {Title}]*.

### 2.3 `openResume`
Triggers the download or opens the verified resume PDF in a new tab.

- **Parameters**: None.
- **Client Execution**:
  - Opens `/resume.pdf` in a browser window or downloads.
  - Renders an action badge: *[Opened Resume]*

### 2.4 `openExternalLink`
Navigates to verified external profiles.

- **Parameters**:
  - `platform` (string, dynamically derived enum from `content/links/links.md`, e.g. `"github"`, `"linkedin"`, `"leetcode"`, `"email"`, and any additional verified link added in `links.md`).

---

## 3. Tool Safety & Guardrails
- **Dynamic Strict Allowlists**: Every tool parameter is verified against a dynamically generated Zod enum (`validateToolCall` in `src/lib/agent/tool-validator.ts`) built directly from `content/` / `PortfolioManifest`, and resolved external URLs are verified against safe `https:`, `http:`, and `mailto:` schemes. Any unrecognized parameter (e.g. `openSection("deleteEverything")` or `executeScript(...)`) is immediately rejected server-side.
- **No Arbitrary Execution**: The assistant has zero capability to execute arbitrary code, shell commands, or unverified URLs.
