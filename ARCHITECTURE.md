---

## `ARCHITECTURE.md`

```markdown
# Architecture

## System Overview

```text
+-------------------+        HTTP / JSON (JWT)        +-----------------------+
|  React / Vite UI  | --------------------------------> | Express REST API      |
|  (Scoreboard,     |                                 | (/api/auth, matches,  |
|   Chat, Predict,  | <======= WebSocket (/ws) =======> |  predictions, chat,   |
|   Admin Ingest)   |    replay (since) + live fan-out  |  ask, simulate)       |
+-------------------+                                 +-----------+-----------+
                                                                  |
                                                     pg Pool / TX |
                                                                  v
                                                      +-----------------------+
                                                      | PostgreSQL            |
                                                      | (users, matches,      |
                                                      |  balls, predictions,  |
                                                      |  chat_messages)       |
                                                      +-----------------------+