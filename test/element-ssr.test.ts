import { expect, it } from "vitest";

it("the element entry imports with no DOM globals and defines nothing", async () => {
  const g = globalThis as Record<string, unknown>;
  for (const k of ["HTMLElement", "customElements", "window", "document"]) delete g[k];
  const m = await import("../src/element.ts");
  expect(typeof m.MayaChart).toBe("function");
  expect(typeof m.render).toBe("function");
});
