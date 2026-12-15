# First launch, interrupted downloads and release changes

[Master list](MASTER.md) · [Findings](FINDINGS.md) · [Reviewed main `3a2b25e944c39a076ad95b14a5716018caf7daa1`](https://github.com/Dsoto1/splitters/tree/3a2b25e944c39a076ad95b14a5716018caf7daa1)

**First priority is keeping the previous release usable during an update.** An older tab recovered from a transient download failure on retry. After a release change, retrying the old URL kept returning 404. A separate race can leave a first visit displaying Loading before the client’s timeout even starts.

## LD01 · P1 · Old tabs can lose access to retained builds

**High confidence in the origin behavior · Medium implementation cost · Deployment and client owners**

The host [keeps three builds by default](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/infra/host-setup.sh#L125-L149). The updater [atomically replaces the current link](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/infra/tiletrigger-update.sh#L264-L276). The [site handler](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/site.ts#L73-L107) resolves that link for each request and hands a missing file back to the [hub’s 404 path](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/hub.ts#L98-L118). The [health check](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/infra/tiletrigger-update.sh#L126-L138) checks the current page and an asset. A tab running the previous page can still need old files.

In both trials, open release A, leave its match and map modules cold, then switch to B without deleting A. Two Starts each requested A’s hashed match file and each returned 404. The [client reset its pending import](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L138-L154), [restored the menu](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L520-L536) and suggested checking the connection. The map module also returned 404. An already loaded module remained usable.

| Control in both trials | Result |
|---|---|
| Fresh B tab or reload | B’s match callback ran |
| Load A’s match code before switching | A’s callback ran after the switch |
| On a hashed asset miss only, serve the identical retained A path | A’s callback ran |
| One 503 without caching, one interrupted response, or one stub initialization rejection, tested separately | Same-tab retry succeeded in every case |

**Remedy and acceptance.** Keep immutable hashed assets addressable through a bounded overlap period, including split dependencies and workers. Test A → B and rollback with an empty cache for the next route. After expiry, offer a safe update path when the release has changed. Prevent reload loops and protect dirty edits. A same-tab reload preserved a synthetic local record and the actual [editor resume pointer](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/editorResume.ts#L20-L45), but cleared an unsaved input. This control does not establish draft recovery. Verify edited content after recovery end to end before allowing automatic reload.

## LD02 · P1 · The startup timeout cannot rescue a missing entry script

**High confidence · Small to medium cost · Client shell owner**

The [initial overlay](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/index.html#L35-L38) is in HTML. The [12-second timer](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/boot.ts#L9-L16) starts when JavaScript evaluates. The page also includes a [parser-blocking sign-in configuration script](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/index.html#L572-L574).

- Deliver A’s HTML, hold its entry request, switch to B, then release the request. It returned 404. After advancing the browser clock 14 seconds, Loading still blocked input and the entry had never run. Reloading B recovered.
- Hold the sign-in script alone. The same overlay persisted through 14 seconds. Releasing the script allowed startup.
- Hold a boot step **after** module evaluation. The existing timeout released input as intended.

**Remedy and acceptance.** Start a small independent watchdog in the initial HTML before blocking dependencies. Offer a keyboard-accessible retry and distinguish slow startup from a failed update. Require a single usable recovery action for each failure, no duplicate app startup on late success and no automatic reload during editing.

## LD03 · P1 · A rejected route import can bypass normal recovery

**High confidence in the tested branches · Medium cost · Client routing owner**

Inject one 503 for the direct offline map chunk, its shared map loader or the direct editor chunk. Each of three cases produced an unhandled rejection in both runs. The [offline route](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L654-L663) and [editor route](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L578-L584) await imports before their success paths. The [route dispatch](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L1334-L1361) leaves those rejections uncaught. The [crash listener](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/crashReport.ts#L31-L40) reached the report callback. After the boot timeout the menu was still hidden. A missing map ID or failed validation did invoke the menu fallback. Healthy controls and reloading after each transient error reached their success callbacks.

Separately, holding the [Start request](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/main.ts#L785-L789) open kept the loading screen up and the menu hidden through 60 virtual seconds. Releasing it invoked the continuation once. This tests a pending import, independent of the startup timer.

**Remedy and acceptance.** Handle rejections at each route boundary. Return to a usable screen with Retry and Back. Add cancellation for pending transitions and invalidate their completion tokens. Exercise delayed success after cancellation, rapid second requests, an unavailable reporting module and editor resume with a dirty draft. Require no stale transition and no discarded work.

## LD04 · P2 · A version query separates cache entries but cannot select an old file at this origin

**High confidence in cache behavior · Medium cost · Content delivery owner**

[Model URLs](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/content/models.ts#L73-L82) carry the [build version](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/assetUrl.ts#L1-L10). [CloudFront configuration](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/infra/toshiro-trigger-multiplayer.yaml#L426-L441) includes query strings in cache keys. The [origin](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/site.ts#L90-L108) looks up the pathname in the current release. [Named files stay fresh for an hour](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/server/src/site.ts#L55-L60).

After switching to B, A’s cached model URL returned A bytes. Another model requested for the first time with A’s version returned B bytes. B’s own version fetched B bytes. Conversely, B reused A’s cached [unversioned map card](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/frontend/mapThumbs.ts#L31-L42) until a cache-bypassing fetch returned B’s copy. Synthetic payloads verified byte identity only.

**Remedy and acceptance.** Use content-addressed paths for changed assets or resolve versioned URLs against a retained manifest. Include card and banner images. Compare actual bytes and ETags across cold, warm, rollback and missing-version cases. Avoid silently returning another build’s incompatible file.

## LD05 · P2 · Partial first-launch writes can preserve the wrong render scale

**High confidence in settings logic · Small to medium cost · Settings owner**

For a simulated computer reporting SwiftShader, [first launch](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/firstLaunch.ts#L62-L92) selected Low and Performance. Fail only the second write. Quality persisted, scale did not. [Readers](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/graphicsSettings.ts#L108-L125) returned Low and Auto. With writes restored, a second setup call marked that partial state as kept. At device pixel ratio 2, [the scale function](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/src/game/graphicsSettings.ts#L154-L166) returned 1.25 versus 0.75, equivalent to 2.78 times the requested pixel area at the same CSS dimensions. No rendering cost was measured.

Denied reads or a failed first write gave Medium and Auto until storage returned. A malformed nonempty setup marker or invalid saved quality continued to suppress setup. Failing only the final marker preserved both choices. Valid High and Native settings survived unchanged.

**Remedy and acceptance.** Keep computed settings in memory for the visit if writes fail. Record automatic choices together, validate the marker and distinguish incomplete setup from [intentional single-setting profiles](https://github.com/Dsoto1/splitters/blob/3a2b25e944c39a076ad95b14a5716018caf7daa1/packages/client/test/firstLaunch.test.ts#L29-L46). Inject failure at every write, recover storage and repeat. Preserve every valid player choice.

## Test scope and limits

Nineteen isolated cases ran twice, with matching outcomes and request dispositions. Node 24.22.3, Vite 7.3.7, Playwright 1.56.1 and Chromium 156.0.8078.79. Two miniature releases used the pinned site handler, boot and loading UI, module loaders, settings readers and relevant shell methods. Initialization, map data, gameplay, sign-in content, editor construction and report submission were replaced by inert responses or observable callbacks. Each case used a fresh browser context with normal caching on loopback. For transient HTTP and cut connections an independent uncached request confirmed the resource was available before retry. The settings matrix injected storage exceptions and invalid records. Time advances were virtual. No game, live site, CDN, actual player records or device performance were tested. Production incidence remains unknown.
