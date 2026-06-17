import { NextRequest, NextResponse } from "next/server";
import { db } from "@/lib/db";

export async function GET(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const item = db.getWatchlistItem(Number(id));
  if (!item) return NextResponse.json({ error: "Not found" }, { status: 404 });
  const flights = db.getFoundFlights(Number(id));
  return NextResponse.json({ ...item, flights });
}

export async function PATCH(req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  const body = await req.json();
  db.updateWatchlistItem(Number(id), body);
  return NextResponse.json({ ok: true });
}

export async function DELETE(_req: NextRequest, { params }: { params: Promise<{ id: string }> }) {
  const { id } = await params;
  db.deleteWatchlistItem(Number(id));
  return NextResponse.json({ ok: true });
}
