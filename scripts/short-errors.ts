import type { Plugin } from "vite";

/** Error helpers in validate.ts -> the argument index where their message text starts. */
const TEXT: Record<string, number> = { F: 2, fail: 2, no: 1, bFmt: 1, bad: 2 };

/** Tables of rows in validate.ts -> the indexes of each row that hold message text. */
const ROWS: Record<string, number[]> = { CHECKS: [1], pairs: [2, 3] };

/**
 * Build-time only (index and element builds): drops the message text from every error call in
 * validate.ts, so the dist keeps the `code` and `path` of each error but not the sentences, the
 * "did you mean" search or the hint tables. `fail` then writes "spec.<path> (<code>)". The full
 * text lives in dist/errors.js (src/core/explain.ts), which the element loads on an error.
 */
export const shortErrors = (): Plugin => ({
  name: "maya-short-errors",
  transform(code, id) {
    if (!id.endsWith("core/validate.ts")) return;
    const cuts: [number, number, string][] = [];
    const walk = (n: any): void => {
      if (!n || typeof n !== "object") return;
      if (Array.isArray(n)) return n.forEach(walk);
      if (n.type === "VariableDeclarator" && Object.hasOwn(ROWS, n.id.name))
        for (const row of n.init.elements)
          for (const i of ROWS[n.id.name]!) {
            const el = row.elements?.[i];
            if (el) cuts.push([el.start, el.end, '""']);
          }
      const at =
        n.type === "CallExpression" &&
        n.callee.type === "Identifier" &&
        Object.hasOwn(TEXT, n.callee.name) &&
        TEXT[n.callee.name]!;
      if (at && n.arguments.length > at)
        return void cuts.push([n.arguments[at - 1].end, n.arguments.at(-1).end, ""]);
      for (const k in n) walk(n[k]);
    };
    walk(this.parse(code));
    let out = code;
    for (const [a, b, to] of cuts.reverse()) out = out.slice(0, a) + to + out.slice(b);
    return { code: out, map: null };
  },
});
