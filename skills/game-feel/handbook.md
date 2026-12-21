# Game feel & jam design handbook

Practical know-how for making a small game *feel* good, with numbers that work as starting points and Phaser 4 snippets.
Sources are the classic talks and postmortems: Jan Willem Nijman "The Art of Screenshake" (Vlambeer), Martin Jonasson &
Petri Purho "Juice it or lose it", Steve Swink "Game Feel", Squirrel Eiserloh "Juicing your cameras with math",
Maddy Thorson's Celeste notes, and common practice in jam games. Values are frame counts at 60 fps unless stated.

**Rule zero:** feel is tuned, not designed. Put the numbers below in one `tuning.ts` and change them while playing.
Add one effect at a time and play: too much juice is noise. Juice must never hide information (where am I, what hit me).

---

## 1. Universal juice (every genre)

### Hitstop (freeze frames)
The single most effective "impact" trick: freeze the game for a moment when something hits.
- Normal hit **2-4 frames** (33-66 ms); heavy hit / crit **6-8 frames**; killing blow / boss hit **10-15 frames**, often with a flash.
- Freeze *the hit participants* (or physics + anims), keep UI, particles and camera shake running.
- Don't hitstop on every bullet of a machine gun: cap it (e.g. max one hitstop per 150 ms).

```ts
hitstop(ms = 50) {
  this.physics.world.pause();
  this.anims.pauseAll();
  this.time.delayedCall(ms, () => { this.physics.world.resume(); this.anims.resumeAll(); });
}
```

### Screen shake
- Use **trauma**: each hit adds 0.2-0.5 trauma (capped at 1), trauma decays ~1.5/s, shake amount = traumaВІ (squared = small hits barely shake, big hits really do).
- Max offset ~8-12 px at 1x pixel scale; add up to 2-3В° rotation for big hits. Use noise (smooth) rather than pure random for long shakes.
- **Directional kick**: on firing / taking a hit, push the camera 2-6 px *along* the impact direction for 2-3 frames: reads better than random shake.
- Always offer a "reduce screen shake" toggle (accessibility; jam players appreciate it).

```ts
// built-in: duration ms, intensity as a fraction of the screen
this.cameras.main.shake(120, 0.006);
// directional kick
const cam = this.cameras.main;
cam.setScroll(cam.scrollX + dirX * 4, cam.scrollY + dirY * 4);  // with a lerp-follow camera it eases back by itself
```

### Flash & colour
- Hit flash: tint the target white (`setTintFill(0xffffff)`) for **1-3 frames**, then clear. Cheapest "you hit it" signal there is.
- Screen flash on big events: `this.cameras.main.flash(80, 255, 255, 255)`; red edge vignette at low HP.
- I-frames after taking damage: blink alpha 0.3/1 every 4-6 frames for ~0.8-1.5 s.

### Squash & stretch
- Jump: stretch to (0.8, 1.2) on takeoff, back over ~100 ms. Land: squash to (1.25, 0.75), ease back with `Back.Out` over ~120 ms.
- Collect / spawn: scale 0 -> 1.2 -> 1 (`Back.Out`, 150-250 ms). Buttons: hover 1.05-1.1, press 0.95.
- Keep the sprite origin at the feet (`setOrigin(0.5, 1)`) so squashing doesn't lift it off the ground.

```ts
this.tweens.add({ targets: sprite, scaleX: 1.25, scaleY: 0.75, duration: 60, yoyo: true, ease: "Quad.Out" });
```

### Particles & permanence
- Every impact spawns *something*: 4-12 particles, short life (200-500 ms), fast start, slow down (drag), shrink/fade out.
- Landing dust, footstep puffs every few steps, sparks on wall hits, confetti/snow bursts on pickups.
- **Permanence**: leave marks (decals, debris, footprints in snow, bullet casings) that stay or fade slowly: the world remembers.

```ts
const burst = this.add.particles(0, 0, "spark", {
  speed: { min: 80, max: 220 }, lifespan: 350, scale: { start: 1, end: 0 }, alpha: { start: 1, end: 0 },
  quantity: 8, emitting: false,
});
burst.explode(10, x, y);
```

### Sound
- **Every action has a sound** (jump, land, hit, pickup, UI hover/click, menu open). Silence reads as "broken".
- Randomise pitch **В±5-10%** (`detune: Phaser.Math.Between(-100, 100)` cents) and alternate 2-4 variants: no machine-gun effect.
- Layer: a hit = transient (click/crack) + body (thud) + tail (debris/ring). Bundle has these split already (`find-assets.ts`).
- Combos / streaks: raise pitch a semitone per step (`detune: 100 * combo`), reset on break. Hugely satisfying.
- Duck music under big moments (drop music volume 30-50% for ~0.5 s).
- Browsers block audio until the first click/key: start the game from a "click to start" screen.

```ts
this.sound.play("hit", { detune: Phaser.Math.Between(-80, 80), volume: 0.8 });
```

### Camera
- Follow with lerp, not hard-locked: `cam.startFollow(player, true, 0.1, 0.1)` (0.08-0.15).
- **Look-ahead**: offset the camera 20-60 px in the movement/aim direction (`cam.setFollowOffset(-dir * 40, 0)`, tweened).
- Dead zone for platformers (`cam.setDeadzone(80, 60)`): camera only moves when the player leaves the box.
- Zoom punches: zoom in 1.05x for 150 ms on a big hit or a kill; slow zoom out for boss intros.
- Pixel art: `pixelArt: true`, integer zoom, `roundPixels: true`, so sprites don't shimmer.

### Easing & motion
- Nothing in UI should move linearly. Default to `Quad.Out` / `Cubic.Out`; `Back.Out` for "pop"; `Sine.InOut` for idle bobbing.
- Anticipation before an action (wind-up 3-6 frames), follow-through after (overshoot then settle).
- Idle animation everywhere: bob collectibles В±2-3 px, breathe characters, twinkle lights. Static screens feel dead.

### Feedback numbers & UI
- Damage numbers: pop up, drift up 20-30 px, fade over ~600 ms; crits bigger/yellow. Score counters tick up, not jump.
- Show changes where they happen (at the enemy, at the counter), not in a log.
- Health bars: show damage as a lighter "ghost" segment that drains after ~0.3 s.

### Slow motion
- Last enemy / boss kill: timescale 0.2-0.3 for ~0.5-1 s, then ease back. Use sparingly, it is a reward.
- Phaser has separate clocks; slow all of them (Arcade's physics timeScale is inverted: 2.0 = half speed):
```ts
setSlowmo(f: number) {            // f = 0.3 for slow-mo, 1 to restore
  this.time.timeScale = f;        // timers / delayedCall
  this.tweens.timeScale = f;
  this.anims.globalTimeScale = f;
  this.physics.world.timeScale = 1 / f;
}
```

---

## 2. 2D platformer / arcade action

Movement feel is 80% of a platformer. These are the Celeste-style forgiveness tricks; players never notice them, they just say "controls feel great".

| Trick | Value | Why |
|---|---|---|
| **Coyote time** | 6-8 frames (~0.1 s) after leaving a ledge | jumping "a bit late" still works |
| **Jump buffer** | 6-8 frames (~0.1 s) before landing | pressing jump slightly early still jumps on landing |
| **Variable jump height** | on jump release while rising: velocityY *= 0.4-0.5 | tap = small hop, hold = full jump |
| **Fall faster than rise** | gravity x1.5-2.0 when falling | jumps feel snappy, not floaty |
| **Apex hang** | gravity x0.5 when abs(velocityY) < ~40 | control at the top of the jump |
| **Terminal velocity** | cap fall speed (e.g. 600 px/s at 1x) | readable, controllable falls |
| **Corner correction** | nudge 2-4 px sideways when the head clips a ceiling corner | no frustrating bonks |
| **Acceleration** | reach max speed in ~4-6 frames, stop in ~3-4 | responsive but not twitchy; air control a bit lower |
| **Ledge assist** | snap up 2-4 px when barely missing a platform edge | "I made that jump" |

```ts
// update(): coyote time + jump buffer + variable height + better fall
const t = this.time.now, b = player.body as Phaser.Physics.Arcade.Body;
if (b.blocked.down) this.lastGrounded = t;
if (Phaser.Input.Keyboard.JustDown(this.keys.jump)) this.jumpPressed = t;
if (t - this.jumpPressed < 100 && t - this.lastGrounded < 100) {
  b.setVelocityY(-JUMP_SPEED); this.jumpPressed = this.lastGrounded = -Infinity;
}
if (!this.keys.jump.isDown && b.velocity.y < 0) b.setVelocityY(b.velocity.y * 0.5);   // cut the jump once
b.setGravityY(b.velocity.y > 0 ? GRAVITY * 0.8 : Math.abs(b.velocity.y) < 40 ? -GRAVITY * 0.5 : 0); // extra on top of world gravity
b.setVelocityY(Math.min(b.velocity.y, MAX_FALL));
```
(Guard the cut with a flag so it applies once per jump.)

More for action games:
- **Knockback**: hit = push 100-250 px/s away + short stun (6-12 frames). Enemies too: knockback is the most readable hit feedback.
- **Telegraphs**: enemy attacks wind up visibly (flash, crouch, sound) for 0.3-0.6 s. Fair = learnable.
- **Generous hurtboxes for the player, generous hitboxes for the player's attacks**: shrink the player's hurtbox ~20%, enlarge their attack hitbox ~10-20%.
- **Dash**: 6-10 frames of fixed velocity, ignore gravity, leave 3-4 afterimages (fading copies), brief i-frames.
- **Pickups** magnet to the player when within 40-80 px; pickups bounce out of enemies, don't just appear.
- **Death**: hitstop + flash + particles + 0.3-0.5 s pause + *fast* respawn (< 1 s). Never make players wait to retry.
- **Checkpoints** generously; a jam game should be finishable in 5-10 minutes.

---

## 3. Shooter / top-down / twin-stick

- **Bullets**: big, bright, slightly faster than feels realistic. Muzzle flash 1-2 frames. Slight random spread (2-6В°) on rapid fire.
- **Recoil**: kick the player back 1-3 px and the camera 2-4 px opposite the shot direction per shot.
- Enemies on hit: white flash + knockback + hit sound + hitstop (capped). On death: bigger flash, burst, screen shake, corpse/decal stays.
- **Aim assist**: snap a few degrees toward the nearest enemy in the aim cone (gamepad especially).
- **Low HP**: heartbeat sound, red vignette pulse, desaturate slightly.
- **Readability**: enemy bullets a contrasting colour from player bullets (often pink/orange vs. blue/white), with a dark outline.
- Spawns telegraphed (portal/shadow 0.5-1 s before) so nothing appears on top of the player.

---

## 4. Card games

Card games live on tactile feedback: every card should feel like an object.

- **Hover**: lift 15-30 px, scale 1.1-1.2, bring to top, show full text; slightly push neighbours apart in the hand.
- **Tilt toward cursor**: rotate/skew a few degrees based on pointer offset from the card centre (fake 3D), ease back on leave.
- **Hand layout**: fan arc, each card rotated ~3-6В° from the centre, overlap ~40%; re-layout with tweens when cards are added/removed.
- **Drag**: card follows the pointer with lag (lerp 0.25-0.35) and rotates by horizontal velocity (clamp В±15В°). Show a target
  arrow or highlight valid targets; snap into slots.
- **Deal / draw**: cards fly from the deck with a 60-100 ms stagger, small arc, land with a soft thump sound.
- **Play**: card zooms toward the centre (or the target), short pause (150-250 ms) so the player sees what was played, then the effect.
- **Effects**: damage numbers on the target, target shakes, HP counter ticks down; every number change animates.
- **Affordability**: playable cards glow / unplayable are dimmed; show the mana/cost change as a preview on hover.
- **Turns**: clear phase banner ("Your turn"), end-turn button that pulses when nothing is playable.
- **Undo / confirm** for misclicks during a jam game is a big quality win; at least allow cancelling a drag.
- Text: one keyword font for titles (fonts/fantasy or festive), a very readable font for rules text, keywords bolded/coloured
  consistently. Numbers big and in fixed positions (cost top-left, attack/HP bottom).
- Compose cards in-engine (art + frame + text) so balance changes are just data (`cards.json`).
- Sound: hover tick, pick-up whoosh, place thud, shuffle, coins/mana chime, distinct sounds per card type.

---

## 5. Puzzle

- **Instant restart** (R) and **unlimited undo** (Z): the two most requested features in puzzle jams.
- Movement is grid-based but animated (tween 80-120 ms per tile with `Quad.Out`); input during a tween is buffered, not dropped.
- Teach each mechanic with a level that can only be solved by using it, with no text; then combine mechanics.
- Juicy solve: freeze 150 ms, sparkle the solution, chime arpeggio, then transition. Chains/combos raise pitch.
- Level select that shows solved levels; let players skip one hard level.

---

## 6. RTS / real-time tactics

An RTS feels good when **every command is acknowledged instantly** and the player always knows what is selected and what it is doing.

**Selection**
- Click = select, drag = box select (draw the box with a thin bright outline + 10-15% fill), Shift = add/remove, double-click
  = all of that type on screen, Ctrl+1..9 = assign control group, 1..9 = recall (double-tap = jump the camera there).
- Selected units: ring/ellipse under the feet + mini health bar; hover shows a lighter ring. Selection sound / unit bark
  ("Ready!") on select, a different one on command; rotate 3-4 barks per unit type, never every click (cooldown ~1 s).
- Selection panel: portraits/icons of the selection, grouped by type with counts.

**Commands**
- Right-click move: animated marker at the destination (expanding ring / chevrons, green), attack: red marker or target
  highlight. Units start turning/moving in the **same frame** (or play a "yes sir" anticipation if they can't yet).
- Shift-queue waypoints shown as a dotted path; attack-move (A + click) is essential.
- Formations: spread the destination into a grid/ring around the click so units don't all stack on one pixel; keep the
  relative shape when moving a group short distances.

**Movement & pathing feel**
- Units accelerate/decelerate over a few frames and turn toward the heading (no instant 180В° flips for vehicles).
- Local avoidance (separation steering) so groups flow around each other; let small units push through idle friendlies.
- Stuck detection: if a unit hasn't progressed for ~1 s, repath or stop with an "can't reach" sign.

**Camera & information**
- Edge scroll + WASD/arrows + middle-drag pan; scroll-wheel zoom with limits; smooth (lerp) movement.
- Minimap: click to jump, right-click to command, **pings** for attacks ("Your base is under attack" + flashing dot).
- Fog of war with soft edges; last-seen enemy buildings stay as ghosts.
- Resource changes pop up at the source ("+5" floating from the harvester) and the counter ticks.
- Production: build queue with progress bars, rally point flag, "unit ready" bark and a soft chime.

**Combat readability**
- Projectiles visible and a bit slower than "real"; hit flashes on units, damage numbers optional (often too noisy in RTS).
- Health bars: show only for selected/damaged/hovered units, or all while holding Alt.
- Death: short animation + corpse/debris that fades slowly; buildings crumble with dust and shake the camera slightly.

**Jam-scale RTS**: keep 2-4 unit types with clear counters (rock-paper-scissors), one resource, small maps, AI that attacks
in waves. Fun comes from micro decisions, not from economy depth.

---

## 7. RPG (action RPG and turn-based)

**Action RPG** (top-down, Zelda/Diablo-like): everything from sections 1 and 3, plus
- Attack combos with short input buffer (~150-200 ms) and cancel windows; enemies have hit-reactions and stagger.
- **Loot**: drops burst out of enemies with a small arc and bounce; rarity colours (common white, uncommon green, rare blue,
  epic purple, legendary orange) on the item, its name and a light beam/glow for rare+; a distinct sound per rarity.
- Auto-pickup for gold/consumables (magnet radius), manual for gear; inventory "new" badges.

**Turn-based / JRPG**
- **Timing is everything**: action name banner -> anticipation (attacker steps forward 0.2-0.3 s) -> hit with hitstop, flash,
  number pop -> return. Keep a whole action under ~1.5 s; provide a **speed-up** (hold a key or 2x toggle).
- Damage numbers: colour by type (physical white, fire orange, heal green, crit big yellow with "!"), "WEAK" / "RESIST" tags.
- Turn order bar (portraits in the order they act) so planning is possible; preview of damage/hit chance on hover.
- Menus remember the last choice per character; one key to repeat the last action.
- Status effects: icon on the unit + tint/particle (poison green bubbles, burn embers), turn counter on the icon.

**Progression feel (both)**
- **Level-up**: freeze + burst + fanfare + stat list where each "+N" ticks in one by one; it's a celebration, not a log line.
- Show *before -> after* on equipment comparison (green/red arrows), numbers animate.
- Early levels fast (first level-up within ~1-2 minutes), then spacing grows; jam RPGs should reach the "power fantasy" quickly.
- XP / gold gains fly to their counters.

**Dialogue & story**
- Typewriter text at ~40-60 chars/s with a soft blip per character (pitch varies per speaker); **any key completes the line**,
  the next press advances. Never force-wait.
- Portraits with 2-3 expressions per character; name plate; a little bounce when a new speaker starts.
- Keep lines short (в‰¤ 2 lines on screen); allow skipping whole scenes in a jam game.

**World & UX**
- Interactables glow/outline when in range + button prompt ("E: open").
- Quest tracker: current objective always on screen, compass/arrow toward it.
- Save often (autosave on area change) and say so ("Saved" toast).
- NPCs and the world react to the player (turn heads, idle chatter bubbles): cheap and makes the world feel alive.

---

## 7b. Auto-battler (Super Auto Pets / TFT-like)

The player doesn't control the fight, so **the fight must explain itself** and **the shop is where the game is played**.

**Shop / planning phase (where all the decisions are)**
- Buying: unit hops from the shop slot to the board/bench with an arc (200-300 ms), coin counter ticks down with a clink.
- Drag to reposition with snap to slots; swapping two units animates both. Sell zone glows while dragging (+gold pop).
- **Merging** (3 copies -> upgraded unit): the copies fly together, flash, the result bounces in bigger with stars/level badge,
  distinct rising chime. It's the most rewarding moment of the genre: give it 0.5-0.8 s and particles.
- **Synergies/traits**: tracker on the side with counts (2/4/6), the next threshold highlighted; **hovering a shop unit previews**
  which synergies it would advance (they light up) before buying.
- Freeze/lock shop, reroll with a satisfying shuffle (cards flip out/in staggered 40-60 ms), reroll cost always visible.
- Tooltips on everything (unit abilities, trait bonuses), with numbers that reflect the current star level.
- Planning timer (if any) pulses and ticks in the last 5 s.

**Battle phase (readability over spectacle)**
- Speed toggle 1x / 2x / 4x (and "skip to result" after the first few rounds); default to a pace where every action is visible.
- Attack = short lunge toward the target (anticipation 60-100 ms, return 150 ms) + hit flash + damage number on the target.
- Ability triggers get a **name banner or icon pop over the unit** ("Summon!", "+2 ATK to friends") with a coloured trail to the
  affected units: players must see *why* something happened. Buffs: green up-arrow + stat tick; debuffs: red.
- Turn-based autobattlers (SAP-style): resolve one action at a time with a small pause (150-300 ms) between, front units first.
- Real-time ones (TFT-style): mana bars fill visibly, ability casts pause the caster briefly (cast pose), deaths drop a ghost/
  coin so the player can count losses.
- Keep the camera still; shake only for big events (round-winning hit, boss).

**After the round**
- Result banner (win / lose / draw) + damage to the player shown as hearts/HP draining with a thud.
- **Round report**: damage dealt per unit (bar chart), MVP highlight: this is how players learn what worked.
- Rewards (gold, items) fly into counters; streak bonuses called out ("3 win streak +1 gold").

**Design notes for a jam-size autobattler**
- 10-20 units, 3-5 synergies, 1 resource (gold); rounds short (≤ 20-30 s of battle at 1x).
- Opponents: pre-made "ghost" teams per round or a simple generator scaled by round number; no multiplayer needed.
- Every unit should do one clearly *visible* thing; avoid passive +1% effects nobody can see.
- Data-driven units (`units.json`) so balance changes during the jam are edits, not code.

---

## 8. Other genres, briefly

- **Tower defense**: placement preview with range circle (green = valid, red = blocked), enemy path shown before the wave,
  wave countdown + "send early" bonus, towers recoil/flash when firing, upgrade = visible change on the tower, fast-forward 2x.
- **Roguelite / deckbuilder**: run start fast; every reward screen is a small celebration; show what changed in the build;
  death screen summarises the run and immediately offers "again"; meta-progress visible on the next run's start.
- **Metroidvania**: map that fills in as you explore, locked-door icons, ability gates visible before you can pass them,
  ability unlock = big moment + immediate place to use it.
- **Idle / clicker**: every click has a number pop + particle + sound; big numbers abbreviated (1.2K, 3.4M); upgrades show the
  next milestone; offline earnings summary on return.
- **Racing / arcade driving**: speed lines + FOV/zoom widening with speed, camera lags slightly behind turns, drift smoke and
  skid marks (permanence), boost = shake + sound swell + chromatic flash.

---

## 9. Jam design craft

**Scope**: one core mechanic, done well, with a twist from the theme. 3-5 minutes of good content beats 20 minutes of filler.
Make the core loop playable in the first ~6 hours (grey boxes are fine), then content, then juice, then polish.

**Theme**: avoid the first idea everyone has; take the second or third interpretation. Show the theme in the mechanic, not
only the art (raters score "theme" from gameplay).

**First 30 seconds decide the rating** (most players play a jam game for 1-5 minutes):
- No long intro; the player moves within 5 seconds.
- Teach by doing: controls shown in the world or as a small overlay, not a wall of text.
- The first minute should show the best idea of the game.

**Web/jam essentials** (raters notice when they're missing):
- "Click to start" screen (needed for browser audio anyway), title with the game's name.
- Controls listed on the itch page *and* in-game. Support both WASD and arrows; Space/Enter to confirm; mouse-only for card games.
- Pause (Esc/P), restart, volume or mute for music and SFX separately, fullscreen button.
- It fits the itch.io embed size (e.g. 960x540 or 1280x720) and scales cleanly (`Phaser.Scale.FIT`, `autoCenter`).
- Win state and an ending screen (even a simple "Thanks for playing" with the AI disclosure and credits).
- Save the best score in `localStorage`.
- Difficulty: start easy. Jam players won't push through a hard first level; add an "easy mode" toggle if in doubt.

**Typical rating categories** (most jams): Fun, Theme, Visuals/Graphics, Audio, Innovation/Creativity, Overall.
Audio is often neglected: music + SFX on every action is an easy relative win.

**Last 6-7 hours**: feature freeze. Upload a build early to itch (draft), test the web build in a fresh browser, then only
fixes and polish. Prepare the page: cover image 630x500, 3-5 screenshots or a GIF, short description, controls, AI disclosure.

---

## 10. Checklist before upload

- [ ] Every player action has visual + audio feedback
- [ ] Hits have flash + hitstop + knockback (action) / every number change animates (cards)
- [ ] Camera: smooth follow, shake on big events, toggle to reduce shake
- [ ] Coyote time + jump buffer (platformer); undo + restart (puzzle); hover/drag polish (cards)
- [ ] Click-to-start, pause, mute/volume, restart, fullscreen
- [ ] Controls shown in-game and on the page
- [ ] Win/end screen with credits + AI disclosure + font/asset licences
- [ ] Tested in a fresh browser at the itch embed size; pixel art crisp (pixelArt, integer zoom)
