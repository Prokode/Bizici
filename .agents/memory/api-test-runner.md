---
name: API TypeScript test runner
description: Keep focused API tests executable without adding a TypeScript runtime dependency.
---

Keep pure API rules in modules that do not import Clerk, Mongoose, or other workspace services, then bundle the Node test entry with the API's existing esbuild dependency for execution.

**Why:** The API package does not include `tsx`, and Node's native TypeScript stripping does not resolve the project's extensionless TypeScript imports or workspace source aliases.

**How to apply:** For age/date/signature or other deterministic server rules, test the isolated helper module with `node:test`; use the existing esbuild package to bundle that test entry when running it in this workspace.
