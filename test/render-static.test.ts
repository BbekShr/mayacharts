import { describe, expect, it } from "vitest";
import { css, render, renderParts, renderShell } from "../src/index.ts";

const data = Array.from({ length: 90 }, (_, i) => ({ d: `d${i}`, v: 50 + (i % 9) }));
const line = { type: "line", x: "d", y: "v", data, legend: false } as const;
const opts = { width: 200, height: 44 };

describe("css export", () => {
  it("is the stylesheet render() embeds", () => {
    expect(css.length).toBeGreaterThan(1000);
    expect(render(line)).toContain(`<style>${css}</style>`);
  });
});

describe("render option static", () => {
  it("drops hover targets and tabindex, keeps marks, labels, title, desc and the table", () => {
    const on = render(line, { ...opts, static: true });
    const off = render(line, opts);
    expect(on.length - css.length).toBeLessThan((off.length - css.length) / 2);
    expect(on).toContain('data-maya="line"');
    expect(on).toContain("<title>");
    expect(on).toContain("<desc");
    expect(on).toContain('data-maya="labels"');
    expect(on).not.toContain('data-maya="hit"');
    expect(on).not.toContain('data-maya="cross"');
    expect(on).not.toContain("<circle");
    expect(on).not.toContain("tabindex");
    expect(off).toContain("<circle");
    expect(renderShell(line, { ...opts, static: true })).toContain("<table");
  });

  it("keeps an annotated dot", () => {
    const on = render({ ...line, annotate: ["max"] }, { static: true });
    expect(on.match(/<circle/g)?.length).toBe(1);
  });

  it("keeps the bars of a bar chart", () => {
    const bar = { type: "bar", x: "d", y: "v", data: data.slice(0, 5) } as const;
    expect(render(bar, { static: true })).toContain('data-maya="mark"');
  });

  it("is rejected by renderParts and not a boolean", () => {
    expect(() => renderParts(line, { static: true })).toThrow(/options\.static/);
    expect(() => render(line, { static: 1 } as never)).toThrow(/options\.static/);
  });
});

describe("renderShell option stylesheet", () => {
  const sheet = (o: object) => renderShell(line, { ...opts, ...o });
  it("links the sheet instead of inlining it and keeps the overrides inline", () => {
    const withLink = renderShell(
      { ...line, colors: ["#123456"] },
      { stylesheet: "/maya.css", nonce: "abc" },
    );
    expect(withLink).toContain(
      '<template shadowrootmode="open"><link rel="stylesheet" href="/maya.css">',
    );
    expect(withLink).toContain('<style nonce="abc">.maya{');
    expect(withLink).not.toContain(".maya-root{");
    expect(sheet({ stylesheet: "/maya.css" }).length).toBeLessThan(
      sheet({}).length - css.length + 500,
    );
  });
  it("escapes the URL and rejects other schemes", () => {
    expect(sheet({ stylesheet: '/a"b' })).toContain('href="/a&quot;b"');
    for (const u of ["https://cdn.x/m.css", "http://x/m.css", "//x/m.css", "m.css", "/a:b"])
      expect(() => sheet({ stylesheet: u }), u).not.toThrow();
    for (const u of [
      "javascript:alert(1)",
      "data:text/css,x",
      "JaVa\nScRiPt:x",
      " vbscript:x",
      "blob:x",
      5,
    ])
      expect(() => sheet({ stylesheet: u }), String(u)).toThrow(/options\.stylesheet/);
  });
  it("belongs to renderShell", () => {
    for (const f of [render, renderParts])
      expect(() => f(line, { stylesheet: "/m.css" })).toThrow(/belongs to renderShell/);
  });
});
