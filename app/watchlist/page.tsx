"use client";

import { useState, useEffect } from "react";
import { WatchlistItem } from "@/lib/db";
import { Airport } from "@/lib/airports";
import WatchlistModal from "@/components/WatchlistModal";

interface WatchlistItemWithFlights extends WatchlistItem {
  flights?: FlightEntry[];
}

interface FlightEntry {
  id: number;
  origin: string;
  destination: string;
  departure_date: string;
  departure_time: string | null;
  arrival_time: string | null;
  stops: number;
  total_go_wild: number | null;
  first_seen_at: string;
  alerted: boolean;
}

function formatDate(d: string) {
  try {
    return new Date(d + "T00:00:00Z").toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  } catch { return d; }
}

function formatTime(iso: string | null) {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso.slice(11, 16) || iso;
    return d.toLocaleTimeString("en-US", { hour: "numeric", minute: "2-digit", hour12: true, timeZone: "UTC" });
  } catch { return iso; }
}

function timeAgo(iso: string): string {
  const diff = Date.now() - new Date(iso).getTime();
  const mins = Math.floor(diff / 60000);
  if (mins < 1) return "just now";
  if (mins < 60) return `${mins}m ago`;
  const hrs = Math.floor(mins / 60);
  if (hrs < 24) return `${hrs}h ago`;
  return `${Math.floor(hrs / 24)}d ago`;
}

export default function WatchlistPage() {
  const [items, setItems] = useState<WatchlistItemWithFlights[]>([]);
  const [airports, setAirports] = useState<Airport[]>([]);
  const [loading, setLoading] = useState(true);
  const [scanning, setScanning] = useState(false);
  const [showModal, setShowModal] = useState(false);
  const [expanded, setExpanded] = useState<number | null>(null);

  async function loadWatchlist() {
    const res = await fetch("/api/watchlist");
    const data = await res.json();
    setItems(data);
    setLoading(false);
  }

  async function loadFlights(id: number) {
    const res = await fetch(`/api/watchlist/${id}`);
    const data = await res.json();
    setItems((prev) => prev.map((item) => (item.id === id ? { ...item, flights: data.flights } : item)));
  }

  async function deleteItem(id: number) {
    if (!confirm("Remove this watchlist item?")) return;
    await fetch(`/api/watchlist/${id}`, { method: "DELETE" });
    setItems((prev) => prev.filter((i) => i.id !== id));
  }

  async function toggleActive(item: WatchlistItem) {
    await fetch(`/api/watchlist/${item.id}`, {
      method: "PATCH",
      headers: { "content-type": "application/json" },
      body: JSON.stringify({ active: item.active ? 0 : 1 }),
    });
    setItems((prev) =>
      prev.map((i) => (i.id === item.id ? { ...i, active: !i.active } : i))
    );
  }

  async function triggerScan() {
    setScanning(true);
    try {
      const res = await fetch("/api/cron");
      const data = await res.json();
      console.log("Scan result:", data);
      await loadWatchlist();
    } finally {
      setScanning(false);
    }
  }

  useEffect(() => {
    loadWatchlist();
    fetch("/api/airports").then((r) => r.json()).then(setAirports).catch(console.error);
  }, []);

  function toggleExpand(id: number) {
    if (expanded === id) {
      setExpanded(null);
    } else {
      setExpanded(id);
      loadFlights(id);
    }
  }

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900">
      <header className="bg-white dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 sticky top-0 z-10 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-3">
            <a href="/" className="text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300">
              <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 19l-7-7 7-7" />
              </svg>
            </a>
            <h1 className="text-lg font-bold text-gray-900 dark:text-gray-100">Watchlist</h1>
          </div>
          <div className="flex items-center gap-2">
            <button
              onClick={triggerScan}
              disabled={scanning}
              className="text-sm font-medium text-blue-600 dark:text-blue-400 hover:underline disabled:opacity-50"
            >
              {scanning ? "Scanning…" : "Scan now"}
            </button>
            <button
              onClick={() => setShowModal(true)}
              className="flex items-center gap-1 text-sm font-semibold bg-green-600 hover:bg-green-700 text-white px-3 py-1.5 rounded-lg transition-colors"
            >
              <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
              </svg>
              Add
            </button>
          </div>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-4">
        {loading && (
          <div className="text-center py-12 text-gray-400 dark:text-gray-500">Loading…</div>
        )}

        {!loading && items.length === 0 && (
          <div className="text-center py-16">
            <div className="text-4xl mb-3">🔔</div>
            <p className="text-gray-600 dark:text-gray-400 font-medium">No watchlist items yet</p>
            <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">
              Add a route to get alerted when GoWild flights become available.
            </p>
            <button
              onClick={() => setShowModal(true)}
              className="mt-4 bg-green-600 hover:bg-green-700 text-white px-4 py-2 rounded-lg text-sm font-semibold"
            >
              Add first watch
            </button>
          </div>
        )}

        {items.map((item) => (
          <div key={item.id} className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-slate-700 overflow-hidden shadow-sm">
            <div className="p-4">
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 flex-wrap">
                    <span className="font-bold text-gray-900 dark:text-gray-100">
                      {item.origin} {item.destination ? `→ ${item.destination}` : "→ anywhere"}
                    </span>
                    {item.label && (
                      <span className="text-xs bg-gray-100 dark:bg-slate-700 text-gray-600 dark:text-gray-400 px-2 py-0.5 rounded-full">
                        {item.label}
                      </span>
                    )}
                    <span
                      className={`text-xs px-2 py-0.5 rounded-full font-medium ${
                        item.active
                          ? "bg-green-100 dark:bg-green-900/50 text-green-700 dark:text-green-400"
                          : "bg-gray-100 dark:bg-slate-700 text-gray-500 dark:text-gray-400"
                      }`}
                    >
                      {item.active ? "Active" : "Paused"}
                    </span>
                  </div>
                  <div className="text-xs text-gray-400 dark:text-gray-500 mt-1 space-x-3">
                    {item.notify_email && <span>📧 {item.notify_email}</span>}
                    {item.max_price != null && <span>Max ${item.max_price}</span>}
                    {item.last_scanned_at && <span>Scanned {timeAgo(item.last_scanned_at)}</span>}
                    {item.last_alerted_at && <span>Alerted {timeAgo(item.last_alerted_at)}</span>}
                  </div>
                </div>
                <div className="flex items-center gap-2 flex-shrink-0">
                  <button
                    onClick={() => toggleActive(item)}
                    className="text-xs text-gray-500 dark:text-gray-400 hover:text-gray-700 dark:hover:text-gray-300 border border-gray-300 dark:border-slate-600 px-2 py-1 rounded"
                  >
                    {item.active ? "Pause" : "Resume"}
                  </button>
                  <button
                    onClick={() => toggleExpand(item.id)}
                    className="text-xs text-blue-600 dark:text-blue-400 hover:underline border border-blue-200 dark:border-blue-800 px-2 py-1 rounded"
                  >
                    {expanded === item.id ? "Hide" : "Flights"}
                  </button>
                  <button
                    onClick={() => deleteItem(item.id)}
                    className="text-xs text-red-500 dark:text-red-400 hover:text-red-700 dark:hover:text-red-300"
                  >
                    <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                      <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M19 7l-.867 12.142A2 2 0 0116.138 21H7.862a2 2 0 01-1.995-1.858L5 7m5 4v6m4-6v6m1-10V4a1 1 0 00-1-1h-4a1 1 0 00-1 1v3M4 7h16" />
                    </svg>
                  </button>
                </div>
              </div>
            </div>

            {expanded === item.id && (
              <div className="border-t border-gray-100 dark:border-slate-700 px-4 pb-4">
                {!item.flights ? (
                  <p className="text-sm text-gray-400 dark:text-gray-500 py-3">Loading flights…</p>
                ) : item.flights.length === 0 ? (
                  <p className="text-sm text-gray-400 dark:text-gray-500 py-3">No GoWild flights found yet. Run a scan to check.</p>
                ) : (
                  <div className="mt-3 space-y-2">
                    <h4 className="text-xs font-semibold text-gray-500 dark:text-gray-400 uppercase tracking-wide">
                      Found flights ({item.flights.length})
                    </h4>
                    {item.flights.map((f) => (
                      <div key={f.id} className="flex items-center justify-between text-sm py-2 border-b border-gray-100 dark:border-slate-700 last:border-0">
                        <div>
                          <span className="font-medium text-gray-800 dark:text-gray-200">
                            {f.origin} → {f.destination}
                          </span>
                          <span className="text-gray-500 dark:text-gray-400 ml-2">
                            {formatDate(f.departure_date)} {formatTime(f.departure_time)}
                          </span>
                          {f.stops === 0 && <span className="ml-1 text-xs text-blue-500">nonstop</span>}
                        </div>
                        <div className="text-right">
                          {f.total_go_wild != null ? (
                            <span className="font-bold text-green-600 dark:text-green-400">${f.total_go_wild.toFixed(0)}</span>
                          ) : (
                            <span className="text-green-600 dark:text-green-400 text-xs">GoWild</span>
                          )}
                          <div className="text-xs text-gray-400 dark:text-gray-500">
                            seen {timeAgo(f.first_seen_at)}
                          </div>
                        </div>
                      </div>
                    ))}
                  </div>
                )}
              </div>
            )}
          </div>
        ))}

        {/* Schedule info */}
        {items.length > 0 && (
          <div className="bg-blue-50 dark:bg-blue-900/20 border border-blue-100 dark:border-blue-800 rounded-xl p-4 text-sm">
            <p className="font-semibold text-blue-800 dark:text-blue-300 mb-1">Automated scanning</p>
            <p className="text-blue-700 dark:text-blue-400 text-xs">
              To auto-scan, set up a cron job to call <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">POST /api/cron</code> every 30 minutes.
              For midnight alerts (when GoWild opens), run extra hits at 00:00, 00:02, 00:05, and 00:10.
              Set <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">SMTP_URL</code> and <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">CRON_SECRET</code> in your <code className="bg-blue-100 dark:bg-blue-900 px-1 rounded">.env.local</code>.
            </p>
          </div>
        )}
      </main>

      {showModal && (
        <WatchlistModal
          airports={airports}
          onClose={() => setShowModal(false)}
          onSaved={loadWatchlist}
        />
      )}
    </div>
  );
}
