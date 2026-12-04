import { test, expect, type Page } from "@playwright/test";
import { existsSync } from "node:fs";

// render(spec, { id }) output placed in a page's own DOM (no shadow root): run with E2E_NO_SERVER=1.
const G = "dist/maya.global.js";
test.skip(!existsSync(G), "dist/maya.global.js missing: run `npm run build` first");

const data = [
  { m: "a", v: 3 },
  { m: "b", v: 5 },
  { m: "c", v: 4 },
];
const area = (accent: string) => ({ type: "area", x: "m", y: "v", data, theme: { accent } });

/** Foreign page content the chart's sheet must not touch, then the charts. */
const page_ = async (page: Page, charts: [object, string?][]) => {
  await page.emulateMedia({ reducedMotion: "reduce" });
  await page.setContent(
    `<!doctype html><body><i id="fi">x</i><svg width="9" height="9"><linearGradient><stop id="fs" stop-color="red" offset="0"/></linearGradient></svg>` +
      `<div id="ft" style="transition:opacity 5s" data-off>t</div><div id="host"></div></body>`,
  );
  await page.addScriptTag({ path: G });
  await page.evaluate((cs) => {
    const m = (globalThis as any).maya;
    (document.getElementById("host") as HTMLElement).innerHTML = cs
      .map(([spec, id]) => `<div>${m.render(spec, id ? { id } : undefined)}</div>`)
      .join("");
  }, charts);
};

const foreign = (page: Page) =>
  page.evaluate(() => {
    const c = (id: string) => getComputedStyle(document.getElementById(id)!);
    return {
      radius: c("fi").borderTopLeftRadius,
      stop: c("fs").stopColor,
      transition: c("ft").transitionDuration,
      off: c("ft").opacity,
    };
  });

test("a sheet without id leaks into the page (control)", async ({ page }) => {
  await page_(page, [[area("red")]]);
  const f = await foreign(page);
  expect(f.radius).toBe("3px");
  expect(f.transition).toBe("0s");
});

test("with id the sheet does not touch foreign elements", async ({ page }) => {
  await page_(page, [[area("red"), "one"]]);
  expect(await foreign(page)).toEqual({
    radius: "0px",
    stop: "rgb(255, 0, 0)",
    transition: "5s",
    off: "1",
  });
});

test("two area charts fill with their own gradient and accent", async ({ page }) => {
  await page_(page, [
    [area("rgb(255, 0, 0)"), "one"],
    [area("rgb(0, 0, 255)"), "two"],
  ]);
  const r = await page.evaluate(() =>
    ["one", "two"].map((id) => {
      const svg = document.getElementById(id)!;
      const fill = getComputedStyle(svg.querySelector("[data-maya=area]")!).fill;
      const stop = getComputedStyle(svg.querySelector(`linearGradient stop`)!).stopColor;
      return { ids: [svg, ...svg.querySelectorAll("[id]")].map((e) => e.id), fill, stop };
    }),
  );
  expect(r[0]!.ids).toEqual(["one", "one-a0"]);
  expect(r[1]!.ids).toEqual(["two", "two-a0"]);
  expect(r[0]!.fill).toContain("#one-a0");
  expect(r[1]!.fill).toContain("#two-a0");
  expect(r[0]!.stop).toBe("rgb(255, 0, 0)");
  expect(r[1]!.stop).toBe("rgb(0, 0, 255)");
});

test("the chart looks the same with and without id", async ({ page }) => {
  const dump = () =>
    page.evaluate(() => {
      const svg = document.querySelector("#host svg")!;
      return [svg, ...svg.querySelectorAll("*")].map((e) => {
        const cs = getComputedStyle(e);
        return [...cs]
          .map((p) => `${p}:${cs.getPropertyValue(p)}`)
          .join(";")
          .replaceAll("#same-a", "#maya-a");
      });
    });
  await page_(page, [[area("red")]]);
  const plain = await dump();
  await page_(page, [[area("red"), "same"]]);
  const scoped = await dump();
  expect(scoped.length).toBe(plain.length);
  expect(scoped.filter((s, i) => s !== plain[i])).toEqual([]);
});
