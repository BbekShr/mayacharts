import { describe, expect, it } from "vitest";
import { render, renderParts } from "../src/index.ts";
import type { ChartSpec } from "../src/core/types.ts";

const regions = ["East", "West", "North"];
const data = Array.from({ length: 60 }, (_, i) => ({
  region: regions[i % 3]!,
  item: `item${i}`,
  chan: i % 2 ? "online" : "store",
  sales: 100 + ((i * 37) % 50),
}));
const spec: ChartSpec = { type: "beeswarm", x: "region", y: "sales", name: "item", data };
const svg = (s: ChartSpec, view?: { hidden: string[] }) => renderParts(s, view ? { view } : {}).svg;
const dots = (s: string) => [...s.matchAll(/<circle data-maya="mark"[^>]*>/g)].map((m) => m[0]);
const num = (t: string, a: string) => Number(new RegExp(` ${a}="([^"]+)"`).exec(t)![1]);

describe("beeswarm", () => {
  it("draws one dot per row with the payload", () => {
    const s = svg(spec);
    const d = dots(s);
    expect(d).toHaveLength(60);
    expect(d[0]).toContain('data-key="~item0"');
    expect(d[0]).toContain('data-x="item0"');
    expect(d[0]).toContain('data-y="100"');
    expect(d[0]).toContain('data-f="100"');
    expect(d[0]).toContain('data-s="0"');
  });
  it("marks group holds only keyed children", () => {
    const g = svg(spec).match(/<g data-maya="marks">(.*?)<\/g>/s)![1]!;
    expect(g.match(/<\w+ /g)!.length).toBe(g.match(/data-key=/g)!.length);
  });
  it("circles do not overlap within a swarm when there is room", () => {
    const d = dots(svg({ ...spec, data: data.slice(0, 15) }));
    const p = d.map((t) => [num(t, "cx"), num(t, "cy"), num(t, "r")] as const);
    for (let i = 0; i < p.length; i++)
      for (let j = i + 1; j < p.length; j++) {
        const [a, b] = [p[i]!, p[j]!];
        if (Math.abs(a[1] - b[1]) > 60) continue;
        expect(Math.hypot(a[0] - b[0], a[1] - b[1])).toBeGreaterThanOrEqual(a[2] * 2 - 0.2);
      }
  });
  it("colours by series slot and honours hidden series", () => {
    const s = { ...spec, series: "chan" };
    const d = dots(svg(s));
    expect(d[0]).toContain('data-series="store"');
    expect(d[1]).toContain('data-s="1"');
    expect(dots(svg(s, { hidden: ["online"] }))).toHaveLength(30);
  });
  it("without x draws one swarm across the middle and no left band", () => {
    const s: ChartSpec = { type: "beeswarm", y: "sales", data };
    const d = dots(svg(s));
    expect(d).toHaveLength(60);
    expect(svg(s)).toContain("data-maya=");
    const ys = d.map((t) => num(t, "cy"));
    expect(Math.abs((Math.min(...ys) + Math.max(...ys)) / 2 - 150)).toBeLessThan(10);
  });
  it("duplicate names get distinct keys; no name keys by row index", () => {
    const dup = svg({ ...spec, data: data.map((r) => ({ ...r, item: "same" })) });
    const keys = dots(dup).map((t) => /data-key="([^"]+)"/.exec(t)![1]);
    expect(new Set(keys).size).toBe(60);
    const { name: _n, ...noName } = spec;
    const bare = dots(svg(noName)).find((t) => t.includes('data-c="4"'))!;
    expect(bare).toContain('data-key="~%234"');
    expect(bare).toContain('data-x="West"');
  });
  it("dots draw no hit rects (the tooltip picks the nearest dot)", () => {
    expect(svg(spec)).not.toContain(`data-maya="hit"`);
  });
  it("skips null and non-numeric values; empty data renders the empty state", () => {
    const s = svg({
      ...spec,
      data: [...data.slice(0, 3), { region: "East", item: "n", sales: null }],
    });
    expect(dots(s)).toHaveLength(3);
    expect(svg({ ...spec, data: [] })).toContain('data-maya="empty"');
  });
  it("single row, negative and zero values render", () => {
    expect(dots(svg({ ...spec, data: [data[0]!] }))).toHaveLength(1);
    const neg = svg({
      ...spec,
      data: [
        { region: "a", item: "p", sales: -5 },
        { region: "a", item: "q", sales: 0 },
      ],
    });
    expect(dots(neg)).toHaveLength(2);
    expect(dots(neg)[0]).toContain('data-neg=""');
  });
  it("yDomain clips", () => {
    expect(dots(svg({ ...spec, yDomain: [100, 110] })).length).toBeLessThan(60);
  });
  it("a swarm taller than its band is clamped inside the plot", () => {
    const many = Array.from({ length: 400 }, (_, i) => ({ region: "a", item: `p${i}`, sales: 50 }));
    const d = dots(render({ ...spec, data: many }, { width: 400, height: 120 }));
    expect(d).toHaveLength(400);
    for (const t of d) expect(num(t, "cy")).toBeGreaterThan(0);
  });
  it("escapes hostile strings", () => {
    const evil = `"><script>x</script>`;
    const s = svg({ ...spec, data: [{ region: evil, item: evil, sales: 1 }] });
    expect(s).not.toContain("<script>");
  });
  it("is deterministic", () => {
    expect(render(spec)).toBe(render(spec));
  });
  it("validation: x is optional, y required, horizontal rejected", () => {
    expect(() => render({ type: "beeswarm", y: "sales", data })).not.toThrow();
    expect(() => render({ type: "beeswarm", x: "region", data } as unknown as ChartSpec)).toThrow();
    expect(() => render({ ...spec, horizontal: true })).toThrow();
  });
  it("tied values stay near-linear (dodge checks the 50 most recent neighbours)", () => {
    // A ratio, not a wall clock: host load scales both sides. 4x the ties costs about 4x when linear, about 16x when quadratic.
    const mk = (n: number) => {
      const ties = Array.from({ length: n }, (_, i) => ({ item: `i${i}`, sales: 0 }));
      return () => render({ type: "beeswarm", y: "sales", name: "item", data: ties });
    };
    const [small, big] = [mk(1250), mk(5000)];
    const time = (f: () => unknown) => {
      const t = performance.now();
      f();
      return performance.now() - t;
    };
    small();
    big();
    // Interleaved, so a load spike hits both sides; the best of each is the least disturbed run.
    let [a, b] = [Infinity, Infinity];
    for (let i = 0; i < 5; i++) {
      a = Math.min(a, time(small));
      b = Math.min(b, time(big));
    }
    expect(b / a).toBeLessThan(9);
  }, 30_000);

  it("past MAX_MARKS draws a violin of cells per band whose counts sum to the rows", () => {
    const big = Array.from({ length: 30000 }, (_, i) => ({
      region: regions[i % 3]!,
      sales: 100 + ((i * 7919) % 1000) / 10,
    }));
    const out = renderParts({ type: "beeswarm", x: "region", y: "sales", data: big });
    const rects = [...out.svg.matchAll(/<rect data-maya="mark"[^>]*>/g)].map((m) => m[0]);
    expect(dots(out.svg)).toHaveLength(0);
    expect(rects.length).toBeGreaterThan(0);
    expect(rects.length).toBeLessThanOrEqual(10000);
    expect(rects.reduce((t, r) => t + num(r, "data-y"), 0)).toBe(30000);
    expect(rects[0]).toMatch(/data-x="East, sales [^"]+ to [^"]+"/);
    expect(rects[0]).toMatch(/data-f="[\d,]+ points?"/);
    expect(out.svg).toContain("density cells");
    expect(out.legend).toContain('data-maya="ramp"');
  });

  it("one band with no x past the cap draws a single violin", () => {
    const big = Array.from({ length: 12000 }, (_, i) => ({ sales: (i * 31) % 997 }));
    const out = svg({ type: "beeswarm", y: "sales", data: big });
    expect(out).toContain("<rect");
  });
});

describe("beeswarm row-pass cache", () => {
  it("a window change on one data array draws like a fresh array", () => {
    const rows = () =>
      ["a", "b", "c"].flatMap((g, k) =>
        Array.from({ length: 8 }, (_, i) => ({ g, v: 1 + k * 50 + i })),
      );
    const mk = (data: object[]) =>
      ({ type: "beeswarm", x: "g", y: "v", data }) as unknown as ChartSpec;
    const shared = rows();
    for (const w of [
      [1, 2],
      [0, 1],
      [1, 2],
    ] as [number, number][])
      expect(render(mk(shared), { view: { window: w } })).toBe(
        render(mk(rows()), { view: { window: w } }),
      );
  });
});

describe("beeswarm M2", () => {
  const rows = Array.from({ length: 12 }, (_, i) => ({
    p: `p${i}`,
    fam: i % 2 ? "Outer" : "Bottoms",
    kind: i % 3 ? "Hoody" : "Tee",
    price: 10 * 2 ** (i % 6),
    sales: 100 * (i + 1),
    units: 10,
  }));
  const base: ChartSpec = { type: "beeswarm", x: "fam", y: "price", name: "p", data: rows };
  it("log axis spaces values by decade", () => {
    const cx = (s: string) => dots(s).map((d) => num(d, "cx"));
    const lin = cx(svg(base));
    const log = cx(svg({ ...base, yScale: "log" }));
    expect(svg({ ...base, yScale: "log" })).toContain('data-log="x"');
    // 10, 20, 40, 80 are evenly spaced on a log axis, not on a linear one.
    const at = (xs: number[], v: number) => xs[rows.findIndex((r) => r.price === v)]!;
    const d = (xs: number[]) => (at(xs, 40) - at(xs, 20)) / (at(xs, 20) - at(xs, 10));
    expect(d(log)).toBeCloseTo(1, 1);
    expect(d(lin)).toBeGreaterThan(1.5);
  });
  it("size scales the radius by sqrt", () => {
    const r = dots(svg({ ...base, size: "sales" })).map((d) => num(d, "r"));
    expect(Math.max(...r)).toBeGreaterThan(Math.min(...r) + 2);
    expect(new Set(dots(svg(base)).map((d) => num(d, "r"))).size).toBe(1);
  });
  it("tooltip.fields and ratios land in data-more", () => {
    const s = svg({
      ...base,
      tooltip: { fields: ["units", { field: "ppu", ratio: ["sales", "units"] }] },
    });
    expect(dots(s)[0]).toContain('data-more="units\t10\nppu\t10"');
  });
  it("rules draw across the bottom value axis", () => {
    const s = svg({ ...base, rules: [{ y: 12, label: "Median" }, "mean"] });
    const lines = [...s.matchAll(/<g data-maya="rules"[^>]*>(.*?)<\/g>/gs)].flatMap((m) => [
      ...m[1]!.matchAll(/<line [^>]*>/g),
    ]);
    expect(lines).toHaveLength(2);
    for (const [l] of lines) expect(num(l, "x1")).toBe(num(l, "x2"));
  });
  it("select { peers } marks every dot, and lights the peers with their mean", () => {
    const s: ChartSpec = { ...base, select: { peers: "kind" } };
    expect(dots(svg(s)).every((d) => / data-peer="(Hoody|Tee)"/.test(d))).toBe(true);
    expect(svg(s)).not.toContain("data-peer-on");
    const on = renderParts(s, { view: { peers: "Tee" } }).svg;
    const lit = dots(on).filter((d) => d.includes("data-peer-on"));
    expect(lit).toHaveLength(rows.filter((r) => r.kind === "Tee").length);
    expect(on).toContain("<line data-peer-mean");
    expect(on).toMatch(/<text[^>]*data-key="peer~mean"[^>]*>Tee average/); // through ctx.label
  });
});
