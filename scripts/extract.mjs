/**
 * Extract FlightData from the Frontier booking page and print the full JSON
 * including GoWild fare fields.
 */
import { chromium } from "playwright";

const [, , origin = "DEN", dest = "LAX", date = new Date().toISOString().slice(0, 10)] = process.argv;
const url = `https://booking.flyfrontier.com/Flight/InternalSelect?o1=${origin}&d1=${dest}&dd1=${date}&ADT=1&CHD=0&INF=0&mon=true&promo=&wp=false`;

console.log("Opening:", url);

const browser = await chromium.launch({ headless: true });
const context = await browser.newContext({
  ignoreHTTPSErrors: true,
  userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  locale: "en-US",
  viewport: { width: 1280, height: 800 },
});

const page = await context.newPage();
await page.goto(url, { waitUntil: "networkidle", timeout: 30000 });

// Get the full HTML
const html = await page.content();

// Try all patterns for embedded flight data
const patterns = [
  /var FlightData\s*=\s*'([\s\S]*?)';/,
  /FlightData\s*=\s*'([\s\S]*?)';/,
  /var FlightData\s*=\s*"([\s\S]*?)";/,
  /FlightData\s*=\s*JSON\.parse\('([\s\S]*?)'\)/,
  /window\.FlightData\s*=\s*(\{[\s\S]*?\});/,
];

let flightData = null;
for (const pat of patterns) {
  const m = html.match(pat);
  if (m) {
    try {
      const raw = m[1].replace(/\\'/g, "'").replace(/\\"/g, '"');
      flightData = JSON.parse(raw);
      console.log("✅ Matched pattern:", pat.toString().slice(0, 60));
      break;
    } catch (e) {
      console.log("Pattern matched but parse failed:", e.message.slice(0, 80));
    }
  }
}

if (!flightData) {
  // Try to find it via page evaluate
  flightData = await page.evaluate(() => {
    return window.FlightData || window.flightData || null;
  });
  if (flightData) console.log("✅ Found via window.FlightData");
}

if (!flightData) {
  // Search for any JSON-like large objects in scripts
  const scripts = await page.$$eval("script:not([src])", (els) =>
    els.map((e) => e.textContent || "").filter((t) => t.length > 500)
  );
  for (const s of scripts) {
    if (s.includes("goWild") || s.includes("GoWild") || s.includes("discountDen")) {
      console.log("Found script with GoWild mention:", s.slice(0, 500));
    }
    const m = s.match(/"flights"\s*:\s*\[/);
    if (m) {
      console.log("Found script with 'flights' array:", s.slice(0, 800));
    }
  }
  console.log("\n❌ Could not extract FlightData");
  console.log("Page title:", await page.title());
  console.log("HTML length:", html.length);

  // Look for any goWild mentions in html
  const gwIdx = html.toLowerCase().indexOf("gowild");
  if (gwIdx > -1) {
    console.log("\nGoWild mention found at index", gwIdx, ":");
    console.log(html.slice(Math.max(0, gwIdx - 100), gwIdx + 500));
  } else {
    console.log("No 'gowild' in page HTML");
  }

  // Check for discountDen
  const ddIdx = html.toLowerCase().indexOf("discountden");
  if (ddIdx > -1) {
    console.log("\ndiscountDen mention found at index", ddIdx, ":");
    console.log(html.slice(Math.max(0, ddIdx - 100), ddIdx + 500));
  }
} else {
  const json = JSON.stringify(flightData, null, 2);
  console.log("\n=== FlightData (first 5000 chars) ===");
  console.log(json.slice(0, 5000));

  // Find GoWild flights specifically
  const allText = JSON.stringify(flightData);
  const gwIdx = allText.toLowerCase().indexOf("gowild");
  if (gwIdx > -1) {
    console.log("\n=== GoWild section ===");
    console.log(allText.slice(Math.max(0, gwIdx - 200), gwIdx + 1000));
  } else {
    console.log("\n⚠️  No 'goWild' field found in FlightData");
    console.log("Top-level keys:", Object.keys(flightData));
  }
}

await browser.close();
