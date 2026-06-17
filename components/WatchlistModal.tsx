"use client";

import { useState } from "react";
import { Airport } from "@/lib/airports";
import AirportSelect from "./AirportSelect";

interface Props {
  airports: Airport[];
  defaultOrigin?: string;
  defaultDestination?: string;
  onClose: () => void;
  onSaved: () => void;
}

export default function WatchlistModal({ airports, defaultOrigin, defaultDestination, onClose, onSaved }: Props) {
  const [origin, setOrigin] = useState(defaultOrigin ?? "");
  const [destination, setDestination] = useState(defaultDestination ?? "");
  const [label, setLabel] = useState("");
  const [notifyEmail, setNotifyEmail] = useState("");
  const [maxPrice, setMaxPrice] = useState("");
  const [saving, setSaving] = useState(false);
  const [error, setError] = useState("");

  async function handleSave(e: React.FormEvent) {
    e.preventDefault();
    if (!origin) { setError("Origin is required"); return; }
    setSaving(true);
    setError("");
    try {
      const res = await fetch("/api/watchlist", {
        method: "POST",
        headers: { "content-type": "application/json" },
        body: JSON.stringify({
          origin,
          destination: destination || null,
          label: label || null,
          notify_email: notifyEmail || null,
          max_price: maxPrice ? parseFloat(maxPrice) : null,
        }),
      });
      if (!res.ok) {
        const data = await res.json();
        throw new Error(data.error ?? "Failed to save");
      }
      onSaved();
      onClose();
    } catch (err) {
      setError(err instanceof Error ? err.message : String(err));
    } finally {
      setSaving(false);
    }
  }

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-black/50">
      <div className="w-full max-w-md bg-white dark:bg-slate-800 rounded-2xl shadow-xl p-6">
        <div className="flex items-center justify-between mb-4">
          <h2 className="text-lg font-bold text-gray-900 dark:text-gray-100">Add to Watchlist</h2>
          <button onClick={onClose} className="text-gray-400 hover:text-gray-600 dark:hover:text-gray-300">
            <svg className="w-5 h-5" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M6 18L18 6M6 6l12 12" />
            </svg>
          </button>
        </div>

        <form onSubmit={handleSave} className="space-y-4">
          <AirportSelect label="From" value={origin} onChange={setOrigin} placeholder="Origin airport" airports={airports} />
          <AirportSelect label="To (optional)" value={destination} onChange={setDestination} placeholder="Any destination" airports={airports} />

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">Label</label>
            <input
              type="text"
              className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
              placeholder="e.g. Weekend escape"
              value={label}
              onChange={(e) => setLabel(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
              Alert Email (optional)
            </label>
            <input
              type="email"
              className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
              placeholder="you@example.com"
              value={notifyEmail}
              onChange={(e) => setNotifyEmail(e.target.value)}
            />
          </div>

          <div>
            <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
              Max price (taxes &amp; fees, optional)
            </label>
            <div className="relative">
              <span className="absolute left-3 top-1/2 -translate-y-1/2 text-gray-400">$</span>
              <input
                type="number"
                min="0"
                step="0.01"
                className="w-full pl-7 pr-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
                placeholder="e.g. 30"
                value={maxPrice}
                onChange={(e) => setMaxPrice(e.target.value)}
              />
            </div>
          </div>

          {error && <p className="text-red-600 dark:text-red-400 text-sm">{error}</p>}

          <div className="flex gap-3">
            <button
              type="button"
              onClick={onClose}
              className="flex-1 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg text-sm font-medium hover:bg-gray-50 dark:hover:bg-slate-700"
            >
              Cancel
            </button>
            <button
              type="submit"
              disabled={saving || !origin}
              className="flex-1 py-2.5 bg-green-600 hover:bg-green-700 disabled:bg-gray-300 text-white rounded-lg text-sm font-semibold transition-colors"
            >
              {saving ? "Saving…" : "Save Watch"}
            </button>
          </div>
        </form>
      </div>
    </div>
  );
}
