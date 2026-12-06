import { test, expect, type Page } from "@playwright/test";

// The documented browser floor: engines without CSS anchor positioning (Safari before 26,
// Firefox ESR before 147) place the tooltip by measurement; engines without CSS `d`
// interpolation (Safari) crossfade a changed path. Chromium and WebKit here, so each is
// simulated by hiding the feature from CSS.supports before the element module loads.
const hide = (page: Page, props: string[]) =>
  page.addInitScript((hidden) => {
    const s = CSS.supports.bind(CSS);
    CSS.supports = ((a: string, b?: string) =>
      hidden.some((p) => a === p || a.startsWith(p + ":"))
        ? false
        : b === undefined
          ? s(a)
          : s(a, b)) as never;
  }, props);

const SPEC = (v: number[]) => ({
  type: "line",
  x: "m",
  y: "v",
  data: v.map((n, i) => ({ m: "ABCDEF"[i], v: n })),
});

async function mount(page: Page, v: number[]): Promise<void> {
  await page.goto("gallery.html");
  await page.evaluate((spec) => {
    const el = document.createElement("maya-chart") as any;
    el.id = "floor";
    el.style.cssText = "display:block;width:800px;height:320px";
    el.spec = spec;
    document.body.prepend(el);
  }, SPEC(v));
  await expect(page.locator("#floor [data-maya=mark]").first()).toBeAttached();
  await page.evaluate(() => document.fonts.ready);
}

// Flip every value and report whether a path got a `d` keyframe animation (a morph) and how
// many ghost outlines (the crossfade) exist right after the update.
const flip = (page: Page) =>
  page.evaluate(async () => {
    const el = document.getElementById("floor") as any;
    el.spec = { ...el.spec, data: el.spec.data.map((r: any) => ({ ...r, v: 10 - r.v })) };
    const root = el.shadowRoot as ShadowRoot;
    await new Promise((r) => setTimeout(r, 60)); // the patch runs after the property set
    return {
      morph: [...root.querySelectorAll("path")].some((p) =>
        p
          .getAnimations()
          .some((a) => (a.effect as KeyframeEffect).getKeyframes().some((k) => "d" in k)),
      ),
      ghost: root.querySelectorAll("path[data-ghost]").length,
    };
  });

test("without anchor positioning the tooltip is placed by measurement beside its mark", async ({
  page,
}) => {
  await hide(page, ["anchor-name"]);
  await mount(page, [3, 8, 5, 9, 4, 7]);
  const mark = page.locator("#floor [data-maya=mark]").nth(2);
  await mark.scrollIntoViewIfNeeded();
  const b = (await mark.boundingBox())!;
  await page.mouse.move(b.x + b.width / 2, b.y + b.height / 2);
  const tip = page.locator("#floor .maya-tip.maya-open");
  await expect(tip).toBeVisible();
  const t = await tip.evaluate((e) => {
    const r = e.getBoundingClientRect();
    return { r, pos: getComputedStyle(e).position, w: innerWidth, h: innerHeight };
  });
  expect(t.pos).toBe("fixed");
  expect(t.r.left).toBeGreaterThanOrEqual(0);
  expect(t.r.right).toBeLessThanOrEqual(t.w);
  expect(t.r.top).toBeGreaterThanOrEqual(0);
  expect(t.r.bottom).toBeLessThanOrEqual(t.h);
  // Near the mark: within a tooltip's size of it on both axes.
  expect(Math.abs(t.r.left + t.r.width / 2 - (b.x + b.width / 2))).toBeLessThan(t.r.width);
  expect(Math.abs(t.r.top + t.r.height / 2 - (b.y + b.height / 2))).toBeLessThan(t.r.height + 80);
});

test("without CSS d interpolation a changed path crossfades instead of morphing", async ({
  page,
}) => {
  await hide(page, ["d"]);
  await mount(page, [3, 8, 5, 9, 4, 7]);
  const r = await flip(page);
  expect(r.morph).toBe(false);
  expect(r.ghost).toBeGreaterThan(0);
  await expect(page.locator("#floor path[data-ghost]")).toHaveCount(0); // and it lands
});

test("control: Chromium morphs through CSS d when it is visible", async ({ page, browserName }) => {
  if (browserName !== "chromium") return; // the other engines here may or may not interpolate d
  await mount(page, [3, 8, 5, 9, 4, 7]);
  expect((await flip(page)).morph).toBe(true);
});
