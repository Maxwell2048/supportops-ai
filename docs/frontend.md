# S09-S12: Typed ticket pages, forms and regression tests

Date: 2026-10-27 (Australia/Perth). [S09 evidence](evidence/2026-10-27-frontend-foundation.md); [S10 cache policy/evidence](query-cache.md).

## Scope

Implemented: email/password login, current identity, role-scoped ticket list, basic cursor next/previous navigation, ticket details, public/internal conversation, staff activity, explicit loading/empty/error/success views, refresh, sign-out, and expired-session handling. UI copy and source comments are English; timestamps explicitly use Perth (UTC+8).

S09 introduced read-only views; S10 adds search/status/priority filters, session-scoped caching and retained pagination. S11 adds create/reply/assignment/priority/state/archive forms, active-agent selection, conflict drafts and safe uncertain-result retries; see [forms](forms.md) and [evidence](evidence/2026-10-27-ticket-forms.md). Knowledge/AI controls, manager audit UI and the complete component/E2E suite remain later milestones. No mock data is displayed as real application data.

## Run against the development database

Complete [database](database.md) and [authentication](auth.md) setup. From backend:

```powershell
uv run --locked uvicorn supportops.main:app --app-dir src --host 127.0.0.1 --port 8765 --no-proxy-headers --no-access-log
```

From frontend, in another PowerShell terminal:

```powershell
npm ci
$env:SUPPORTOPS_API_TARGET = 'http://127.0.0.1:8765'
npm run dev
```

Open [http://127.0.0.1:5173](http://127.0.0.1:5173). Vite defaults to API port 8000 unless SUPPORTOPS_API_TARGET is set. Its strict port 5173 avoids silently moving to another port. The proxy variable is server-side configuration, not a VITE-prefixed secret exposed to the browser. After stopping Vite, remove the temporary shell override with `Remove-Item Env:SUPPORTOPS_API_TARGET` if appropriate.

Use the assigned local account and password from ignored configuration. Do not put real/demo credentials in source, URLs, screenshots, or command-line arguments. The browser always calls relative /api routes; production needs an equivalent same-origin reverse proxy, delivered later with deployment/Compose.

On Windows, stop Vite before npm ci: its loaded native binding can prevent npm from replacing node_modules. Stopping the owned dev server and retrying was verified; no dependency upgrade was needed.

## Session and request boundaries

- Tokens live only in React memory; no localStorage, sessionStorage, cookies, or URL token persistence. Refreshing/closing the document loses the session. Sign-out removes client state; it is not server-side token revocation.
- Login gets a token, then /me establishes identity/role. Session deadlines use the login-request start and server TTL; a timer and any protected401 return to login. Server checks remain authoritative, including disabling/reassignment after login. Refresh/session renewal are not implemented.
- Each sign-in mounts a new workspace, even for the same account. Sign-out, expiry, account changes, route changes, and retries cancel superseded fetches; query cancellation and session-owned clients reject late results. A changed request key renders loading rather than a previous ticket.
- Requests have a 15-second deadline, omit ambient cookies, disable cache, and reject redirects. Unknown proxy/server error bodies are not reflected. Error cards show safe messages and validated UUID request IDs when available; network/proxy failures may have no API request ID.
- Explicit TypeScript DTOs have runtime field validation. Unknown fields are discarded. A requester projection drops internal messages/events as display defense; server role/object authorization remains mandatory and independently tested.
- Ticket text is rendered as React text, never injected HTML. Staff activity shows event metadata without copying arbitrary change objects. Ticket responses use participant/assignee IDs; S11 adds a separate manager-only active-agent directory for assignment. Staff detail views use identifiers; requester views say Support team or Awaiting assignment instead of exposing personnel identifiers. The UI does not invent personal names.
- Hash routes support list/detail/new-request/back navigation without a routing dependency. S10 preserves detail-return pagination; query/cache behavior is documented in query-cache.md. S11 drafts survive revalidation on the current page, but navigation discards them as documented in forms.md.

## Repeatable browser fixture server

First prepare supportops_test using the normal backend test helper. Stop any owned API on 8765, then run from backend:

```powershell
uv run --locked python ../scripts/test_backend.py -q
uv run --locked python ../scripts/serve_frontend_check.py --read-delay-ms 1200
```

Run Vite with the 8765 proxy as above. The fixture server uses the actual FastAPI app, migrations, authorization, and real PostgreSQL in a random schema in the dedicated *_test database. It never substitutes mocked responses for the role checks.

The five existing synthetic account labels use the public test-only password `S09-local-synthetic-only!`. This value is explicitly disposable fixture data, not a local development credential. Sessions last one minute so expiry can be observed. Optional read delay0-2000ms exposes loading/race states; it exists only in this fixture helper.

- requester-a: one assigned ticket with one public reply; internal note/events excluded.
- agent-a: that ticket, public reply, internal note, and staff activity.
- manager: both requesters' tickets.
- requester-b: a separate ticket without replies.
- agent-b: no assignments; direct access to either ticket is denied.

Ctrl+C removes only the internally generated owned schema; this cleanup was verified. Abrupt process termination cannot guarantee finally cleanup, so use a dedicated test database. Do not run this public-password fixture server against development/production data or expose it beyond loopback.

## Checks and limits

```powershell
# frontend, with Vite stopped for clean installation
npm ci
npm run build
npm run test:api
npm run test:query
npm run test:writes
npm run test:types
npm run test:components
npx playwright install chromium
npm run test:e2e
```

The dependency-free Node API suite checks credentials/URL boundaries, DTO validation, requester projection, error redaction/status/request IDs, cursor encoding, cancellation, timeouts, and network failure. CI is configured to run it, but a configuration edit is not remote CI verification. There were no dependency changes in S09. S10 pins @tanstack/react-query 5.105.0 and updates package-lock.json; its10 query tests use real QueryClient/QueryObserver behavior.

Actual browser checks are recorded separately from unit tests. S12 now adds12 rendered-component cases and10 real-API Playwright cases across desktop/narrow viewports: see [test setup and ownership](testing.md) and [execution evidence](evidence/2026-10-27-frontend-regression.md). Cross-browser, full keyboard/screen-reader and WCAG conformance are not claimed from these selected regressions.

## Visual design and motion

The sign-in page and the analysis panel follow a few rules, so later pages can use the same approach.

- Motion explains a real state change. Only work that is actually running spins or pulses: the analysis status dot while a job is queued or running, and the worker step while it runs. Steps, tool calls and evidence arrive in order with short staggered fades (`--dur-fast` 140 ms, `--dur-base` 260 ms, `--dur-arrive` 620 ms, `--ease-out`).
- Amber marks evidence and anything waiting for a person; green marks finished work. Status colors are not used as decoration.
- Typefaces are Instrument Sans (variable) and IBM Plex Mono, both SIL Open Font License 1.1, bundled from `@fontsource` packages, so no font is fetched from a third-party host at runtime.
- The sign-in background is `SignalField`, a small WebGL 1 shader with no library. It renders at half resolution, stops while the tab is hidden, draws one still frame under reduced motion, and falls back to a CSS gradient when WebGL, `ResizeObserver` or `matchMedia` is unavailable or the context is lost. It reads no application data.
- The sign-in replay (`LoginStory`) is static, `aria-hidden` markup animated by CSS keyframes on one 18-second timeline. Its base styles are the finished frame, so reduced motion shows a complete, readable picture. Its ticket, tool calls and quote are synthetic.
- The analysis panel's run trace is derived only from the job status and the stored suggestion: the API does not stream tool calls while a job runs, so tool rows appear when the finished suggestion loads, not live. A background poll for an active job keeps the last state on screen instead of blanking the panel every three seconds.
- The global `prefers-reduced-motion: reduce` rule removes animations and transitions everywhere.
- Route transitions use the browser's View Transitions API (`src/transitions.ts`, `src/transitions.css`). After sign-in the workspace opens as a circle from the Sign in button while the dark page recedes, the brand mark stays in its corner, and the sidebar items and page follow in a short stagger. Between the ticket list and a ticket, the reference, title and status move from the row to the detail heading and back; other route changes cross-fade the page while the sidebar and top bar hold still. Filter and page changes inside the list do not animate.
- Pages always revalidate on mount, so a transition holds its snapshot until the page-level loading state is gone, for at most 600 ms, so the moving elements have a place to land. Transition names exist only while `html[data-transition]` is set during a transition. Browsers without the API and reduced motion get the same route change with no animation.
