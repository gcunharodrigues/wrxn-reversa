# Error Scenarios and Handling

Common scenarios in the `selo-generativo` skill and how to handle them.

---

## ERR-01: Local p5.js unavailable

**Cause**: `assets/vendor/p5.min.js` is missing, was changed, or does not accompany the HTML.

**Detection and handling**: before generation, the Publisher validates the file and its hash in the pin registry. If it is missing or differs, record `vendorMissing`, report the path, and instruct the user to run the Publisher's connected asset preparation phase. Do not mark the page as rendered. After preparing and validating, generate offline, without a CDN or an online reload.

As an additional diagnostic when opening an HTML already distributed:

```javascript
if (typeof p5 === "undefined") {
    const panel = document.getElementById("seal-container");
    panel.textContent = "Seal unavailable: assets/vendor/p5.min.js. Prepare the assets through the Publisher and generate again.";
} else {
    startSeal();
}
```

The diagnostic can accompany a minimal inline SVG, with no dependency on p5; it must not hide the missing asset.

---

## ERR-02: Canvas not supported by the browser

**Cause**: very old browser without `<canvas>` support (a very rare case today).

**Detection**: `canvas.getContext("2d")` returns `null`.

**Handling**: fall back to inline SVG with `crystal-lattice` (which is the pattern most compatible with real SVG).

---

## ERR-03: Invalid or missing seed

**Cause**: the agent called the skill without a seed, or passed an empty string.

**Detection**: validation on input.

**Handling**: safe fallback.

```javascript
function resolveSeed(rawSeed) {
    if (!rawSeed || typeof rawSeed !== "string" || rawSeed.length === 0) {
        const timestamp = Date.now().toString();
        console.warn("Seed missing, using the timestamp as a fallback. The seal will not be reproducible.");
        return timestamp;
    }
    return rawSeed;
}
```

When the timestamp is used, display a warning in the footer of the page (only if it is a large hero): "Non-reproducible seal (no seed)".

---

## ERR-04: Extreme size

**Cause**: request for a canvas that is too large (>4096) or too small (<16).

**Detection**: validation of the `size` parameter.

**Handling**:

```javascript
function clampSize(requested) {
    const MIN = 16;
    const MAX = 4096;
    if (requested < MIN) {
        console.warn(`Size ${requested} below the minimum (${MIN}). Adjusting.`);
        return MIN;
    }
    if (requested > MAX) {
        console.warn(`Size ${requested} above the maximum (${MAX}). Adjusting.`);
        return MAX;
    }
    return requested;
}
```

Above 1024, pixel-loop patterns such as `wave-interference` become heavy. The skill must warn and offer a mandatory `noLoop()` with a canvas cache.

---

## ERR-05: Palette with invalid colors

**Cause**: palette received with malformed hex or a missing field.

**Detection**: validation regex on each color.

**Handling**:

```javascript
function validatePalette(palette) {
    const HEX_RX = /^#[0-9a-fA-F]{6}$/;
    const required = ["bg", "foreground", "accent", "fg"];
    for (const field of required) {
        if (!(field in palette)) {
            throw new Error(`Invalid palette: field '${field}' missing.`);
        }
    }
    if (!Array.isArray(palette.foreground) || palette.foreground.length === 0) {
        throw new Error("Invalid palette: 'foreground' must be a non-empty list.");
    }
    [palette.bg, palette.accent, palette.fg].forEach((c) => {
        if (!HEX_RX.test(c)) throw new Error(`Invalid color: ${c}`);
    });
    palette.foreground.forEach((c) => {
        if (!HEX_RX.test(c)) throw new Error(`Invalid color in foreground: ${c}`);
    });
}
```

If the palette is invalid, fall back to `palettes.sober` (the most conservative fallback palette) and log the failure.

---

## ERR-06: Insufficient contrast

**Cause**: palette with `accent` and `bg` too close, producing an invisible central element.

**Detection**: `contrastRatio(accent, bg) < 4.5` (see PALETTE_BY_STYLE.md).

**Handling**: derive an adjusted `accent` automatically.

```javascript
function ensureContrast(palette) {
    if (contrastRatio(palette.accent, palette.bg) < 4.5) {
        const bgIsLight = luminance(palette.bg) > 0.5;
        palette.accent = bgIsLight ? darken(palette.accent, 0.4) : lighten(palette.accent, 0.4);
    }
    return palette;
}
```

---

## ERR-07: Chosen pattern incompatible with the style

**Cause**: the derivation by seed resulted in a pattern visually incompatible with the chosen style (e.g. `crystal-lattice` in the `exploratory` style).

**Detection**: compatibility table declared in `GENERATIVE_PATTERNS.md`.

**Handling**: re-roll within the compatible patterns.

```javascript
const STYLE_COMPATIBLE = {
    sober: ["flow-field", "crystal-lattice", "noise-strata"],
    premium: ["particle-orbit", "wave-interference"],
    dense: ["crystal-lattice", "wave-interference"],
    exploratory: ["flow-field", "particle-orbit", "noise-strata"]
};

function pickCompatible(seedHex, styleHint) {
    const allowed = STYLE_COMPATIBLE[styleHint];
    if (!allowed) return PATTERNS[0];
    const idx = parseInt(seedHex.slice(2, 4), 16) % allowed.length;
    return allowed[idx];
}
```

---

## ERR-08: Very poor performance in a mini-seal

**Cause**: heavy pattern on a small canvas consuming disproportionate CPU.

**Detection**: measure the time between `setup` and the final `draw`.

**Handling**: if the canvas is mini (<200px) and the chosen pattern is `wave-interference` (pixel loop), switch automatically to `crystal-lattice` (simple geometry) with a message in the console.

---

## ERR-09: Multiple instances of the same seal on the same page

**Cause**: the mini-seal appears on all pages of the mini-site. Reloading p5.js and generating a canvas on each one is wasteful.

**Handling**: generate the seal once as SVG (for `crystal-lattice`) or as a PNG dataURI (for other patterns) and embed it inline in all pages. The skill accepts a `mode: "svg" | "dataURI" | "html"` parameter to return the appropriate format.

```javascript
function exportAs(mode) {
    if (mode === "svg") return canvasToSvg();
    if (mode === "dataURI") return canvas.elt.toDataURL("image/png");
    return wrapInStandaloneHtml(canvas);
}
```

---

## ERR-10: Corrupted seed localStorage

Not directly applicable, because the skill does not persist state between runs. The seed always comes from the invoker (orchestrator agent), and reproducibility depends only on it.

If the invoker lost the seed, the agent must recompute it from soul.md (sha256). This skill is not responsible for that.

---

## General principle

The seal is a **decorative** element. A seal failure must never break the whole page. In all the scenarios above, there is a fallback that always renders something: a colored circle, a minimal SVG, a simplified version. No blank screen.

Messages in English, no em dash.
