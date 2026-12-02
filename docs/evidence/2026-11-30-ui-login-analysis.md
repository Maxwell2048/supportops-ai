# Sign-in page and analysis panel redesign (2026-11-30)

## Why

The project owner found the interface generic and static: eyebrow labels in spaced capitals, slogan subtitles, cards around everything and no motion. They pointed at a product page whose effects are almost entirely code: a slowly moving shader background, text that rises and un-blurs, and real product markup replaying scripted CSS animations. This change applies those techniques, not that page's branding or colors, to the two places where SupportOps has a story to show: the sign-in page and the analysis review panel.

## Change

- `frontend/src/components/SignalField.tsx`: a WebGL 1 domain-warped noise field in the SupportOps greens with a faint warm tint, a pointer-following light, half-resolution rendering, a stop while hidden, one still frame under reduced motion, and a CSS gradient fallback.
- `frontend/src/components/LoginStory.tsx` and `frontend/src/login.css`: a decorative, `aria-hidden` replay of the review flow (ticket arrives, two read-only tool calls, cited passage highlighted, draft typed, a person approves) on one 18-second keyframe timeline, with step captions that follow it. The sign-in form moved into a dark card; labels, button names and error handling are unchanged.
- `frontend/src/components/AnalysisPanel.tsx` and `frontend/src/analysis.css`: the gradient header and "Support intelligence" eyebrow are gone. A status pill shows Not run, Queued, Working, Failed, Needs review or Reviewed. A collapsible "How this draft was made" trace shows five steps (queued, worker, tools, evidence check, your decision) derived from the job status and the stored suggestion. Tool rows and evidence arrive with staggered motion; only real work spins or pulses. During a background poll for an active job the panel keeps the last state instead of blanking.
- `frontend/src/main.tsx`, `frontend/src/styles.css`: Instrument Sans and IBM Plex Mono from pinned `@fontsource` packages (SIL Open Font License 1.1), motion tokens, the old sign-in and analysis rules removed, and the new stylesheets loaded after the shared one.
- `docs/frontend.md`: a "Visual design and motion" section with the rules above.

## Verification

All on 2026-11-30 on Windows, Node from the repository's `frontend` toolchain:

- `npx tsc --noEmit`, `npm run build`: passed.
- `npm run test:components`: 19 passed. One existing security assertion, that the analysis panel renders no `<b>` or `<i>` elements so untrusted markup stays text, first failed because the new status dot used `<i>`; the dot and skeleton now use `<span>` and the assertion is unchanged.
- `npm run test:types`; `npm run test:api` 17 passed; `npm run test:query` 11 passed; `npm run test:writes` 6 passed.
- Visual check with Playwright (Chromium) against the Vite dev server, proxied to the local synthetic Compose stack:
  - sign-in page at 1440×900 captured at 4.2, 9.8, 14.6 and 19.5 seconds, showing the working, review, sent and restarted stages; the WebGL canvas was active (no fallback);
  - 390×844 phone width: no horizontal overflow; the replay is hidden and the form follows the headline;
  - reduced motion: the replay shows its finished frame;
  - the analysis panel for a real synthetic ticket, signed in as the synthetic manager, with only the three analysis endpoints mocked (job list, suggestion, review), so no analysis job or review was written to the stack: idle, queued, running, revealing, ready, collapsed trace and reviewed states.
- The repository language check passed.

## Limits

- End-to-end Playwright tests were not run locally; they run in CI. Their selectors (labels, button names, "Read-only tool calls", tool row text, "Reviewed · rejected", "Demo provider", "No model invoked", "Human follow-up needed") were kept.
- The shader was checked in Chromium only. Its cost on low-end or integrated GPUs was not measured.
- The tool rows are a replay of the stored trace when the suggestion loads, not a live stream; the API exposes no per-call progress while a job runs.
- Only the sign-in page and the analysis panel changed. The ticket list, ticket detail, knowledge pages and sidebar keep the earlier look apart from the new typefaces.
- Screen-reader output of the new trace was not tested with a real screen reader.
