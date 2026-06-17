import { NextRequest, NextResponse } from "next/server";
import { searchFlights } from "@/lib/frontier-api";

export async function GET(req: NextRequest) {
  const { searchParams } = req.nextUrl;
  const origin = searchParams.get("origin");
  const destination = searchParams.get("destination");
  const beginDate = searchParams.get("beginDate");
  const endDate = searchParams.get("endDate") ?? undefined;
  const adults = parseInt(searchParams.get("adults") ?? "1", 10);
  const goWildOnly = searchParams.get("goWildOnly") !== "false";

  if (!origin || !beginDate) {
    return NextResponse.json({ error: "origin and beginDate are required" }, { status: 400 });
  }

  try {
    const flights = await searchFlights(origin, destination ?? "ANY", beginDate, endDate, adults);
    const results = goWildOnly ? flights.filter((f) => f.isGoWild) : flights;
    return NextResponse.json({ flights: results, total: results.length });
  } catch (err) {
    const message = err instanceof Error ? err.message : String(err);
    console.error("Search error:", message);
    return NextResponse.json({ error: message }, { status: 502 });
  }
}
