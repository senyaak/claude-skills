# Reference: tests without waiting

## 1. App side: states + milestones

```ts
// milestones.ts - tiny promise-based event hub used by the app and by tests
type Listener = (payload?: unknown) => void;
export class Milestones {
  private fired = new Map<string, unknown>();
  private waiters = new Map<string, Listener[]>();
  emit(name: string, payload?: unknown) {
    this.fired.set(name, payload);
    for (const w of this.waiters.get(name) ?? []) w(payload);
    this.waiters.delete(name);
  }
  /** Resolves when `name` fires; immediately if it already fired (unless fresh = true). */
  when<T = unknown>(name: string, fresh = false): Promise<T> {
    if (!fresh && this.fired.has(name)) return Promise.resolve(this.fired.get(name) as T);
    return new Promise((r) => this.waiters.set(name, [...(this.waiters.get(name) ?? []), r as Listener]));
  }
  reset(name: string) { this.fired.delete(name); }
}
export const milestones = new Milestones();
```

Every async flow ends in a state, never in silence:

```ts
type Load<T> = { state: "loading" } | { state: "ready"; value: T } | { state: "error"; error: string };

async function loadLevel(id: string): Promise<Load<Level>> {
  try {
    const value = await fetchLevel(id);             // the fetch itself has an AbortSignal timeout -> error state
    milestones.emit("levelReady", id);
    return { state: "ready", value };
  } catch (e) {
    milestones.emit("levelError", String(e));
    return { state: "error", error: String(e) };
  }
}
```

Expose it only in test builds:

```ts
if (import.meta.env.MODE === "test" || new URLSearchParams(location.search).has("test")) {
  (window as any).__test = { when: milestones.when.bind(milestones), state: () => store.getSnapshot() };
}
```
(Vite removes the dead branch when MODE is a build-time constant; use a dedicated `define` flag if `?test` must not ship.)

## 1b. Heavy work off the main thread

Rule of thumb: anything that may take longer than one frame (~16 ms) on a slow machine leaves the main thread.

```ts
// worker.ts (Vite: bundled automatically)
self.onmessage = async (e: MessageEvent<{ id: number; seed: number }>) => {
  const level = generateLevel(e.data.seed, (p) => self.postMessage({ id: e.data.id, progress: p }));
  self.postMessage({ id: e.data.id, result: level });
};

// main thread: a promise-returning wrapper with progress
const worker = new Worker(new URL("./worker.ts", import.meta.url), { type: "module" });
let next = 0;
export function generateInWorker(seed: number, onProgress?: (p: number) => void): Promise<Level> {
  const id = next++;
  return new Promise((resolve, reject) => {
    const onMsg = (e: MessageEvent) => {
      if (e.data.id !== id) return;
      if ("progress" in e.data) return onProgress?.(e.data.progress);
      worker.removeEventListener("message", onMsg);
      resolve(e.data.result);
    };
    worker.addEventListener("message", onMsg);
    worker.addEventListener("error", (err) => reject(err.message), { once: true });
    worker.postMessage({ id, seed });
  });
}
// the scene shows an animated loading state with the progress bar while awaiting, then emits "levelReady"
```

- Electron: CPU-heavy or blocking work in the main process goes to `utilityProcess.fork()` (or `worker_threads`), never
  synchronous fs/crypto calls on the main process during app use; the renderer gets results over IPC promises (`ipcRenderer.invoke`).
- Node tools/servers: `worker_threads` for CPU work; keep the event loop free so health checks and progress keep answering.
- What can't be moved (e.g. GPU texture uploads, Phaser scene creation): split into chunks across frames
  (`await nextFrame()` between chunks) and keep the loading animation running.
- Worker code is pure logic: the same functions run in unit tests directly, no worker needed.

**Test that nothing froze** (Chromium, Playwright): record long tasks during loading and assert there were none (or none
above a budget):

```ts
await page.addInitScript(() => {
  (window as any).__longTasks = [];
  new PerformanceObserver((l) => (window as any).__longTasks.push(...l.getEntries().map((e) => e.duration)))
    .observe({ type: "longtask", buffered: true });
});
await page.goto("/?test");
await page.evaluate(() => (window as any).__test.when("levelReady"));
const long = await page.evaluate(() => (window as any).__longTasks as number[]);
expect(Math.max(0, ...long)).toBeLessThan(200);   // a long task = main thread blocked > 50 ms; budget for boot spikes
```
Verified 2026-12-22 (Chromium): 300 ms of busy work in a Worker produced no long task; the same work on the main thread was
recorded as one 300 ms long task. The `longtask` entry type is Chromium-only: run this check in the Chromium project.

## 2. Phaser games: virtual clock + manual stepping

```ts
// main.ts - BEFORE new Phaser.Game(...)
const TEST = new URLSearchParams(location.search).has("test");
let virt = 0;
if (TEST) {
  // TweenManager uses Date.now() internally (not the loop delta): without this, tweens ignore manual stepping.
  const d0 = Date.now(), p0 = performance.now();
  Date.now = () => d0 + virt;
  performance.now = () => p0 + virt;
  Phaser.Math.RND.sow(["test-seed"]);
}

const game = new Phaser.Game(config);

if (TEST) {
  (window as any).__test = {
    // resolve from the first scene's create(): milestones.emit("ready")
    ready: milestones.when("ready").then(() => { game.loop.sleep(); return true; }),
    /** advance game time by ms in fixed 1/60 s steps, synchronously; returns the state after */
    advance(ms: number) {
      const dt = 1000 / 60;
      for (let t = 0; t < ms; t += dt) { virt += dt; game.step(performance.now(), dt); }
      return this.state();
    },
    state: () => gameState.snapshot(),     // plain JSON: positions, hp, score, current scene, flags
    when: milestones.when.bind(milestones),
  };
}
```

Verified 2026-12-22 in Phaser 4.3.0: a 1000 ms tween and a 500 ms delayedCall advanced exactly in virtual time (same values on
two runs; 1.1 s of game time took ~3 ms). Without the clock patch the timer advanced but the tween stayed at its start.

Input in game tests: simulate through the game (`scene.input.keyboard` / call the same handler the key calls) or via
Playwright `page.keyboard.down("ArrowRight")`, then `advance(ms)`, then `keyboard.up`. Input events are processed on the next
step, so advance at least one frame after pressing.

## 3. Playwright e2e

```ts
import { test, expect } from "@playwright/test";

test("player reaches the exit", async ({ page }) => {
  await page.goto("/?test");
  await page.evaluate(() => (window as any).__test.ready);          // evaluate awaits the promise

  await page.keyboard.down("ArrowRight");
  const s = await page.evaluate(() => (window as any).__test.advance(2000));
  await page.keyboard.up("ArrowRight");

  expect(s.player.x).toBeGreaterThan(400);
  expect(s.scene).toBe("Level1");
});

test("level load failure shows the error state", async ({ page }) => {
  await page.route("**/levels/*.json", (r) => r.abort());
  await page.goto("/?test");
  const err = await page.evaluate(() => (window as any).__test.when("levelError"));
  expect(err).toContain("Failed");
  await expect(page.getByText("Couldn't load the level")).toBeVisible();   // web-first assertion = condition, not a sleep
});
```

`playwright.config.ts`: `timeout: 30_000` (per-test bug guard), `expect: { timeout: 5_000 }`. These are the only timeouts.
Web-first assertions (`toBeVisible`, `toHaveText`) re-check a condition; they're fine. `page.waitForTimeout` is not.

## 4. Unit tests (Vitest/Jest)

- Pure game logic (rules, combat, economy) lives outside Phaser and is tested directly: no browser, no clock.
- Code with timers: `vi.useFakeTimers()` + `vi.advanceTimersByTime(ms)` / `await vi.runAllTimersAsync()`: virtual time.
- Promises from the code under test are awaited; never `await new Promise(r => setTimeout(r, 100))`.

## 5. Smells and their fixes

| Smell | Fix |
|---|---|
| `await page.waitForTimeout(1000)` "for the animation" | add an `animationDone`/`turnResolved` milestone, or advance the virtual clock |
| `sleep` then `expect` | await the milestone that means "done" |
| test passes locally, flakes in CI | a hidden timing dependency: find the async step without a milestone |
| spinner forever in a test | the app lacks an error state for that operation: add it (with an abort/timeout inside the app) |
| retries in the config to make tests green | remove; fix the race |
| asserting x == 152 at 300 ms of real time | use the virtual clock: positions at virtual times are exact |
| UI freezes during "loading" / long tasks in the trace | move the work to a worker (section 1b) or chunk it across frames |
