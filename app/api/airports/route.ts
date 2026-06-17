import { NextRequest, NextResponse } from "next/server";
import { AIRPORTS, searchAirports } from "@/lib/airports";

export async function GET(req: NextRequest) {
  const q = req.nextUrl.searchParams.get("q");
  const airports = q ? searchAirports(q) : AIRPORTS;
  return NextResponse.json(airports);
}
