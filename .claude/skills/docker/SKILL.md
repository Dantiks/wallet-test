---
name: docker
description: Docker conventions for this project. Use when writing or changing the Dockerfile, .dockerignore, docker-compose.yml, nginx.conf, healthchecks, or container start-up.
---

# Docker

- Multi-stage Dockerfile: `deps` (full tree, also used by the migrate job),
  `build`, `prod-deps`, `runtime` (dist + production node_modules, user `node`).
- Migrations run once in the `migrate` compose service; `app` replicas depend
  on it with `service_completed_successfully`. Replicas never migrate.
- No extra tooling (make etc.) in the runtime image.
