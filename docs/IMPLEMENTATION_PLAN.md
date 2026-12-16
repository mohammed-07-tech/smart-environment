# Smart Environment — implementation batches

Phase 1 (11/11) and Phase 2 (10/10) complete. All implementation tasks are pending at the start. The batch sequence below reduces individual review cycles while preserving the original task IDs. It intentionally brings installation tasks forward and places P4-06/P4-07 in the backend batch. The approved scope and architecture are in `SPECIFICATION.md`. User approves one batch after verification; do not label a task complete until its acceptance criteria are met.

## Batch 1 — Foundation and installation

**Status:** Implemented and integration-tested on Windows / Docker Desktop, 14 December 2026. Ready for Batch 1 review.

**Exit criteria:** Scaffold repo; verify existing Git/Docker/Compose tools; create configuration and .env.example; start authenticated broker and PostgreSQL with persistent volume; test positive and negative MQTT publish/subscribe and database persistence; scaffold chosen dashboard. Other services can be added incrementally. Do not start full simulation or backend feature implementation.

- [x] **P3-01 — Set up repository structure**. Scaffolded all seven directories, initialized local Git, verified the real `.env` is ignored and the empty template is trackable.
- [x] **P4-01 — Deploy MQTT broker**. Mosquitto 2.1.2 healthy on the internal Compose network, with three distinct accounts, role ACLs and retained messages disabled.
- [x] **P4-02 — Test publish/subscribe**. All six approved routes delivered exact JSON at QoS 1 with retain 0. Anonymous and wrong-password publish/subscribe failed. A simulator write to a platform command topic was denied. A simulator could not receive the command observed by an authorized gateway.
- [x] **P5-01 — Configure storage**. PostgreSQL 15.15 rejected a wrong TCP password and returned the same committed UUID after Compose replaced the database container using the existing named volume. The test removed its own probe table.
- [x] **P6-02 — Choose dashboard framework**. Nginx 1.31.8 serves static HTML/CSS/JS and a locally bundled Chart.js 4.5.1. The host HTTP probe checked the actual page, stylesheet, bundle hash and script initialization. Browser appearance remains unverified because the Interceptor test context was unconfigured.

**Reproduce from the project root** with Git, Docker with Linux containers, Docker Compose v2 supporting `--wait`, and Bun for secret generation and test scripts. Tested with Git 2.47.1, Docker CLI 28.5.1, Compose 2.40.2 and Bun 1.4.5. A fresh host needs access to Docker Hub to fetch the three digest-pinned images. Chart.js is included with its MIT license.

```sh
# First setup only. Generates four independent random passwords and refuses to overwrite .env.
bun config/init-env.ts
docker compose config --quiet
docker compose up -d --wait
docker compose ps
bun tests/mqtt.ts
bun tests/persistence.ts
bun tests/dashboard.ts
git check-ignore -v .env
```

The MQTT test uses active test clients on the Batch 1 broker. The persistence probe briefly replaces the database container. The scaffold is available at `http://127.0.0.1:8080/`. To stop services while preserving data, use `docker compose stop`.

**Decisions and recovered failures.** Registry DNS initially failed, so the stack pins the locally available official image digests. The first database test exposed loopback TCP trust. A mounted PostgreSQL access file now requires SCRAM for IPv4 and IPv6 TCP. Docker Desktop did not forward the dashboard port on an internal-only network. A separate web bridge now publishes only the dashboard on loopback. The final service listing showed three healthy containers and no host port for the broker or database.

## Batch 2 — IoT simulator and device tests

**Status:** Implemented and tested. Ready for Batch 2 review.

**Exit criteria:** Implement 3 room profiles, gradual measurements, configurable interval, scenario controls, virtual fans, actual state/command feedback, MQTT connectivity and device tests/documentation. Verify approved topics, schemas, duplicate/expired commands and deterministic scenarios against the broker.

- [x] **P3-02 — Implement sensor simulator**. Generate measurements at configurable intervals.
- [x] **P3-03 — Model multiple rooms/devices**. Assign stable IDs and distinct room profiles.
- [x] **P3-04 — Add realistic variation**. Add bounded variation and optional occupancy/environment scenarios.
- [x] **P3-05 — Validate measurements**. Check ranges, units, timestamps and missing values.
- [x] **P3-06 — Implement actuator simulator**. Represent ventilation state and accept ON/OFF commands.
- [x] **P3-07 — Add device configuration**. Externalize intervals, IDs and scenario settings.
- [x] **P3-08 — Write device tests**. Test payloads, boundaries and actuator transitions.
- [x] **P3-09 — Document simulation**. Explain simulated vs physical devices and how to run them.
- [x] **P4-03 — Connect sensor simulator**. Publish sensor readings to agreed topics.

**Verification evidence:** Three model tests passed for normal bands, deterministic abnormal scenarios and recovery, and gradual ventilation effects. The authenticated live probe received all three room streams at QoS 1 without retention and verified invalid input rejection, ON/OFF, duplicate feedback, expiry and persisted ON after container replacement. See [Simulator](SIMULATOR.md) for configuration and runnable checks.

With `SIMULATOR_SCENARIO=high_humidity` and `SIMULATOR_INTERVAL=2`, an authenticated gateway subscriber observed office humidity rise from 51% to 67.8% over 17 samples. Normal settings were restored afterward.

## Batch 3 — Edge gateway and communication recovery

**Status:** Implemented and verified. Ready for Batch 3 review.

**Exit criteria:** Implement gateway routing, validation, normalization, deduplication and logging. Test valid/invalid messages, command and feedback routing, reconnect/resubscribe and broker interruptions using test clients. Full closed-loop flow follows integrated backend.

- [x] **P4-04 — Implement gateway subscriber**. Route device telemetry and actual state to the platform and platform commands to the device.
- [x] **P4-05 — Validate payloads and log**. Normalize telemetry, suppress duplicate IDs, and log malformed payloads, invalid measurements and expired commands.
- [x] **P4-08 — Handle reconnects**. Restore subscriptions on a fresh MQTT session after broker loss.

**Verification evidence:** All three router unit tests passed. The authenticated live probe confirmed normalized 1550 ppm telemetry carried its original ID and timestamp, observed one copy of a duplicated reading, and received actual classroom fan ON feedback. Malformed JSON, out-of-range humidity and an expired command were dropped with diagnostics. After a broker restart, the same gateway container restored all three telemetry streams and relayed a fresh OFF command with actual device confirmation. The first live attempt hit a Windows Docker CLI memory allocation error. The retry with `GOMAXPROCS=2` and `GOGC=30` passed. See [Edge gateway](GATEWAY.md) for commands and outage behavior.

## Batch 4 — Backend, business rules and persistent data

**Status:** Implemented and verified. Ready for Batch 4 review.

**Exit criteria:** Implement SQL schema and migrations, FastAPI secured API, readings, commands, alerts and states, threshold/rule engine, manual and AUTO arbitration, command timeouts, stale detection, history/statistics and persistence tests. Verify full round-trip simulator → broker → gateway → backend → gateway → simulator → backend. P4-06/P4-07 are intentionally handled in backend to honor Phase 2 rule ownership.

- [x] **P5-02 — Design measurement schema**. Define fields, types, units, indexes and relationships.
- [x] **P5-03 — Persist telemetry**. Store valid readings with timestamps and source IDs.
- [x] **P5-04 — Persist events and state changes**. Store alert transitions and actuator actions.
- [x] **P5-05 — Implement alert lifecycle**. Create/update/clear alerts without noisy duplicates.
- [x] **P4-06 — Implement threshold evaluation**. Evaluate validated readings against approved rules.
- [x] **P4-07 — Publish actuator commands**. Send commands when rule conditions require action.
- [x] **P5-06 — Expose data interface**. Provide dashboard APIs/queries for current data, history, room/time statistics and secured threshold/control updates.
- [x] **P5-07 — Add error handling**. Handle unavailable storage, invalid data and retries.
- [x] **P5-08 — Test queries and persistence**. Verify inserts, time ranges, room filters and event retrieval.
- [x] **P5-09 — Document schema and API**. Record data model, endpoints and examples.
- [x] **P4-09 — Test end-to-end flow**. Verify sensor → broker → gateway → actuator command.

**Verification evidence:** Three backend unit tests passed for severity boundaries, hysteresis and exact stale timing. Authenticated API/MQTT integration covered one alert across severity transitions, humidity-only alerts, duplicate and late telemetry, manual override and return to AUTO, threshold validation and re-evaluation, timestamp and room filters, statistics, PostgreSQL-backed data and configuration after a backend restart, stale/recovery, command timeout and session/CSRF enforcement. The live high-CO₂ and high-temperature scenarios independently triggered confirmed ON through the simulator and recovered to OFF after returning to normal conditions. The Batch 1 dashboard scaffold smoke test passed through the updated Nginx service.

See [Backend and persistent data](BACKEND.md) for schema, API, commands and the Windows Docker CLI workaround.

The final rebuild also passed the correlated rejection probe. A rerun initially timed out waiting for startup telemetry because the simulator can take its first sample before MQTT connects. The probe now waits for the simulator's connection state report. The corrected core suite exited successfully.

## Batch 5 — Web dashboard and enhancements

**Status:** Implemented and verified. Ready for Batch 5 review.

**Exit criteria:** Implement authentication UI, room overview, live/stale indicators, history chart, alert list, actual vs requested actuator state, manual/AUTO controls, comparisons, and editable thresholds. Validate API auth and the interface through the normal entry point.

- [x] **P6-01 — Define dashboard structure**. List pages/widgets and required information.
- [x] **P6-03 — Build room overview**. Display rooms, latest measurements and state.
- [x] **P6-04 — Build history view**. Show trends and filters by room/indicator.
- [x] **P6-05 — Build alerts panel**. Show active and historical alerts with severity/time.
- [x] **P6-06 — Display actuator state**. Show ventilation state and recent actions.
- [x] **P6-07 — Implement manual/automatic ventilation control**. Manual ON/OFF from dashboard, command delivered and confirmed by actuator-reported state; clear return to automatic regulation. Only available to authenticated user.
- [x] **P6-08 — Improve usability**. Check labels, units, colors, empty/error states and responsive layout.
- [x] **P6-09 — Test refresh and consistency**. Verify refresh behavior and consistency with stored data.
- [x] **P6-10 — Room comparison and statistics**. Compare room measurements and show min/avg/max or trend statistics by room and selected period.
- [x] **P6-11 — Edit thresholds from dashboard**. Authenticated user can view and change per-room thresholds; validate input, persist change, and apply new thresholds to future evaluations.

**Verification evidence:** The live dashboard suite passed login and logout, session invalidation, automatic polling, history filters, alert history, comparison statistics, threshold validation and persistence, confirmed manual ON/OFF, and return to AUTO. Isolated Chrome passed sign-in, live room display, Chart.js rendering, room filtering and sign-out, with no horizontal page overflow at 1440, 768 and 390 pixels. Desktop, mobile, history and sign-in captures were inspected. See [Dashboard](DASHBOARD.md) for reproduction and limits.

## Batch 6 — End-to-end integration and release verification

**Status:** Release candidate `batch6-rc1` ready for review. Native Linux host verification remains open.

**Exit criteria:** Bring up all six services, check startup, persistence, alerts, regulation, error recovery, security and all three enhancements; fix defects and retest; capture real demo evidence and freeze tested release candidate.

- [x] **P7-01 — Create integrated deployment**. Bring broker, simulators, gateway, backend, storage and UI together.
- [x] **P7-02 — Test startup and shutdown**. Check startup order, health checks, shutdown and restart.
- [x] **P7-03 — Test normal conditions**. Verify no false alerts or unnecessary actuation.
- [x] **P7-04 — Test warning conditions**. Trigger warning and verify event/dashboard behavior.
- [x] **P7-05 — Test critical conditions**. Verify critical alert and actuator response.
- [x] **P7-06 — Test recovery**. Return values to safe range and verify clearing behavior.
- [x] **P7-07 — Test failure scenarios**. Test broker/database restarts, malformed messages and outages.
- [x] **P7-08 — Fix and retest defects**. Track issues, resolve and rerun affected tests.
- [x] **P7-09 — Capture demo evidence**. Capture architecture, services, dashboard and scenarios.
- [x] **P7-10 — Freeze release candidate**. Confirm functions and document known limitations.
- [x] **P7-11 — Test optional extensions**. Verify room comparison filters/statistics; threshold persistence and effect; manual ON/OFF, actuator feedback and return to automatic.

**Verification evidence:** All six services initialized on separate volumes, exited cleanly with code 0, and regained healthy status. Live telemetry recovered after broker, backend and database restart, and persisted records survived restart and database replacement. All 13 functional requirements passed on the tested stack. Seven non-functional requirements passed, with deployability verified on Windows Docker Desktop using Linux x86-64 containers and a separate native Linux host unverified. The final images passed 11 unit tests. Regression suites and signed-in Chrome evidence are recorded in [Release verification](RELEASE_VERIFICATION.md). The tested source is recorded in the [RC1 checksum manifest](BATCH6_RC1.sha256).

## Batch 7 — Documentation and submission

**Status:** Documentation and local submission package ready for final review.

**Exit criteria:** Assemble README, architecture/flow, implementation details, evidence, limitations, enhancement documentation, 8–12-page report, demo walkthrough and final package. Use actual test outcomes and screenshots.

- [x] **P8-01 — Prepare README**. Document prerequisites, versions, installation and startup commands.
- [x] **P8-02 — Document architecture and flow**. Include component, deployment and message-flow diagrams.
- [x] **P8-03 — Document implementation**. Explain services, MQTT topics, payloads, rules, storage and UI.
- [x] **P8-04 — Document tests and results**. Record test setup, expected/actual results and evidence.
- [x] **P8-05 — Document limitations**. Separate simulated capabilities from real deployment limitations; record known risks and improvements.
- [x] **P8-06 — Write final compte rendu**. Assemble context, requirements, design, realization, tests and conclusion.
- [x] **P8-07 — Review report**. Check terminology, figures, references, spelling and numbering.
- [x] **P8-08 — Prepare presentation/demo**. Prepare concise walkthrough and stable demo sequence.
- [x] **P8-09 — Verify submission package**. Check source, config, report and required files.
- [x] **P8-10 — Document enhanced features**. Include room statistics, editable thresholds and manual/automatic control with screenshots, explanations and test results.

**Verification evidence:** Checked all three pages of the professor's brief and mapped the mandatory files in [the submission inventory](REMISE.md). The French A4 report has ten numbered main pages, a cover and an appendix. Its editable Markdown, actual RC1 captures and print renderer are included. The [demo guide](DEMONSTRATION.md) covers exact CO₂ thresholds, confirmed automatic actuation and recovery, history, comparisons, threshold edits and manual override.

All 60 frozen RC1 checksums matched. A clean isolated copy generated five fresh local credentials, initialized all six services on new volumes, passed the lifecycle and authenticated dashboard probes, and shut down without affecting the prior volumes. The package uses the frozen file list plus the submission documents and contains no active credential file, runtime database, Git state or dependency cache. No application file covered by the RC1 manifest was changed in this batch.


## First Codex prompt

> Read AGENTS.md, docs/SPECIFICATION.md, and Batch 1 of docs/IMPLEMENTATION_PLAN.md. Inspect this project directory and existing files before editing. Complete Batch 1 (P3-01, P4-01, P4-02, P5-01, P6-02) as a single foundation task. Set up the project structure and needed dependencies/configuration; verify Docker Compose, authenticated MQTT broker and PostgreSQL, persistent storage and the chosen dashboard scaffold. Use the approved technology and security baseline. Keep real credentials outside source code, keep the dashboard bound to localhost, and avoid claiming unfinished services are running. Run the applicable checks, fix recoverable errors and provide a concise report with task-by-task outcomes, commands and actual test results, changed files, and remaining blockers. Stop after the batch so I can review it. Do not push to a remote repository.

