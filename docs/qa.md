# Last Signal release checks

## Combat juice (8 pillars)

- `tests/combat-juice.test.mjs` covers the bounded decal ring (96 entries, oldest dropped first), visual-only hit flash and knockback (simulation positions unchanged, boss knockback reduced), corpse wall clamping and debris settling, finisher hit-stop throttling (0.045 s normal, 0.11 s boss), reduced-motion/readability suppression with identical simulation state, seeded projectile spread that leaves the simulation RNG stream untouched, recoil/shake bounds and decay, wall-hit chip decals with throttled cues, and the four audio channels with bounded pitch jitter and throttling.
- Spread (±1.5°) changes seeded bullet paths slightly: the 27-date daily matrix now clears 24/27 (previously 25/27; `LS-261230` Tower/Reach/build joins the two Tower/Guard scripted defeats). The daily assertion (>= 22) still passes; the 29 scripted playthroughs, 9 relay legs, 144-run soak (142 clears, 9/9 optional) and 90-pair endurance comparison (visible vs reduced) are unchanged.
- WebGL keeps the stress scene at 57 draw calls: decals, debris, corpses, hit flashes and muzzle flashes are instanced into the existing particle mesh, and blast rings share the existing field-effect ring mesh. Canvas2D draws the same marks with primitives. Screenshots of both renderers were inspected; physical-phone feel and audio mix remain open.

## 3.19 per-lesson drill progress

- Save schema moves to version 5 with a new `drill` array. Unit cases cover the sanitizer (duplicate removal, integers only, range 0-11, sorted), and the two profile-version assertions now expect 5.
- Chrome loads a real v2 save, asserts it migrates to version 5 with the equipped outfit and campaign mastery intact, then clears lessons 0, 4 and 5 in the drill and asserts `drill: [0, 4, 5]` with coins, gems and cleared runs still at 0, plus the check mark on the first lesson chip. The drill block still proves the profile is otherwise untouched by training.
- Not replayed for this build: a real phone, and the migration from a version-4 profile that already holds a drill array (the sanitizer cases cover the shape, not a live device). The lesson escapes are proven by unit tests only.

## 3.18 drill warning time

- A unit case starts the lane drill with the longer pace and asserts the warning stretches from 1.8 s to between 2.4 and 2.52 s, while the normal pace stays at or under 1.8 s. The save sanitizer keeps a true flag, defaults a missing one to false and rejects a non-boolean value, so old profiles load unchanged.
- The setting lives with the other preferences in Settings and is stored in the profile without a schema change; older builds simply ignore the extra key. The toggle itself was not replayed in Chrome for this build: the settings screen was inspected with the new button in place, and the drill path it feeds is the one already covered.

## 3.17 outfit chips

- The garage cosmetics list renders each outfit as a filled colour chip with a hairline inner border; the 390x844 capture was inspected and the six coats read as distinct colours. The chip is decorative (`aria-hidden`), so the accessible name is still the outfit name and its price or state.
- No behaviour changed; the existing garage purchase and equip assertions still pass.

## 3.16 drill from the practice result

- Chrome completes the three-step practice and now leaves it through the new "تمرین جاخالی" button: the dodge chooser opens, back returns to settings, and settings returns to the menu. The result screen with four actions was inspected at 1000x720 and fits without clipping.
- The suite no longer clicks `#practiceBack` in that flow; that button still calls the same `leavePractice(false)` used by the drill's own back path.

## 3.15 sweep chain

- A seventh unit case drives the three-strike sweep lesson with an input-only escape that picks the perpendicular side with more room in the 49-unit arena. It proves the escape axis alternates (z, x, z), all three strikes clear, health stays full and nothing is earned. The earlier failure mode was real: a same-direction escape ran into the wall on the third strike.
- The drill's follow strikes come from a shorter distance (5) with a longer windup (2.2 s) than the campaign sweep, because a 60-degree wedge from 6 units needs about 10 units of sideways travel. Only the drill uses those numbers; the campaign boss is untouched.
- The chooser shows seven lessons and still fits compact portrait. No physical-device run.

## Fixture capture switch

- `V3_SHOTS=0` skips the 18 boss, art and decor fixture captures so the browser suite fits a two-minute run when only interaction logic changed. Those captures were last regenerated and inspected on the 3.14 build; run without the switch before a release that changes rendering.

## High-readability drill (inspected, unreleased note)

- With high readability on during a drill warning, the lane outline switches to the solid dark-and-cream style, the countdown keeps its number, and both the goal line and the hint stay readable at 1000x720. Inspected from a capture taken during a fixture run; this was a visual check, not an added regression assertion, because toggling the setting writes the profile and invalidates the drill's "save unchanged" comparison in that block.

## 3.14 ring chain

- A sixth unit case runs the double-ring lesson: standing still misses both strikes and moving out clears both. Chrome opens the six-lesson chooser, plays the ring chain with arrow keys, and ends on the two-strike success line. The capture was inspected; the second ring is drawn from the player's stopped position as intended.
- The ring's second centre is six units from where the player stopped, so the escape has to be re-read rather than repeated. The gap and windup remain engineering defaults.

## 3.13 failure screen fits short screens

- At 568x320 landscape, 320x568 portrait and 1000x720 desktop the failure screen shows its recap, the practice prompt and both action buttons inside the panel with the scroll position at zero. The landscape layout uses a four-column recap and pins the action row to the panel bottom. Captures at all three sizes were inspected; the earlier version cut the buttons off at 568x320.
- This is a layout assertion on one content case, not a guarantee for longer Persian text, larger browser font settings or every phone's browser chrome.

## 3.12 rehearsal from a failed run

- The failure screen reads the last warning shape the run actually produced, so a plain failure with no warning shows no practice button; a failure after a ring warning shows one and opens the ring lesson. Chrome checks both cases, that the chosen lesson matches the warning, and that returning lands back on the settings screen.
- The shape is stored per run, so an older run's warning cannot leak into a later failure. The shortcut grants nothing and changes no save data.

## 3.11 chain drill

- A fifth unit case runs the two-strike lesson: idling through both warnings records two misses, and holding one direction out of the lane clears both because the second footprint is aimed from the player's new position. No damage, currency or save writes appear in either path.
- Chrome plays the chain with real arrow-key input: the countdown shows a number during both windups, the result screen reads "هر ۲ ضربه را جا خالی دادی", and the stored profile is unchanged afterwards. The chooser now shows five lessons and was inspected at compact portrait, where the fifth button wraps to a second row inside the sheet without clipping. Human reaction time to the short gap is untested.

## 3.10 dodge drill

- Four unit checks run each lesson through `Run` with real movement: reaching the start mark starts the warning, idling until impact records a miss without damage, and moving out records a safe result. They also prove the drill ignores a workshop reserve, dispatch contract and jammer flags passed into reset, grants no coins, XP, kills or cache, and leaves ordinary practice and delivery intact afterwards.
- Chrome opens the chooser, drives the lane drill with actual arrow-key events, and records both a miss and a safe result with the Persian captions, then moves to the next lesson. A compact-portrait run uses emulated one-finger touch to reach the start and clear the circle drill, and the stored profile is byte-identical before and after the drill. Screenshots of the chooser, warning and result were inspected. Human recognition speed, phone feel and difficulty of the countdown remain untested.

## 3.9 audio warning priority

- Chrome's OfflineAudioContext rendered the actual warning synthesizer with four contours at 24 kHz. All four produced non-silent, distinct time envelopes with music off. In a scripted two-second scene with music, engine, pulse, hits and nova, the maximum absolute sample was 0.0802 of digital full scale. The first 300 ms RMS dropped from 0.0175 to 0.00837 with the danger mix enabled, and the mute case's post-fade window was silent. This is a fixed synthetic stimulus and does not measure every concurrent sound, perceived loudness, or recognizability.
- Real input unlocks Web Audio in browser QA. Live warning events show the expected contour and field ducking, warning still works with music off and does not fire with master audio off, and the pause handler disables the motor immediately. Captions and geometry were checked separately. Real speakers/headphones and human listening remain open.

## 3.8 interrupted steering

- Chrome emulation sends actual orientation events with a held key and then a held touch. Both paths park the bike, clear input and leave the game clock and position frozen. Returning to portrait keeps pause in effect. An explicit resume does not drift until fresh directional input. A same-orientation height change leaves the game running. A synthetic `pagehide` event checks the page exit handler; it does not prove mobile app switching or back-forward cache behavior on a phone.
- Resuming the landscape Tower dispatch keeps all three pins visible and separated. Inspect real phones before claiming mobile handling across browsers.

## 3.7 City Relay

- Tests exercise all three fixed legs with each kit using input-only pilots. All three kits completed their full relay; all nine legs awarded zero currency. The three additional unit checks cover carry-over, loss of time, mode isolation, and the explicit Tower broadcast in both relay and daily play. Full campaign/night, contract, optional encounter, Patrol and daily regressions ran again.
- Chrome fixture handling drives three staged boss clears, verifies health, XP and armor on the next leg, tests retry, death, timeout, and confirms exact save bytes are unchanged. Compact and desktop menu checks still apply. Intro, HUD, between-leg and result pixels were inspected at 390×844 in software WebGL.
- Staged screenshots are not player records. Scripted clears don't establish human difficulty or real phone compatibility.

## 3.6 city map and title screen

- Drawn inline SVG artwork is original and loaded with the rest of the offline game. The art is decorative for assistive tech; district names and ready/locked/cleared states are real text in native controls. A new profile starts with only Mirror available. Completing the story reveals both replay challenges.
- Visually checked the first-run desktop menu and returning/post-story layouts on 390×844, 320×568, and 568×320. Desktop and compact post-story checks assert no vertical clipping in the tested layout; landscape also checks horizontal overflow. The exact play archive remains a single HTML plus documentation. No actual phone or assistive technology test is claimed.

## 3.5 Ava's Journal

- Two new tests cover spoiler gating and read-only projection of earned progress. The browser checks that a locked district and kit do not reveal their objectives or recipes, that the earned Tower ending note is visible, and that the journal restores focus to the button that opened it. At pause, comparing the clock and raw save before and after the journal verifies that it does not advance time or write progress. The journal displays the active objective, current equipment ranks, and the daily timer.
- The 320×568 Canvas2D and desktop software WebGL journal captures were visually inspected. Physical phone opening and touch feel, audience balance, audio mix, and accessibility conformance are not claimed.

## 3.4 Route of the Day

- Four rule tests cover calendar boundaries, the seeded rotation, mode isolation, timeout, scores, bounded records, and v3-to-v4 backup migration. The 27-date input-only matrix covered every district/kit/goal combination and cleared 25; the same two Tower/Guard runs were lost. No run granted coins. This does not measure player difficulty.
- Offline Chrome checks the seven-date picker, recorded clear using a staged boss, slower retry preserving the best score, timer freeze, abort, timeout, and unchanged campaign/wallet state. Captures cover the date list, field and result in compact portrait and the desktop smoke checks still cover real WebGL and Canvas2D fallback.
- Records are local to the same storage and editable via backups. Physical phones, human difficulty and audio mix are still untested.

## 3.3 save safety and endurance

- 51 unit checks, including same-profile competing sessions, read/write storage failures, invalid data preservation and explicit repair, and profiles from newer versions. Offline Chrome with two real tabs showed the Persian stale-profile warning and preserved the bytes written by the other tab after an attempted settings change. A separate test changes the profile between backup preview and confirmation and verifies that the stale preview does not overwrite it. The browser also verifies that explicitly restoring a valid backup recovers a corrupt local store. No merge or atomic browser guarantee is implied.
- The endurance job paired 90 deterministic steering scenarios with normal vs reduced effects, totaling 1,093,250 simulation updates and 7,088 invariant checkpoints. The longest reached 225 seconds. Results include intentional idle/roaming deaths and timeouts, which are assessed separately from invariant failures. No gameplay state divergence was detected. Busy scenes reached 53 enemies, capped at 250 active pickups, plus up to 120 particles. Twelve targeted Patrol runs delayed extraction until after 2:01 and escaped between 2:04 and 2:23.
- Standard fixed-seed and scripted routes still match 3.2. Physical iOS/Android tests and human feel/balance remain open.

## 3.2 onboarding and readability

- Added two unit checks for input-driven practice, safe damage and campaign reset. The practice never earns local rewards or advances the timeline.
- Offline Chrome completed the practice on keyboard/WebGL and with input events from one emulated touch point in Canvas2D. Keyboard practice leaves the stored profile byte-for-byte unchanged. The campaign suite and 142/144 fixed-seed result are unchanged.
- Visually checked the practice and settings at 320×568 with high readability and the bright Tower sweep footprint in both renderers. The wider pin and danger styles do not cover the practice instructions in the rendered scene. Older portrait and landscape checks still pass. The stress test used 57 software-WebGL draw calls; timings are desktop proxies, not a phone claim.
- See `device-playtest.md` for the still-unrun physical-device checks.

## 3.1 release baseline

- 45 unit checks pass. New coverage includes both Mirror gate handoffs, each jammer's warning and hit footprint, the unchanged Patrol exit window and dodgeable late surges, both recipes per kit, real effects for all three new recipes, cosmetic hit reactions and old-save music defaults.
- The 29 scripted playthroughs clear their assigned routes: six standard seeds per district across the three kits, three contracts, Relief, all three Night bosses, all three optional jammers and three linked Patrol stations. Loss and timeout outcomes are covered separately.
- Offline Chrome checks cover keyboard, emulated touch and touch cancellation, pause, real Canvas2D fallback, old saves, earned-only purchases, local backup download/import, and a finished Patrol. A trusted mouse event starts Web Audio. With music off and master sound on, the warning and field cues still fire. The browser verifies district score selection, not mix quality across different speakers.
- Rendered pixels were inspected in Canvas2D and software WebGL: all three warning shapes and district silhouettes, upgrade previews and completed recipe cue, Patrol surge and extraction, and the 320×568 portrait layout. The broader smoke suite also checks 568×320 landscape. Staged scenes are distinct from human-play evidence.

## Fixed-seed balance comparison

The same input policy, kit choices and seed list were used on the delivered 3.0 commit and this candidate. See `tests/soak.mjs` (add `--json` for per-run results).

| Input-only scenario | v3.0 clears | v3.1 clears |
| --- | ---: | ---: |
| Standard, 8 seeds × 3 districts × 3 kits | 67/72 | 72/72 |
| Night, same matrix | 70/72 | 70/72 |
| Optional encounter won and district cleared, 3 Reach-kit seeds per district | 8/9 | 9/9 |

The two old Mirror timeouts were near the route handoff and both clear now. The five standard-only failures were not all route bugs: three were lost in Tower pressure. The same two Night Tower seeds still lose in both builds. The input policy is deterministic and tuned to known objectives; the counts do not measure human difficulty or show that each recipe is equally strong.

## Desktop rendering proxy

Chrome headless at 390×844, with SwiftShader for WebGL. This fixture forces pixel readback and includes 52 enemies, 84 pickups, all three jammer models, five mines, arcs and particles. The latest run used 57 WebGL draw calls (the stress budget); median synchronized frame work was about 23 ms in software WebGL and 37 ms in Canvas2D. Different scenes, device pixel ratios and real mobile drivers behave differently. This is not a physical-phone FPS claim or a controlled speed comparison to 3.0.

Before public launch, test the intended delivery route, touch feel and frame pacing on physical iOS and Android hardware, and do a human balance and audio pass. No real-device FPS, platform compatibility guarantee, retention estimate or monetization claim is made here.
