# Krikbuzz Live

Real-time cricket match centre built with Node.js, Express, PostgreSQL, WebSockets (`ws`), and React (Vite). Designed around sequenced ball ingestion, reconnect catch-up via `since=<seq>`, JWT RBAC (`fan` / `admin`), over predictions with leaderboards, rate-limited/moderated match chat, and grounded match Q&A.

## Features

- **Auth & RBAC:** Email/password signup (`/api/auth/signup` & `/api/auth/register`) and login (`/api/auth/login`) returning Bearer JWTs with server-enforced `fan` and `admin` roles.
- **Atomic Live Feed:** Transactional ball ingestion (`SELECT ... FOR UPDATE`, `last_seq` conflict checks returning `409`), scoreboard calculation (runs, wickets, legal-ball overs, run rate), and an admin-controlled demo simulator (`POST /api/matches/:id/simulate`).
- **Realtime & Replay:** WebSocket rooms at `/ws?matchId=<id>&since=<seq>` emitting `ball` events and replaying missed deliveries (`seq > since`) in ascending order before live fan-out; HTTP catch-up via `GET /api/matches/:id/balls?since=<seq>`.
- **Predictions & Leaderboard:** Over-bucket predictions (`0-5`, `6-10`, `11+`) with locking, deduplication, scoring, and `GET /api/matches/:id/leaderboard`.
- **Fan Chat:** Realtime match chat with sliding-window rate limiting (`429`) and abuse moderation (`422`).
- **Grounded AI (`ask` & Commentary):** Non-blocking ball commentary with template fallback and `POST /api/matches/:id/ask` backed by stored match aggregates with refusal on unsupported questions.
- **Frontend:** Mobile-first React + Vite client with live scoreboard, commentary feed, chat, predictions, leaderboard, and an admin ball-ingest panel.

## Project Layout

```text
D:\KrikBuzz\
├── backend/
│   └── src/
│       ├── db/           # Pool and schema/seed scripts
│       ├── middleware/   # JWT auth and RBAC guards
│       ├── routes/       # auth, matches, predictions, chat, ask
│       ├── ws/           # WebSocket room hub and replay logic
│       └── server.js     # HTTP + WS entry point
├── frontend/
│   └── src/
│       ├── components/   # Scoreboard, AdminBallForm, feeds/panels
│       ├── hooks/        # Reconnecting WebSocket hook
│       └── App.jsx
├── README.md
└── ARCHITECTURE.md