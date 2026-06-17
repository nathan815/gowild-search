/**
 * Frontier Airlines GoWild flight search.
 *
 * Approach: load booking.flyfrontier.com/Flight/InternalSelect with Playwright,
 * extract the window.FlightData JSON embedded in the page (HTML-entity encoded),
 * parse flights and filter for GoWild-eligible fares.
 *
 * GoWild seats are identified by:
 *   flight.isGoWildFareEnabled === true  AND  flight.goWildFare > 0
 *
 * GoWild seats typically open around midnight the night before departure.
 */

import { chromium, type Browser, type BrowserContext } from "playwright";

// Shared browser / context for performance (one per process lifetime)
let _browser: Browser | null = null;
let _context: BrowserContext | null = null;

async function getContext(): Promise<BrowserContext> {
  if (_context) return _context;
  _browser = await chromium.launch({
    headless: true,
    args: ["--no-sandbox", "--disable-setuid-sandbox"],
  });
  _context = await _browser.newContext({
    ignoreHTTPSErrors: true,
    userAgent:
      "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
    locale: "en-US",
    viewport: { width: 1280, height: 800 },
  });
  return _context;
}

function decodeHtmlEntities(str: string): string {
  // Strip otpData before decoding — it's a nested JSON string with unescaped inner quotes
  // that produce invalid JSON once &quot; → " decoding happens. We don't use this field.
  const stripped = str.replace(/&quot;otpData&quot;:&quot;[\s\S]*?}]&quot;/g, "&quot;otpData&quot;:null");
  return stripped
    .replace(/&quot;/g, '"')
    .replace(/&amp;/g, "&")
    .replace(/&lt;/g, "<")
    .replace(/&gt;/g, ">")
    .replace(/&#39;/g, "'")
    .replace(/&apos;/g, "'");
}

export interface FlightSegment {
  flightNumber: string;
  origin: string;
  destination: string;
  departureTime: string;
  arrivalTime: string;
  carrier: string;
}

export interface GoWildFlight {
  flightKey: string;
  origin: string;
  destination: string;
  departureDate: string;
  departureTime: string;
  arrivalTime: string;
  durationMinutes: number;
  durationFormatted: string;
  stops: number;
  segments: FlightSegment[];
  goWildFare: number | null;
  discountDenFare: number | null;
  standardFare: number | null;
  taxesAndFees: number | null;
  totalGoWild: number | null;
  isGoWild: boolean;
  goWildSeatsRemaining: string | null;
  standardSeatsRemaining: string | null;
}

interface RawLeg {
  departureStation: string;
  arrivalStation: string;
  departureDate: string;
  arrivalDate: string;
  flightNumber: number | string;
  carrierCode: string;
  flightTime?: string;
}

interface RawFlight {
  legs: RawLeg[];
  duration?: string;
  durationFormatted?: string;
  stopCount?: number;
  stops?: number | null;
  standardFare?: number;
  discountDenFare?: number;
  goWildFare?: number;
  milesFare?: number;
  isGoWildFareEnabled?: boolean;
  goWildFareKey?: string;
  goWildFareSeatsRemaining?: string | null;
  standardFareSeatsRemaining?: string | null;
  discountDenFareSeatsRemaining?: string | null;
}

interface RawJourney {
  isReturnTrip: boolean;
  ribbon: unknown;
  flights: RawFlight[];
}

interface RawFlightData {
  calendarLink?: string;
  journeys?: RawJourney[];
}

function parseDurationMinutes(duration: string | undefined): number {
  if (!duration) return 0;
  const m = duration.match(/(\d+)\s*hrs?\s*(\d+)\s*min/i) ?? duration.match(/(\d+):(\d+)/);
  if (m) return parseInt(m[1]) * 60 + parseInt(m[2]);
  return 0;
}

function parseFlight(raw: RawFlight, date: string): GoWildFlight {
  const firstLeg = raw.legs?.[0];
  const lastLeg = raw.legs?.[raw.legs.length - 1] ?? firstLeg;

  const origin = firstLeg?.departureStation ?? "";
  const destination = lastLeg?.arrivalStation ?? "";
  const depTime = firstLeg?.departureDate ?? "";
  const arrTime = lastLeg?.arrivalDate ?? "";
  const flightNum = String(firstLeg?.flightNumber ?? "");
  const allFlightNums = (raw.legs ?? []).map((l) => l.flightNumber).join("+");

  const segments: FlightSegment[] = (raw.legs ?? []).map((leg) => ({
    flightNumber: `F9${leg.flightNumber}`,
    origin: leg.departureStation,
    destination: leg.arrivalStation,
    departureTime: leg.departureDate,
    arrivalTime: leg.arrivalDate,
    carrier: leg.carrierCode ?? "F9",
  }));

  const isGoWild =
    raw.isGoWildFareEnabled === true &&
    raw.goWildFare != null &&
    raw.goWildFare > 0 &&
    (raw.goWildFareKey ?? "") !== "";

  const goWildFare = isGoWild ? raw.goWildFare! : null;

  // GoWild total = taxes + fees only (base fare is $0.01)
  // The page doesn't expose taxes directly, but goWildFare IS the total (base + taxes)
  // since the Frontier site shows it as a single number
  const totalGoWild = isGoWild ? goWildFare : null;

  return {
    flightKey: `${origin}-${destination}-${date}-${allFlightNums}`,
    origin,
    destination,
    departureDate: date,
    departureTime: depTime,
    arrivalTime: arrTime,
    durationMinutes: parseDurationMinutes(raw.duration ?? raw.durationFormatted),
    durationFormatted: raw.durationFormatted ?? raw.duration ?? "",
    stops: raw.stopCount ?? (typeof raw.stops === "number" ? raw.stops : 0),
    segments,
    goWildFare,
    discountDenFare: raw.discountDenFare ?? null,
    standardFare: raw.standardFare ?? null,
    taxesAndFees: null,
    totalGoWild,
    isGoWild,
    goWildSeatsRemaining: raw.goWildFareSeatsRemaining ?? null,
    standardSeatsRemaining:
      raw.standardFareSeatsRemaining ?? raw.discountDenFareSeatsRemaining ?? null,
  };
}

export async function searchFlights(
  origin: string,
  destination: string,
  date: string,
  _endDate?: string,
  adults = 1
): Promise<GoWildFlight[]> {
  const url = `https://booking.flyfrontier.com/Flight/InternalSelect?o1=${origin}&d1=${destination}&dd1=${date}&ADT=${adults}&CHD=0&INF=0&mon=true&promo=&wp=false`;

  const context = await getContext();
  const page = await context.newPage();

  try {
    await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });

    // Extract window.FlightData — it's an HTML-entity-encoded JSON string
    const raw = await page.evaluate(() => {
      return (window as unknown as { FlightData?: string }).FlightData ?? null;
    });

    if (!raw) {
      throw new Error("FlightData not found on page — Frontier may have changed its page structure");
    }

    const decoded = typeof raw === "string" ? decodeHtmlEntities(raw) : null;
    if (!decoded) {
      throw new Error("FlightData was not a string");
    }

    const data: RawFlightData = JSON.parse(decoded);
    const flights: GoWildFlight[] = [];

    for (const journey of data.journeys ?? []) {
      if (journey.isReturnTrip) continue;
      for (const rawFlight of journey.flights ?? []) {
        flights.push(parseFlight(rawFlight, date));
      }
    }

    return flights;
  } finally {
    await page.close();
  }
}

export async function searchGoWildOnly(
  origin: string,
  destination: string,
  date: string,
  endDate?: string,
  adults = 1
): Promise<GoWildFlight[]> {
  const all = await searchFlights(origin, destination, date, endDate, adults);
  return all.filter((f) => f.isGoWild);
}
