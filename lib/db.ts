import Database from "better-sqlite3";
import path from "path";
import fs from "fs";

const DATA_DIR = path.join(process.cwd(), "data");
if (!fs.existsSync(DATA_DIR)) fs.mkdirSync(DATA_DIR, { recursive: true });

const DB_PATH = path.join(DATA_DIR, "gowild.db");

let _db: Database.Database | null = null;

function getDb(): Database.Database {
  if (_db) return _db;
  _db = new Database(DB_PATH);
  _db.pragma("journal_mode = WAL");
  _db.pragma("foreign_keys = ON");
  initSchema(_db);
  return _db;
}

function initSchema(db: Database.Database) {
  db.exec(`
    CREATE TABLE IF NOT EXISTS watchlist (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      origin TEXT NOT NULL,
      destination TEXT,
      label TEXT,
      active INTEGER NOT NULL DEFAULT 1,
      notify_email TEXT,
      max_price REAL,
      created_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_scanned_at TEXT,
      last_alerted_at TEXT
    );

    CREATE TABLE IF NOT EXISTS found_flights (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      watchlist_id INTEGER REFERENCES watchlist(id) ON DELETE CASCADE,
      flight_key TEXT NOT NULL,
      origin TEXT NOT NULL,
      destination TEXT NOT NULL,
      departure_date TEXT NOT NULL,
      departure_time TEXT,
      arrival_time TEXT,
      stops INTEGER DEFAULT 0,
      go_wild_fare REAL,
      taxes_and_fees REAL,
      total_go_wild REAL,
      first_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      last_seen_at TEXT NOT NULL DEFAULT (datetime('now')),
      alerted INTEGER NOT NULL DEFAULT 0,
      UNIQUE(watchlist_id, flight_key)
    );

    CREATE TABLE IF NOT EXISTS scan_log (
      id INTEGER PRIMARY KEY AUTOINCREMENT,
      watchlist_id INTEGER REFERENCES watchlist(id) ON DELETE CASCADE,
      scanned_at TEXT NOT NULL DEFAULT (datetime('now')),
      flights_found INTEGER NOT NULL DEFAULT 0,
      error TEXT
    );
  `);
}

export interface WatchlistItem {
  id: number;
  origin: string;
  destination: string | null;
  label: string | null;
  active: boolean;
  notify_email: string | null;
  max_price: number | null;
  created_at: string;
  last_scanned_at: string | null;
  last_alerted_at: string | null;
}

export interface FoundFlight {
  id: number;
  watchlist_id: number;
  flight_key: string;
  origin: string;
  destination: string;
  departure_date: string;
  departure_time: string | null;
  arrival_time: string | null;
  stops: number;
  go_wild_fare: number | null;
  taxes_and_fees: number | null;
  total_go_wild: number | null;
  first_seen_at: string;
  last_seen_at: string;
  alerted: boolean;
}

export const db = {
  // Watchlist CRUD
  getWatchlist(): WatchlistItem[] {
    return getDb()
      .prepare("SELECT * FROM watchlist ORDER BY created_at DESC")
      .all() as WatchlistItem[];
  },

  getWatchlistItem(id: number): WatchlistItem | null {
    return (
      (getDb().prepare("SELECT * FROM watchlist WHERE id = ?").get(id) as WatchlistItem) ?? null
    );
  },

  addWatchlistItem(
    item: Pick<WatchlistItem, "origin" | "destination" | "label" | "notify_email" | "max_price">
  ): WatchlistItem {
    const result = getDb()
      .prepare(
        `INSERT INTO watchlist (origin, destination, label, notify_email, max_price)
         VALUES (?, ?, ?, ?, ?)`
      )
      .run(item.origin, item.destination, item.label, item.notify_email, item.max_price);
    return this.getWatchlistItem(result.lastInsertRowid as number)!;
  },

  updateWatchlistItem(id: number, updates: Partial<WatchlistItem>): void {
    const fields = Object.keys(updates)
      .filter((k) => k !== "id")
      .map((k) => `${k} = ?`)
      .join(", ");
    if (!fields) return;
    getDb()
      .prepare(`UPDATE watchlist SET ${fields} WHERE id = ?`)
      .run(...(Object.values(updates).filter((_, i) => Object.keys(updates)[i] !== "id")), id);
  },

  deleteWatchlistItem(id: number): void {
    getDb().prepare("DELETE FROM watchlist WHERE id = ?").run(id);
  },

  // Found flights
  upsertFoundFlight(
    watchlistId: number,
    flight: {
      flight_key: string;
      origin: string;
      destination: string;
      departure_date: string;
      departure_time?: string;
      arrival_time?: string;
      stops?: number;
      go_wild_fare?: number | null;
      taxes_and_fees?: number | null;
      total_go_wild?: number | null;
    }
  ): { isNew: boolean } {
    const existing = getDb()
      .prepare(
        "SELECT id FROM found_flights WHERE watchlist_id = ? AND flight_key = ?"
      )
      .get(watchlistId, flight.flight_key);

    if (existing) {
      getDb()
        .prepare(
          "UPDATE found_flights SET last_seen_at = datetime('now') WHERE watchlist_id = ? AND flight_key = ?"
        )
        .run(watchlistId, flight.flight_key);
      return { isNew: false };
    }

    getDb()
      .prepare(
        `INSERT INTO found_flights
         (watchlist_id, flight_key, origin, destination, departure_date, departure_time,
          arrival_time, stops, go_wild_fare, taxes_and_fees, total_go_wild)
         VALUES (?, ?, ?, ?, ?, ?, ?, ?, ?, ?, ?)`
      )
      .run(
        watchlistId,
        flight.flight_key,
        flight.origin,
        flight.destination,
        flight.departure_date,
        flight.departure_time ?? null,
        flight.arrival_time ?? null,
        flight.stops ?? 0,
        flight.go_wild_fare ?? null,
        flight.taxes_and_fees ?? null,
        flight.total_go_wild ?? null
      );
    return { isNew: true };
  },

  getFoundFlights(watchlistId: number): FoundFlight[] {
    return getDb()
      .prepare(
        "SELECT * FROM found_flights WHERE watchlist_id = ? ORDER BY departure_date, departure_time"
      )
      .all(watchlistId) as FoundFlight[];
  },

  markAlerted(watchlistId: number, flightKey: string): void {
    getDb()
      .prepare(
        "UPDATE found_flights SET alerted = 1 WHERE watchlist_id = ? AND flight_key = ?"
      )
      .run(watchlistId, flightKey);
    getDb()
      .prepare("UPDATE watchlist SET last_alerted_at = datetime('now') WHERE id = ?")
      .run(watchlistId);
  },

  markScanned(watchlistId: number, flightsFound: number, error?: string): void {
    getDb()
      .prepare(
        `INSERT INTO scan_log (watchlist_id, flights_found, error) VALUES (?, ?, ?)`
      )
      .run(watchlistId, flightsFound, error ?? null);
    getDb()
      .prepare("UPDATE watchlist SET last_scanned_at = datetime('now') WHERE id = ?")
      .run(watchlistId);
  },

  getRecentScans(watchlistId: number, limit = 10) {
    return getDb()
      .prepare(
        "SELECT * FROM scan_log WHERE watchlist_id = ? ORDER BY scanned_at DESC LIMIT ?"
      )
      .all(watchlistId, limit);
  },
};
