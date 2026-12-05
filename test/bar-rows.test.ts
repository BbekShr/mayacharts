import { createHash } from "node:crypto";
import { existsSync, readFileSync, writeFileSync } from "node:fs";
import { expect, it } from "vitest";
import { render } from "../src/core/render.ts";
import type { Row } from "../src/core/types.ts";

// The high-cardinality bar row pass (shape.ts group) must draw what the general reducer path drew.
// Golden hashes were taken before the typed-array pass existed; a drift here is a behaviour change.
let seed = 11;
const rnd = () => ((seed = (seed * 16807) % 2147483647) - 1) / 2147483646;
const mix = (): number | null => {
  const r = rnd();
  return r < 0.1 ? null : r < 0.4 ? -(rnd() * 100) : rnd() * 100;
};
const data: Row[] = Array.from({ length: 3000 }, (_, i) => ({
  c: "k" + Math.floor(rnd() ** 2 * 400),
  d: new Date(Date.UTC(2024, 0, 1) + (i % 90) * 864e5).toISOString().slice(0, 10),
  v: mix(),
}));
data.push({ c: "only-text", d: "2024-06-01", v: null }, { c: "negzero", d: "2024-06-02", v: -0 });
const wide: Row[] = Array.from({ length: 30000 }, (_, i) => ({ c: "id" + (i % 12000), v: mix() }));
const specs: Record<string, [object, Row[]]> = {};
for (const a of ["sum", "mean", "count", "min", "max"]) {
  const opts = {
    plain: {},
    sort: { sort: "desc" },
    asc: { sort: "asc", limit: 12 },
    limit: { limit: 5 },
    noOther: { limit: 5, other: false },
    horiz: { horizontal: true },
    time: { x: "d" },
    xtime: { x: "d", xType: "time" },
  };
  for (const [n, o] of Object.entries(opts)) specs[`${a}-${n}`] = [{ aggregate: a, ...o }, data];
  specs[`${a}-capped`] = [{ aggregate: a }, wide];
  specs[`${a}-capped-sort`] = [{ aggregate: a, sort: "asc" }, wide];
}
const out: Record<string, string> = {};
for (const [k, [o, d]] of Object.entries(specs)) {
  const svg = render({ type: "bar", x: "c", y: "v", ...o, data: d } as never, {
    width: 640,
    height: 320,
  });
  out[k] = createHash("sha1").update(svg).digest("hex");
}
const file = new URL("./golden/bar-rows.json", import.meta.url);
if (process.env.GOLDEN && !existsSync(file)) writeFileSync(file, JSON.stringify(out, null, 1));

it("bar row pass output is byte-identical to the general path", () => {
  expect(out).toEqual(JSON.parse(readFileSync(file, "utf8")));
});
