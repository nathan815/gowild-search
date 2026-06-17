"use client";

import { GoWildFlight } from "@/lib/frontier-api";

interface Props {
  flight: GoWildFlight;
}

function formatTime(iso: string): string {
  if (!iso) return "—";
  try {
    const d = new Date(iso);
    if (isNaN(d.getTime())) return iso.slice(11, 16) || iso;
    return d.toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "UTC",
    });
  } catch {
    return iso.slice(11, 16) || iso;
  }
}

function formatDate(dateStr: string): string {
  try {
    return new Date(dateStr + "T00:00:00Z").toLocaleDateString("en-US", {
      weekday: "short",
      month: "short",
      day: "numeric",
      timeZone: "UTC",
    });
  } catch {
    return dateStr;
  }
}

function formatDuration(minutes: number): string {
  if (!minutes) return "";
  const h = Math.floor(minutes / 60);
  const m = minutes % 60;
  return h > 0 ? `${h}h ${m}m` : `${m}m`;
}

export default function FlightCard({ flight }: Props) {
  const bookUrl = `https://www.flyfrontier.com/travel/book-a-flight/?o1=${flight.origin}&d1=${flight.destination}&dd1=${flight.departureDate}&ADT=1&CHD=0&INF=0&mon=true&wp=false`;

  return (
    <div className="bg-white dark:bg-slate-800 rounded-xl border border-gray-200 dark:border-slate-700 p-4 hover:shadow-md transition-shadow">
      <div className="flex items-start justify-between gap-2">
        <div className="flex-1 min-w-0">
          {/* Route */}
          <div className="flex items-center gap-2 mb-2">
            <span className="font-bold text-lg text-gray-900 dark:text-gray-100">{flight.origin}</span>
            <svg className="w-4 h-4 text-gray-400 flex-shrink-0" fill="none" viewBox="0 0 24 24" stroke="currentColor">
              <path strokeLinecap="round" strokeLinejoin="round" strokeWidth={2} d="M17 8l4 4m0 0l-4 4m4-4H3" />
            </svg>
            <span className="font-bold text-lg text-gray-900 dark:text-gray-100">{flight.destination}</span>
            {flight.stops === 0 ? (
              <span className="text-xs bg-blue-100 dark:bg-blue-900 text-blue-700 dark:text-blue-300 px-2 py-0.5 rounded-full">Nonstop</span>
            ) : (
              <span className="text-xs bg-gray-100 dark:bg-gray-700 text-gray-600 dark:text-gray-400 px-2 py-0.5 rounded-full">
                {flight.stops} stop{flight.stops > 1 ? "s" : ""}
              </span>
            )}
          </div>

          {/* Date & Times */}
          <div className="text-sm text-gray-600 dark:text-gray-400">
            <span className="font-medium">{formatDate(flight.departureDate)}</span>
            {" · "}
            <span>{formatTime(flight.departureTime)}</span>
            {flight.arrivalTime && (
              <>
                {" — "}
                <span>{formatTime(flight.arrivalTime)}</span>
              </>
            )}
            {flight.durationMinutes > 0 && (
              <span className="text-gray-400 dark:text-gray-500"> ({formatDuration(flight.durationMinutes)})</span>
            )}
          </div>

          {/* Segments if multiple */}
          {flight.segments.length > 1 && (
            <div className="mt-1 text-xs text-gray-400 dark:text-gray-500">
              {flight.segments.map((s, i) => (
                <span key={i}>
                  {i > 0 && " · "}
                  F9{s.flightNumber} {s.origin}→{s.destination}
                </span>
              ))}
            </div>
          )}
        </div>

        {/* Price */}
        <div className="text-right flex-shrink-0">
          {flight.isGoWild && (
            <div className="inline-flex items-center gap-1 bg-green-100 dark:bg-green-900/50 text-green-800 dark:text-green-300 text-xs font-semibold px-2 py-0.5 rounded-full mb-1">
              <span>🌿</span> GoWild
            </div>
          )}
          {flight.totalGoWild != null ? (
            <div>
              <div className="text-2xl font-bold text-green-600 dark:text-green-400">
                ${flight.totalGoWild.toFixed(0)}
              </div>
              <div className="text-xs text-gray-400 dark:text-gray-500">taxes &amp; fees only</div>
            </div>
          ) : flight.discountDenFare != null ? (
            <div>
              <div className="text-xl font-bold text-gray-700 dark:text-gray-300">
                ${flight.discountDenFare.toFixed(0)}
              </div>
              <div className="text-xs text-gray-400 dark:text-gray-500">Discount Den</div>
            </div>
          ) : flight.standardFare != null ? (
            <div>
              <div className="text-xl font-bold text-gray-700 dark:text-gray-300">
                ${flight.standardFare.toFixed(0)}
              </div>
              <div className="text-xs text-gray-400 dark:text-gray-500">Standard</div>
            </div>
          ) : null}
        </div>
      </div>

      <div className="mt-3 flex gap-2">
        <a
          href={bookUrl}
          target="_blank"
          rel="noopener noreferrer"
          className="flex-1 text-center text-sm font-medium bg-green-600 hover:bg-green-700 text-white rounded-lg py-2 transition-colors"
        >
          Book on Frontier
        </a>
      </div>
    </div>
  );
}
