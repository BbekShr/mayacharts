import { describe, expect, it } from "vitest";
import { render } from "../src/index.ts";
import "../src/units.ts";
import { nameId } from "../src/core/svg.ts";
import type { ChartSpec } from "../src/core/types.ts";

const ids = (names: (string | null)[]) => {
  const seen = new Map<string, number>();
  return names.map((n, i) => nameId(seen, n, i));
};
const keys = (spec: ChartSpec) =>
  [
    ...render(spec, { width: 640, height: 360 }).matchAll(
      /data-maya="mark"[^>]*data-key="([^"]+)"/g,
    ),
  ].map((m) => m[1]);

describe("nameId", () => {
  it("an unnamed row never shares an id with a row named by its index", () => {
    expect(ids(["x", "y", null, "2"])).toEqual(["x", "y", "#2", "2"]);
    expect(ids(["x", "y", "2", null])).toEqual(["x", "y", "2", "#3"]);
  });
  it("stays distinct in both orders against names that look like unnamed ids", () => {
    for (const names of [
      [null, "#0", "#0#", "#0", null],
      ["#2", null, "#2", "#2#2", null],
      ["#0", null, "#0#", null, "#0#"],
      ["#2", "x", null, "#2#", "2#2"],
    ]) {
      const out = ids(names);
      expect(new Set(out).size).toBe(out.length);
    }
  });
  it("units and beeswarm key a row named 2 apart from the unnamed row at index 2", () => {
    const data = [{ n: "a" }, { n: "b" }, { n: null }, { n: "2" }, { n: "#2" }].map((r, i) => ({
      ...r,
      g: "G",
      v: 10 + i,
    }));
    for (const type of ["units", "beeswarm"] as const) {
      const k = keys({ type, x: "g", y: "v", name: "n", data });
      expect(k).toHaveLength(5);
      expect(new Set(k).size).toBe(5);
    }
  });
});
