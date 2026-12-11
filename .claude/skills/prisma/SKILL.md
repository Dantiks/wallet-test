---
name: prisma
description: Prisma conventions for this project. Use when editing schema.prisma, creating migrations, writing seed data, or touching PrismaService.
---

# Prisma

## Generated client

- Generated into `src/generated/prisma`, git-ignored, regenerated on
  `npm install` (postinstall) and in the Docker build.

## Migrations

- Schema and data changes are Prisma migrations under `prisma/migrations/`.
- Never edit an applied migration; add a new one.
