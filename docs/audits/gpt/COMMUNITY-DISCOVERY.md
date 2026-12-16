# Tile Trigger · Community Maps and creator credit

16 December 2026 · [Main c8634f80c](https://github.com/Dsoto1/splitters/commit/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39) · [Master list](MASTER.md) · [Creator tools](CREATOR-CAPACITY.md)

**Owner direction.** Put the creator’s username on the map card. Give everyone a way to find public community maps before official selection. Keep playlist and main-list curation separate from discovery. The menu location and the name “Official Community” remain proposals. A local save or private playtest gives no permission to list a map.

## CM01

### What the card and hub actually know

A [Community Pick becomes a card](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/main.ts#L262-L281) with a creator field and sometimes a byline in its blurb. The [card itself](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/frontend/frontEnd.ts#L213-L238) displays the name, mode tags and optional badge. The [search predicate](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/frontend/frontEnd.ts#L2272-L2279) checks the name, blurb and mode labels. The All path can already include Picks. Keep the distinction between that mixed filter and a dedicated Official list.

I ran the pinned pickEntry, mapCard and search predicate in isolation in Node 24.22.3. I used a plain object element collector, inert thumbnail, identity description helper, fixed mode labels and a synthetic Pick. No browser, account or network calls.

| Test | Result |
|---|---|
| Sample, TDM, creator Apricot | Metadata author was Apricot. Blurb ended “By Apricot.” Card text contained Sample, TDM and Community map. No byline appeared. |
| Search apricot with / without a listed name | Matched only the populated blurb. |
| Search sample, team, tdm and unrelated | Sample and team matched. The displayed shorthand tdm and unrelated did not. Verify real localized labels before changing mode aliases. |

The [hub records the first signed-in lister by map ID](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/server/src/community.ts#L155-L188). That account may have imported a copy. The hub can remember a listing relationship while the actual maker remains unknown. The [creator field may be empty](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/net/community.ts#L173-L182).

A disposable local CommunityStore exercised listed, decorate, saveNow, mine and picks with synthetic records. An anonymous listing had no name. The first signed-in listing supplied Apricot. A second account did not replace it. The first account’s updated username appeared on relisting. A second version under that ID kept the updated name across a store reload. A separate account without a username still had no byline. The original account had one map and the Pick list stayed empty. This is a store-level attribution check. It did not test authentication, ownership disputes or a full publishing flow.

**Proposed credit rule.** Put “By @username” under the title for community work tied to a confirmed creator account, including curated copies. Tie the release to a stable internal account key and map ID. Resolve the current public name from the account, with a consistent cache refresh after a rename. For an older listing show “Listed by @username” until confirmed, or “Creator unavailable” when the hub has no name. Never substitute the current host, editable file author or private account identifier. Require a public username before a new public submission. Preserve the original credit on promotion. A fork gets its own ID and a link to its parent if reuse is allowed.

## CM02

### One catalog with several ways in

**Recommendation.** Put **Community Maps** under **Collect**. Give **Play → Custom Match** a shortcut to the same browser with the current mode, seats and filters. Use **Make → My Maps** to manage drafts, preview the public card, list a version and withdraw it. The [current menu groups](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/client/src/frontend/frontEnd.ts#L1204-L1220) support that split. Load discovery on demand to protect the menu download budget.

| Where the player looks | What appears |
|---|---|
| Collect → Community Maps | Public community listings by default, including curated ones. An **All public maps** filter includes official maps too. Search by title or @username. Filters include mode, player count, availability and newest. |
| Play → Official | Studio maps and an **Official Community** section for selected community releases. Playlist eligibility is explicit per release. |
| Make → My Maps | Local work and publication state. Every listing is opt-in. Guests can browse without publishing. |

A sample card below uses an invented map and username.

```text
CANAL YARD                           COMMUNITY
By @Apricot
TDM · CTF     8–24 players           Live now
[ Join ]       [ Details ]           [ Save ★ ]
```

Use a visible byline with accessible full text at narrow widths. “Save ★” should bookmark the listing. Only offer a local copy if the creator allows it. Distinguish **Join** for a live host, **Play** for a validated available file and **Offline** for a discoverable listing with neither. Avoid listing the same release twice after promotion. A new revision inherits the project credit while the approved playlist version stays pinned to its validated content hash.

### What can ship within the existing storage policy

1. **Credit and navigation.** Reuse known bylines with the distinctions above. Link to one searchable view of public live listings, approved Picks and official maps. Keep source and availability labels. Display the actual coverage of this first version.
2. **Persistent discovery.** First define an explicit public listing action and withdrawal path. A small searchable index of opt-in listings can retain titles, creator references, mode, version, availability and moderation state. Exclude drafts, unlisted sessions, private join codes, hidden versions and withdrawn records. Search must also respect these states. A stored index alone cannot serve the map when its host is gone.
3. **Offline availability.** The [existing policy](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/docs/COMMUNITY_MAPS.md#L12-L30) stores a community file centrally only after selection. The [Picks endpoint](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/server/src/community.ts#L303-L321) returns that subset. Serving **every** opted-in map while its author is offline would change storage, moderation, costs and removal obligations. Seek a separate owner decision before changing hosting. No new upload path is authorized here.

**Keep discovery independent of popularity.** The [default Pick thresholds](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/shared/src/net/community.ts#L112-L130) include 25 players, five hosts and three days. A new community should be able to find an opted-in map on day one. Play counts can inform curation. Preserve the [validation and reporting controls](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/docs/COMMUNITY_MAPS.md#L98-L111). Require review for an official playlist, maintain version-specific rollback, and define how [withdrawal](https://github.com/Dsoto1/splitters/blob/c8634f80ca2e886a9bf0156d31ab37e53a9cdc39/packages/server/src/community.ts#L352-L360) affects any curated copy.

### Acceptance and coordination

- Guest and signed-in users find a new public community map at zero plays. A private map of the same name stays absent. Live, offline, picked, curated, withdrawn and hidden statuses survive refresh, search and filters. Zero eligible maps gets a clear empty state.
- A host change, re-import, same-name account, account rename, version update and promotion never silently reassign creator credit. A missing legacy name uses the stated fallback. Validate the byline on cards, details and playlist rotation at phone and split-screen widths, keyboard, gamepad and screen reader.
- Verify cursor pagination, duplicate suppression across sources, withdrawn bookmarks, search with punctuation, locale and diacritics, and a stale client trying to join an unsupported format. Keep protected identifiers out of responses. Direct reports and removal remain available.
- **Suggested split if approved.** Lane A can review the hub account and release contract with the menu lead. Lane B can review the MapMaker preview, card rendering and compatibility alongside the existing listing work. Agree on the data fields and one owner per file before implementation. Keep recovery and current menu work first. No branch, feature slot, deployment or AWS change is requested.
