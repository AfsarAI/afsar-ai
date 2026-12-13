# API Specification

## 1. Endpoints

### 1.1 `POST /api/chat`
Streams assistant responses, client tool calls, and retrieved sources.

- **Request Headers**:
  - `Content-Type: application/json`
- **Request Body**:
  ```json
  {
    "message": "Tell me about RedactVision Agent",
    "history": [
      { "role": "user", "content": "Who is Afsar?" },
      { "role": "assistant", "content": "Afsar is a software & AI engineer..." }
    ]
  }
  ```
- **Validation Rules**:
  - `message`: Required string, 1 to 500 characters (control characters stripped).
  - `history`: Optional array, up to 10 most recent items. Each item must have `role` (`'user'` | `'assistant'`) and non-empty `content` (`<= 1,200` chars; `'system'` roles are dropped and control chars are stripped).
- **Responses**:
  - `200 OK`: `Transfer-Encoding: chunked`, `Content-Type: text/event-stream`.
    - Streams SSE events (`data: <json>\n\n`):
      - `{"type":"text","content":"..."}` (includes concise fallback summary if an LLM emits tool calls without text)
      - `{"type":"tool_call","toolCall":{"name":"openProject","arguments":{"projectId":"redactvision-agent"}}}`
      - `{"type":"sources","sources":[{"title":"RedactVision Agent","url":"#projects?id=redactvision-agent","section":"Overview"}]}`
      - `{"type":"done"}`
  - `400 Bad Request`: When payload violates validation limits.
  - `429 Too Many Requests`: When client exceeds IP rate limit (20 req/min).
  - `500 Internal Server Error`: Masked generic error response.

---

### 1.2 `GET /api/search`
Fast client-side hybrid search over portfolio knowledge chunks (`BM25 + 384d Dense Vector + RRF`).

- **Query Parameters**:
  - `q` (string, required): Search query.
  - `limit` (number, optional, default: 5): Maximum results.
- **Response**:
  ```json
  {
    "results": [
      {
        "id": "stroke2d#overview",
        "title": "Stroke2D",
        "section": "Overview",
        "category": "project",
        "sourceUrl": "#projects?id=stroke2d",
        "matchType": "hybrid",
        "score": 4.21,
        "snippet": "At the Sudha Gopalakrishnan Brain Centre..."
      }
    ]
  }
  ```

---

### 1.3 Owner-Protected `/api/admin/*` Endpoints
All endpoints below (except `auth/login`, `auth/logout`, `auth/session`, and `auth/github*`) require a valid HMAC-SHA256 `afsar_admin_session` cookie (`401 Unauthorized` otherwise) and return `X-Robots-Tag: noindex, nofollow`.

| Method & Path | Purpose | Security Controls |
| :--- | :--- | :--- |
| `POST /api/admin/auth/login` | Verifies owner passphrase (`ADMIN_PASSWORD`) and sets `HttpOnly` cookie | Timing-safe SHA-256 comparison, 5 attempts / 15m IP rate limiter |
| `POST /api/admin/auth/logout` | Clears `afsar_admin_session` cookie | Same-origin check |
| `GET /api/admin/auth/session` | Reports current auth status & configured auth modes | Never exposes secrets |
| `GET /api/admin/auth/github` & `callback` | Optional GitHub OAuth flow | CSRF `state` check + locked strictly to `ADMIN_GITHUB_OWNER` (`403` otherwise) |
| `GET /api/admin/content` | Lists allowlisted `content/` files, `resume.pdf` presence, and GitHub deploy status | `401` if unauthenticated |
| `GET /api/admin/content/file?path=...` | Reads a single allowlisted `content/` file and SHA | `401` + strict path allowlist |
| `PUT /api/admin/content/file` | Validates Markdown/Zod schema and commits directly to GitHub `main` | `401` + path allowlist + Zod validation + same-origin check |
| `DELETE /api/admin/content/file` | Deletes non-singleton project/custom files on GitHub `main` | `401` + singleton protection + same-origin check |
| `POST /api/admin/import-github` | Fetches GitHub repo metadata + README and generates schema-valid draft | `401` + strict `github.com` URL check (SSRF safe) |
| `POST /api/admin/import-text` | Converts `.md`/`.txt` or pasted notes into validated draft | `401` + 250 KB size cap + Zod check |
| `POST /api/admin/upload-resume` | Commits uploaded PDF to `public/resume.pdf` | `401` + 3.5 MB cap + `%PDF-` signature validation |
