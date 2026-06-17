"use client";

import { useState, useEffect, useCallback } from "react";
import SearchForm, { SearchParams } from "@/components/SearchForm";
import FlightCard from "@/components/FlightCard";
import WatchlistModal from "@/components/WatchlistModal";
import { GoWildFlight } from "@/lib/frontier-api";
import { Airport } from "@/lib/airports";

export default function Home() {
  const [airports, setAirports] = useState<Airport[]>([]);
  const [flights, setFlights] = useState<GoWildFlight[]>([]);
  const [loading, setLoading] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [lastSearch, setLastSearch] = useState<SearchParams | null>(null);
  const [showWatchlistModal, setShowWatchlistModal] = useState(false);
  const [watchlistSaved, setWatchlistSaved] = useState(false);

  useEffect(() => {
    fetch("/api/airports")
      .then((r) => r.json())
      .then(setAirports)
      .catch(console.error);
  }, []);

  const handleSearch = useCallback(async (params: SearchParams) => {
    setLoading(true);
    setError(null);
    setFlights([]);
    setLastSearch(params);
    setWatchlistSaved(false);

    try {
      const qs = new URLSearchParams({
        origin: params.origin,
        ...(params.destination ? { destination: params.destination } : {}),
        beginDate: params.beginDate,
        endDate: params.endDate,
        goWildOnly: String(params.goWildOnly),
      });
      const res = await fetch(`/api/search?${qs}`);
      const data = await res.json();
      if (!res.ok) throw new Error(data.error ?? "Search failed");
      setFlights(data.flights ?? []);
    } catch (err) {
      setError(err instanceof Error ? err.message : "Something went wrong");
    } finally {
      setLoading(false);
    }
  }, []);

  const goWildFlights = flights.filter((f) => f.isGoWild);
  const otherFlights = flights.filter((f) => !f.isGoWild);

  return (
    <div className="min-h-screen bg-gray-50 dark:bg-slate-900">
      {/* Header */}
      <header className="bg-white dark:bg-slate-800 border-b border-gray-200 dark:border-slate-700 sticky top-0 z-10 shadow-sm">
        <div className="max-w-4xl mx-auto px-4 py-3 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <span className="text-2xl">🛫</span>
            <div>
              <h1 className="text-lg font-bold text-gray-900 dark:text-gray-100 leading-none">GoWild Search</h1>
              <p className="text-xs text-gray-500 dark:text-gray-400">Frontier all-you-can-fly pass tracker</p>
            </div>
          </div>
          <a
            href="/watchlist"
            className="flex items-center gap-1.5 text-sm font-medium text-gray-600 dark:text-gray-400 hover:text-green-600 dark:hover:text-green-400"
          >
            <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M15 17h5l-1.405-1.405A2.032 2.032 0 0118 14.158V11a6 6 0 10-12 0v3.159c0 .538-.214 1.055-.595 1.436L4 17h5m6 0v1a3 3 0 11-6 0v-1m6 0H9" />
            </svg>
            Watchlist
          </a>
        </div>
      </header>

      <main className="max-w-4xl mx-auto px-4 py-6 space-y-6">
        {/* Search card */}
        <div className="bg-white dark:bg-slate-800 rounded-2xl border border-gray-200 dark:border-slate-700 p-5 shadow-sm">
          <h2 className="text-base font-semibold text-gray-700 dark:text-gray-300 mb-4">Find GoWild Flights</h2>
          <SearchForm airports={airports} onSearch={handleSearch} loading={loading} />
        </div>

        {/* Error */}
        {error && (
          <div className="bg-red-50 dark:bg-red-900/20 border border-red-200 dark:border-red-800 rounded-xl p-4">
            <p className="text-red-700 dark:text-red-400 text-sm font-medium">Error: {error}</p>
            <p className="text-red-600 dark:text-red-500 text-xs mt-1">
              The Frontier API may be blocking automated requests. Try again or check your network.
            </p>
          </div>
        )}

        {/* Results */}
        {!loading && !error && lastSearch && (
          <>
            {flights.length === 0 ? (
              <div className="text-center py-12">
                <div className="text-4xl mb-3">🌵</div>
                <p className="text-gray-600 dark:text-gray-400 font-medium">No GoWild flights found</p>
                <p className="text-gray-400 dark:text-gray-500 text-sm mt-1">
                  GoWild seats typically open the night before departure. Try again closer to midnight!
                </p>
              </div>
            ) : (
              <>
                <div className="flex items-center justify-between">
                  <div>
                    <h3 className="font-semibold text-gray-800 dark:text-gray-200">
                      {goWildFlights.length > 0
                        ? `${goWildFlights.length} GoWild flight${goWildFlights.length > 1 ? "s" : ""} found`
                        : `${flights.length} flight${flights.length > 1 ? "s" : ""} found`}
                    </h3>
                    <p className="text-xs text-gray-500 dark:text-gray-400">
                      {lastSearch.origin}
                      {lastSearch.destination ? ` → ${lastSearch.destination}` : " → anywhere"}
                      {" · "}{lastSearch.beginDate}
                      {lastSearch.endDate !== lastSearch.beginDate ? ` – ${lastSearch.endDate}` : ""}
                    </p>
                  </div>
                  {lastSearch && !watchlistSaved && (
                    <button
                      onClick={() => setShowWatchlistModal(true)}
                      className="flex items-center gap-1.5 text-sm font-medium text-green-600 dark:text-green-400 hover:underline"
                    >
                      <svg className="w-4 h-4" fill="none" viewBox="0 0 24 24" stroke="currentColor">
                        <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M12 4v16m8-8H4" />
                      </svg>
                      Watch this route
                    </button>
                  )}
                  {watchlistSaved && (
                    <span className="text-sm text-green-600 dark:text-green-400 font-medium">✓ Saved to watchlist</span>
                  )}
                </div>

                {goWildFlights.length > 0 && (
                  <div className="space-y-3">
                    {goWildFlights.map((f) => (
                      <FlightCard key={f.flightKey} flight={f} />
                    ))}
                  </div>
                )}

                {otherFlights.length > 0 && !lastSearch.goWildOnly && (
                  <div>
                    <h4 className="text-sm font-semibold text-gray-500 dark:text-gray-400 mb-2 mt-4">Other fares</h4>
                    <div className="space-y-3">
                      {otherFlights.map((f) => (
                        <FlightCard key={f.flightKey} flight={f} />
                      ))}
                    </div>
                  </div>
                )}
              </>
            )}
          </>
        )}

        {/* Empty state */}
        {!lastSearch && !loading && (
          <div className="text-center py-16">
            <div className="text-5xl mb-4">🌿</div>
            <h2 className="text-xl font-bold text-gray-700 dark:text-gray-300 mb-2">
              GoWild Flight Finder
            </h2>
            <p className="text-gray-500 dark:text-gray-400 text-sm max-w-sm mx-auto">
              Search for GoWild all-you-can-fly pass fares on Frontier Airlines.
              GoWild seats open around midnight the night before departure — search then for the best availability.
            </p>
            <div className="mt-6 grid grid-cols-3 gap-3 max-w-xs mx-auto text-center">
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 border border-gray-200 dark:border-slate-700">
                <div className="text-2xl mb-1">🎟️</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">$0.01 base fare</div>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 border border-gray-200 dark:border-slate-700">
                <div className="text-2xl mb-1">🕛</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Opens midnight</div>
              </div>
              <div className="bg-white dark:bg-slate-800 rounded-xl p-3 border border-gray-200 dark:border-slate-700">
                <div className="text-2xl mb-1">🔔</div>
                <div className="text-xs text-gray-500 dark:text-gray-400">Get alerts</div>
              </div>
            </div>
          </div>
        )}
      </main>

      {showWatchlistModal && lastSearch && (
        <WatchlistModal
          airports={airports}
          defaultOrigin={lastSearch.origin}
          defaultDestination={lastSearch.destination}
          onClose={() => setShowWatchlistModal(false)}
          onSaved={() => setWatchlistSaved(true)}
        />
      )}
    </div>
  );
}
