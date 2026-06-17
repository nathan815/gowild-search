/**
 * Cron / scan endpoint. Call this route to trigger a watchlist scan.
 * For scheduled execution, set up an external cron (crontab, Vercel Cron,
 * GitHub Actions, etc.) to POST /api/cron with the secret key.
 *
 * Suggested schedule:  every 30 min, plus extra hits around midnight (00:00–00:10)
 * when GoWild next-day seats open.
 *
 * Example crontab:
 *   * /30 * * * * curl -s -X POST http://localhost:3000/api/cron -H "x-cron-secret: $SECRET"
 *   0,2,5,10 0 * * * curl -s -X POST http://localhost:3000/api/cron -H "x-cron-secret: $SECRET"
 */

import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";
import { searchFlights } from "@/lib/frontier-api";
import { sendEmailAlert } from "@/lib/notify";
import { format, addDays } from "date-fns";

const CRON_SECRET = process.env.CRON_SECRET ?? "";
const SCAN_DAYS_AHEAD = 2; // GoWild typically opens next-day; scan today + tomorrow

export async function POST(req: NextRequest) {
  // Protect with a shared secret if configured
  if (CRON_SECRET) {
    const provided =
      req.headers.get("x-cron-secret") ??
      req.nextUrl.searchParams.get("secret");
    if (provided !== CRON_SECRET) {
      return NextResponse.json({ error: "Unauthorized" }, { status: 401 });
    }
  }

  const watchlist = db.getWatchlist().filter((w) => w.active);
  const summary: Array<{ watchlistId: number; origin: string; newFlights: number; error?: string }> = [];

  for (const item of watchlist) {
    let newFlights = 0;
    const alertFlights = [];

    try {
      const today = new Date();
      const searchDates: string[] = [];
      for (let i = 0; i < SCAN_DAYS_AHEAD; i++) {
        searchDates.push(format(addDays(today, i), "yyyy-MM-dd"));
      }

      for (const date of searchDates) {
        const flights = await searchFlights(
          item.origin,
          item.destination ?? "ANY",
          date,
          date,
          1
        );
        const goWildFlights = flights.filter((f) => f.isGoWild);

        for (const flight of goWildFlights) {
          if (item.max_price != null && flight.totalGoWild != null && flight.totalGoWild > item.max_price) {
            continue;
          }
          const { isNew } = db.upsertFoundFlight(item.id, {
            flight_key: flight.flightKey,
            origin: flight.origin,
            destination: flight.destination,
            departure_date: flight.departureDate,
            departure_time: flight.departureTime,
            arrival_time: flight.arrivalTime,
            stops: flight.stops,
            go_wild_fare: flight.goWildFare,
            taxes_and_fees: flight.taxesAndFees,
            total_go_wild: flight.totalGoWild,
          });
          if (isNew) {
            newFlights++;
            alertFlights.push(flight);
          }
        }
      }

      db.markScanned(item.id, newFlights);

      if (alertFlights.length > 0 && item.notify_email) {
        await sendEmailAlert(item.notify_email, alertFlights, item.origin, item.destination ?? undefined);
        for (const f of alertFlights) {
          db.markAlerted(item.id, f.flightKey);
        }
      }
    } catch (err) {
      const msg = err instanceof Error ? err.message : String(err);
      db.markScanned(item.id, 0, msg);
      summary.push({ watchlistId: item.id, origin: item.origin, newFlights: 0, error: msg });
      continue;
    }

    summary.push({ watchlistId: item.id, origin: item.origin, newFlights });
  }

  return NextResponse.json({ scanned: watchlist.length, summary });
}

// Allow GET for easy manual trigger from browser during dev
export async function GET(req: NextRequest) {
  return POST(req);
}
