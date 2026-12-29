# Last Signal 3.19 · سیگنال آخر

A Persian-first, one-thumb survivor game. The distributable is `dist/Last-Signal.html`, a single file with its models, styles, renderer, game code and synthesized audio embedded. No server, external assets, accounts, analytics, ads or payments are required. It supports WebGL and an equivalent Canvas2D view.

## Play

- Online (GitHub Pages): <https://mohsen-niksirat.github.io/LastSignal/> — built from `main` by `.github/workflows/pages.yml`.
- Offline: extract the offline ZIP. Open `Last-Signal.html` directly in an up-to-date desktop browser rather than a messaging app preview.
2. Drag on the arena with one finger, or use the arrow keys / WASD. Attacks are automatic. Pause holds simulation time and menu choices do not advance the run.
3. Clear Mirror Alley to unlock the Relay kit (تله‌گذار). Its arc chains through targets and its mines reward circling enemies. Arc rank 3 plus mine rank 2 unlocks the fourth arc target and mine triggering at range.
4. On replaying a cleared district, an optional orange marker appears before the boss if you are not on a dispatch contract or Relief run. Touch the marker by steering over it to summon a frequency jammer. Mirror uses a lane, Clock uses a ring, and Tower uses a sweeping sector. Each comes with its own warning text and model. You can skip all three.
5. Clear all three districts to unlock Blackout Patrol (گشت خاموشی) in the main menu. Link up to three stations in Clock Plaza, then hold on the green exit from 1:35. From 1:48, staying longer increases the score and adds marked voltage surges; extraction closes at 2:25. A failed or abandoned Patrol deposits no money and does not create a record.

## Combat feel

- Every attack has a visible kick and muzzle/release flash; pulse shots carry a small seeded spread (±1.5°) and tapered trails.
- Hits flash the target white and push it back visually (bosses resist), with directional sparks; missed shots chip the arena walls and leave persistent scorch/chip marks.
- Killing blows fling a corpse that slides, smears and thuds into walls, leave splatter and spent debris in a capped decal ring, add a brief hit-stop (longer on bosses) and a directional camera kick.
- Combat audio uses four channels (fire + whiz, enemy hit, wall/shield clank, finisher boom) with per-trigger pitch jitter and throttling.
- All of it is cosmetic: simulation state, balance and seeded runs are unchanged. Low-motion, high-readability and `prefers-reduced-motion` suppress shake, flashes and embellishments.

## New in 3.19

- The dodge drill remembers which of its twelve lessons you have cleared. The lesson chooser puts a check next to a cleared lesson and the mark survives a reload, because it is stored with the profile (save version 5). Older profiles migrate on their own: coins, gems, outfits and campaign progress are kept.
- Only "lesson cleared" is recorded. Health, rewards, and campaign difficulty do not change, and the mark is not a score.
- The first-run practice, the campaign, the records and the settings from 3.18 are unchanged.

## Inherited from 3.18

- Settings has a "drill warning time" switch: normal, or about 40% longer for the dodge drill only. It is stored with the profile, changes nothing in the campaign, and no save version changed.
- The garage's outfit colours are unchanged from 3.17.

## Inherited from 3.17

- The garage's outfit list now shows each outfit as a solid colour chip instead of a tiny mark, so the coat colours can be compared at a glance. Prices, owned and equipped states are unchanged, and the chips are hidden from screen readers because the outfit name already says it.
- No save or gameplay changes.

## Inherited from 3.16

- The three-step practice now ends with a "تمرین جاخالی" button that opens the dodge drill, so a new player can find it right after the tutorial instead of digging into settings. The drill is still optional and changes nothing about progress.
- No save changes.

## Inherited from 3.15

- A seventh drill lesson, "sweep chain": three sweeps in a row, each aimed from a different side, with a shorter reach and a longer warning than the boss version so every one can actually be escaped. The chooser now shows seven lessons.
- No save changes; the drill still costs and grants nothing.

## Inherited from 3.14

- A sixth drill lesson, "ring chain", teaches the night bell's double strike: two rings with a short gap, the second aimed from where you stopped. The chooser shows six lessons in two rows.
- No save changes; the drill still costs and grants nothing.

## Inherited from 3.13

- The end-of-run screen fits a short landscape phone without scrolling: the four numbers sit in one compact row and the buttons stay pinned to the bottom of the panel. Portrait and desktop layouts were checked at the same time.
- No save, gameplay or audio changes.

## Inherited from 3.12

- When a run ends after a warning hit you, the failure screen offers a direct "practice this warning" button that opens the matching dodge lesson. A run with no warning, or a shape without a lesson, shows no such button.
- No save changes; the drill still costs nothing and grants nothing.

## Inherited from 3.11

- The dodge drill has a fifth lesson, "chain": two warnings in a row with a short gap. The second one is aimed from wherever you stopped, so the answer to the first one is not the answer to the second. The result screen counts how many strikes you cleared.
- No save changes and no effect on story, daily or relay progress.

## Inherited from 3.10

- Settings now has an optional dodge drill: lane, ring, sweep or circle. Walk to the marked start, then leave the drawn area before the countdown ends. It uses the same attack shapes and damage test as the campaign, but nothing hurts you, nothing is earned, and story, daily and relay progress are untouched. You can repeat any shape.
- No save changes. Tested with keyboard and one-finger touch in Chrome; the drill was not yet played by a person on a phone.

## Inherited from 3.9

- Lane, ring, sweep, and disc warnings have distinct original audio patterns. During a warning the music and field effects drop in level; the warning remains available with the music switch off, and the master sound switch still mutes everything. Pause also quiets the motor without needing another animation frame. Existing captions and attack footprints still work with all sound off.
- No save changes. The waveform behavior is checked in Chrome; the mix still needs a listening pass on phones and headphones.

## Inherited from 3.8

- Turning the screen, backgrounding the tab, or leaving the page during a ride pauses the game and releases movement controls. It stays paused when you return; start steering again only after resuming. A same-orientation viewport resize does not pause play. Ordinary manual pause behavior is unchanged.
- No new save migration or content unlock. Desktop Chrome tested keyboard and one-finger input across emulated screen rotation; no physical phone compatibility is claimed.

## Inherited from 3.7

- City Relay (رلهٔ شهر) opens after the story. Pick one kit and clear Mirror Alley, Clock Plaza, and Transmitter Hill in order. The district jobs still matter, but bosses arrive earlier and each leg has its own deadline. Gear, experience, and remaining health carry forward; the next station repairs up to 35 body points. There is a break between legs and no clock runs there.
- Leaving, losing a leg, or timing out ends the relay. It offers no currency, story progress, saved record, or online service. The save format is unchanged. Route of the Day's Tower broadcast and coaching no longer produce incidental coin or profile changes.

## Inherited from 3.6

- The city map uses original offline skyline art and separates story routes, post-story challenges, and tools. District cards distinguish ready, cleared, and locked routes with words and symbols, not color alone. The main action names the destination on returning profiles.
- Starting and post-story layouts were checked on desktop, phone-sized portrait, and compact landscape Chrome. There is no new save migration or gameplay rebalance in this update.

## Inherited from 3.5

- Ava's Journal (دفتر آوا) replaces the city archive button without removing earned archive entries. Open it from the map or a briefing to review district objectives, earned times, contract notes, and how to unlock Night Shift. Unplayed story discoveries and locked district objectives stay hidden.
- Open the journal from pause for the live objective, current recipe ranks, and the daily deadline when relevant. Exiting returns to pause without spending time, advancing the run, or changing the save. The journal does not select equipment or start a run from pause. No additional save migration is needed after 3.4.

## Inherited from 3.4

- After clearing all three districts, Route of the Day (مسیر روز) opens from the city map. Each date has one fixed district, kit, and bonus goal for everyone using this version on the same calendar date. Choose today or any of the previous six dates using the device calendar. You can retry each route as often as you like.
- A clear within three minutes can set a local record. Faster clears, fewer hits, and the optional bonus goal raise the score. The mode has no streaks, workshop bonuses, campaign rewards, currencies, leaderboard, or network clock.
- The save schema advances to 4. Export a backup from 3.3 before upgrading if you want a rollback copy. A v4 backup can't be read by older versions. Use one active tab.

## Inherited from 3.3

- A page checks the browser's stored profile immediately before any save or backup restore. If another tab or process changed it, the open page stops writing and lets you export its current session from the garage before reloading. Unreadable bytes are preserved unless you explicitly confirm a compatible replacement. A profile from a newer game remains write-protected.
- Use one active tab when possible. Local storage has no atomic compare-and-swap and the game does not merge tabs. Backups remain the safest way to move progress between files or browsers.
- The release checks now include real two-tab Chrome conflict and restore tests, a deterministic endurance pass with normal and reduced effects, and late Patrol extraction across all kits.

## Inherited from 3.2

- An optional safe practice run teaches movement, automatic fire, collecting XP and picking an upgrade using the same controls and rules as the campaign. It has no deadline, damage, rewards or campaign writes. Start it in Practice and Settings and replay it whenever needed.
- The same page brings together music, low-motion and high-readability controls. High readability uses stronger route labels and danger outlines and suppresses rider/enemy motion embellishments without changing play or hit areas.
- `PLAYTEST-FA.txt` is the short Persian real-device checklist. `docs/device-playtest.md` provides test coverage and acceptance criteria for release testing. Physical-device testing remains open.

## Inherited from 3.1

- Two build recipes per kit are shown on the upgrade screen. The new Reach recipe boosts pulse fire while moving quickly. Guard sweeps XP toward you briefly after each nova. Relay repairs some damage when a mine hits, with a cooldown.
- Each district has an original synthesized track. Use the separate Music control in the map or pause menu to silence the score and keep combat and warning sounds. The master sound switch still controls everything and defaults off on a new profile.
- Hits have subtle local recoil and pickups have distinct cues. The arena does not shake or stop on hits. Use low-motion or high-readability settings to reduce visual embellishment; attack outlines and text remain available while muted.
- The Mirror shortcut and bypass markers point through the actual gate before handing off to the relay. Standard Tower waves have more room at the start and fewer escorts near the boss. Night Tower retains the original crowd rhythm and boss patterns.

## Progression and balance

- The original district routes, two ending choices, three contracts and Relief unlock are intact. Night Shift still unlocks by clearing one district with both original kits. Each Night Shift boss now has a distinct alternate sequence.
- The workshop has three two-rank tracks: chassis, pickup range and upgrade rerolls. They apply in story runs only, not Night Shift, Relief or Patrol. The earliest upgrade costs 26 coins; quest and pickup bonuses are optional. Base boss-clear coin payouts are 20 / 36 / 58 before pickups or extra objectives.
- Seven medals have one-time gem rewards. Six outfits have no gameplay effect. Three alternate outfits cost coins or gems, in addition to the two alternates from 2.2. Coins and gems have no exchange value; they are earned in play and work offline. Online inventory or real purchases are not implemented.
- The original save key is kept; the v4 schema validates and preserves older balances, outfits, unlocks, settings and records when the browser exposes the same storage. A newer save is not overwritten. Direct file storage behavior varies between browsers and locations. Use Garage → Backup to export a save or preview and confirm a local import. The backup does not contain credentials or online entitlements. See `docs/online-shop.md` for the separation needed before a future launch.

## Build and verify

Node 22+ and npm. Installing build dependencies can require an internet connection once; the build and the game do not.

```sh
npm ci
npm run build
npm test
npm run test:playthrough
npm run test:daily
npm run test:sequence
npm run test:endurance
node tests/soak.mjs
npm run test:browser
V3_STRESS=1 npm run test:visual
npm run bake:decor -- --check
```

- `npm test`: 68 checks for game rules, bounded pools, old saves, local purchases, backups, kit evolutions, optional encounter lifecycles, Patrol extraction and records.
- `npm run test:playthrough`: 29 seeded, input-only scripted clears, covering two seeds per district and kit, three dispatch contracts, Relief, three Night Shift bosses, three optional miniboss wins and a three-station Patrol. This verifies paths, not human difficulty across all seeds.
- `npm run test:daily`: drives 27 date seeds with only movement inputs and upgrade choices. It exercises all district/kit/goal combinations and checks that none award coins.
- `npm run test:sequence`: drives a full relay for each kit with only movement and upgrade choices.
- `node tests/soak.mjs` compares balance across 144 standard and Night input-only runs plus nine optional encounters. See `docs/qa.md` for the v3.0 comparison and what it does not prove.
- Browser tests use installed Google Chrome via local DevTools; set `CHROME` to an alternate Chrome executable if needed. The offline target is blocked from HTTP(S). Tests cover keyboard, emulated touch, touch cancellation, pause, a complete express branch, actual Canvas2D fallback with WebGL disabled, purchasing from the local catalog, migration, downloading and restoring a real backup, refusing to overwrite a newer profile, and the Patrol entry and result flow. The visual suite also covers 320×568 portrait and 568×320 landscape, with high DPR emulation.
- `npm run test:visual` creates `Last-Signal.test.html` and screenshots in `tests/artifacts/`. Never distribute the fixture HTML. `V3_STRESS=1` adds a 390×844 stress scene containing 52 enemies and 84 pickups, plus mines, arcs and particles. The WebGL stress fixture includes all three jammer models and caps the scene at 57 draw calls. Bench timings use forced pixel readback, run on desktop Chromium, and are not physical phone FPS measurements.
- To compare the light scene against 2.2, build the 2.2 source with `node scripts/build.mjs --fixtures`, then run `DECOR_BASELINE=/absolute/path/to/v2.2/dist/Last-Signal.test.html node tests/browser.mjs` from this project after building its fixtures. `DECOR_REVERSE=1` reverses the order.

## Source map

| Work | Source |
| --- | --- |
| District story and radio | `src/data/story.mjs`, `src/core/journal.mjs`, `src/app.mjs` |
| Deliveries, duties, optional encounters, Patrol and daily routes | `src/core/mirror-delivery.mjs`, `src/core/district-duty.mjs`, `src/core/dispatch.mjs`, `src/core/incident.mjs`, `src/core/patrol.mjs`, `src/core/daily.mjs`, `src/core/sequence.mjs` |
| Kits, waves, attacks and balancing | `src/data/loadouts.mjs`, `src/data/upgrades.mjs`, `src/core/arsenal.mjs`, `src/core/wave-director.mjs`, `src/data/enemies.mjs`, `src/data/bosses.mjs` |
| Profile, catalog and progression | `src/core/profile.mjs`, `src/core/garage.mjs`, `src/data/garage.mjs`, `src/core/campaign.mjs` |
| WebGL, Canvas and threat outlines | `src/render/` |
| Music and cues | `src/data/music.mjs`, `src/audio/sound.mjs` |
| Source decor and attribution | `assets/decor/README.md`, `THIRD-PARTY-LICENSES.txt` |

Gameplay simulation owns damage and timers. Both renderers draw the same attack footprints and field effects from world coordinates. New visual geometry and sound cues are original to Last Signal. The carried-over CC0 dish, awning and antenna remain baked offline and credited.

See `docs/research.md` for design sources. Before any launch, run a human balance and audio pass and test the intended delivery route on physical iOS and Android devices. Emulated touch does not establish that every phone or messaging preview opens a local HTML game.
