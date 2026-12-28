# Last Signal 3.3 physical-device playtest

Status: not run on physical hardware. Desktop Chrome with emulated touch is an automated check, not a substitute. Record the version, OS and browser version, device, opening route, renderer, orientation, sound state and low-motion/readability state. Use a clean browser profile for new-player trials and a separate profile with a copy of the old save for migration. Never test import over the only copy of a real save.

## Opening and saving

| Test | Pass condition | Evidence |
| --- | --- | --- |
| iPhone with Safari and Android with Chrome: transfer and extract the ZIP; use the intended browser route | The main menu appears and responds. A file preview that does not run JavaScript is a delivery-route failure, not a pass. Record exactly where it stopped. | Device + steps + screenshot |
| Play one short run, then close and reopen the same extracted file | Local progress and settings persist, or a clear warning says storage is not available. | Before/after balances and settings |
| Export on the old build, open the new build from a different folder, import the copy | The preview shows the expected balance before the change; after confirmation, balances, outfits and campaign progress match. Cancel leaves the target save alone. | File name and before/after screenshots, not the player’s actual backup |
| Same browser, two copies of the **same extracted path** with a disposable profile | After one tab changes a setting, the other shows a warning and must not overwrite it. Export the second tab before reload if its progress is needed; the game does not merge saves. | Record each tab's balance before/after and whether the browser actually shares that path's storage |
| Disconnect network after opening the build; reload through the same route and enter practice | Steering and effects remain available; no dependency on fetching a server resource. Distinguish a failed local opening route from a runtime failure. | Exact browser route and whether the menu/arena loaded |

## Play and readability

| Check | Observe rather than tell the player | Failure to log |
| --- | --- | --- |
| First run, no explanation | Find practice or begin the mission; learn drag, auto-attack and collecting XP. After practice, enter Mirror and point out the parcel target. | Time to first move/XP/upgrade, any help given, and the exact instruction or pin that was missed |
| One thumb, left and right hands | Hold, drag, release, drag near the edges, cancel a gesture, rotate, background and return. | Sticky movement, browser gesture stealing input, camera movement disorientation, clipped controls or accidental starts |
| 320-ish portrait and short landscape | Screen title, practice instruction, route guide, danger outline and buttons remain readable without a precise tap or hidden scrolling requirement. Test at the device’s standard and larger text setting. | Screen + orientation + screenshot showing the overlap or missing button |
| Reduced motion and high readability | No optional local recoil/particles in high-readability view. Lane, ring, sector and circle still show where damage can land. One test muted, one with score off and warning sounds on. | A warning understood only with color or sound, uncomfortable motion, or master/music settings doing the wrong job |
| Performance | Spend at least two minutes in a busy Clock/Tower scene in default quality, then lighter quality or Canvas2D if needed. | Repeated pauses, poor touch response, rendering changes, overheating or a crash. If recording FPS, record the method and renderer rather than guessing. |
| Fresh save, then endgame | Clear Mirror once, test a Night boss and a Patrol exit, then repeat with a different kit. | Difficulty spikes, time to each objective, misleading gear text, progress or rewards granted unexpectedly |

## Report a problem

Record steps to reproduce, expected vs actual, version, and whether the problem repeats. Keep screen recordings short and stop before showing private notifications. Treat any of these as release blockers for the intended delivery route: cannot open there, lost or overwritten progress without a warning, sticky steering, a blocking objective that cannot hand off, or an invisible hit area. Defer timing, feel and balance changes until those blockers are clear. A known file-preview limitation should remain an explicit caveat or be addressed by an approved delivery change, not by a promise in the README.
