---
name: Expo managed-port collisions
description: A recurring Expo workflow failure where Metro reports its assigned port as already in use.
---

When Expo reports `EADDRINUSE` on its injected artifact port, first confirm whether a process is actually listening and whether the local status endpoint responds. A stale reservation or orphaned workflow state can produce the error even when no listener is visible; restarting the exact managed Expo artifact workflow has cleared it.

**Why:** NearBuy encountered the same port-collision symptom more than once, and the managed workflow restarted successfully without a code or configuration change.

**How to apply:** Preserve the artifact's injected `PORT` and managed command. Inspect logs and the listener/status endpoint, restart the exact artifact workflow once, then confirm Metro's ready message and HTTP 200 on `/status`.
