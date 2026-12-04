# Error Scenarios and Handling

Catalog of common errors in the `arquitetura-3d` skill and how to handle them to preserve the user experience.

---

## ERR-01: Local 3D library unavailable

**Cause**: `assets/vendor/three.min.js` or `assets/vendor/OrbitControls.js` is missing, was changed, or does not accompany the HTML.

**Detection and handling**: before generation, the Publisher validates the files and their hashes in the pin registry. If a file is missing or the hash differs, record `vendorMissing`, report the path, and instruct the user to run the Publisher's connected asset preparation phase. Do not mark the page as rendered. After the preparation and validation, generate offline; do not use a CDN or reload online as a fallback.

As an additional diagnostic when opening an HTML already distributed, check the globals after the local scripts:

```javascript
if (typeof THREE === "undefined" || typeof THREE.OrbitControls !== "function") {
    const missing = typeof THREE === "undefined"
        ? "assets/vendor/three.min.js"
        : "assets/vendor/OrbitControls.js";
    document.getElementById("loader").textContent =
        `3D library unavailable: ${missing}. Prepare the assets through the Publisher and generate again.`;
} else {
    startScene();
}
```

Text always in English, no em dash.

---

## ERR-02: WebGL not supported

**Cause**: browser without WebGL (very rare today, but possible in old VMs or restricted corporate environments).

**Detection**: `new THREE.WebGLRenderer()` throws an exception or returns `null`.

**Handling**:

```javascript
let renderer;
try {
    renderer = new THREE.WebGLRenderer({ antialias: true });
} catch (e) {
    showFallback("WebGL is not available in your browser. Use an up-to-date Chrome, Firefox, or Edge.");
    return;
}
```

The fallback displays a static version of the scene (a pre-rendered screenshot if there is one, or symbolic ASCII art) with a clear message.

---

## ERR-03: Malformed JSON

**Cause**: `modules.json` or `deps.json` with invalid syntax, or expected fields missing.

**Detection**: `JSON.parse` fails, or schema validation indicates missing fields.

**Handling**:

```javascript
function loadData() {
    const raw = document.getElementById("data").textContent;
    let data;
    try {
        data = JSON.parse(raw);
    } catch (e) {
        showError("Invalid input data: malformed JSON file. " + e.message);
        return null;
    }

    if (!Array.isArray(data.modules)) {
        showError("Invalid input data: 'modules' must be a list.");
        return null;
    }

    data.modules = data.modules.filter((m) => {
        if (!m.name) {
            console.warn("Module without 'name' discarded:", m);
            return false;
        }
        return true;
    });

    return data;
}
```

Non-fatal errors (a bad individual module) discard the item with a warning. Fatal errors (invalid root structure) show a clear message.

---

## ERR-04: Empty project or no data to visualize

**Cause**: `modules.json` has 0 items, or `deps.json` has 0 edges, or both.

**Detection**: after `loadData()`, count of the items.

**Handling**:

```javascript
if (data.modules.length === 0) {
    showEmptyState({
        title: "Nothing to visualize yet",
        message: "The project has no detected modules. Run `/reversa` to extract the structure first.",
        actions: [
            { label: "Back to the documentation", href: "index.html" }
        ]
    });
    return;
}
```

Friendly empty state, never a silent empty scene.

---

## ERR-05: Project too large (>5,000 modules without grouping)

**Cause**: the user forces Code City mode without grouping on a huge project.

**Detection**: `data.modules.length > 5000` and no grouping strategy enabled.

**Handling**: apply grouping automatically and warn.

```javascript
if (data.modules.length > 5000) {
    showToast("Large project detected (" + data.modules.length + " files). Grouping by folder to keep performance.");
    data.modules = groupByFolder(data.modules);
    config.grouped = true;
}
```

The grouping and its impact appear in the permanent footer of the page: "Visualization grouped by folder. Each block represents N files."

---

## ERR-06: Degraded performance (fps < 30)

**Cause**: weak hardware, project at the upper limit, heavy shadows.

**Detection**: measure the `requestAnimationFrame` delta.

```javascript
let frameTimes = [];
function measureFps(time) {
    frameTimes.push(time);
    if (frameTimes.length > 60) frameTimes.shift();
    if (frameTimes.length === 60) {
        const fps = 1000 / ((frameTimes[59] - frameTimes[0]) / 59);
        if (fps < 30 && !config.degraded) {
            degradeQuality();
        }
    }
}
```

**Progressive handling** (`degradeQuality`):

1. Disable shadows.
2. Reduce pixelRatio to 1.
3. Reduce the particle count in tours.
4. Show the toast "Performance mode enabled".

---

## ERR-07: InstancedMesh limit exceeded

**Cause**: attempt to create an InstancedMesh with more instances than the hardware supports (limit of ~65k on old hardware via Uint16, but rare).

**Detection**: Three.js console error after `setMatrixAt` for high indices.

**Handling**:

```javascript
const MAX_INSTANCES = 32768;
if (modules.length > MAX_INSTANCES) {
    showWarning("Instance limit exceeded. Showing only the " + MAX_INSTANCES + " largest.");
    modules = modules.sort((a, b) => b.loc - a.loc).slice(0, MAX_INSTANCES);
}
```

---

## ERR-08: Infinite dependency cycle during layout

**Cause**: graph with a closed cycle and an iterative layout without a stopping criterion.

**Detection**: measure the simulation iterations; if it passes `MAX_SIM_FRAMES` without converging, abort.

**Handling**: stop the simulation at the limit frame, show the warning "Layout did not converge, positions may not reflect ideal stability", draw anyway.

---

## ERR-09: WebGL context lost

**Cause**: tab inactive for a long time, graphics driver switch, overloaded GPU.

**Detection**: `webglcontextlost` event on the canvas.

**Handling**:

```javascript
renderer.domElement.addEventListener("webglcontextlost", (e) => {
    e.preventDefault();
    showToast("The 3D context was lost. Trying to recover...");
});

renderer.domElement.addEventListener("webglcontextrestored", () => {
    rebuildScene();
    showToast("Context recovered.");
});
```

Instead of reloading the page, rebuild the scene on the same canvas. It is important to call `rebuildScene()`, which recreates textures and buffers.

---

## ERR-10: Corrupted sidebar localStorage

**Cause**: old localStorage data with an incompatible format after a skill update.

**Detection**: `JSON.parse` fails when restoring state, or the value is outside the expected range of a slider.

**Handling**: silent, discard and use the default.

```javascript
function loadSliderState(slider) {
    try {
        const saved = localStorage.getItem(`arq3d.${slider.dataset.param}`);
        if (saved !== null) {
            const value = parseFloat(saved);
            if (value >= slider.min && value <= slider.max) {
                slider.value = value;
            }
        }
    } catch (e) {
        // ignore and keep the default value
    }
}
```

---

## Utility function: showError + showWarning + showToast

```javascript
function showError(message) {
    const panel = document.createElement("div");
    panel.className = "reversa-error-panel";
    panel.innerHTML = `<h2>Error</h2><p>${escapeHtml(message)}</p>`;
    document.body.appendChild(panel);
}

function showWarning(message) {
    const panel = document.createElement("div");
    panel.className = "reversa-warning-banner";
    panel.textContent = message;
    document.body.appendChild(panel);
    setTimeout(() => panel.remove(), 8000);
}

function showToast(message) {
    const t = document.createElement("div");
    t.className = "reversa-toast";
    t.textContent = message;
    document.body.appendChild(t);
    setTimeout(() => t.remove(), 4000);
}

function escapeHtml(s) {
    return s.replace(/[&<>"']/g, (c) => ({ "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c]));
}
```

The `reversa-error-panel`, `reversa-warning-banner`, `reversa-toast` styles live in the shared CSS of the mini-site.

---

## General principle

No error may result in a **silent blank screen**. Always show a clear message in English with an actionable instruction or a clear indication of the limitation. Short messages, no framework jargon, no em dash.
