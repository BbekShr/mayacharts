import AxeBuilder from "@axe-core/playwright";
import { test, expect, type Page } from "@playwright/test";
import { existsSync, readFileSync } from "node:fs";
import { gzipSync } from "node:zlib";

// why.html is the proof page: it ships its own CSP meta, quotes sizes read from dist/ at build time,
// and every claim has a demo.
test.skip(!existsSync("dist/element.js"), "dist/ missing: run `npm run build` first");

async function open(page: Page): Promise<string[]> {
  const errors: string[] = [];
  page.on("pageerror", (e) => errors.push(String(e)));
  page.on("console", (m) => m.type() === "error" && errors.push(m.text()));
  await page.goto("why.html");
  for (const id of ["csp-chart", "a11y-chart", "scale-chart"])
    await expect(page.locator(`#${id} [data-maya=mark]`).first()).toBeAttached();
  return errors;
}

test("why: CSP meta is the shown policy, charts render under it with no errors", async ({
  page,
}) => {
  const errors = await open(page);
  const policy = await page
    .locator('head meta[http-equiv="Content-Security-Policy"]')
    .getAttribute("content");
  expect(policy).toContain("require-trusted-types-for 'script'");
  expect(policy).toContain("trusted-types mayacharts");
  expect(policy).not.toContain("unsafe");
  expect(await page.locator("#csp-policy").textContent()).toBe(policy);
  // Light DOM only: the element writes style through CSSOM, and the theme script sets <html>.
  expect(await page.evaluate(() => document.querySelectorAll("body [style]").length)).toBe(0);
  expect(await page.locator("body script:not([src])").count()).toBe(0);
  expect(errors).toEqual([]);
});

test("why: the policy is enforced, the buttons are refused and counted", async ({
  page,
  browserName,
}) => {
  await open(page);
  const out = page.locator("#csp-out");
  await expect(out).toContainText("Reports filed against this page: 0.");
  await page.click("#try-style");
  await expect(out).toContainText("Reports filed against this page: 1.");
  await expect(out).toContainText("style-src");
  expect(await page.evaluate(() => getComputedStyle(document.body).outlineStyle)).toBe("none");
  // Trusted Types is Chromium-only in this suite (see csp.spec.ts).
  if (browserName === "chromium") {
    await page.click("#try-html");
    await expect(out).toContainText("require-trusted-types-for blocked it");
  }
});

test("why: the data table button shows the chart's own table", async ({ page }) => {
  await open(page);
  await page.click("#show-table");
  await expect(page.locator("#show-table")).toHaveAttribute("aria-expanded", "true");
  await expect.poll(() => page.locator("#table-out tbody tr").count()).toBeGreaterThan(5);
  await expect(page.locator("#table-out caption")).not.toBeEmpty();
});

test("why: the chart's live region is mirrored under it on the keyboard", async ({ page }) => {
  await open(page);
  await page.locator("#a11y-chart").scrollIntoViewIfNeeded();
  await page.evaluate(() =>
    document.querySelector("#a11y-chart")!.shadowRoot!.querySelector("svg")!.focus(),
  );
  await page.keyboard.press("ArrowRight");
  await expect(page.locator("#announce")).toContainText(/Announced: \w+ 2025: /);
});

test("why: size figures equal gzip -9 and raw bytes of dist/", async ({ page }) => {
  await open(page);
  const rows = await page.locator("data").evaluateAll((es) =>
    es.map((e) => ({
      row: e.closest("tr")!.querySelector("th code")!.textContent!,
      gzip: e.parentElement!.matches("td:last-child"),
      bytes: Number(e.getAttribute("value")),
      text: e.textContent!,
    })),
  );
  expect(rows.length).toBe(26); // 13 files, raw and gzip
  for (const r of rows) {
    const buf = readFileSync(`dist/${r.row}`);
    const n = r.gzip ? gzipSync(buf, { level: 9 }).length : buf.length;
    expect(r.bytes, r.row).toBe(n);
    expect(r.text, r.row).toBe(`${(n / 1024).toFixed(2)} KB`);
  }
  const v = JSON.parse(readFileSync("package.json", "utf8")).version;
  await expect(page.locator("#size caption").first()).toContainText(`v${v}`);
});

for (const scheme of ["light", "dark"] as const)
  test(`why: whole page is axe clean (${scheme})`, async ({ page }) => {
    await page.emulateMedia({ colorScheme: scheme, reducedMotion: "reduce" });
    await open(page);
    await page.evaluate(() => document.querySelector("details")!.setAttribute("open", ""));
    await page.click("#show-table");
    await expect.poll(() => page.locator("#table-out tbody tr").count()).toBeGreaterThan(5);
    const r = await new AxeBuilder({ page })
      .withTags(["wcag2a", "wcag2aa", "wcag21a", "wcag21aa", "wcag22aa"])
      .analyze();
    expect(r.violations.map((v) => `${v.id}: ${v.nodes.map((n) => n.target.join(" "))}`)).toEqual(
      [],
    );
  });
