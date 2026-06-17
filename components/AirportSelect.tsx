"use client";

import { useState, useRef, useEffect } from "react";
import { Airport } from "@/lib/airports";

interface Props {
  value: string;
  onChange: (code: string) => void;
  placeholder?: string;
  label?: string;
  airports: Airport[];
}

export default function AirportSelect({ value, onChange, placeholder, label, airports }: Props) {
  const [query, setQuery] = useState("");
  const [open, setOpen] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const selected = airports.find((a) => a.code === value);
  const displayQuery = open ? query : selected ? `${selected.code} — ${selected.city}` : "";

  const filtered = query
    ? airports.filter(
        (a) =>
          a.code.toLowerCase().includes(query.toLowerCase()) ||
          a.city.toLowerCase().includes(query.toLowerCase()) ||
          a.name.toLowerCase().includes(query.toLowerCase())
      )
    : airports.slice(0, 40);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
        setQuery("");
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  function select(code: string) {
    onChange(code);
    setOpen(false);
    setQuery("");
  }

  return (
    <div className="relative" ref={containerRef}>
      {label && <label className="block text-xs font-semibold text-gray-500 uppercase tracking-wide mb-1">{label}</label>}
      <input
        type="text"
        className="w-full px-3 py-2.5 border border-gray-300 dark:border-slate-600 rounded-lg bg-white dark:bg-slate-800 text-sm focus:outline-none focus:ring-2 focus:ring-green-500"
        placeholder={placeholder ?? "Airport"}
        value={displayQuery}
        onChange={(e) => {
          setQuery(e.target.value);
          setOpen(true);
        }}
        onFocus={() => setOpen(true)}
      />
      {open && filtered.length > 0 && (
        <div className="absolute z-50 w-full mt-1 bg-white dark:bg-slate-800 border border-gray-200 dark:border-slate-600 rounded-lg shadow-lg max-h-56 overflow-y-auto">
          {filtered.map((a) => (
            <button
              key={a.code}
              type="button"
              className="w-full text-left px-3 py-2 hover:bg-green-50 dark:hover:bg-slate-700 flex items-center gap-3"
              onClick={() => select(a.code)}
            >
              <span className="font-mono font-bold text-green-700 dark:text-green-400 w-10 flex-shrink-0">
                {a.code}
              </span>
              <span className="text-sm text-gray-700 dark:text-gray-300 truncate">
                {a.city}, {a.state}
              </span>
            </button>
          ))}
        </div>
      )}
    </div>
  );
}
