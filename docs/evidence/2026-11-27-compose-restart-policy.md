# Compose restart policy for the database and web services (2026-11-27)

## Observed failure

A local `supportops-app` stack created from `compose.full.yaml` stopped working after the Docker engine stopped on 2026-11-21. Every container exited with code 255. When the engine came back, only `api` and `worker` restarted, because only they had `restart: unless-stopped`:

- `db` and `web` stayed in `Exited (255)`;
- `api` stayed up but `/ready` returned 503 and its health check reported unhealthy;
- `worker` restarted 338 times with `failed to resolve host 'db'`, because a stopped container's DNS alias is not resolvable;
- the web port answered nothing.

Starting `db` and `web` again, then restarting `api`, restored the stack without touching the data volume. Login as the synthetic manager account and a ticket list request succeeded afterwards.

## Change

`db` and `web` now use `restart: unless-stopped`, like `api` and `worker`. The one-shot `migrate` service keeps no restart policy. [Compose](../compose.md) documents the policy and how to apply it to a stack created from the older file.

## Verification

All on 2026-11-27, with Docker Desktop on Windows:

- `docker compose -f compose.full.yaml config` renders `unless-stopped` for `db`, `api`, `worker` and `web`, and none for `migrate`.
- A disposable project `supportops-restartcheck` (web port 18094, a throwaway env file outside the repository) was built from this branch and reached healthy with `up --build -d --wait`. `docker inspect` showed the same policies on the created containers.
- PostgreSQL fast shutdown (`kill -INT 1` inside `db`) made the container exit; Docker restarted it (restart count 1) and it became healthy again within about a second. `/ready` returned 200 afterwards and the worker did not restart.
- `nginx -s stop` inside `web` made it exit; Docker restarted it and `/` returned 200.
- The disposable project's containers, volume and locally built images were removed afterwards.
- The existing local `supportops-app` containers were given the same policy with `docker update --restart unless-stopped`.

A first attempt with `kill -TERM 1` only started a PostgreSQL smart shutdown, which waits for the API's pooled connections, so the process did not exit; that run is not counted as evidence.

## Engine restart observed (2026-11-30)

On 2026-11-30 Docker Desktop was not running, so the engine was down and the local `supportops-app` stack with it. The stack's containers still ran the older images, but `db` and `web` already carried `unless-stopped` from the `docker update` above, so every long-running service had the policy. I started Docker Desktop and watched the stack without running any Compose or `docker start` command:

- within a few seconds of the engine answering, `db` and `api` were up and healthy and `web` was up;
- `db`, `api` and `web` came back with restart count 0, all started at 07:51:43 UTC;
- `worker` had restart count 2 and was running from 07:51:47 UTC, about three seconds later. That matches the expected race: Docker does not apply `depends_on` ordering here, so the worker exited twice before the database accepted connections and then stayed up.

This is the real engine-restart case that the 2026-11-27 checks did not cover. It was one observation on Windows with Docker Desktop, and the containers had received the policy through `docker update` rather than from a fresh `compose.full.yaml` build. The same day the stack was rebuilt from `main` at `15e5386`, and the recreated containers carried `unless-stopped` from the file.

## Limits

A full host reboot was not tried. The engine-restart observation above is a single run. Start order after an engine restart is not governed by `depends_on`, so the API and worker may briefly fail until the database is healthy; they recover through their own restart policies and readiness check. The database-only `compose.yaml` was not changed.
