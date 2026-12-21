---
name: ui-testing
description: How to write UI, e2e and game tests that never wait on timers - actions expose promises/observables/events, the app has explicit loading/ready/error states, heavy work runs off the main thread (workers) so loading never freezes, games run on a virtual clock with manual stepping and a seeded RNG. Use when writing or fixing UI/e2e/integration tests (Playwright, Vitest, browser tests), adding test hooks to an app or a Phaser game, or when a test is flaky or uses sleeps/waitForTimeout.
---

# UI / e2e / game testing without waiting

User's rule (all projects): **tests never wait with sleeps or timeouts.** Every action a test triggers exposes a promise,
observable or event that settles when it is done, and the test awaits that. Reference with code: `reference.md` here.

1. **The app never hangs.** Every async operation has explicit states, `loading -> ready | error`, with its own error
   handling (failed load, no response -> `error`, not an endless spinner). A test therefore always receives `ready` or `error`.
   **Nothing blocks the main thread** (UI / render loop / Electron main process): work that can take more than a frame
   (~16 ms) - parsing big files, procgen, pathfinding over large maps, simulations, image/audio processing, crypto - runs in a
   Web Worker / Node `worker_threads` / Electron `utilityProcess`, returns a promise and reports progress. So "loading" is
   a real, animated state, never a freeze, and tests can await the result and assert the UI stayed responsive (no long tasks).
2. **Test hook.** In test builds the app exposes `window.__test` (or an exported object for unit tests): promises/events for
   milestones (`ready`, `sceneReady`, `turnResolved`, `saved`), `state()` snapshots, and for games `advance(ms)`. The hook is
   compiled out of production builds (a build-time flag).
3. **Await, don't sleep.** Playwright: `await page.evaluate(() => window.__test.ready)` (evaluate awaits a returned promise),
   then act, then await the next milestone. Assert on `state()`, not on pixels or timing.
4. **Games: time is driven, not waited for.** Install a virtual clock (patch `Date.now` and `performance.now`) BEFORE the game
   starts, put the real loop to sleep once booted (`game.loop.sleep()`), and step it by hand (`game.step(now, 1000/60)`)
   inside `advance(ms)`. Phaser's TweenManager reads `Date.now()` itself, so stepping the loop without the virtual clock leaves
   tweens on wall-clock time (verified in Phaser 4.3). Seed randomness (`Phaser.Math.RND.sow([seed])` or an injected RNG).
5. **Only one timeout exists:** the test runner's per-test limit (Playwright/Vitest config), as a bug guard that turns a
   never-settling promise into a clear failure. Never a timeout as the way to wait.
6. **Forbidden in tests:** `page.waitForTimeout`, `setTimeout`/`sleep` before an assertion, `waitForSelector` used as "wait
   until the animation is over", retry-until-green loops that hide flakiness, asserting mid-animation positions by time.
   Allowed: fake timers in unit tests (`vi.useFakeTimers()` - that is virtual time), awaiting events/promises/hook milestones.
7. When a needed milestone doesn't exist, **add it to the app** (emit an event / return a promise) rather than working around it
   in the test.
