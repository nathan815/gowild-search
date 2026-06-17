# GoWild Search — Design

## Overview

A Next.js web app that searches Frontier Airlines GoWild pass flights in real time, tracks saved routes on a watchlist, and sends email alerts when qualifying flights appear.

## Tech Stack

| Concern | Choice |
|---|---|
| Framework | Next.js 16 (App Router) |
| Styling | Tailwind CSS |
| Scraping | Playwright (headless Chromium) |
| Database | SQLite via better-sqlite3 |
| Email | nodemailer (any SMTP) |
| Runtime | Node.js |

## How Flight Data is Fetched

Frontier's booking page (`booking.flyfrontier.com/Flight/InternalSelect`) embeds all flight data in the page as `window.FlightData` — an HTML-entity-encoded JSON string assigned in a `<script>` tag.

Playwright loads the page with a real Chrome user-agent, which satisfies Frontier's PerimeterX bot detection (PerimeterX requires live JS execution and browser fingerprinting; raw HTTP requests are rejected). Once the page is loaded, `page.evaluate()` extracts `window.FlightData`.

**Parsing quirk:** The embedded JSON contains an `otpData` field whose value is a JSON array serialized as a string. When `&quot;` entities are decoded to `"`, the inner JSON quotes break the outer JSON parse. The fix is to strip `otpData` from the entity-encoded string before decoding, since we don't use it.

```
booking.flyfrontier.com/Flight/InternalSelect
  → Playwright loads page (satisfies PerimeterX)
  → page.evaluate() extracts window.FlightData (entity-encoded JSON string)
  → strip &quot;otpData&quot;:... to avoid nested-JSON parse failure
  → decode HTML entities (&quot; → ", &amp; → &, etc.)
  → JSON.parse → journeys[].flights[]
  → filter/map to GoWildFlight[]
```

The shared browser context (`_browser`, `_context` in `lib/frontier-api.ts`) is reused across requests to avoid the Playwright startup overhead on every search.

## GoWild Fare Detection

A flight has GoWild availability when all three are true:

```
isGoWildFareEnabled === true
goWildFare > 0          // -1.0 means no GoWild seats on this flight
goWildFareKey !== ""    // empty key = not bookable
```

`goWildFare` is the all-in price (taxes + fees). GoWild fares are available days or weeks in advance at higher prices, and drop toward ~$0.01 around midnight the night before departure as remaining inventory opens up.

## Data Model

SQLite database at `data/gowild.db`.

```
watchlist
  id, origin, destination, label
  active (0/1), notify_email, max_price
  created_at, last_scanned_at, last_alerted_at

found_flights
  id, watchlist_id → watchlist(id)
  flight_key (unique per itinerary: "ORG-DST-YYYY-MM-DD-F9NNN+F9MMM")
  origin, destination, departure_date, departure_time, arrival_time
  stops, go_wild_fare, taxes_and_fees, total_go_wild
  first_seen_at, last_seen_at, alerted (0/1)

scan_log
  id, watchlist_id, scanned_at, new_flights, error
```

## API Routes

| Route | Method | Description |
|---|---|---|
| `/api/airports` | GET | Airport list; `?q=` for fuzzy search |
| `/api/search` | GET | Search flights: `origin`, `destination`, `beginDate`, `endDate`, `goWildOnly` |
| `/api/watchlist` | GET, POST | List/create watchlist items |
| `/api/watchlist/[id]` | GET, PATCH, DELETE | Get (with flights), update, delete |
| `/api/cron` | POST (GET in dev) | Trigger watchlist scan; protected by `x-cron-secret` header |

## Watchlist Scanning

The `/api/cron` endpoint scans all active watchlist items. For each item it searches the next `SCAN_DAYS_AHEAD` days (currently 2), finds GoWild flights that match the optional `max_price` filter, upserts them into `found_flights`, and sends an email alert for any newly discovered flights.

Trigger this from an external scheduler:

```cron
# Every 30 min
*/30 * * * * curl -s -X POST http://your-host/api/cron -H "x-cron-secret: $SECRET"

# Extra hits around midnight when next-day GoWild opens
0,2,5,10 0 * * * curl -s -X POST http://your-host/api/cron -H "x-cron-secret: $SECRET"
```

## Environment Variables

See `.env.local.example`. Key vars:

| Var | Purpose |
|---|---|
| `FRONTIER_OCP_KEY` | Frontier mobile API key (not currently used by scraper; reserved) |
| `SMTP_URL` | nodemailer connection URL, e.g. `smtp://user:pass@smtp.gmail.com:587` |
| `SMTP_FROM` | From address for alert emails |
| `CRON_SECRET` | Shared secret for the `/api/cron` endpoint |

## Future: XHR Interception

An alternative to HTML scraping is to intercept the XHR calls the booking page makes internally. With Playwright's `context.on("response", ...)` we could capture the raw JSON API response before it gets embedded in the HTML, avoiding the entity-encoding/otpData issue entirely and likely making the approach faster. The current scraping approach works and is the simplest path; XHR interception would be a clean upgrade.
