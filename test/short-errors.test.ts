import { beforeAll, describe, expect, it } from "vitest";
import { build } from "vite";
import { shortErrors } from "../scripts/short-errors.ts";
import { explain } from "../src/core/explain.ts";
import { MayaSpecError, validateSpec } from "../src/core/validate.ts";

const rows = [
  { m: "Jan", v: 1, g: "a" },
  { m: "Feb", v: 2, g: "b" },
];
const ok = { type: "bar", data: rows, x: "m", y: "v" };
// One spec per way validate.ts words an error: hint table, "did you mean", bad(), the pair table,
// the CHECKS table, css allowlist, format, theme, row scan, sub-chart prefix.
const BAD: Record<string, object> = {
  hint: { ...ok, label: "x" },
  typo: { ...ok, horizontl: true },
  type: { ...ok, labels: "yes" },
  checks: { ...ok, limit: -1 },
  pair: { ...ok, sort: "change" },
  css: { ...ok, colors: ["url(x)"] },
  format: { ...ok, format: "nope" },
  theme: { ...ok, theme: { accnt: "red" } },
  field: { ...ok, y: "missing" },
  rows: { ...ok, data: [{ m: "Jan", v: "x" }] },
  unsupported: { ...ok, depth: 2 },
  sub: { type: "kpi", data: rows, y: "v", back: { type: "bar", x: "nope", y: "v" } },
};

let short: { validateSpec: typeof validateSpec };
beforeAll(async () => {
  const out = (await build({
    configFile: false,
    logLevel: "silent",
    plugins: [shortErrors()],
    build: { write: false, lib: { entry: "src/index.ts", formats: ["es"] }, minify: false },
  })) as { output: { type: string; code?: string }[] }[];
  const code = out[0]!.output.find((o) => o.type === "chunk")!.code!;
  short = await import(`data:text/javascript;base64,${Buffer.from(code).toString("base64")}`);
}, 60_000);

const thrown = (f: () => unknown) => {
  try {
    f();
  } catch (e) {
    return e as MayaSpecError;
  }
  throw new Error("did not throw");
};

describe("short errors in the dist build", () => {
  it.each(Object.entries(BAD))("%s: same code and path, shorter message", (_, spec) => {
    const full = thrown(() => validateSpec(spec));
    const cut = thrown(() => short.validateSpec(spec));
    expect([cut.code, cut.path]).toEqual([full.code, full.path]);
    expect(cut.message).toContain(`errors.html#${full.code}`);
    expect(cut.message.length).toBeLessThan(full.message.length);
    expect(cut.message.split("\n")[0]).toContain(`(${full.code})`);
  });

  it("a valid spec still passes", () => {
    expect(() => short.validateSpec(ok)).not.toThrow();
  });
});

describe("explain (dist/errors.js)", () => {
  it.each(Object.entries(BAD))("%s: the full message of validateSpec", (_, spec) => {
    expect(explain(spec)).toBe(thrown(() => validateSpec(spec)).message);
  });

  it("is empty for a valid spec", () => {
    expect(explain(ok)).toBe("");
  });
});
