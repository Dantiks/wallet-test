---
name: architecture
description: Target architecture of this project. Use when planning or scaffolding the application, choosing the project structure, splitting code into modules, or implementing a feature end to end.
---

# Architecture

- Single Nest application: `src/wallet` (service, resolvers, loaders, models),
  `src/prisma` (client). No microservices or CQRS: one bounded context with
  four operations does not need them.
- Money rules are in the `wallet` skill.
