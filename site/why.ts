import "mayacharts/element";
import { makeFunnel, mulberry32 } from "./data.ts";
import { theme } from "./theme.ts";
import type { ChartSpec } from "../src/index.ts";

type Chart = HTMLElement & { spec: ChartSpec };
const $ = <T extends HTMLElement>(id: string) => document.getElementById(id) as T;
theme();

// CSP: count every report the browser files against this page, and say what the last one was.
let reports = 0;
const csp = $("csp-out");
const say = (last: string): void => {
  csp.textContent = `Reports filed against this page: ${reports}. ${last}`;
};
document.addEventListener("securitypolicyviolation", (e) => {
  reports++;
  say(`Last: ${e.violatedDirective} blocked it.`);
});
say("Nothing tried yet.");
$("try-style").addEventListener("click", () => {
  const s = document.createElement("style");
  s.textContent = "body { outline: 4px solid red }";
  document.head.append(s);
});
$("try-html").addEventListener("click", () => {
  try {
    document.createElement("div").innerHTML = "<b>plain string</b>";
    say("This browser did not enforce Trusted Types, so the string was accepted.");
  } catch {
    // The report above says it: the event lands after this catch and writes the line.
  }
});

$<Chart>("csp-chart").spec = {
  type: "bar",
  title: "Shoppers left at each stage",
  x: "stage",
  y: "users",
  labels: true,
  format: "compact",
  data: makeFunnel(11),
};

// Accessibility: the chart's own live region and data table, shown on the page.
const a11y = $<Chart>("a11y-chart");
a11y.spec = {
  type: "bar",
  title: "Orders per month",
  x: "month",
  y: "orders",
  // Every month present: a gap on a page about proof reads as a bug.
  data: ((rnd) =>
    Array.from({ length: 12 }, (_, m) => ({
      month: `2025-${String(m + 1).padStart(2, "0")}`,
      orders: Math.round(900 + rnd() * 700 + m * 40),
    })))(mulberry32(5)),
};
// The live region is static but the shell may not exist yet, so watch the whole shadow root.
if (a11y.shadowRoot)
  new MutationObserver(() => {
    const said = a11y.shadowRoot?.querySelector("[data-maya=live]")?.textContent;
    if (said) $("announce").textContent = `Announced: ${said}`;
  }).observe(a11y.shadowRoot, { childList: true, characterData: true, subtree: true });
const out = $("table-out");
const btn = $("show-table");
// The element inserts its table when the browser is idle, so a click can come first: wait for it.
const table = async (): Promise<Element | null | undefined> => {
  for (let i = 0; i < 30; i++) {
    const t = a11y.shadowRoot?.querySelector("table.maya-sr");
    if (t) return t;
    await new Promise((r) => setTimeout(r, 100));
  }
};
btn.addEventListener("click", async () => {
  const open = btn.getAttribute("aria-expanded") !== "true";
  btn.setAttribute("aria-expanded", String(open));
  btn.textContent = open ? "Hide the data table" : "Show the data table";
  out.hidden = !open;
  const t = open && (await table());
  if (t) {
    const copy = t.cloneNode(true) as HTMLElement;
    copy.classList.remove("maya-sr");
    out.replaceChildren(copy);
  }
});

// Scale: starts with 2,000 rows, then builds a million here and times the draw to the next painted frame.
const big = $<Chart>("scale-chart");
const scaleOut = $("scale-out");
const readings = (n: number): ChartSpec => {
  const rnd = mulberry32(7);
  const t0 = Date.UTC(2025, 0, 1);
  const data = Array.from({ length: n }, (_, i) => ({
    t: t0 + i * 6e4,
    v: Math.round(50 + 30 * Math.sin(i / (n / 10)) + rnd() * 20),
  }));
  return { type: "line", title: "One reading a minute", x: "t", xType: "time", y: "v", data };
};
big.spec = readings(2000);
scaleOut.textContent = "Showing 2,000 rows.";
$("draw-1m").addEventListener("click", async () => {
  scaleOut.textContent = "Building rows...";
  await new Promise((r) => setTimeout(r));
  const spec = readings(1e6);
  const start = performance.now();
  big.spec = spec;
  await new Promise((r) => requestAnimationFrame(() => requestAnimationFrame(r)));
  const ms = Math.round(performance.now() - start);
  const marks = big.shadowRoot?.querySelectorAll("[data-maya=mark]").length ?? 0;
  scaleOut.textContent = `${spec.data.length.toLocaleString("en-US")} rows handed to the chart and painted in ${ms} ms on this machine. ${marks.toLocaleString("en-US")} marks drawn.`;
});
