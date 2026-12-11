---
name: nestjs-graphql
description: GraphQL conventions for this project (NestJS, Apollo, code-first). Use when configuring GraphQLModule, writing resolvers, object types, inputs, or anything that changes the GraphQL schema.
---

# GraphQL

- Code-first, `autoSchemaFile: true`. Give every numeric field an explicit
  type (`Int` for ids/counts, `Money` scalar for amounts).
- Nested fields use `@ResolveField` + per-request DataLoaders created in the
  GraphQL context, so each relation costs one query regardless of size and
  unrequested fields cost nothing.
