const ESC: Record<string, string> = {
  "&": "&amp;",
  "<": "&lt;",
  ">": "&gt;",
  '"': "&quot;",
  "'": "&#39;",
};

const SPECIAL = /[&<>"']/;
export function esc(s: string | number): string {
  if (typeof s !== "string") return String(s); // a number has nothing to escape
  return SPECIAL.test(s) ? s.replace(/[&<>"']/g, (c) => ESC[c]!) : s;
}

export function r(n: number): number {
  return Math.round(n * 100) / 100;
}

/** Estimated label width in px: 7.2 per code point plus `pad` (no text measurement in Node). */
export const tw = (s: string, pad = 4) => [...s].length * 7.2 + pad;

/** `s` cut to `n` code points, the last one an ellipsis; `n` below 2 keeps one character. */
export const clip = (s: string, n: number) => {
  const c = [...s];
  return c.length > n
    ? c
        .slice(0, Math.max(1, n - 1))
        .join("")
        .trimEnd() + "…"
    : s;
};

export function el(
  tag: string,
  attrs: Record<string, string | number | boolean | null | undefined>,
  children?: string,
): string {
  let a = "";
  for (const k in attrs) {
    const v = attrs[k];
    if (v == null || v === false) continue;
    a += v === true ? ` ${k}=""` : ` ${k}="${esc(v)}"`;
  }
  return children === undefined ? `<${tag}${a}/>` : `<${tag}${a}>${children}</${tag}>`;
}

/** The numeric colorBy field ("sign" and { target } are not fields), else null. */
export const cbField = ({ colorBy: c }: { colorBy: unknown }) =>
  typeof c === "string" && c !== "sign" ? c : null;

/** Unique mark id for a point: the name ("#<row index>" when unnamed), then name#2, name#3 for repeats; an id already emitted (a real name "3#2" or "#2") is skipped, so no two rows share one. */
export function nameId(seen: Map<string, number>, name: string | null, i: number): string {
  const base = name ?? `#${i}`;
  let n = seen.get(base) ?? 0;
  let id = base;
  if (n) while (seen.has((id = `${base}#${++n}`)));
  seen.set(base, n || 1);
  if (id !== base) seen.set(id, 1);
  return id;
}

/** Sentinel category for `limit`'s rolled-up rest. Cannot collide with real data text. */
export const OTHER = "\u0000other";
/** Sentinel band of the heatmap's Total row and column (`totals: true`). */
export const TOTAL = "\u0000total";

/**
 * Mark identity: each part `encodeURIComponent`ed (lone surrogates replaced, `~` -> %7E),
 * joined by `~`. Grammar: band `S~C`; line/area `l~S`/`a~S`; scatter `S~name` (or index);
 * hierarchy `h~p0~p1…`; sankey node `n~depth~name`, link `k~depth~src~dst`; hexmap `g~CODE`.
 */
export const key = (...parts: unknown[]): string =>
  parts
    .map((p) =>
      typeof p === "number"
        ? p
        : encodeURIComponent(String(p).replace(/\p{Cs}/gu, "�")).replace(/~/g, "%7E"),
    )
    .join("~");

/** Invisible target grown to >= 24 px around a small rect mark; "" when it is big enough. */
export function hit(d: Parameters<typeof el>[1], x: number, y: number, w: number, h: number) {
  const [gw, gh] = [Math.max(w, 24), Math.max(h, 24)];
  return w < 24 || h < 24
    ? el("rect", {
        // data-maya leads the attributes and always wins over a caller's "mark".
        ...Object.assign({ "data-maya": "hit" }, d, { "data-maya": "hit" }),
        x: r(x - (gw - w) / 2),
        y: r(y - (gh - h) / 2),
        width: r(gw),
        height: r(gh),
        fill: "transparent",
      })
    : "";
}

/** One keyless hit over the box `b` (line, area, kpi, ridgeline): the element picks the point nearest the pointer's x, then its y. */
export const plotHit = (b: { x: number; y: number; w: number; h: number }) =>
  el("rect", {
    "data-maya": "hit",
    x: r(b.x),
    y: r(b.y),
    width: r(b.w),
    height: r(b.h),
    fill: "transparent",
  });

/** Nudge sorted label ys at least `g` apart inside [lo, hi]: a down pass, then an up pass. */
export function repel(ys: number[], lo: number, hi: number, g: number): number[] {
  ys.forEach((y, i) => (ys[i] = Math.max(y, (ys[i - 1] ?? lo - g) + g)));
  for (let i = ys.length; i--;) ys[i] = Math.min(ys[i]!, (ys[i + 1] ?? hi + g) - g);
  return ys;
}

const MEMO = new WeakMap<object, [unknown, unknown, Map<string, unknown>]>();
/**
 * The row pass of `data`, computed once per (array, key, length) and kept while the array lives.
 * A changed length, first row or last row drops the entries (a shift/push ring buffer or a
 * replaced last row heals); an edit of a middle row needs a new array. Each
 * array keeps its 256 most recently used keys (a page of charts shares one array; a drag adds a few small ones); a result is shared, so callers must not mutate it.
 */
export function memo<T>(data: readonly unknown[], key: string, make: () => T): T {
  let e = MEMO.get(data);
  const [a, z] = [data[0], data[data.length - 1]];
  if (!e || e[0] !== a || e[1] !== z) MEMO.set(data, (e = [a, z, new Map()]));
  const m = e[2];
  const k = `${key}\0${data.length}`;
  let v = m.get(k) as T;
  if (m.has(k))
    m.delete(k); // re-insert: Map order is recency
  else {
    if (m.size >= 256) m.delete(m.keys().next().value!);
    v = make();
  }
  m.set(k, v);
  return v;
}

// ponytail: px only; rem, em and calc() sizes cannot be compared with a fitted size without a layout engine, so they do not cap.
/** A theme size token as px (a bare number or `12px`), else Infinity: the token caps a fitted size, other units cannot be compared. */
export const px = (v?: string) => (/^[\d.]+(px)?$/.test(v ?? "") ? parseFloat(v!) : Infinity);
