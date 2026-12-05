import { describe, expect, it } from "vitest";
import { render, renderParts, renderShell } from "../src/index.ts";

const data = [
  { m: "a", v: 3, g: "x" },
  { m: "b", v: 5, g: "y" },
];
const area = { type: "area", x: "m", y: "v", data } as const;

describe("render option id", () => {
  it("names the root, prefixes every id and scopes the sheet", () => {
    const svg = render(area, { id: "sales" });
    expect(svg).toMatch(/^<svg id="sales" class="maya-root maya-svg"/);
    expect([...svg.matchAll(/ id="([^"]*)"/g)].map((m) => m[1])).toEqual(["sales", "sales-a0"]);
    expect(svg).toContain("<style>@scope (:has(>#sales)) to (:not(#sales,#sales *)){");
    expect(svg).toContain("fill:url(#sales-a0)");
    expect(svg).not.toContain("#maya-a");
  });

  it("prefixes the gradients of facet panels too", () => {
    const svg = render({ ...area, facet: "g" }, { id: "f" });
    expect(svg).not.toContain('id="maya-a');
    expect(svg.match(/id="f-a0"/g)?.length).toBeGreaterThan(1);
  });

  it("leaves the output alone without id", () => {
    const svg = render(area);
    expect(svg).toMatch(/^<svg class="maya-root maya-svg"/);
    expect(svg).toContain('id="maya-a0"');
    expect(svg).toContain("fill:url(#maya-a0)");
    expect(svg).not.toContain("@scope");
  });

  it("accepts ids that need no CSS escaping and rejects the rest", () => {
    for (const id of ["a", "Sales_2-b"]) expect(() => render(area, { id })).not.toThrow();
    for (const id of ["1a", "a b", "", "a.b", "a{}", '"><x', 5, null])
      expect(() => render(area, { id } as never), String(id)).toThrow(/options\.id/);
  });

  it("is for render(): the shadow-root paths reject it", () => {
    for (const f of [renderParts, renderShell])
      expect(() => f(area, { id: "a" })).toThrow(/belongs to render/);
  });
});
