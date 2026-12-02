import { useEffect, useRef, useState } from "react";
import type { CSSProperties, FormEvent } from "react";
import { api, ApiError } from "../api/client.ts";
import type { Session } from "../App.tsx";
import { ErrorPanel } from "../components/Feedback.tsx";
import { LoginStory } from "../components/LoginStory.tsx";
import { SignalField } from "../components/SignalField.tsx";

const delay = (ms: number) => ({ "--d": `${ms}ms` }) as CSSProperties;

export function LoginPage({
  notice,
  onSignIn,
}: {
  notice: string;
  onSignIn: (session: Session) => void;
}) {
  const [pending, setPending] = useState(false);
  const [error, setError] = useState<ApiError | null>(null);
  const request = useRef<AbortController | null>(null);
  const formRef = useRef<HTMLFormElement>(null);
  useEffect(() => () => request.current?.abort(), []);
  async function submit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    if (request.current) return;
    const controller = new AbortController();
    request.current = controller;
    setPending(true);
    setError(null);
    const data = new FormData(event.currentTarget);
    const startedAt = Date.now();
    try {
      const token = await api.login(
        String(data.get("email")),
        String(data.get("password")),
        controller.signal,
      );
      const user = await api.me(token.access_token, controller.signal);
      if (!controller.signal.aborted)
        onSignIn({
          key: crypto.randomUUID(),
          token: token.access_token,
          user,
          expiresAt: startedAt + token.expires_in * 1000,
        });
    } catch (failure) {
      if (!controller.signal.aborted)
        setError(
          failure instanceof ApiError
            ? failure
            : new ApiError(
                0,
                "unexpected_error",
                "Unable to sign in. Please try again.",
              ),
        );
    } finally {
      const password = formRef.current?.elements.namedItem("password");
      if (password instanceof HTMLInputElement) password.value = "";
      if (request.current === controller) request.current = null;
      if (!controller.signal.aborted) setPending(false);
    }
  }
  return (
    <main className="login-layout">
      <SignalField />
      <header className="login-top rise" style={delay(0)}>
        <a className="brand" href="#/tickets">
          <span className="brand-mark" aria-hidden="true">
            S
          </span>
          SupportOps
        </a>
        <p className="login-demo">
          <span aria-hidden="true" />
          Synthetic demonstration workspace
        </p>
      </header>
      <div className="login-grid">
        <section className="login-intro">
          <h1 className="rise" style={delay(80)}>
            Every reply starts
            <br />
            with the evidence.
          </h1>
          <p className="login-lede rise" style={delay(180)}>
            The analysis reads the ticket history and your knowledge base, cites the passage it used,
            and waits. Nothing reaches a requester until a person approves it.
          </p>
          <div className="login-story-slot rise" style={delay(320)}>
            <LoginStory />
          </div>
        </section>
        <section
          className="login-card rise"
          style={delay(220)}
          aria-labelledby="login-heading"
        >
          <h2 id="login-heading">Sign in to your workspace</h2>
          <p className="login-card-copy">You will see the tickets your role allows.</p>
          {notice && (
            <p className="notice" role="status">
              {notice}
            </p>
          )}
          <form ref={formRef} onSubmit={submit} aria-busy={pending}>
            <label htmlFor="email">Email address</label>
            <input
              id="email"
              name="email"
              type="email"
              required
              maxLength={254}
              autoComplete="username"
              placeholder="agent-a@example.invalid"
              disabled={pending}
            />
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              required
              minLength={1}
              maxLength={128}
              autoComplete="current-password"
              disabled={pending}
              aria-describedby="session-hint"
            />
            <button
              className={`button primary login-submit${pending ? " is-pending" : ""}`}
              disabled={pending}
              type="submit"
            >
              {pending ? "Signing in…" : "Sign in"}
              <span className="login-submit-icon" aria-hidden="true" />
            </button>
          </form>
          {pending && (
            <p role="status" className="login-checking">
              Checking your account…
            </p>
          )}
          {error && <ErrorPanel error={error} />}
          <p id="session-hint" className="session-hint">
            Use your assigned account. Sessions end when you refresh or close
            this page.
          </p>
        </section>
      </div>
    </main>
  );
}
