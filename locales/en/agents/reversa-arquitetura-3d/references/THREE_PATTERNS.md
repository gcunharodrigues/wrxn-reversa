# Three.js Patterns for Architecture Visualization

Quick reference of setup, materials, and techniques common to all modes of the skill. Three.js 0.147.0 and classic OrbitControls, prepared locally by the Publisher.

---

## Base scene setup

Load the classic scripts in this order, with paths relative to the generated HTML:

```html
<script src="assets/vendor/three.min.js"></script>
<script src="assets/vendor/OrbitControls.js"></script>
```

```javascript

const container = document.getElementById("scene-container");
const width = container.clientWidth;
const height = container.clientHeight;

// Scene
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a14);
scene.fog = new THREE.Fog(0x0a0a14, 100, 800);

// Camera
const camera = new THREE.PerspectiveCamera(50, width / height, 0.1, 2000);
camera.position.set(150, 200, 300);
camera.lookAt(0, 0, 0);

// Renderer
const renderer = new THREE.WebGLRenderer({ antialias: true, alpha: true });
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
renderer.setSize(width, height);
renderer.shadowMap.enabled = true;
renderer.shadowMap.type = THREE.PCFSoftShadowMap;
container.appendChild(renderer.domElement);

// Controls
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 20;
controls.maxDistance = 1500;
```

## Default lighting

```javascript
// Faint ambient light to avoid fully black shadows
const ambient = new THREE.AmbientLight(0xffffff, 0.35);
scene.add(ambient);

// Hemisphere: sky vs ground, gives natural depth
const hemi = new THREE.HemisphereLight(0xddeeff, 0x202028, 0.5);
hemi.position.set(0, 200, 0);
scene.add(hemi);

// Directional: simulates the sun, casts shadows
const dir = new THREE.DirectionalLight(0xffffff, 0.85);
dir.position.set(80, 200, 100);
dir.castShadow = true;
dir.shadow.mapSize.set(2048, 2048);
dir.shadow.camera.left = -400;
dir.shadow.camera.right = 400;
dir.shadow.camera.top = 400;
dir.shadow.camera.bottom = -400;
scene.add(dir);
```

## Render loop

```javascript
function tick() {
    controls.update();
    renderer.render(scene, camera);
    updateLabels(); // include the labels section below when needed
    requestAnimationFrame(tick);
}
```

Start `tick()` after creating the scene and, when used, the labels below. Without labels, omit `updateLabels()`.

## Resize handler

```javascript
window.addEventListener("resize", () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
});
```

## InstancedMesh for large volumes

When there are more than 200 elements of the same type (Code City buildings, dep graph nodes), use `InstancedMesh` instead of a loop with `add()`.

```javascript
const boxGeo = new THREE.BoxGeometry(1, 1, 1);
const mat = new THREE.MeshStandardMaterial({ color: 0xffffff });
const instanced = new THREE.InstancedMesh(boxGeo, mat, modules.length);

const dummy = new THREE.Object3D();
const colorObj = new THREE.Color();

modules.forEach((m, i) => {
    dummy.position.set(m.x, m.height / 2, m.z);
    dummy.scale.set(m.w, m.height, m.d);
    dummy.updateMatrix();
    instanced.setMatrixAt(i, dummy.matrix);
    colorObj.set(m.color);
    instanced.setColorAt(i, colorObj);
});
instanced.instanceMatrix.needsUpdate = true;
if (instanced.instanceColor) instanced.instanceColor.needsUpdate = true;
scene.add(instanced);
```

## Projected HTML labels

This example uses the `container`, `renderer`, `scene`, and `camera` from the setup above. Put the overlay over the canvas and call `updateLabels()` on every frame, including during the tour. The coordinates use the real rectangle of the canvas, even after a resize; points outside the camera's view frustum stay hidden.

```javascript
container.style.position = "relative";
const labelLayer = document.createElement("div");
Object.assign(labelLayer.style, {
    position: "absolute", inset: "0", pointerEvents: "none", overflow: "hidden"
});
container.appendChild(labelLayer);
const labels = [];
const worldPosition = new THREE.Vector3();
const projected = new THREE.Vector3();

function addLabel(text, object, maxDistance = 200) {
    const element = document.createElement("div");
    element.className = "label-3d";
    element.textContent = text;
    Object.assign(element.style, { position: "absolute", transform: "translate(-50%, -50%)" });
    labelLayer.appendChild(element);
    labels.push({ element, object, maxDistance });
}

function updateLabels() {
    scene.updateMatrixWorld();
    camera.updateMatrixWorld();
    const canvasRect = renderer.domElement.getBoundingClientRect();
    const layerRect = labelLayer.getBoundingClientRect();
    for (const { element, object, maxDistance } of labels) {
        object.getWorldPosition(worldPosition);
        projected.copy(worldPosition).project(camera);
        const visible = worldPosition.distanceTo(camera.position) < maxDistance &&
            projected.x >= -1 && projected.x <= 1 &&
            projected.y >= -1 && projected.y <= 1 &&
            projected.z >= -1 && projected.z <= 1;
        element.style.display = visible ? "" : "none";
        if (visible) {
            element.style.left = `${canvasRect.left - layerRect.left + (projected.x + 1) * canvasRect.width / 2}px`;
            element.style.top = `${canvasRect.top - layerRect.top + (1 - projected.y) * canvasRect.height / 2}px`;
        }
    }
}
```

Associate each label with a scene object with `addLabel("Name", object)`. The distance limits visual clutter; for hover, control the visibility according to the selection.

## Raycaster for hover and click

```javascript
const raycaster = new THREE.Raycaster();
const pointer = new THREE.Vector2();

renderer.domElement.addEventListener("pointermove", (e) => {
    const rect = renderer.domElement.getBoundingClientRect();
    pointer.x = ((e.clientX - rect.left) / rect.width) * 2 - 1;
    pointer.y = -((e.clientY - rect.top) / rect.height) * 2 + 1;
    raycaster.setFromCamera(pointer, camera);
    const hits = raycaster.intersectObject(instanced);
    if (hits.length > 0) {
        const i = hits[0].instanceId;
        showTooltip(modules[i]);
    } else {
        hideTooltip();
    }
});
```

## Reactive sidebar

```javascript
const sliders = document.querySelectorAll("aside input[type=range]");
sliders.forEach((slider) => {
    slider.addEventListener("input", (e) => {
        const param = e.target.dataset.param;
        const value = parseFloat(e.target.value);
        applyParam(param, value); // mode-specific function
        localStorage.setItem(`arq3d.${param}`, value);
    });
    // restore
    const saved = localStorage.getItem(`arq3d.${slider.dataset.param}`);
    if (saved !== null) {
        slider.value = saved;
        slider.dispatchEvent(new Event("input"));
    }
});
```

## Export PNG

```javascript
document.getElementById("export-png").addEventListener("click", () => {
    renderer.render(scene, camera); // ensure the current frame
    renderer.domElement.toBlob((blob) => {
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = "arquitetura-3d.png";
        a.click();
        URL.revokeObjectURL(url);
    });
});
```

## Dispose when switching modes

```javascript
function clearScene() {
    scene.traverse((obj) => {
        if (obj.geometry) obj.geometry.dispose();
        if (obj.material) {
            if (Array.isArray(obj.material)) obj.material.forEach((m) => m.dispose());
            else obj.material.dispose();
        }
    });
    while (scene.children.length > 0) scene.remove(scene.children[0]);
}
```

## Performance: practical limits

| Scenario | Safe limit | Above that |
|---|---|---|
| Independent BoxGeometry | 200 | Migrate to InstancedMesh |
| InstancedMesh of cubes | 5,000 | Apply grouping by folder |
| Lines (LineSegments) | 10,000 segments | Use Line2 (fat lines) or group |
| Sprites/HTML labels | 100 visible | Show only on hover or proximity |
| Textured polygons | 50,000 tris | Reduce LOD or disable shadows |
