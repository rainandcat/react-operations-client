# React Operations Client

**Operations Platform · Market Dashboard & Member Portal**

Explore one-minute candlesticks and recent trades. Switch trading pairs to see how the chart keeps its REST history and incoming WebSocket events aligned.

查看分鐘 K 線與近期成交，了解切換交易對時如何讓 REST 歷史資料與 WebSocket 事件維持一致。

[Try fixed data](https://react-operations-client.vercel.app/?mode=demo) · [Live market](https://react-operations-client.vercel.app/) · [Member demo](#member-demo) · [Manager](https://github.com/rainandcat/react-operations-manager) · [Backend](https://github.com/rainandcat/operations-backend)

`React` `TypeScript` `TanStack Query` `WebSocket` `Playwright` · [CI workflow](.github/workflows/check.yml)

![Desktop market detail showing BTC/USDT candlesticks and recent trades in fixed mode](docs/screenshots/market-detail-desktop.png)

Open BTC/USDT from the fixed watchlist, then switch to ETH/USDT and compare the chart and recent trades. Public markets open without signing in.

從固定行情清單開啟 BTC/USDT，再切換到 ETH/USDT，比對 K 線與近期成交。公開行情免登入。

## Member demo

In the standalone demo, open **Wallet** or **Activity** and sign in with the fictional account `member@demo.invalid` and passcode `demo123`. The same session can open Notifications and Preferences. The demo uses mock account data and has no connection to a personal exchange account.

開啟錢包或活動頁，以公開虛構帳號登入。同一工作階段可查看通知與偏好設定。

<details>
<summary>More fixed-mode screenshots · 更多固定行情畫面</summary>

![Desktop watchlist with fixed Spot market quotes](docs/screenshots/market-home-desktop.png)

<img src="docs/screenshots/market-detail-mobile.png" width="390" alt="Mobile market detail showing one-minute candles in fixed mode" />

</details>

## Operations Platform

| Application                                                       | Role · 角色                                       | Explore · 入口                                                                          |
| ----------------------------------------------------------------- | ------------------------------------------------- | --------------------------------------------------------------------------------------- |
| [Client](https://github.com/rainandcat/react-operations-client)   | Market dashboard and member portal · 行情與會員站 | [Fixed data](https://react-operations-client.vercel.app/?mode=demo)                     |
| [Manager](https://github.com/rainandcat/react-operations-manager) | Customer operations and reviews · 客戶查詢與審核  | [Demo login](https://react-operations-manager.vercel.app/login)                         |
| [Backend](https://github.com/rainandcat/operations-backend)       | Review API and Worker · 審核 API 與背景服務       | [API reference](https://github.com/rainandcat/operations-backend/blob/main/docs/api.md) |

| Mode · 模式             | Data source · 資料來源                                                                                                                                            |
| ----------------------- | ----------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Live market · 即時行情  | Client home reads public Binance REST and WebSocket feeds. Availability depends on connectivity. · 瀏覽器直連公開行情，受網路可用性影響。                         |
| Fixed market · 固定行情 | Client `/?mode=demo` uses bundled fixtures. · 明確選用內建資料。                                                                                                  |
| Standalone · 公開展示   | Each React demo uses its own fictional accounts and records. · 兩站各自模擬帳戶與業務資料。                                                                       |
| Integrated · 本機整合   | Run both React apps from `main` with `VITE_OPERATIONS_API=true`, local ASP.NET Core, SQL Server and the Worker. · 兩站透過本機 API 共用資料，行情模式可獨立切換。 |

[Client integration branch](https://github.com/rainandcat/react-operations-client/tree/integration/operations-http) · [Manager integration branch](https://github.com/rainandcat/react-operations-manager/tree/integration/operations-http) · [Backend HTTPS, proxy and walkthrough](https://github.com/rainandcat/operations-backend#%E9%80%A3%E6%8E%A5%E5%85%A9%E5%80%8B-react-%E7%B6%B2%E7%AB%99)

```mermaid
flowchart LR
    C["Client · Member"] -->|Public REST / WebSocket in live mode| B["Binance"]
    subgraph Local["Local integration"]
        API["ASP.NET Core API"] -->|Decision + notification + Outbox event| DB[("SQL Server")]
        W["Worker"] -->|Claim events and update pending count| DB
    end
    C -->|Member APIs| API
    M["Manager · Reviewer"] -->|Staff APIs| API
```

Local integration only. The API commits the member notification with the decision. The Worker updates the dashboard's pending review count later.

上圖為本機整合。API 在決策交易中寫入會員通知，Worker 稍後更新儀表板的待審數。

## Engineering decisions · 工程設計

```mermaid
sequenceDiagram
    participant UI as Market page
    participant API as REST
    participant WS as WebSocket
    participant M as Market feed
    UI->>API: Validate Spot instruments
    API-->>UI: Active instruments
    UI->>WS: Open stream for active symbol
    UI->>API: Load snapshot for active symbol
    WS-->>M: Buffer candle and ticker events during load
    API-->>M: Snapshot for active connection attempt
    M-->>UI: Publish snapshot with buffered updates
    WS-->>M: Apply subsequent updates
    M-->>UI: Publish current series
```

| Problem · 問題                                      | Decision and trade-off · 做法與取捨                                                                                                                                                                                          | Evidence · 驗證入口                                                                                                                                                   |
| --------------------------------------------------- | ---------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------------- | --------------------------------------------------------------------------------------------------------------------------------------------------------------------- |
| Late responses after switching pairs · 舊交易對晚回 | Tear down the old feed, abort its requests and ignore callbacks from superseded connection generations. A new pair synchronizes its own snapshot.                                                                            | [Feed lifecycle](src/features/markets/marketFeed.ts) · [Late-response test](src/features/markets/marketFeed.test.ts#L213) · [Pair switching](e2e/markets.spec.ts#L79) |
| Duplicate and out-of-order candles · K 線重複或亂序 | Merge by candle open time, prefer newer events and keep closed candles closed. Load 300 candles, retain 500 and resynchronize on buffer overflow at 1,000 events. Bounded history keeps the chart focused on recent candles. | [Merge logic](src/features/markets/parsers.ts#L165) · [Buffered event test](src/features/markets/marketFeed.test.ts#L190)                                             |
| Arabic chart readability · 多語系走勢圖             | Switch the layout to RTL while keeping prices, symbols and chart times LTR. Locale bundles load on demand, and the chart stays mounted during a switch.                                                                      | [Language-switch journey](e2e/i18n.spec.ts#L4)                                                                                                                        |

<details>
<summary>Market data and UI details · 行情與介面細節</summary>

- Feature directories own UI, hooks, services, types and tests. No runtime imports from Manager.
- Query owns metadata and REST snapshots. One market API instance coordinates rate-limit cooldown; Query does not multiply retries. Requests cancel with their page/connection attempt.
- Each mounted market page owns one socket per visible tab. Background/offline closes it; foreground, reconnect and candle gaps resynchronize history before live.
- Events buffer while REST loads, with generation checks for late results. Candles merge by open time/event time and never reopen after closure. Limits: 300 initial candles, 500 retained, 1,000 buffered events.
- Ticker and candle streams must be fresh before live. A 15s stale threshold and bounded jittered reconnect protect recovery. Quiet trade streams do not imply a failed connection. WS failure retains a labelled stale snapshot. 429/418 honor Retry-After, including manual retry.
- Detail shares its socket with `@trade`: retain 50 executions, deduplicate IDs, order by execution time, and batch live publications every 250ms. Quantity is in the base asset; Buy/Sell is the taker side. Reconnection resets the list without backfilling disconnected periods.
- Live and fixture data stay separate. Invalid payloads fail rather than becoming zero prices. Metadata excludes non-Spot/inactive instruments.
- Charts support pan/zoom, Follow latest, themes and ResizeObserver cleanup. Lightweight Charts 5.2.1 uses Apache-2.0; creator/NOTICE attribution and TradingView link are displayed.
- URL owns mode/search and account filters. Query data is not mirrored into Zustand.

See [Market design](docs/MARKET_DESIGN.md) and [Product spec](docs/PRODUCT_SPEC.md). Selected legacy information hierarchy and interactions were reimplemented in React using the Client palette; no Vue source, styles, assets, private endpoints or account data were copied.

</details>

## Language and display preferences

English is the default. The header and Preferences offer English, Traditional Chinese (`zh-TW`), Simplified Chinese (`zh-CN`) and Arabic (`ar`). Language is saved locally; browser language does not override it. New users start in dark mode; existing light-mode preferences are preserved, and display reset returns to dark mode.

Arabic uses RTL layout while chart time, prices, symbols and account identifiers retain LTR order. Switching language preserves the URL, session and mounted chart. Market recovery messages and fictional account content are translated alongside navigation, forms and accessible labels.

`src/i18n/messages/` contains source dictionaries and documented English fallback exceptions. `scripts/build-locales.mjs` validates keys and interpolation, then generates complete dictionaries under `src/i18n/locales/`. Only the selected language chunk loads at runtime; English fallback is merged during build. A failed switch keeps the current language and preference. `npm run test:i18n` validates and regenerates the bundles.

## Run locally

Use Node.js 22.14 or newer in the Node 22 line.

```bash
npm ci
npm run dev
```

Open `/?mode=demo` or select **Fixed demonstration** in Market data. Live mode needs browser access to `data-api.binance.vision` and `data-stream.binance.vision`. The demo session uses session storage and display preferences use local storage. Canceling sign-in clears the requested protected destination. See the [product spec](docs/PRODUCT_SPEC.md) for routes and account behavior.

### Local API mode · 本機 HTTP 整合

Both React apps now support the HTTP adapter on `main`. After `npm ci`, start the Operations API, SQL Server and Worker. Set `VITE_OPERATIONS_API=true` for both apps, configure a trusted localhost PFX via `OPERATIONS_DEV_TLS_PFX` and `OPERATIONS_DEV_TLS_PASSWORD`, then run `npm run dev` in each app. Vite proxies `/api` to `http://127.0.0.1:5080` by default. See the [backend HTTPS and proxy setup](https://github.com/rainandcat/operations-backend#%E9%80%A3%E6%8E%A5%E5%85%A9%E5%80%8B-react-%E7%B6%B2%E7%AB%99) for the certificate and proxy details.

Use the backend seed accounts in HTTP mode. A committed review decision persists across reloads and creates a notification for the affected member. Leave the flag unset for the standalone mock demo.

兩站的 `main` 都支援本機 HTTP 模式。請使用後端種子帳號。審核決策重新整理後仍保留，受影響的會員會收到通知。

## Verification

```bash
npm run typecheck
npm run lint
npm run format:check -- --end-of-line auto
npm run test
npm run build
npx playwright install chromium
npm run test:e2e
```

Historical local verification documented on 2026-10-12: 64 Vitest tests and 24 Chromium E2E cases. The local rerun on 2026-12-15 at `bc4e4ee` also passed all 64 Vitest tests and 24 Chromium E2E cases (12 journeys × desktop/mobile viewports). E2E uses fixed intercepted REST/WS payloads, independent of Binance availability. Cases cover markets, candles, trades, recovery, account flows, saved light/dark preferences, on-demand language loading, translated account content, language-load failure and Arabic RTL switching without chart recreation. Mobile means a viewport, not a physical device or Safari.

Optional real-network smoke check, separate from CI:

```bash
npm run test:market-smoke
```

It builds and opens production preview on port 4175, connects to public data and saves a dated JSON report and screenshot. The [JSON report](docs/market-smoke.json) (2026-10-10 UTC, 2026-10-11 in Taipei) and [live screenshot](docs/screenshots/market-live-smoke.png) record a local BTCUSDT session that reached live, received trade events and reported no page errors. Metadata, ticker and candle requests returned HTTP 200. This confirms that local environment at that time; deployment connectivity is not claimed.

## Limits

The standalone app supports read-only public markets and mock accounts. No exchange keys, orders, order book, token refresh or official affiliation. Mock wallet data is unrelated to public prices. Notifications remain read-only. Remote CI results, production market connectivity, performance benchmarks, physical-device and Safari verification remain unconfirmed here. No leftward historical pagination; charts show bounded recent history. Visible tabs each own their connection without cross-tab leadership. Static hosting must rewrite app routes to `index.html`.

Removed routes `/overview` and `/sign-in` return 404. To refresh the fixed-mode gallery after UI changes, run `npm run screenshots:markets`.
