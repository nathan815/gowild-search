import nodemailer from "nodemailer";
import { GoWildFlight } from "./frontier-api";

function formatTime(iso: string): string {
  try {
    return new Date(iso).toLocaleTimeString("en-US", {
      hour: "numeric",
      minute: "2-digit",
      hour12: true,
      timeZone: "UTC",
    });
  } catch {
    return iso;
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

function buildEmailBody(flights: GoWildFlight[], origin: string, destination?: string): string {
  const lines = flights.map((f) => {
    const price = f.totalGoWild != null ? `$${f.totalGoWild.toFixed(2)} (taxes only)` : "GoWild eligible";
    const stops = f.stops === 0 ? "Nonstop" : `${f.stops} stop${f.stops > 1 ? "s" : ""}`;
    return `  • ${f.origin} → ${f.destination}  ${formatDate(f.departureDate)}  ${formatTime(f.departureTime)} → ${formatTime(f.arrivalTime)}  ${stops}  ${price}`;
  });

  return [
    `🛫 GoWild flights found: ${origin}${destination ? " → " + destination : " (all destinations)"}`,
    "",
    ...lines,
    "",
    "Book now at https://www.flyfrontier.com",
    "",
    "— GoWild Search (your personal watcher)",
  ].join("\n");
}

export async function sendEmailAlert(
  to: string,
  flights: GoWildFlight[],
  origin: string,
  destination?: string
): Promise<void> {
  const smtpUrl = process.env.SMTP_URL;
  if (!smtpUrl) {
    console.warn("SMTP_URL not set — skipping email alert");
    return;
  }

  const transporter = nodemailer.createTransport(smtpUrl);

  const subject =
    flights.length === 1
      ? `GoWild: ${flights[0].origin} → ${flights[0].destination} on ${formatDate(flights[0].departureDate)}`
      : `GoWild: ${flights.length} flights found from ${origin}`;

  await transporter.sendMail({
    from: process.env.SMTP_FROM ?? "gowild-search@localhost",
    to,
    subject,
    text: buildEmailBody(flights, origin, destination),
  });
}
