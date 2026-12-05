import { describe, expect, it } from "vitest";
import "../src/hierarchy.ts";
import { renderParts } from "../src/core/render.ts";
import { MayaSpecError } from "../src/core/validate.ts";
import type { ChartSpec } from "../src/core/types.ts";

const data = [
  { g: "A", n: "a1", v: 30 },
  { g: "A", n: "a2", v: 10 },
  { g: "B", n: "b1", v: 40 },
  { g: "C", n: "c1", v: 20 },
  { g: "C", n: "c2", v: 5 },
  { g: "C", n: "c1", v: 10 },
];
const tm: ChartSpec = { type: "treemap", path: ["g", "n"], y: "v", data };
const sb: ChartSpec = { ...tm, type: "sunburst" };

const tags = (svg: string, tag: string) =>
  [...svg.matchAll(new RegExp(`<${tag} data-maya="mark"[^>]*>`, "g"))].map((m) => m[0]);
const at = (s: string, a: string) => new RegExp(` ${a}="([^"]*)"`).exec(s)![1]!;
const nums = (s: string, ...a: string[]) => a.map((k) => +at(s, k));
const W = 640;
const H = 320;

describe("treemap", () => {
  const svg = renderParts(tm).svg;
  const tiles = tags(svg, "rect");
  it("tiles fill the plot within 1%, all inside", () => {
    let area = 0;
    for (const t of tiles) {
      const [x, y, w, h] = nums(t, "x", "y", "width", "height");
      area += w! * h!;
      expect(x).toBeGreaterThanOrEqual(0);
      expect(y).toBeGreaterThanOrEqual(0);
      expect(x! + w!).toBeLessThanOrEqual(W + 0.01);
      expect(y! + h!).toBeLessThanOrEqual(H + 0.01);
    }
    expect(Math.abs(area - W * H) / (W * H)).toBeLessThan(0.01);
  });
  it("keys are unique and start with h~", () => {
    const keys = tiles.map((t) => at(t, "data-key"));
    expect(new Set(keys).size).toBe(tiles.length);
    expect(tiles.length).toBe(5);
    for (const k of keys) expect(k.startsWith("h~")).toBe(true);
  });
  it("data-s is the top-level index", () => {
    const s = Object.fromEntries(tiles.map((t) => [at(t, "data-x"), at(t, "data-s")]));
    expect(s["A › a1"]).toBe("0");
    expect(s["B › b1"]).toBe("1");
    expect(s["C › c2"]).toBe("2");
  });
  it("aggregates leaves (sum and mean)", () => {
    const v = (spec: ChartSpec) =>
      Object.fromEntries(
        tags(renderParts(spec).svg, "rect").map((t) => [at(t, "data-x"), at(t, "data-y")]),
      );
    expect(v(tm)["C › c1"]).toBe("30");
    expect(v({ ...tm, aggregate: "mean" })["C › c1"]).toBe("15");
  });
  it("rejects non-positive values", () => {
    const bad = { ...tm, data: [...data, { g: "D", n: "d", v: -1 }] };
    try {
      renderParts(bad);
      expect.unreachable();
    } catch (e) {
      expect(e).toBeInstanceOf(MayaSpecError);
      expect((e as MayaSpecError).code).toBe("non-positive-value");
    }
  });
  it("handles __proto__ names", () => {
    const s = renderParts({
      ...tm,
      data: [
        { g: "__proto__", n: "x", v: 3 },
        { g: "b", n: "__proto__", v: 1 },
      ],
    }).svg;
    expect(tags(s, "rect").length).toBe(2);
  });
  it("snapshot of a 2-level treemap", () => {
    const s = renderParts({
      type: "treemap",
      path: ["g", "n"],
      y: "v",
      data: [
        { g: "A", n: "a", v: 3 },
        { g: "B", n: "b", v: 1 },
      ],
    }).svg;
    expect(tags(s, "rect")).toMatchInlineSnapshot(`
      [
        "<rect data-maya="mark" data-key="h~A~a" data-c="0" data-s="0" data-x="A › a" data-series="" data-y="3" data-f="3" data-depth="2" x="0.5" y="0.5" width="479" height="319"/>",
        "<rect data-maya="mark" data-key="h~B~b" data-c="1" data-s="1" data-x="B › b" data-series="" data-y="1" data-f="1" data-depth="2" x="480.5" y="0.5" width="159" height="319"/>",
      ]
    `);
  });
});

describe("sunburst", () => {
  const svg = renderParts(sb).svg;
  const rings = tags(svg, "circle");
  const start = (c: string) => 90 - +at(c, "stroke-dashoffset");
  const sweep = (c: string) => parseFloat(at(c, "stroke-dasharray"));
  it("one slice per node plus the centre disk, last", () => {
    expect(rings.length).toBe(3 + 5 + 1);
    expect(rings.filter((p) => at(p, "data-depth") === "1").length).toBe(3);
    expect(rings.filter((p) => at(p, "data-depth") === "2").length).toBe(5);
    expect(new Set(rings.map((p) => at(p, "data-key"))).size).toBe(9);
    expect(at(rings.at(-1)!, "data-key")).toBe("h");
    expect(at(rings.at(-1)!, "data-x")).toBe("Total");
    expect(at(rings.at(-1)!, "stroke-dasharray")).toBe("360 0");
  });
  it("slices are dashes in degrees: period 360, each ring closes the circle", () => {
    for (const c of rings) {
      expect(at(c, "pathLength")).toBe("360");
      const [d, g] = at(c, "stroke-dasharray").split(" ").map(Number) as [number, number];
      expect(d + g).toBeCloseTo(360, 1);
    }
    const top = rings.filter((p) => at(p, "data-depth") === "1");
    // 1 px gaps: sweeps fall just short of 360, and slices tile in order from 12 o'clock.
    const total = top.reduce((s, c) => s + sweep(c), 0);
    expect(total).toBeGreaterThan(355);
    expect(total).toBeLessThan(360);
    expect(start(top[0]!)).toBeGreaterThanOrEqual(0);
    expect(start(top[0]!)).toBeLessThan(2);
  });
  it("children sort largest first and tooltips carry their share", () => {
    const c = rings.filter((p) => at(p, "data-key").startsWith("h~C~"));
    expect(c.map((p) => at(p, "data-key"))).toEqual(["h~C~c1", "h~C~c2"]);
    expect(at(c[0]!, "data-f")).toBe("30 · 86% of C");
    expect(
      at(
        rings.find((p) => at(p, "data-key") === "h~B")!,
        "data-f",
      ),
    ).toBe("40 · 35%");
  });
  it("names label the rings and the centre shows the total", () => {
    expect(svg).toContain(">B<");
    expect(svg).toContain(">Total<");
    expect(svg).toContain(">115<");
    expect(renderParts({ ...sb, labels: false }).svg).not.toContain(">B<");
  });
  it("a lone node is a full ring", () => {
    const s = tags(renderParts({ ...sb, data: [{ g: "A", n: "a", v: 1 }] }).svg, "circle");
    expect(s.length).toBe(3);
    expect(at(s[0]!, "stroke-dasharray")).toBe("360 0");
  });
  it("drilled: every level below the branch, the branch is the centre", () => {
    const d = tags(renderParts({ ...sb, drill: true }, { view: { drill: ["C"] } }).svg, "circle");
    expect(d.map((p) => at(p, "data-key"))).toEqual(["h~C~c1", "h~C~c2", "h~C"]);
    expect(at(d[2]!, "data-x")).toBe("C");
    expect(at(d[0]!, "data-depth")).toBe("1");
  });
  it("slivers lump into one Other slice that does not drill", () => {
    const rows = [
      { g: "A", n: "big", v: 1000 },
      ...Array.from({ length: 30 }, (_, i) => ({ g: "A", n: `s${i}`, v: 3 })),
    ];
    const s = tags(renderParts({ ...sb, data: rows, drill: true }).svg, "circle");
    const other = s.filter((c) => / data-other="/.test(c));
    expect(other).toHaveLength(1);
    expect(at(other[0]!, "data-x")).toBe("A › Other (30)");
    // Keyed by the sentinel, not the count, so a new count still sweeps; neutral, no slot.
    expect(at(other[0]!, "data-key")).toBe("h~A~%00other");
    expect(s.map((c) => at(c, "data-key"))).toEqual(["h~A", "h~A~big", "h~A~%00other", "h"]);
  });
  it("a ring of only slivers keeps its largest child as a tick and lumps the rest", () => {
    const rows = Array.from({ length: 1000 }, (_, i) => ({ g: "A", n: `s${i}`, v: 5 }));
    const s = tags(renderParts({ ...sb, data: rows }).svg, "circle");
    expect(s.filter((c) => at(c, "data-depth") === "2").map((c) => at(c, "data-x"))).toEqual([
      "A › s0",
      "A › Other (999)",
    ]);
  });
  it("colour slots follow first appearance, so a rank change keeps every colour", () => {
    const rows = [
      { g: "small", n: "x", v: 1 },
      { g: "big", n: "x", v: 9 },
    ];
    const s = tags(renderParts({ ...sb, data: rows }).svg, "circle");
    const top = s.filter((c) => at(c, "data-depth") === "1");
    expect(top.map((c) => [at(c, "data-x"), at(c, "data-s")])).toEqual([
      ["big", "1"],
      ["small", "0"],
    ]);
    const d = tags(
      renderParts({ ...sb, data: rows, drill: true }, { view: { drill: ["small"] } }).svg,
      "circle",
    );
    expect(d.every((c) => at(c, "data-s") === "0")).toBe(true);
  });
  it("a name runs along the arc, upright, whole or not at all", () => {
    // Twelve 30 degree slices in a 400 px box: the arc holds about 8 characters.
    const rows = Array.from({ length: 12 }, (_, i) => ({
      g: i % 2 ? `Categories ${i}` : `Cat${i}`,
      n: "x",
      v: 1,
    }));
    const svg = renderParts({ ...sb, data: rows, path: ["g"] }, { width: 400, height: 400 }).svg;
    const texts = [...svg.matchAll(/<text[^>]*rotate\((-?[\d.]+)[^>]*>([^<]*)</g)];
    const names = rows.map((r) => r.g);
    expect(texts).toHaveLength(11); // "Categories 11" fits neither way
    for (const [, deg, t] of texts) {
      expect(names).toContain(t); // whole names, never an ellipsis
      // The arc holds "Cat0", straight and never upside down; "Categories 1" only fits along the radius.
      const a = ((+deg! % 360) + 360) % 360;
      if (t!.startsWith("Cat") && t!.length < 6) expect(a <= 90 || a >= 270).toBe(true);
    }
    // Narrower: the long names have no room either way and go unlabelled, never cut.
    const small = renderParts({ ...sb, data: rows, path: ["g"] }, { width: 200, height: 200 }).svg;
    expect([...small.matchAll(/<text[^>]*rotate[^>]*>([^<]*)</g)].map((m) => m[1])).not.toContain(
      "Categories 1",
    );
    expect(small).not.toContain("…");
  });
  it("slices under 6 degrees fold into Other, minAngle overrides", () => {
    // 100 vs 4 x 1: each small slice is 3.5 degrees of the ring.
    const rows = [
      { g: "big", v: 100 },
      ...Array.from({ length: 4 }, (_, i) => ({ g: `s${i}`, v: 1 })),
    ];
    const top = (s: ChartSpec) =>
      tags(renderParts(s).svg, "circle")
        .filter((c) => at(c, "data-depth") === "1")
        .map((c) => at(c, "data-x"));
    const one = { ...sb, path: ["g"], y: "v", data: rows } as ChartSpec;
    expect(top(one)).toEqual(["big", "Other (4)"]);
    expect(top({ ...one, minAngle: 3 })).toEqual(["big", "s0", "s1", "s2", "s3"]);
  });
  it("a slice under 12 degrees draws no children", () => {
    const rows = [
      { g: "big", n: "a", v: 100 },
      { g: "big", n: "b", v: 100 },
      { g: "tiny", n: "a", v: 2 },
      { g: "tiny", n: "b", v: 2 },
    ];
    const depths = (s: ChartSpec) => tags(renderParts(s).svg, "circle").map((c) => at(c, "data-x"));
    // tiny is 7 degrees: drawn, but its two children are not.
    const x = depths({ ...sb, path: ["g", "n"], y: "v", data: rows });
    expect(x).toContain("tiny");
    expect(x.some((n) => n.startsWith("tiny ›"))).toBe(false);
    expect(x.filter((n) => n.startsWith("big ›"))).toHaveLength(2);
  });
  it("depth 1 names carry dark ink", () => {
    const svg = renderParts({ ...sb }).svg;
    expect(/<text[^>]*data-ink[^>]*>[^<]+</.test(svg)).toBe(true);
  });
  it("a drilled branch keeps its colour", () => {
    const d = tags(renderParts({ ...sb, drill: true }, { view: { drill: ["C"] } }).svg, "circle");
    expect(d.map((p) => at(p, "data-s"))).toEqual(["2", "2", "2"]);
    // Shade by depth in the whole tree: the disk is C's own colour, its children step 3 toward the ink.
    expect(d.map((p) => / data-lt="(\d)"/.exec(p)?.[1])).toEqual(["3", "3", undefined]);
  });
});

describe("drill draws one level", () => {
  const many = Array.from({ length: 4 }, (_, g) =>
    Array.from({ length: 30 }, (_, n) => ({ g: `G${g}`, n: `n${n}`, v: 10 + n })),
  ).flat();
  for (const type of ["treemap"] as const) {
    const tag = "rect";
    const spec: ChartSpec = {
      type,
      path: ["g", "n"],
      y: "v",
      data: many,
      drill: true,
      labels: true,
    };
    it(`${type}: root shows only the top level, a drilled view its children`, () => {
      const root = tags(renderParts(spec).svg, tag);
      expect(root.map((t) => at(t, "data-key"))).toEqual(
        ["G0", "G1", "G2", "G3"].map((g) => `h~${g}`),
      );
      expect(root.every((t) => at(t, "data-depth") === "1")).toBe(true);
      const inner = tags(renderParts(spec, { view: { drill: ["G1"] } }).svg, tag);
      expect(inner).toHaveLength(30);
      expect(inner.every((t) => at(t, "data-key").startsWith("h~G1~"))).toBe(true);
    });
  }
  it("treemap top level carries its label", () => {
    const spec: ChartSpec = {
      type: "treemap",
      path: ["g", "n"],
      y: "v",
      data: many,
      drill: true,
      labels: true,
    };
    expect(renderParts(spec).svg).toContain(">G0<");
  });
  it("without drill, tiny leaves are skipped", () => {
    const rows = [
      { g: "A", n: "big", v: 1e6 },
      ...Array.from({ length: 50 }, (_, i) => ({ g: "A", n: `s${i}`, v: 1 })),
    ];
    const t = tags(
      renderParts({ type: "treemap", path: ["g", "n"], y: "v", data: rows }).svg,
      "rect",
    );
    expect(t).toHaveLength(1);
    const p = tags(
      renderParts({ type: "sunburst", path: ["g", "n"], y: "v", data: rows }).svg,
      "circle",
    );
    expect(p.map((x) => at(x, "data-key"))).toEqual(["h~A", "h~A~big", "h"]);
  });
});

describe("treemap names and drill hooks", () => {
  it("names are on unless labels is false", () => {
    expect(renderParts(tm).svg).toContain(">b1<");
    expect(renderParts({ ...tm, labels: false }).svg).not.toContain(">b1<");
  });
  it("svg carries data-drill only while a click can go deeper", () => {
    const d: ChartSpec = { ...tm, drill: true };
    expect(renderParts(d).svg).toMatch(/<svg[^>]* data-drill=""/);
    expect(renderParts(d, { view: { drill: ["A"] } }).svg).not.toMatch(/<svg[^>]* data-drill/);
  });
  it("a drilled treemap keeps its branch colour", () => {
    const s = renderParts({ ...tm, drill: true }, { view: { drill: ["C"] } }).svg;
    expect(tags(s, "rect").map((t) => at(t, "data-s"))).toEqual(["2", "2"]);
  });
});

describe("empty waffle and marimekko", () => {
  const zero = data.map((d) => ({ ...d, v: 0 }));
  for (const type of ["waffle", "marimekko"] as const)
    it(`${type} with all-zero values shows the no-data text, no legend`, () => {
      const s: ChartSpec = {
        type,
        x: "g",
        y: "v",
        data: zero,
        ...(type === "marimekko" && { series: "n" }),
      };
      const svg = renderParts(s, { width: W, height: H }).svg;
      expect(svg).toContain("No data");
      expect(svg).not.toContain("maya-legend");
    });
});

describe("#71 nested treemap, minAngle, slots", () => {
  it("depth 2 draws parents as frames, children point their click at the parent", () => {
    const svg = renderParts({ ...tm, depth: 2, drill: true, path: ["g", "n", "n"] }).svg;
    expect(svg).toContain("data-par");
    expect(
      /data-depth="2"[^>]*data-to="1"/.test(svg) || /data-to="1"[^>]*data-depth="2"/.test(svg),
    ).toBe(true);
  });
  it("a drilled branch spreads its tints", () => {
    const r = renderParts({ ...tm, drill: true }, { view: { drill: ["C"] } }).svg;
    expect(r).toContain('data-lt="1"'); // step 0 is the parent itself, so siblings start at 1
    expect(r).not.toContain('data-lt="0"');
  });
  it("minAngle 0 never lumps Other", () => {
    const many = Array.from({ length: 40 }, (_, i) => ({ g: "A", n: `n${i}`, v: i ? 1 : 500 }));
    const sbm = { ...sb, data: many };
    expect(renderParts(sbm).svg).toContain("data-other");
    expect(renderParts({ ...sbm, minAngle: 0 }).svg).not.toContain("data-other");
  });
  it("colours follow slots from all rows through a drill", () => {
    const s = (v?: string[]) =>
      at(
        tags(renderParts({ ...tm, drill: true }, v ? { view: { drill: v } } : {}).svg, "rect")[0]!,
        "data-s",
      );
    expect(s(["C"])).toBe("2");
  });
});

describe("tint and neutral", () => {
  const drilled = (t: ChartSpec) =>
    renderParts({ ...t, tint: true, drill: true }, { view: { drill: ["C"] } }).svg;
  it("a drilled treemap's children step through tints of the branch colour", () => {
    const lt = tags(drilled(tm), "rect").map((t) => at(t, "data-lt"));
    expect(lt.length).toBeGreaterThan(1);
    expect(new Set(lt).size).toBe(lt.length);
    expect(lt).toContain("1");
    expect(lt).toContain("7");
    // the treemap's names repeat the tile's paint, so the theme's ink is picked from the colour on screen
    expect(drilled(tm)).toMatch(/<text[^>]*data-ink="a"[^>]*data-s="2"[^>]*data-lt="1"/);
  });
  it("a drilled sunburst's slices do too, siblings only", () => {
    const s = drilled(sb);
    const lt = tags(s, "circle")
      .filter((t) => at(t, "data-depth") === "1")
      .map((t) => at(t, "data-lt"));
    expect(lt).toEqual(["1", "7"]);
  });
  it("the top level keeps its own colours (no data-lt) without a drill, and tint is off by default", () => {
    expect(renderParts({ ...sb, tint: true }).svg).not.toMatch(/data-depth="1"[^>]*data-lt/);
    // Without tint a drill shades by depth only, and every sunburst name carries its ring's paint.
    const d = renderParts(sb, { view: { drill: ["C"] } }).svg;
    expect(d).not.toMatch(/data-lt="[0147]"/);
    expect(d).toMatch(/<text[^>]*data-ink="a"[^>]*data-lt="3"/);
  });
  it("a root-level lump with no top node is data-neu", () => {
    const many = Array.from({ length: 40 }, (_, i) => ({
      g: `g${i}`,
      n: "x",
      v: i === 0 ? 1000 : 1,
    }));
    const s = renderParts({ ...sb, data: many }).svg;
    expect(s).toContain("data-neu");
  });

  describe("sunburst donut", () => {
    const donut: ChartSpec = { type: "sunburst", path: ["g"], y: "v", data };
    const parts = (s: ChartSpec) => renderParts(s, { width: 420, height: 300 });
    it("labels: false keeps the centre total and drops the arc names", () => {
      const { svg } = parts({ ...donut, labels: false });
      expect(svg).toContain(">115<");
      expect(svg).not.toContain(">A<");
    });
    it("legend: true lists each slice with value and share; absent by default", () => {
      expect(parts(donut).legend).toBe("");
      const l = parts({ ...donut, legend: true }).legend;
      expect(l).toContain("B 40 · 35%");
      expect(l).toContain("C 35 · 30%");
      expect(l.indexOf("B 40")).toBeGreaterThan(l.indexOf("A 40"));
      expect(l.indexOf("C 35")).toBeGreaterThan(l.indexOf("B 40"));
    });
    it("the legend names the first ring, so the ring drops its names", () => {
      const two: ChartSpec = { ...sb, path: ["g", "n"], y: "v", data: tm.data };
      const named = renderParts(two).svg;
      const keyed = renderParts({ ...two, legend: true }, { width: 420, height: 300 });
      expect(named).toMatch(/<text[^>]*>A</);
      expect(keyed.svg).not.toMatch(/<text[^>]*>A</);
      expect(keyed.legend).toContain("A ");
    });
    it("legend shares add up to 100", () => {
      const thirds = ["a", "b", "c"].map((g) => ({ g, v: 1 }));
      const l = parts({ ...donut, data: thirds, legend: true }).legend;
      const sum = [...l.matchAll(/ · (\d+)%</g)].reduce((t, m) => t + +m[1]!, 0);
      expect(sum).toBe(100); // 33 + 33 + 33 rounds to 99 without largest remainder
      expect(l).toContain("b 1 · 34%");
    });
    it("legend: right sets the placement", () => {
      expect(parts({ ...donut, legend: "right" }).legendAt).toBe("right");
    });
  });
});
