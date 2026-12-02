import { flushSync } from "react-dom";

// Route changes that tell a story use the View Transitions API. Browsers without it,
// and people who ask for reduced motion, get the same update with no animation.

export type TransitionKind = "signin" | "ticket" | "page";

interface ViewTransition {
  ready: Promise<void>;
  finished: Promise<void>;
}
type TransitionDocument = Document & {
  startViewTransition?: (update: () => Promise<void>) => ViewTransition;
};

const settleLimitMs = 600;
let latest = 0;

export function motionAllowed() {
  const doc = document as TransitionDocument;
  return (
    typeof doc.startViewTransition === "function" &&
    typeof window.matchMedia === "function" &&
    !window.matchMedia("(prefers-reduced-motion: reduce)").matches
  );
}

// Pages always revalidate on mount, so the new view starts with a loading state.
// Hold the snapshot until the page-level loading state is gone, or a short limit,
// so shared elements have somewhere to land.
function contentSettled() {
  return new Promise<void>((resolve) => {
    const started = performance.now();
    const check = () => {
      const loading = document.querySelector(
        '#workspace-main .feedback[role="status"]',
      );
      if (!loading || performance.now() - started >= settleLimitMs) resolve();
      else window.setTimeout(check, 25);
    };
    check();
  });
}

export function runTransition(
  kind: TransitionKind,
  update: () => void,
  origin?: { x: number; y: number },
) {
  if (!motionAllowed()) {
    update();
    return;
  }
  const root = document.documentElement;
  const id = ++latest;
  root.dataset.transition = kind;
  if (origin) {
    const radius = Math.hypot(
      Math.max(origin.x, window.innerWidth - origin.x),
      Math.max(origin.y, window.innerHeight - origin.y),
    );
    root.style.setProperty("--vt-x", `${Math.round(origin.x)}px`);
    root.style.setProperty("--vt-y", `${Math.round(origin.y)}px`);
    root.style.setProperty("--vt-r", `${Math.ceil(radius)}px`);
  }
  const transition = (document as TransitionDocument).startViewTransition!(
    async () => {
      flushSync(update);
      await contentSettled();
    },
  );
  // A newer navigation skips this one; that is expected, not an error.
  transition.ready.catch(() => undefined);
  const cleanup = () => {
    if (id !== latest) return;
    delete root.dataset.transition;
    for (const name of ["--vt-x", "--vt-y", "--vt-r"])
      root.style.removeProperty(name);
  };
  transition.finished.then(cleanup, cleanup);
}

export function centerOf(selector: string) {
  const box = document.querySelector(selector)?.getBoundingClientRect();
  return box && box.width > 0
    ? { x: box.left + box.width / 2, y: box.top + box.height / 2 }
    : undefined;
}
