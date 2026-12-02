# Route transitions (2026-12-02)

## Why

After the sign-in page and analysis panel redesign, the project owner chose two follow-ups:
- Make the step from the sign-in page into the workspace a designed moment. Before this change, a dark page cut straight to a light one.
- Keep the ticket in view when moving between the list and a ticket.

Both changes are about continuity: the same thing should visibly stay the same thing.

## Change

- `frontend/src/transitions.ts`:
  - `runTransition` wraps a state update in `document.startViewTransition`.
  - It sets `html[data-transition]` to the transition kind (`signin`, `ticket` or `page`). It clears the attribute when the transition ends, unless a newer transition has started.
  - Pages always revalidate on mount and first show a loading state. The update therefore waits until the page-level loading state is gone, for at most 600 ms, before the new snapshot is taken.
  - Without the API, or with `prefers-reduced-motion: reduce`, the update runs directly.
- `frontend/src/App.tsx`:
  - Sign-in runs the `signin` transition, using the center of the Sign in button as the origin.
  - The workspace reads the hash again at update time, so a newer navigation wins.
  - The workspace keeps the last opened ticket as `focusTicket`.
  - The scroll reset is now a layout effect, so it happens before the new snapshot is taken.
  - Filter and page changes inside the list stay instant.
- `frontend/src/pages/TicketListPage.tsx` and `frontend/src/pages/TicketDetailPage.tsx`:
  - The row of the last opened ticket carries `data-focus`.
  - The list title has a `ticket-title` class.
  - The detail heading shows the same monospaced reference as the list, instead of the eyebrow label. A visually hidden "Request" prefix keeps the text for screen readers.
- `frontend/src/transitions.css`:
  - the circle reveal and the receding sign-in page;
  - the brand group;
  - the staggered arrival of the sidebar and page;
  - the page cross-fade, with the sidebar and top bar held still;
  - the `ticket-ref`, `ticket-title` and `ticket-status` shared elements.

  Transition names apply only under `html[data-transition]`.
- `docs/frontend.md`: the transition rules.

## Verification

All checks ran on 2026-12-02 on Windows.

- `npx tsc --noEmit` and `npm run build`: passed.
- Unit suites:
  - `npm run test:components`: 19 passed;
  - `npm run test:types`: passed;
  - `npm run test:api`: 17 passed;
  - `npm run test:query`: 11 passed;
  - `npm run test:writes`: 6 passed.
- Playwright (Chromium) ran against the Vite dev server, proxied to the local synthetic Compose stack, signed in as the synthetic manager. The run only signs in, opens the one synthetic ticket and goes back, so it writes nothing.
  - **Sign-in:** the running animations were the `root` and `brand` transition groups. Frames at a 0.1 playback rate show the circle opening from the button over the blurred sign-in page.
  - **List to ticket and back:** in both directions, the running animations included the `ticket-ref`, `ticket-title` and `ticket-status` groups. Frames show the title and status moving between the row and the heading.
  - **Cleanup:** after the transitions, `html[data-transition]` was cleared, and the page reported no errors.
  - **Reduced motion:** no transition attribute was set on sign-in or when opening a ticket.
  - **Recording:** a real-time recording of signing in, opening the ticket and returning, done twice.
- The repository language check passed.

## Limits

- End-to-end Playwright tests were not run locally; they run in CI.
  - No label, button name or heading text they use changed.
  - The detail reference line no longer uses the eyebrow style, and its visible text is now only the reference.
- Only Chromium was checked. Browsers without the View Transitions API change routes without animation. This fallback was checked only through reduced motion and the jsdom component tests.
- The local stack has one synthetic ticket, so the move between the list and a ticket was observed for one row on the first page.
- A transition can hold the old page on screen for up to 600 ms while the new page loads. On a slower API, the move starts from a loading state instead.
- Signing out and session expiry do not animate.
