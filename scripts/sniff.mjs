/**
 * Playwright sniffer: loads Frontier flight search, intercepts all
 * XHR/fetch calls, captures the GoWild API endpoint + full request/response.
 *
 * Usage: node scripts/sniff.mjs [origin] [destination] [date]
 * Example: node scripts/sniff.mjs DEN LAX 2026-06-18
 */
import { chromium } from "playwright";

const [, , origin = "DEN", dest = "LAX", date = new Date().toISOString().slice(0, 10)] = process.argv;
const url = `https://booking.flyfrontier.com/Flight/InternalSelect?o1=${origin}&d1=${dest}&dd1=${date}&ADT=1&CHD=0&INF=0&mon=true&promo=&wp=false`;

console.log("Opening:", url);

const browser = await chromium.launch({ headless: true, ignoreDefaultArgs: ["--disable-extensions"] });
const context = await browser.newContext({
  ignoreHTTPSErrors: true,
  userAgent: "Mozilla/5.0 (Macintosh; Intel Mac OS X 10_15_7) AppleWebKit/537.36 (KHTML, like Gecko) Chrome/124.0.0.0 Safari/537.36",
  locale: "en-US",
  viewport: { width: 1280, height: 800 },
});

const captured = [];

context.on("request", (req) => {
  const u = req.url();
  if (
    (u.includes("flyfrontier") || u.includes("frontierairlines")) &&
    (u.includes("flight") || u.includes("avail") || u.includes("search") || u.includes("offer") || u.includes("token"))
  ) {
    console.log("\n→ REQUEST:", req.method(), u.replace(/^https?:\/\//, ""));
    const hdrs = req.headers();
    const relevant = Object.entries(hdrs).filter(([k]) =>
      ["authorization", "ocp-apim", "frontiertoken", "content-type", "x-", "user-agent"].some((p) => k.toLowerCase().includes(p))
    );
    if (relevant.length) console.log("  headers:", Object.fromEntries(relevant));
    const post = req.postDataBuffer();
    if (post) console.log("  body:", post.toString("utf8").slice(0, 500));
  }
});

context.on("response", async (res) => {
  const u = res.url();
  if (
    (u.includes("flyfrontier") || u.includes("frontierairlines")) &&
    (u.includes("flight") || u.includes("avail") || u.includes("search") || u.includes("offer") || u.includes("token"))
  ) {
    console.log("\n← RESPONSE:", res.status(), u.replace(/^https?:\/\//, ""));
    try {
      const body = await res.body();
      const text = body.toString("utf8");
      let parsed;
      try { parsed = JSON.parse(text); } catch { parsed = null; }
      if (parsed) {
        const snippet = JSON.stringify(parsed, null, 2).slice(0, 2000);
        console.log("  body (JSON):", snippet);
        captured.push({ url: u, data: parsed });
      } else {
        // Look for embedded FlightData
        const m = text.match(/FlightData\s*=\s*'([\s\S]*?)';/);
        if (m) {
          const fd = JSON.parse(m[1]);
          console.log("  FlightData (embedded JSON):", JSON.stringify(fd, null, 2).slice(0, 2000));
          captured.push({ url: u, flightData: fd });
        } else {
          console.log("  body (text):", text.slice(0, 300));
        }
      }
    } catch (e) {
      console.log("  (could not read body):", e.message);
    }
  }
});

const page = await context.newPage();

try {
  console.log("Navigating…");
  await page.goto(url, { waitUntil: "domcontentloaded", timeout: 30000 });

  // Wait for flight data to appear
  await page.waitForTimeout(5000);

  // Try to extract embedded FlightData from the page
  const fd = await page.evaluate(() => {
    // Check for embedded JSON
    const scripts = Array.from(document.scripts);
    for (const s of scripts) {
      const m = s.textContent?.match(/FlightData\s*=\s*'([\s\S]*?)';/);
      if (m) { try { return JSON.parse(m[1]); } catch { return null; } }
    }
    // Check for window.FlightData
    return window.FlightData ?? null;
  });

  if (fd) {
    console.log("\n✅ Found embedded FlightData:", JSON.stringify(fd, null, 2).slice(0, 3000));
  }

  // Look for PX headers in cookies
  const cookies = await context.cookies();
  const pxCookies = cookies.filter((c) => c.name.startsWith("_px"));
  if (pxCookies.length) {
    console.log("\n🔐 PerimeterX cookies:", pxCookies.map((c) => `${c.name}=${c.value.slice(0, 20)}…`));
  }

  if (captured.length === 0) {
    console.log("\n⚠️  No API calls captured. Page may have redirected or requires interaction.");
    const title = await page.title();
    const html = await page.content();
    console.log("  Page title:", title);
    console.log("  Page length:", html.length, "bytes");
    console.log("  Contains 'flight':", html.toLowerCase().includes("flight"));
    console.log("  Contains 'captcha':", html.toLowerCase().includes("captcha"));
    console.log("  Contains 'perimeterx':", html.toLowerCase().includes("perimeterx"));
  }

} catch (err) {
  console.error("Error:", err.message);
} finally {
  await browser.close();
}
