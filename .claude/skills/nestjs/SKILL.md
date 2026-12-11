---
name: nestjs
description: NestJS structure and bootstrap conventions for this project. Use when creating modules, services or providers, editing main.ts or app.module.ts, or adding configuration and environment variables.
---

# NestJS

- Port: `process.env.PORT ?? 3000` (nginx proxies to app:3000).
- Shutdown hooks enabled; startup URL logged once.
