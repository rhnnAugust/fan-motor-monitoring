# Rotor Console: project and collaboration notes

## How to work with the owner

- The owner prefers direct, agentic progress. Continue through implementation, lint/checks, and a local Git commit when asked to change the project. Do not stop after describing a plan or making only a partial edit.
- Give brief Indonesian progress updates while working. Keep the final report self-contained and state what changed, validation result, commit hash, and whether anything remains.
- The owner pushes manually. Make local commits when appropriate, but never push unless explicitly asked.
- Do not ask for confirmation for routine, reversible implementation decisions. If an actual permission boundary blocks work, request the specific permission immediately, then continue once granted.
- When context is compacted, resume from repository state and this file. Do not repeat completed steps or assume the task is over just because a commit was made.

## Product direction

Rotor Console is a Vercel-hosted Next.js dashboard for one ESP32-connected motor/fan device, with Supabase Auth, Postgres, and Realtime.

- Roles: viewer can read; admin can configure outputs and manage accounts in the admin page. No public signup.
- Device data includes motor temperature, fan/motor output status and speed, humidity, and vibration. Hardware firmware/protocol is still being worked out; do not invent that contract as confirmed.
- Fan modes: manual and automatic slow/fast/ultra profiles, with an admin-configurable temperature curve.
- If connectivity drops in automatic mode, the agreed behavior is to keep the last speed and show offline status.
- Owner has provided an MPU6050 Arduino sample that reads acceleration and its onboard temperature, plus an I2C scanner. It does not yet provide a complete device protocol or control implementation.
- Owner later provided `NanoTUBES.ino` and `WEMOSTubes.ino` (both provisional). Nano currently uses AHTX0 humidity/temperature and MPU6050, RS485 via SoftwareSerial (RX 10, TX 11, DE 4), and motor PWM on pin 5. Its vibration value is currently `abs(acceleration magnitude - 9.81)`, a simple instantaneous indicator, not a validated RMS metric. It sends semicolon-separated `TEMP=...;HUM=...;VIB=...;PWM=...` when it receives `PWM=...`.
- Wemos sketch currently targets ESP8266, uses ESP8266WebServer and SoftwareSerial RS485 (D6/D7, DE D5), sends `PWM=<target>` about every 700 ms, then parses sensor fields and exposes `/data` and `/set` on a local web server. This is not yet the agreed cloud protocol and may change. Do not treat it as ESP32 or wire it into app APIs as final until the owner confirms the board and protocol. Never copy Wi-Fi credentials from the sketch into app files, docs, or commits.
- Keep the app suitable for Vercel and low-cost Supabase use.

## UI/UX and anti-slop requirements

- Research current, credible UI/UX guidance online when the task calls for research or when design choices are uncertain. Use subagents for parallel design/research audits when available and useful; summarize concrete findings rather than generic trend claims.
- Aim for a professional, practical industrial monitoring tool: clear hierarchy, readable type, meaningful labels, restrained color, consistent spacing, accessible contrast/focus states, and responsive layouts.
- Avoid generic AI-generated dashboard patterns: gratuitous gradients/glows, excessive pill badges, vague copy, decorative cards with no purpose, tiny type, emoji/icon-only explanations, repeated same-size cards, and unnecessary animation.
- Prefer multi-page routes for distinct workflows. Preserve the agreed information architecture unless improving it with a clear reason.
- Loading, empty, offline, and error states need explicit, useful behavior and recovery actions. Avoid repeating session checks or showing loading flashes on every client-side navigation.
- Hardware animation should communicate the state: fan rotation follows speed; motor movement represents vibration; offline/target/actual distinctions must be clear. Respect reduced-motion preferences.
- Owner wants the control page's visualization cards to show a large, recognizable fan/motor illustration as the main area, with speed statistics underneath. Slider interaction should feel stable and smooth; avoid jitter and avoid sending device writes for every pointer movement. Hardware changes are persisted through the explicit save flow.
- Font sizes in the existing site were called too small; do not regress readability.

## Current repository state (2026-12-21)

- Branch `main` is clean and `origin/main` is at `a00af49` (`Enlarge equipment visual cards`).
- `9cbd4ce` improves admin-user-list diagnostics by separating Supabase Auth Admin errors from `profiles` query errors.
- `70c461e` adds target output visualizers; `a00af49` makes their cards larger and vertical, with mobile styling.
- Latest lint run for `app/control/page.tsx` passed. No push was performed; owner controls pushes.
- Admin users route requires a server-only Supabase secret (`SUPABASE_SECRET_KEY` or supported service-role variable). Never ask the owner to paste secret values into chat.
- The current visualizer is a larger stylized SVG icon inside a grille treatment, not a photorealistic fan. The owner asked for the visual to look more like a real fan, with statistics below; assess whether the current improvement meets that request and continue if not.
- The reported error `{"error":"Daftar akun gagal dimuat."}` was addressed with better diagnostics, but the deployed message has not yet been reported. After the relevant commit is deployed, inspect its new diagnostic before changing database policies or credentials.

## Development and Git

- Follow repository `AGENTS.md`. This project has a Next.js version whose behavior may differ from prior versions; before writing Next-specific code, read the relevant guide in `node_modules/next/dist/docs/`.
- The project is Next.js App Router, React, Supabase, and Vercel.
- Use Git from the command line. The owner has configured global identity and SSH. Never use an app/plugin to commit or push.
- Run the scoped ESLint command for changed code and `git diff --check` before a commit. Do not claim broader tests passed unless actually run.
- Avoid staging unrelated changes or `.env.local`; never include secrets in commits or reports.
