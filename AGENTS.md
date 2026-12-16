# Smart Environment — instructions for Codex

## Project context

Academic S5 Cloud Computing et IoT project, Smart Environment (subject 1). Phase 1 and Phase 2 are approved. Implementation begins with Batch 1. Before changing files, read `docs/SPECIFICATION.md` and the assigned batch in `docs/IMPLEMENTATION_PLAN.md`. The official professor PDF is `docs/Projet_Cloud_IoT_S5.pdf`.

## Technical baseline

- Six Docker Compose services: simulator, broker, gateway, backend, database, dashboard.
- Python + Paho MQTT for simulation and gateway; Mosquitto broker; FastAPI backend; PostgreSQL; Nginx-served HTML/CSS/JS + Chart.js dashboard.
- Use the approved room IDs, JSON schemas, MQTT topics, QoS, credentials, thresholds, and command feedback in the specification.
- Backend owns all rules, alerts, modes, and control decisions. Gateway validates, normalizes, filters and routes. Simulator reports actual actuator state.
- Keep the application local, with dashboard on 127.0.0.1:8080; keep other service ports private. Secrets belong in .env, which must be ignored by Git; include a placeholder-only .env.example.

## Implementation workflow

- Work on the batch explicitly authorized by the project owner. Inspect the existing repo and preserve existing work. Install or configure only dependencies needed for that batch.
- Finish all tasks in the batch, group related changes coherently, run relevant tests and report actual outcomes. Coordinate shared message contracts before parallel changes. Ask the owner only when a genuine blocker or design decision requires it.
- Prefer simple, readable, reproducible solutions that run via Docker Compose on Windows and Linux. Use relative paths; choose compatible pinned versions and document prerequisites.
- Use unique IDs and idempotent handling for MQTT retries; preserve authorization, command expiry, actual feedback and valid history. Handle errors without stopping the system. Never treat an intended command as confirmed state.
- Keep a concise implementation status in `docs/IMPLEMENTATION_PLAN.md` (per-batch test evidence and any decisions), or append batch logs under `docs/` if already established. Record passed and failed checks honestly. Leave items pending when acceptance criteria have not been demonstrated. The project owner handles Drive synchronization after phase reviews.
- In each report provide: completed task IDs, files changed, commands/test outcomes, remaining blockers, and one concise explanation of the implementation. Include runnable verification commands.
- Do not commit or push unless the owner requests it, change the approved architecture without permission, expose credentials, or claim unrun tests passed. Never remove existing project files or volumes without permission.

