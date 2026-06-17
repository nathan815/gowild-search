import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET() {
  try {
    const items = db.getWatchlist();
    return NextResponse.json(items);
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}

export async function POST(req: NextRequest) {
  try {
    const body = await req.json();
    const { origin, destination, label, notify_email, max_price } = body;
    if (!origin) return NextResponse.json({ error: "origin is required" }, { status: 400 });

    const item = db.addWatchlistItem({ origin, destination, label, notify_email, max_price });
    return NextResponse.json(item, { status: 201 });
  } catch (err) {
    return NextResponse.json({ error: String(err) }, { status: 500 });
  }
}
