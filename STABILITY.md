# Stability and versioning

## Public API

The following are covered by semantic versioning:

- Spec keys and their documented semantics; `mayacharts/schema.json`
- Format templates: `"{value}"` or `"{value:preset}"` where preset is auto, integer, decimal, compact, percent, currency, date, month, year, time, or datetime
- Error `code` and `path` on `MayaSpecError` (message text is not public)
- Element properties and methods: `spec`, `data`, `view`, `selected`, `settled`, `toSVG()`
- Event names and `detail` shapes: `maya-select`, `maya-view`, `maya-error`, `maya-render`, `maya-drill-leaf`, `maya-settled`
- CSS custom properties `--maya-*`
- Data attributes: `data-maya` group names (grid, axis-y, axis-x, marks, labels, cross, hits, and `sort` on a table header with its `data-field`), `data-key`, `data-c` (category), `data-x` (x value), `data-f` (formatted value), `data-series`, `data-plot` (plot box "x y w h"), `data-t` (present on a time axis), `data-tone`, `data-q`, `data-y`, `data-other` (the limit roll-up), `data-depth` (breadcrumb button), `data-selected`
- Signature chart attributes: `data-past` (the ghost bar over a bar with `was`), `data-was` (the bar's previous value, as tooltip text), `data-neg` (a negative value; on orbit, a reversed orbit), `data-v` on the orbit group that rotates (speed bucket 1 to 5), `data-trail` (orbit's static growth arc), `data-w` (a weave thread; `data-w="h"` is its halo)
- `view.form` and the `forms` spec field (units); `view.xDrill`, `view.expanded`, `view.page`, `view.filter`, `view.facetScale` and `view.params`
- Interaction hooks on the svg: `data-drill` (empty, `"series"` when the drill gesture splits a series, `"facet"` when it opens a panel), `data-xdrill`, `data-scroll`, `data-expand`; `.maya-filter` (the table search box) and `.maya-crumbs[data-axis="x"]` (the heatmap column breadcrumb)
- Facet panels: nested `<svg data-maya="panel" data-facet="value">` and the root's `<text data-facet>` titles; panel mark keys start with the encoded facet value and `~`
- A table row's sub-chart: nested `<svg data-maya="expand" data-row="value">`, where `data-row` is the open row's x
- Controls: `[data-maya="frame"]` (range input, `.maya-ctl` tabs or select), `[data-maya="facetScale"]`, `[data-maya="params"]` with `input[data-maya="param"][data-id]` and `[data-maya="params-reset"]`
- Spec: chart types `boxplot`, `funnel`, `weave`, `units`, `orbit`, `constellation` and `gauge` and `list`, `stack: "percent"`, and `colorBy` thresholds `{ target, warn, better }`
- `mayacharts/host` (`maya.host` in the global builds): the adapter function names and the spec they return
- Class names: `.maya-*` available for host styling
- Exported functions and values: `render`, `renderShell`, `renderParts`, `validateSpec`, `registerTheme`, `css` (the stylesheet string, the same text as `theme.css`), and `explain` from `mayacharts/errors` (the full validation message for a spec, or an empty string)
- Render options: `width`, `height`, `view`, `selected`, `nonce` (renderShell), `id` (render only; a scoped, collision-free light-DOM SVG), `stylesheet` (renderShell only; link one shared sheet instead of inlining it) and `static` (render and renderShell; drops hover targets)
- `mayacharts/themes`: the `themes` object and its theme names, registered on import and as `maya.themes` in `maya.global.js` (token values may be retuned in any minor version)
- Data identity: the row pass is cached per `spec.data` array, so a host that edits a middle row in place must pass a new array to see the change; a different length, first row or last row is noticed. `Parts.warnings` lists what the chart did on its own (the bar roll-up into Other)

## Not public

SVG nesting and geometry, class order, internal file layout, and anything not listed above.

## Pre-1.0 (current)

Minor versions may contain breaking changes. Breaking changes are always listed under "Breaking" in CHANGELOG.md.

## Road to 1.0

1.0 is cut when everything in "Public API" above has gone 4 to 6 weeks without a breaking change. The clock starts with the release that carries the last planned break:

- Unnamed rows are keyed `#<index>`, so a row named "2" and the unnamed row at index 2 no longer share a `data-key`.

Changes that only relax an error or adjust geometry, labels or colour do not restart the clock.

## From 1.0

Strict semantic versioning applies. When a spec key is removed or renamed, it works for one minor version with a validation hint naming the replacement. On the next major version, it becomes an `unknown-option` error with the hint.

## Layer your own SVG

`renderParts()` returns the svg string. Find marks by `[data-maya=mark][data-key]`, the plot box from the `data-plot` attribute (format "x y w h" in pixels), and other groups by their `data-maya` role. Anything you add outside the marks group survives re-renders only if you re-add it after the `maya-render` event.

## Support

- Runtime: Node 22+ for server-side rendering
- Browsers: last two versions of Chrome, Edge, Firefox, Safari; Firefox ESR; iOS 17+
- Security fixes: latest minor version only
- Deprecation and release cadence: see CHANGELOG.md
- No LTS branches
