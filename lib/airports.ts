export interface Airport {
  code: string;
  name: string;
  city: string;
  state: string;
}

// Frontier Airlines GoWild eligible domestic airports
export const AIRPORTS: Airport[] = [
  { code: "ATL", name: "Hartsfield-Jackson Atlanta International", city: "Atlanta", state: "GA" },
  { code: "AUS", name: "Austin-Bergstrom International", city: "Austin", state: "TX" },
  { code: "BNA", name: "Nashville International", city: "Nashville", state: "TN" },
  { code: "BOS", name: "Boston Logan International", city: "Boston", state: "MA" },
  { code: "BWI", name: "Baltimore/Washington International", city: "Baltimore", state: "MD" },
  { code: "CHS", name: "Charleston International", city: "Charleston", state: "SC" },
  { code: "CLE", name: "Cleveland Hopkins International", city: "Cleveland", state: "OH" },
  { code: "CLT", name: "Charlotte Douglas International", city: "Charlotte", state: "NC" },
  { code: "CMH", name: "John Glenn Columbus International", city: "Columbus", state: "OH" },
  { code: "CVG", name: "Cincinnati/Northern Kentucky International", city: "Cincinnati", state: "OH" },
  { code: "DAL", name: "Dallas Love Field", city: "Dallas", state: "TX" },
  { code: "DEN", name: "Denver International", city: "Denver", state: "CO" },
  { code: "DFW", name: "Dallas/Fort Worth International", city: "Dallas", state: "TX" },
  { code: "DTW", name: "Detroit Metropolitan Wayne County", city: "Detroit", state: "MI" },
  { code: "EWR", name: "Newark Liberty International", city: "Newark", state: "NJ" },
  { code: "FLL", name: "Fort Lauderdale-Hollywood International", city: "Fort Lauderdale", state: "FL" },
  { code: "GEG", name: "Spokane International", city: "Spokane", state: "WA" },
  { code: "HOU", name: "William P. Hobby Airport", city: "Houston", state: "TX" },
  { code: "HPN", name: "Westchester County Airport", city: "White Plains", state: "NY" },
  { code: "IAD", name: "Washington Dulles International", city: "Washington", state: "DC" },
  { code: "IAH", name: "George Bush Intercontinental", city: "Houston", state: "TX" },
  { code: "IND", name: "Indianapolis International", city: "Indianapolis", state: "IN" },
  { code: "JAX", name: "Jacksonville International", city: "Jacksonville", state: "FL" },
  { code: "JFK", name: "John F. Kennedy International", city: "New York", state: "NY" },
  { code: "LAS", name: "Harry Reid International", city: "Las Vegas", state: "NV" },
  { code: "LAX", name: "Los Angeles International", city: "Los Angeles", state: "CA" },
  { code: "LGA", name: "LaGuardia Airport", city: "New York", state: "NY" },
  { code: "MCO", name: "Orlando International", city: "Orlando", state: "FL" },
  { code: "MDW", name: "Chicago Midway International", city: "Chicago", state: "IL" },
  { code: "MEM", name: "Memphis International", city: "Memphis", state: "TN" },
  { code: "MIA", name: "Miami International", city: "Miami", state: "FL" },
  { code: "MKE", name: "Milwaukee Mitchell International", city: "Milwaukee", state: "WI" },
  { code: "MSP", name: "Minneapolis-Saint Paul International", city: "Minneapolis", state: "MN" },
  { code: "MSY", name: "Louis Armstrong New Orleans International", city: "New Orleans", state: "LA" },
  { code: "OAK", name: "Oakland International", city: "Oakland", state: "CA" },
  { code: "ORD", name: "O'Hare International", city: "Chicago", state: "IL" },
  { code: "ORF", name: "Norfolk International", city: "Norfolk", state: "VA" },
  { code: "PBI", name: "Palm Beach International", city: "West Palm Beach", state: "FL" },
  { code: "PDX", name: "Portland International", city: "Portland", state: "OR" },
  { code: "PHL", name: "Philadelphia International", city: "Philadelphia", state: "PA" },
  { code: "PHX", name: "Phoenix Sky Harbor International", city: "Phoenix", state: "AZ" },
  { code: "PIT", name: "Pittsburgh International", city: "Pittsburgh", state: "PA" },
  { code: "PVD", name: "T.F. Green Airport", city: "Providence", state: "RI" },
  { code: "RDU", name: "Raleigh-Durham International", city: "Raleigh", state: "NC" },
  { code: "RSW", name: "Southwest Florida International", city: "Fort Myers", state: "FL" },
  { code: "SAN", name: "San Diego International", city: "San Diego", state: "CA" },
  { code: "SAT", name: "San Antonio International", city: "San Antonio", state: "TX" },
  { code: "SDF", name: "Louisville Muhammad Ali International", city: "Louisville", state: "KY" },
  { code: "SEA", name: "Seattle-Tacoma International", city: "Seattle", state: "WA" },
  { code: "SFO", name: "San Francisco International", city: "San Francisco", state: "CA" },
  { code: "SJC", name: "Norman Y. Mineta San José International", city: "San Jose", state: "CA" },
  { code: "SJU", name: "Luis Muñoz Marín International", city: "San Juan", state: "PR" },
  { code: "SLC", name: "Salt Lake City International", city: "Salt Lake City", state: "UT" },
  { code: "SMF", name: "Sacramento International", city: "Sacramento", state: "CA" },
  { code: "STL", name: "St. Louis Lambert International", city: "St. Louis", state: "MO" },
  { code: "TPA", name: "Tampa International", city: "Tampa", state: "FL" },
  { code: "TUL", name: "Tulsa International", city: "Tulsa", state: "OK" },
  { code: "TUS", name: "Tucson International", city: "Tucson", state: "AZ" },
];

export function getAirport(code: string): Airport | undefined {
  return AIRPORTS.find((a) => a.code === code);
}

export function searchAirports(query: string): Airport[] {
  const q = query.toLowerCase();
  return AIRPORTS.filter(
    (a) =>
      a.code.toLowerCase().includes(q) ||
      a.city.toLowerCase().includes(q) ||
      a.name.toLowerCase().includes(q) ||
      a.state.toLowerCase().includes(q)
  );
}
