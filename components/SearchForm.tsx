"use client";

import { useState } from "react";
import AirportSelect from "./AirportSelect";
import { Airport } from "@/lib/airports";
import { format, addDays } from "date-fns";

interface Props {
  airports: Airport[];
  onSearch: (params: SearchParams) => void;
  loading: boolean;
}

export interface SearchParams {
  origin: string;
  destination: string;
  beginDate: string;
  endDate: string;
  goWildOnly: boolean;
}

export default function SearchForm({ airports, onSearch, loading }: Props) {
  const today = format(new Date(), "yyyy-MM-dd");
  const tomorrow = format(addDays(new Date(), 1), "yyyy-MM-dd");

  const [origin, setOrigin] = useState("DEN");
  const [destination, setDestination] = useState("");
  const [beginDate, setBeginDate] = useState(today);
  const [endDate, setEndDate] = useState(tomorrow);
  const [goWildOnly, setGoWildOnly] = useState(true);

  function handleSubmit(e: React.FormEvent) {
    e.preventDefault();
    if (!origin || !beginDate) return;
    onSearch({ origin, destination, beginDate, endDate: endDate || beginDate, goWildOnly });
  }

  return (
    <form onSubmit={handleSubmit} className="space-y-4">
      <div className="grid grid-cols-1 sm:grid-cols-2 gap-3">
        <AirportSelect
          label="From"
          value={origin}
          onChange={setOrigin}
          placeholder="Origin airport"
          airports={airports}
        />
        <AirportSelect
          label="To (optional — any)"
          value={destination}
          onChange={setDestination}
          placeholder="Any destination"
          airports={airports}
        />
      </div>

      <div className="grid grid-cols-2 gap-3">
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
            From Date
          </label>
          <input
            type="date"
            className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            value={beginDate}
            min={today}
            onChange={(e) => setBeginDate(e.target.value)}
            required
          />
        </div>
        <div>
          <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">
            To Date
          </label>
          <input
            type="date"
            className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
            value={endDate}
            min={beginDate}
            onChange={(e) => setEndDate(e.target.value)}
          />
        </div>
      </div>

      <div className="flex items-center gap-3">
        <label className="flex items-center gap-2 cursor-pointer select-none">
          <div
            className={`relative w-10 h-6 rounded-full transition-colors ${goWildOnly ? "bg-green-500" : "bg-gray-300 dark:bg-slate-600"}`}
            onClick={() => setGoWildOnly((v) => !v)}
          >
            <div
              className={`absolute top-1 w-4 h-4 bg-white rounded-full shadow transition-transform ${goWildOnly ? "translate-x-5" : "translate-x-1"}`}
            />
          </div>
          <span className="text-sm text-gray-700 dark:text-gray-300">GoWild fares only</span>
        </label>
      </div>

      <button
        type="submit"
        disabled={!origin || loading}
        className="w-full bg-green-600 hover:bg-green-700 disabled:bg-gray-300 dark:disabled:bg-slate-600 text-white font-semibold py-3 rounded-xl transition-colors flex items-center justify-center gap-2"
      >
        {loading ? (
          <>
            <svg className="animate-spin w-4 h-4" viewBox="0 0 24 24" fill="none">
              <circle className="opacity-25" cx="12" cy="12" r="10" stroke="currentColor" strokeWidth="4" />
              <path className="opacity-75" fill="currentColor" d="M4 12a8 8 0 018-8v8z" />
            </svg>
            Searching…
          </>
        ) : (
          <>
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M21 21l-4.35-4.35M17 11A6 6 0 111 11a6 6 0 0116 0z" />
            </svg>
            Search GoWild Flights
          </>
        )}
      </button>
    </form>
  );
}
