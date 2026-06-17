/**
 * Frontier Airlines GoWild flight search API client.
 *
 * Uses the mobile API at mtier.flyfrontier.com.
 * Flow:
 *   1. POST /registrationssv/RetrieveAnonymousToken (empty body) → bearer token
 *   2. POST /flightavailabilityssv/FlightAvailabilitySimpleSearch → flight data
 *
 * GoWild fares have a base fare of $0.01; the response includes goWildFare,
 * discountDenFare, and standardFare fields per flight.
 */

const BASE_URL = "https://mtier.flyfrontier.com";
const OCP_KEY = process.env.FRONTIER_OCP_KEY ?? "";
const USER_AGENT = process.env.FRONTIER_USER_AGENT ?? "NCPAndroid/3.3.0";
const GOWILD_BASE_FARE = 0.01;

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
  stops: number;
  segments: FlightSegment[];
  goWildFare: number | null;
  discountDenFare: number | null;
  standardFare: number | null;
  taxesAndFees: number | null;
  totalGoWild: number | null;
  isGoWild: boolean;
}

interface RawFlight {
  flightDesignator?: string;
  designator?: string;
  identifier?: string;
  std?: string;
  sta?: string;
  schedDepartureLocalDatetime?: string;
  schedArrivalLocalDatetime?: string;
  departureTime?: string;
  arrivalTime?: string;
  duration?: number;
  durationMinutes?: number;
  stops?: number;
  numberOfStops?: number;
  segments?: RawSegment[];
  legs?: RawSegment[];
  fares?: RawFare[];
  fareTypes?: RawFare[];
  goWildFare?: number;
  discountDenFare?: number;
  standardFare?: number;
  taxesAndFees?: number;
  fees?: number;
}

interface RawSegment {
  flightNumber?: string;
  identifier?: string;
  origin?: string;
  departure?: string;
  destination?: string;
  arrival?: string;
  departureTime?: string;
  std?: string;
  arrivalTime?: string;
  sta?: string;
  carrier?: string;
  airline?: string;
}

interface RawFare {
  fareType?: string;
  name?: string;
  amount?: number;
  price?: number;
  basePrice?: number;
  taxesAndFees?: number;
}

interface AnonymousTokenResponse {
  token?: string;
  access_token?: string;
  authToken?: string;
}

interface SearchResponse {
  dateGroups?: RawDateGroup[];
  flightGroups?: RawDateGroup[];
  data?: RawDateGroup[];
}

interface RawDateGroup {
  date?: string;
  flights?: RawFlight[];
  flightOptions?: RawFlight[];
}

let cachedToken: string | null = null;
let tokenExpiry = 0;

async function getAnonymousToken(): Promise<string> {
  if (cachedToken && Date.now() < tokenExpiry) return cachedToken;

  const res = await fetch(`${BASE_URL}/registrationssv/RetrieveAnonymousToken`, {
    method: "POST",
    headers: {
      "ocp-apim-subscription-key": OCP_KEY,
      "user-agent": USER_AGENT,
      "accept-encoding": "gzip",
      "content-type": "application/json",
    },
    body: null,
  });

  if (!res.ok) {
    throw new Error(`Failed to get anonymous token: ${res.status}`);
  }

  const data: AnonymousTokenResponse = await res.json();
  const token = data.token ?? data.access_token ?? data.authToken ?? "";
  if (!token) throw new Error("Empty token in auth response");

  cachedToken = token;
  tokenExpiry = Date.now() + 25 * 60 * 1000; // 25 minutes
  return token;
}

function parseDuration(raw: RawFlight): number {
  if (raw.durationMinutes) return raw.durationMinutes;
  if (raw.duration) return raw.duration;
  const dep = raw.std ?? raw.schedDepartureLocalDatetime ?? raw.departureTime ?? "";
  const arr = raw.sta ?? raw.schedArrivalLocalDatetime ?? raw.arrivalTime ?? "";
  if (dep && arr) {
    const diff = new Date(arr).getTime() - new Date(dep).getTime();
    return Math.round(diff / 60000);
  }
  return 0;
}

function parseSegments(raw: RawFlight, origin: string, destination: string): FlightSegment[] {
  const items = raw.segments ?? raw.legs ?? [];
  if (items.length > 0) {
    return items.map((s) => ({
      flightNumber: s.flightNumber ?? s.identifier ?? "",
      origin: s.origin ?? s.departure ?? "",
      destination: s.destination ?? s.arrival ?? "",
      departureTime: s.departureTime ?? s.std ?? "",
      arrivalTime: s.arrivalTime ?? s.sta ?? "",
      carrier: s.carrier ?? s.airline ?? "F9",
    }));
  }
  return [
    {
      flightNumber: raw.flightDesignator ?? raw.designator ?? raw.identifier ?? "",
      origin,
      destination,
      departureTime: raw.std ?? raw.schedDepartureLocalDatetime ?? raw.departureTime ?? "",
      arrivalTime: raw.sta ?? raw.schedArrivalLocalDatetime ?? raw.arrivalTime ?? "",
      carrier: "F9",
    },
  ];
}

function parseFlight(raw: RawFlight, origin: string, destination: string, date: string): GoWildFlight {
  const depTime = raw.std ?? raw.schedDepartureLocalDatetime ?? raw.departureTime ?? "";
  const arrTime = raw.sta ?? raw.schedArrivalLocalDatetime ?? raw.arrivalTime ?? "";
  const flightNum = raw.flightDesignator ?? raw.designator ?? raw.identifier ?? "";

  // Resolve fares from either top-level fields or nested fares array
  let goWildFare: number | null = raw.goWildFare ?? null;
  let discountDenFare: number | null = raw.discountDenFare ?? null;
  let standardFare: number | null = raw.standardFare ?? null;
  let taxesAndFees: number | null = raw.taxesAndFees ?? raw.fees ?? null;

  if (!goWildFare && raw.fares) {
    for (const f of raw.fares) {
      const name = (f.fareType ?? f.name ?? "").toLowerCase();
      const amt = f.amount ?? f.price ?? f.basePrice ?? 0;
      if (name.includes("gowild") || name.includes("go wild") || name.includes("wild")) {
        goWildFare = amt;
        if (f.taxesAndFees) taxesAndFees = f.taxesAndFees;
      } else if (name.includes("discount") || name.includes("den")) {
        discountDenFare = amt;
      } else if (name.includes("standard")) {
        standardFare = amt;
      }
    }
  }

  const isGoWild = goWildFare !== null && goWildFare <= GOWILD_BASE_FARE + 0.001;
  const totalGoWild = isGoWild && taxesAndFees != null ? taxesAndFees : null;

  return {
    flightKey: `${origin}-${destination}-${date}-${flightNum}`,
    origin,
    destination,
    departureDate: date,
    departureTime: depTime,
    arrivalTime: arrTime,
    durationMinutes: parseDuration(raw),
    stops: raw.stops ?? raw.numberOfStops ?? Math.max(0, (raw.segments ?? raw.legs ?? []).length - 1),
    segments: parseSegments(raw, origin, destination),
    goWildFare,
    discountDenFare,
    standardFare,
    taxesAndFees,
    totalGoWild,
    isGoWild,
  };
}

export async function searchFlights(
  origin: string,
  destination: string,
  beginDate: string,
  endDate?: string,
  adults = 1
): Promise<GoWildFlight[]> {
  const token = await getAnonymousToken();

  const payload = {
    roleCode: "MOBA",
    origin,
    destination,
    beginDate,
    endDate: endDate ?? beginDate,
    adultCount: adults,
    childCount: 0,
    infantCount: 0,
    currencyCode: "USD",
    tripType: "OneWay",
  };

  const res = await fetch(`${BASE_URL}/flightavailabilityssv/FlightAvailabilitySimpleSearch`, {
    method: "POST",
    headers: {
      "ocp-apim-subscription-key": OCP_KEY,
      "user-agent": USER_AGENT,
      "accept-encoding": "gzip",
      "content-type": "application/json",
      frontiertoken: token,
    },
    body: JSON.stringify(payload),
  });

  if (!res.ok) {
    const body = await res.text().catch(() => "");
    throw new Error(`Flight search failed: ${res.status} ${body.slice(0, 200)}`);
  }

  const data: SearchResponse = await res.json();
  const groups = data.dateGroups ?? data.flightGroups ?? data.data ?? [];
  const flights: GoWildFlight[] = [];

  for (const group of groups) {
    const date = group.date ?? beginDate;
    const rawFlights = group.flights ?? group.flightOptions ?? [];
    for (const raw of rawFlights) {
      flights.push(parseFlight(raw, origin, destination, date));
    }
  }

  return flights;
}

export async function searchGoWildOnly(
  origin: string,
  destination: string,
  beginDate: string,
  endDate?: string,
  adults = 1
): Promise<GoWildFlight[]> {
  const all = await searchFlights(origin, destination, beginDate, endDate, adults);
  return all.filter((f) => f.isGoWild);
}
