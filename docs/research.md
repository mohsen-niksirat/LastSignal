# Design research · December 26, 2026

## Recommendation

Keep the short courier objectives and steering-only combat. Add replay depth through readable combinations, a third kit with its own movement pattern, a timed optional detour, a post-story extraction mode, and a small earned-only garage. Do not copy the pacing of a 20-minute arena or design around a store. Preserve equal rules for the existing Night and Relief records, and treat competitive online records as a separate future decision.

| Priority | Evidence | Last Signal decision |
| --- | --- | --- |
| 1. Make builds legible | Vampire Survivors turns a weapon and a matching trait into an evolution. 20 Minutes Till Dawn describes distinct characters, evolutions and permanent runes. | Show the recipe before the choice, deliver an actual third kit around arcs and trailing mines, and let the player learn it after the first district. Keep permanent stats modest and out of ranked-by-mode local challenges. |
| 2. Give runs a reason to repeat | Brotato describes short waves, then choices. Its shop illustrates why an alternative roll can matter, but unlimited shopping is a poor fit for a short courier run. Survivor.io distinguishes chapter challenges from its main progression. | Keep routes fast. Add a capped reroll, alternate Night sequences, optional minibosses on district replays, and a separate two-minute extraction challenge rather than adding stops to every wave. |
| 3. Make danger readable in both renderers | Xbox accessibility guidance recommends a way to reduce common sources of visual motion and distraction. | Use shared world footprints, fixed-color threat rings, text cues and optional effects. Boss and miniboss warnings take priority over routine radio messages. No mandatory camera shake. |
| 4. Protect the game loop from the store | The App Store listing establishes that Survivor.io mixes free access with in-app purchases; Naavik describes how progression and offers were paired in a 2022 analysis. This is an example of a design to evaluate, not an earnings estimate. | All progression stays playable and offline. Fixed-cost cosmetics only, no paid advantage, paid currency, randomized packs, energy gates, ads or purchases in this version. |

## Drill progress (3.19)

- The [Dead Cells Training Room reference](https://deadcells.wiki.gg/wiki/Training_Room) lists individual technique lessons, which supports marking each dodge lesson cleared instead of a single "drill done" flag. The mark stays progress feedback only: no reward, no difficulty change, and nothing that touches campaign records.

## Source notes

- Publisher page, poncle: [Vampire Survivors](https://poncle.games/vampire-survivors). The developer's [Steam listing](https://store.steampowered.com/app/1794680/Vampire_Survivors/) describes runs, gold and permanent power-ups.
- Community documentation: [Vampire Survivors Evolution](https://vampire.survivors.wiki/w/Evolution) describes combinations and the role of a passive catalyst.
- Publisher product copy through Steam: [Brotato](https://store.steampowered.com/app/1942280/Brotato/) describes configurable arsenal and waves of 20 to 90 seconds. Community documentation: [Brotato Shop](https://brotato.wiki.spellsandguns.com/Shop) describes material-priced rerolls and locking options.
- Publisher product copy through Steam: [20 Minutes Till Dawn](https://store.steampowered.com/app/1966900/20_Minutes_Till_Dawn/) describes runes, character identities and distinct build paths. [Runes](https://20minutestilldawn.wiki.gg/wiki/Runes) describes persistent but selectable bonuses. [WayTooManyGames review](https://waytoomany.games/2023/12/30/review-20-minutes-till-dawn-switch/) gives one independent perspective on kit variety and static maps.
- Publisher product listing: [Survivor!.io on the App Store](https://apps.apple.com/us/app/survivor-io/id1528941310) describes chapters and challenge modes and identifies in-app purchases. [Naavik's analysis](https://naavik.co/deep-dives/survivorio-archeros-footsteps/) is a dated external interpretation of the game's progression and monetization model, not a current price list or prediction.
- Platform guidance: [Xbox Accessibility Guideline 117](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/117) covers movement, distractions and visual effect settings.

These sources describe features and design choices, not proof that a mechanic improves retention or revenue. The new game's scripted and browser checks prove functionality on tested paths. Retention, balance across ordinary players and real-device performance remain open until actual playtesting.

## 3.1 game feel and threat design

- [Vlambeer's action-game talk, reported by Game Developer](https://www.gamedeveloper.com/design/vlambeer-co-founder-shares-advice-on-building-better-action-games) and [Making Game Feel](https://infovore.org/archives/2013/10/22/making-game-feel) discuss the small layers that make actions easy to notice. 3.1 uses short local recoil, separate light and armored hit cues, and a distinct confirmation for a build recipe. It does not stop play or move the camera when a bullet connects.
- [Enemy Attacks and Telegraphing](https://www.gamedeveloper.com/design/enemy-attacks-and-telegraphing) discusses recognizing an attack before it lands. The new lane, ring and sector are drawn from the same shape that tests damage. Their captions name the action and an escape direction. An active jammer does not start a new warning once the boss arrives.
- [Xbox guidance on additional cues](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-103-additional-cues) and [Xbox Accessibility Guideline 117](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/117) informed the separate score toggle, persistent visual warnings while muted, and reduced optional effects. This is a design reference, not a conformance claim.

## 3.4 date-seeded replay

- The [official Spelunky Daily Challenge](https://spelunkyworld.com/dailychallenge/) and the [developer's PlayStation Blog post](https://blog.playstation.com/2013/11/20/daily-challenges-now-available-in-spelunky-on-ps3-and-ps-vita) describe one common seed per day and one competitive attempt. [Game Developer's take](https://www.gamedeveloper.com/design/the-understated-genius-of-the-i-spelunky-i-daily-challenge) contrasts the daily run with ordinary random replay.
- Last Signal keeps the comparable date preset, but it allows unlimited retries and access to the last seven calendar dates. It uses local scoring, no leaderboard, and no missed-day penalty. This is a replay design choice, not evidence of player retention or revenue.

## 3.5 in-game journal

- [Xbox Accessibility Guideline 109](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-109-objective-clarity), [Game Accessibility Guidelines](https://gameaccessibilityguidelines.com/indicate-allow-reminder-of-current-objectives-during-gameplay/), and [Can I Play That?](https://caniplaythat.com/2019/09/12/basic-accessibility-options-for-cognitive-accessibility/) recommend short, reviewable objectives, current progress, and reminders that can be revisited instead of remembered indefinitely.
- The [Accessible Games Total Recall pattern](https://accessible.games/accessible-player-experiences/challenge-patterns/total-recall/) gives examples of separating current goals from completed records and lore. The [Hades Codex community reference](https://hades.fandom.com/wiki/Codex) describes the progressively available game reference and its in-game access. Last Signal takes the separation, not any story, art, text, or specific unlock rule.
- Ava's Journal keeps the story archive, places the current run in a separate tab reachable from pause, and reuses the actual recipe definitions and route labels. These are design references, not a claim of accessibility conformance or a measured player outcome.

## 3.7 linked district trials

- The [official Dead Cells Boss Rush patch notes](https://deadcells.com/patchnotes/31), the [Dead Cells Boss Rush reference](https://deadcells.wiki.gg/wiki/Boss_Rush), and the [Hollow Knight Pantheons reference](https://hollowknight.wiki/w/Pantheons) describe replaying selected bosses in a planned series instead of traversing whole ordinary areas. Last Signal preserves short district objectives before the existing bosses and carries the player's earned gear between stations.
- The relay publishes each leg's deadline, pauses between legs, repairs part of the body, and doesn't provide currency or persistent rewards. Its inputs and results are tested in this build; human challenge level is not inferred from the references.

## 3.9 warning mix

- [Xbox additional cues](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-103-additional-cues), [captions](https://learn.microsoft.com/en-us/xbox/accessibility/xbox-accessibility-guidelines/104), and [audio accessibility](https://docs.xbox.com/build/game-principles/accessibility/xag-deep-dives/xag-105-audio-accessibility) cover parallel channels and distinct controls. Last Signal does not ask the player to rely on audio alone; captions and matching danger geometry stay present with sound off.
- [Audiokinetic's Enotria mixing case](https://www.audiokinetic.com/en/community/blog/enotria-the-last-song/) describes prioritizing sounds by combat context. Here, short original oscillator cues have their own bus; less urgent layers drop temporarily. [Killer Instinct's audio-accessibility postmortem](https://www.gamedeveloper.com/audio/postmortem-greater-accessibility-through-audio-in-i-killer-instinct-i-) offers another game-specific example. Neither reference validates Last Signal's mix or accessibility.

## 3.10 optional dodge drill

- The [Dead Cells Training Room reference](https://deadcells.wiki.gg/wiki/Training_Room) documents a separate area for practising against chosen enemies and bosses, with death returning the player to the selection area rather than the run. Last Signal borrows only that shape: a chosen warning type, a free retry, and no effect on the run.
- The [Accessible Games Total Recall pattern](https://accessible.games/accessible-player-experiences/challenge-patterns/total-recall/) describes letting players rehearse and re-read mechanics instead of holding them in memory. The drill reuses the campaign's own footprint and damage test rather than a simplified imitation, so practice matches what the player will meet.
- Neither source measures learning or retention in Last Signal. The countdown length and difficulty are engineering defaults, not validated training design.

- The chain lesson follows the same reasoning as the single drills: the campaign's Night bosses repeat a strike with a shorter windup, so practice should show that pattern rather than only the first strike. The second footprint is aimed from the player's stopped position, which is what makes a single memorised answer insufficient. No source validates the chosen 0.62 s gap or 1.15 s follow-up windup; those are engineering defaults to be tuned by human play.

- Offering rehearsal at the moment of failure follows the same recall reasoning as the drill itself: a player who just lost to a shape is the person most likely to want that shape explained. The button only appears when the run actually produced that warning, so it cannot claim a lesson that did not happen.

- The compact failure layout follows the same objective-clarity reasoning as the journal: the retry action should not be the thing a player has to hunt for after a loss. Only the tested sizes are claimed.

- The ring chain mirrors the Night bell's two-strike pattern, which the single-ring lesson could not show. As with the lane chain, the second footprint is derived from the player's stopped position, so memorising one answer is not enough.

- The sweep chain is the drill's first lesson whose escape has to alternate direction. The wedge's 60-degree half-angle means the sideways escape grows with the boss's distance, so the drill shortens the follow distance and lengthens the warning instead of copying the boss numbers; a practice attack that cannot be escaped would teach the wrong reflex. These numbers are engineering defaults, not validated training values.

- Putting the drill on the practice result screen is a discoverability change, not a training claim: a player who has just finished the tutorial is the most likely person to try one more optional step, and the button costs nothing and grants nothing.

- Showing colour as a solid chip rather than a glyph is presentation only: it makes an earned-only cosmetic catalogue legible without implying anything about paid items, which remain out of scope for this build.

- A longer drill warning is an optional practice aid, not a difficulty claim: it lengthens only the practice countdown, keeps the campaign's timings untouched, and is stored as a plain preference so older profiles keep working.
