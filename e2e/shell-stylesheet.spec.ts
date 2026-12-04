import { test, expect } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";

// renderShell(spec, { stylesheet }): styled before the element loads, styled once after it hydrates.
const G = "dist/maya.global.js";
test.skip(!existsSync(G), "dist/maya.global.js missing: run `npm run build` first");

const spec = {
  type: "bar" as const,
  x: "m",
  y: "v",
  data: [
    { m: "a", v: 3 },
    { m: "b", v: 5 },
  ],
};

test("a linked shell paints styled before the element loads and is styled once after", async ({
  page,
}) => {
  const { renderShell } = await import("../src/index.ts");
  const html = `<!doctype html><body>${[0, 1, 2].map(() => renderShell(spec, { stylesheet: "/maya.css" })).join("")}</body>`;
  let sheetHits = 0;
  await page.route("http://shell.test/**", (route) => {
    const u = new URL(route.request().url()).pathname;
    if (u === "/maya.css") sheetHits++;
    return route.fulfill(
      u === "/maya.css"
        ? { contentType: "text/css", body: readFileSync("dist/theme.css", "utf8") }
        : u === "/g.js"
          ? { contentType: "text/javascript", body: readFileSync(G, "utf8") }
          : { contentType: "text/html", body: html },
    );
  });
  await page.goto("http://shell.test/");
  const probe = () =>
    page.evaluate(() => {
      const root = document.querySelector("maya-chart")!.shadowRoot!;
      const m = root.querySelector("[data-maya=mark]")!;
      const box = root.querySelector(".maya-box")!;
      return {
        fill: getComputedStyle(m).fill,
        defined: !!customElements.get("maya-chart"),
        links: root.querySelectorAll("link").length,
        styles: root.querySelectorAll("style").length,
        adopted: root.adoptedStyleSheets.length,
        position: getComputedStyle(box).position,
        marks: root.querySelectorAll("[data-maya=mark]").length,
      };
    });
  await page.waitForLoadState("load");
  // A <link> in a shadow root does not block rendering: Firefox can paint the marks before the
  // sheet applies, then the fill transition runs. Probe once it has settled.
  await page.waitForFunction(
    () => document.querySelector("maya-chart")!.shadowRoot!.getAnimations().length === 0,
  );
  const before = await probe();
  expect(before.defined).toBe(false);
  expect(before.fill).not.toBe("rgb(0, 0, 0)");
  expect(before.links).toBe(1);
  expect(before.styles).toBe(0);
  await page.addScriptTag({ url: "/g.js" });
  await page.waitForFunction(
    () =>
      document.querySelector("maya-chart")!.shadowRoot!.querySelector(".maya-box")!.children
        .length > 0,
  );
  await page.waitForTimeout(600);
  const after = await probe();
  expect(after).toEqual({ ...before, defined: true });
  expect(after.marks).toBe(2);
  expect(sheetHits).toBe(1);
});
