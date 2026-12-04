# Padrões Three.js para Visualização de Arquitetura

Referência rápida de setup, materiais e técnicas comuns a todos os modos da skill. Three.js 0.147.0 e OrbitControls clássico, preparados localmente pelo Publisher.

---

## Setup base da cena

Carregar os scripts clássicos nesta ordem, com caminhos relativos ao HTML gerado:

```html
<script src="assets/vendor/three.min.js"></script>
<script src="assets/vendor/OrbitControls.js"></script>
```

```javascript

const container = document.getElementById("scene-container");
const width = container.clientWidth;
const height = container.clientHeight;

// Cena
const scene = new THREE.Scene();
scene.background = new THREE.Color(0x0a0a14);
scene.fog = new THREE.Fog(0x0a0a14, 100, 800);

// Câmera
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

// Controles
const controls = new THREE.OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.08;
controls.minDistance = 20;
controls.maxDistance = 1500;
```

## Iluminação padrão

```javascript
// Luz ambiente leve para não ter sombras totalmente pretas
const ambient = new THREE.AmbientLight(0xffffff, 0.35);
scene.add(ambient);

// Hemisfério: céu vs chão, dá profundidade natural
const hemi = new THREE.HemisphereLight(0xddeeff, 0x202028, 0.5);
hemi.position.set(0, 200, 0);
scene.add(hemi);

// Direcional: simula sol, projeta sombras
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

## Loop de renderização

```javascript
function tick() {
    controls.update();
    renderer.render(scene, camera);
    updateLabels(); // inclua a seção de labels abaixo quando necessário
    requestAnimationFrame(tick);
}
```

Inicie `tick()` depois de criar a cena e, quando usados, os labels abaixo. Sem labels, omita `updateLabels()`.

## Handler de resize

```javascript
window.addEventListener("resize", () => {
    const w = container.clientWidth;
    const h = container.clientHeight;
    camera.aspect = w / h;
    camera.updateProjectionMatrix();
    renderer.setSize(w, h);
});
```

## InstancedMesh para grandes volumes

Quando há mais de 200 elementos do mesmo tipo (prédios do Code City, nós do dep graph), usar `InstancedMesh` em vez de loop com `add()`.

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

## Labels HTML projetados

Este exemplo usa o `container`, `renderer`, `scene` e `camera` do setup acima. Coloque o overlay sobre o canvas e chame `updateLabels()` a cada frame, inclusive durante o tour. As coordenadas usam o retângulo real do canvas, mesmo após resize; pontos fora do volume da câmera ficam ocultos.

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

Associe cada label a um objeto da cena com `addLabel("Nome", objeto)`. A distância limita a poluição visual; para hover, controle a visibilidade conforme a seleção.

## Raycaster para hover e clique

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

## Sidebar reativa

```javascript
const sliders = document.querySelectorAll("aside input[type=range]");
sliders.forEach((slider) => {
    slider.addEventListener("input", (e) => {
        const param = e.target.dataset.param;
        const value = parseFloat(e.target.value);
        applyParam(param, value); // função específica do modo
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

## Exportar PNG

```javascript
document.getElementById("export-png").addEventListener("click", () => {
    renderer.render(scene, camera); // garantir frame atual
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

## Dispose ao trocar de modo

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

## Performance: limites práticos

| Cenário | Limite seguro | Acima disso |
|---|---|---|
| BoxGeometry independentes | 200 | Migrar para InstancedMesh |
| InstancedMesh de cubos | 5.000 | Aplicar agrupamento por pasta |
| Linhas (LineSegments) | 10.000 segmentos | Usar Line2 (fat lines) ou agrupar |
| Sprites/labels HTML | 100 visíveis | Mostrar só sob hover ou proximidade |
| Polígonos texturizados | 50.000 tris | Reduzir LOD ou desativar sombras |
