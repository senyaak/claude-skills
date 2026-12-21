---
name: game-feel
description: Game-feel and game-design know-how for any game project (2D/3D, jam or not) - hitstop, screen shake, flash, squash & stretch, particles, sound variation, camera; platformer forgiveness (coyote time, jump buffer); shooter, card game, puzzle, RTS, RPG (action and turn-based), auto-battler, tower defense, roguelite, metroidvania, idle and racing polish; jam/web-game essentials - with starting numbers and Phaser 4 code. Use when designing or implementing gameplay, controls, combat, units, cards, menus, UI feedback or polish, or when a game "feels flat".
---

# Game feel

Full handbook (numbers + Phaser 4 snippets): `handbook.md` in this skill's folder. Read the universal section (1) and the
section for the genre at hand before implementing; the checklist (10) before a release.

Working rules:
1. Put every feel number in one `tuning.ts` (or equivalent) so it can be changed while playing; start from the handbook's values.
2. Add one effect at a time and look at it running; juice must never hide information (what is selected, what hit me).
3. Per genre, the must-haves:
   - **Any action game**: hit flash (1-3 frames) + hitstop (2-4 frames, more on kills, capped) + knockback + hit sound with
     ±5-10% pitch variation; trauma-based screen shake with a "reduce shake" option; lerp camera with look-ahead.
   - **Platformer**: coyote time ~0.1 s, jump buffer ~0.1 s, variable jump height, faster fall (x1.5-2), apex hang,
     corner correction, landing squash + dust, respawn < 1 s.
   - **Cards**: hover lift + scale + tilt, fanned hand re-laid out with tweens, drag with lag and velocity rotation, staggered
     deals, pause on play so the player sees it, every number change animated, playable cards highlighted.
   - **Puzzle**: instant restart + undo, buffered input during move tweens, teach each mechanic wordlessly.
   - **RTS**: every command acknowledged in the same frame (marker + bark with cooldown), box select + control groups +
     attack-move + shift-queue, formation spread at the destination, minimap pings, resource pops at the source.
   - **RPG**: turn-based actions under ~1.5 s with a speed-up; coloured damage types; loot bursts with rarity colours/beams;
     level-up as a celebration with ticking stats; typewriter dialogue that any key completes.
   - **Auto-battler**: the shop is the game (buy arcs, merges as big moments, synergy tracker with hover preview of what a
     unit would advance); battles explain themselves (ability banners with trails to affected units, speed 1x/2x/4x);
     round report with damage per unit and an MVP.
4. Web/jam games: click-to-start (browser audio), controls shown in-game, pause, mute/volume, restart, fullscreen, fits
   the host's embed size (Scale.FIT), end screen with credits + licences (+ AI disclosure if the jam asks), easy start.
5. Phaser has separate clocks: slow-mo must set `time.timeScale`, `tweens.timeScale`, `anims.globalTimeScale` and
   `physics.world.timeScale = 1 / f` (Arcade's is inverted: 2.0 = half speed).

Part of the `senyaak-skills` plugin (github.com/senyaak/claude-skills); edit it there.
