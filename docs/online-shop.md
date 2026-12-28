# Future online shop boundary

Last Signal 3.19 ships offline only. The HTML has no network calls, accounts, payment code, paid wallet, checkout, entitlement service or online leaderboard. The built-in catalog uses stable cosmetic SKUs such as `courier-saffron`. Local prices are game rewards, not money. The profile and backup are editable local play data, including the drill lesson marks added in 3.19; they are never proof of money, verified ownership or online rank. Route of the Day uses the device calendar and offline, editable records; a date code is neither a verified timestamp nor an online ranking credential.

## What already separates cleanly

- `src/data/garage.mjs`: cosmetic identity, visible colors, built-in local prices, workshop data and milestone data. Cosmetics and power upgrades are distinct lists.
- `src/core/garage.mjs`: earned-only local balance and local equip/buy operations. Changing these prices cannot create a paid transaction.
- `src/core/profile.mjs`: versioned local progress, migration and local export/import. Imports are irrelevant to future online transactions.
- `src/app.mjs`: shop UI calls the local operations instead of changing catalog data. Both views render outfits from the shared catalog. The existing edition's offline CSP forbids connections.

## Before a separately approved online release

1. Select the target platform, countries, catalog and store rules. Validate current payment/store requirements, refund policy, player age and audience, privacy and tax obligations before choosing a provider or announcing sales. Don't sell gameplay power, gate access behind timers, or add random paid packs by default.
2. Keep this offline edition intact. Create a separate hosted build with an explicit online flag and a small entitlement interface. Treat offline `owned`, currency and backup files as unverified; do not merge them into a paid wallet or competitive record. An online outage should not block offline play.
3. Plan a server-owned online catalog and inventory with matching cosmetic IDs and provider-managed checkout. The server, not the browser callback or save game, confirms ownership from verified provider records. Duplicate provider events, refunds, revocations and restore-purchase behavior need explicit product rules and tests. Keep purchase status and ordinary in-game rewards distinct in UI and storage.
4. Run a staged purchase, refund and restoration review with a test environment before considering a live rollout. Do not publish or charge users by turning on a client switch alone.

Decisions on hosting, audience, platform, legal requirements, payment provider, pricing and release timing are deliberately open.
