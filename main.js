import * as THREE from 'three';
import { OrbitControls } from 'three/examples/jsm/controls/OrbitControls.js';

// ==========================================
// 1. SETUP THE SCENE, CAMERA, & RENDERER
// ==========================================
const scene = new THREE.Scene();

const camera = new THREE.PerspectiveCamera(75, window.innerWidth / window.innerHeight, 0.1, 1000);
camera.position.z = 6;

const renderer = new THREE.WebGLRenderer({ antialias: true });
renderer.setSize(window.innerWidth, window.innerHeight);
renderer.setPixelRatio(Math.min(window.devicePixelRatio, 2));
document.body.appendChild(renderer.domElement);

// ==========================================
// 2. INTERACTIVE CONTROLS
// ==========================================
const controls = new OrbitControls(camera, renderer.domElement);
controls.enableDamping = true;
controls.dampingFactor = 0.05;

// ==========================================
// 3. CREATING THE 3D PLANET
// ==========================================
const geometry = new THREE.SphereGeometry(2, 64, 64);
const material = new THREE.MeshStandardMaterial({
    color: 0x1d3557,
    roughness: 0.6,
    metalness: 0.1,
});
const planet = new THREE.Mesh(geometry, material);
scene.add(planet);

renderer.sortObjects = false;

const wireframeGeo = new THREE.SphereGeometry(2.05, 32, 32);
const wireframeMat = new THREE.MeshBasicMaterial({
    color: 0x4cc9f0,
    wireframe: true,
    transparent: true,
    opacity: 0.15
});
const atmosphere = new THREE.Mesh(wireframeGeo, wireframeMat);
scene.add(atmosphere);

// ==========================================
// 4. COSMIC BACKGROUND (STARS)
// ==========================================
const starsGeometry = new THREE.BufferGeometry();
const starsCount = 4000;
const starPositions = new Float32Array(starsCount * 3);

for (let i = 0; i < starsCount * 3; i++) {
    starPositions[i] = (Math.random() - 0.5) * 150;
}

starsGeometry.setAttribute('position', new THREE.BufferAttribute(starPositions, 3));
const starsMaterial = new THREE.PointsMaterial({
    color: 0xffffff,
    size: 0.08,
    transparent: true
});
const starField = new THREE.Points(starsGeometry, starsMaterial);
scene.add(starField);

// ==========================================
// 5. LIGHTING
// ==========================================
const ambientLight = new THREE.AmbientLight(0xffffff, 0.4);
scene.add(ambientLight);

const sunLight = new THREE.DirectionalLight(0xffffff, 2.5);
sunLight.position.set(5, 3, 4);
scene.add(sunLight);

// ==========================================
// 7. NETWORK NODES + ATTACK LINES
// ==========================================
const cities = [
    { lat: 40.7, lon: -74.0 },
    { lat: 51.5, lon: -0.1 },
    { lat: 35.7, lon: 139.7 },
    { lat: 55.7, lon: 37.6 },
    { lat: 39.9, lon: 116.4 },
    { lat: -33.9, lon: 151.2 },
    { lat: 25.2, lon: 55.3 },
    { lat: -23.5, lon: -46.6 },
    { lat: 6.5, lon: 3.4 },
    { lat: -6.2, lon: 106.8 },
];

const cityNames = [
    'New York', 'London', 'Tokyo', 'Moscow', 'Beijing',
    'Sydney', 'Dubai', 'São Paulo', 'Lagos', 'Jakarta'
];

function latLon(lat, lon, r) {
    const p = (90 - lat) * Math.PI / 180;
    const t = (lon + 180) * Math.PI / 180;
    return new THREE.Vector3(
        -r * Math.sin(p) * Math.cos(t),
        r * Math.cos(p),
        r * Math.sin(p) * Math.sin(t)
    );
}

const nodePositions = cities.map(c => latLon(c.lat, c.lon, 2.2));
const nodeMeshes = nodePositions.map(pos => {
    const m = new THREE.Mesh(
        new THREE.SphereGeometry(0.06, 8, 8),
        new THREE.MeshBasicMaterial({ color: 0x22ff66 })
    );
    m.position.copy(pos);
    scene.add(m);
    return m;
});

const pairs = [[0,1],[1,2],[2,3],[3,4],[4,5],[5,6],[6,7],[7,8],[8,9],[9,0]];
const lines = pairs.map(([a, b]) => {
    const mid = nodePositions[a].clone().add(nodePositions[b]).multiplyScalar(0.5).normalize().multiplyScalar(3.0);
    const pts = new THREE.QuadraticBezierCurve3(nodePositions[a], mid, nodePositions[b]).getPoints(50);
    const line = new THREE.Line(
        new THREE.BufferGeometry().setFromPoints(pts),
        new THREE.LineBasicMaterial({ color: 0xff0000, transparent: true, opacity: 0.8 })
    );
    scene.add(line);
    return { line, t: Math.random(), pulsing: false };
});

// ==========================================
// 8. HUD STAT OVERLAY
// ==========================================
const hudNodes = document.getElementById('hud-nodes');
const hudThreats = document.getElementById('hud-threats');
const hudStatus = document.getElementById('hud-status');
const hudUptime = document.getElementById('hud-uptime');

hudNodes.textContent = nodeMeshes.length;

let threatsDetected = 0;
const startTime = Date.now();

function updateUptime() {
    const elapsed = Math.floor((Date.now() - startTime) / 1000);
    const h = String(Math.floor(elapsed / 3600)).padStart(2, '0');
    const m = String(Math.floor((elapsed % 3600) / 60)).padStart(2, '0');
    const s = String(elapsed % 60).padStart(2, '0');
    hudUptime.textContent = `${h}:${m}:${s}`;
}
setInterval(updateUptime, 1000);

function flashAttackStatus() {
    hudStatus.textContent = 'UNDER ATTACK';
    hudStatus.className = 'status-attack';
    clearTimeout(flashAttackStatus._t);
    flashAttackStatus._t = setTimeout(() => {
        hudStatus.textContent = 'SECURE';
        hudStatus.className = 'status-secure';
    }, 800);
}

// ==========================================
// PULSE RINGS (muncul saat node diserang)
// ==========================================
const activePulses = [];

function spawnPulse(position) {
    const ringGeo = new THREE.RingGeometry(0.05, 0.07, 32);
    const ringMat = new THREE.MeshBasicMaterial({
        color: 0xff3344,
        transparent: true,
        opacity: 0.9,
        side: THREE.DoubleSide,
    });
    const ring = new THREE.Mesh(ringGeo, ringMat);
    ring.position.copy(position);
    ring.lookAt(camera.position);
    scene.add(ring);
    activePulses.push({ mesh: ring, age: 0 });
}

function updatePulses() {
    for (let i = activePulses.length - 1; i >= 0; i--) {
        const p = activePulses[i];
        p.age += 0.03;
        p.mesh.scale.setScalar(1 + p.age * 18);
        p.mesh.material.opacity = Math.max(0, 0.9 - p.age * 1.2);
        p.mesh.lookAt(camera.position);

        if (p.age > 0.75) {
            scene.remove(p.mesh);
            activePulses.splice(i, 1);
        }
    }
}

// Tandai node sedang diserang -> merah sesaat -> balik hijau
function markNodeAttacked(nodeIndex) {
    const mesh = nodeMeshes[nodeIndex];
    mesh.material.color.set(0xff3344);
    spawnPulse(mesh.position);

    clearTimeout(mesh.userData.revertTimer);
    mesh.userData.revertTimer = setTimeout(() => {
        mesh.material.color.set(0x22ff66);
    }, 600);
}

// ==========================================
// HOVER TOOLTIP (nama kota)
// ==========================================
const raycaster = new THREE.Raycaster();
const mouse = new THREE.Vector2();
const tooltip = document.getElementById('tooltip');

window.addEventListener('mousemove', (event) => {
    mouse.x = (event.clientX / window.innerWidth) * 2 - 1;
    mouse.y = -(event.clientY / window.innerHeight) * 2 + 1;

    raycaster.setFromCamera(mouse, camera);
    const hits = raycaster.intersectObjects(nodeMeshes);

    if (hits.length > 0) {
        const index = nodeMeshes.indexOf(hits[0].object);
        tooltip.textContent = cityNames[index];
        tooltip.style.left = event.clientX + 14 + 'px';
        tooltip.style.top = event.clientY - 10 + 'px';
        tooltip.style.display = 'block';
        document.body.style.cursor = 'pointer';
    } else {
        tooltip.style.display = 'none';
        document.body.style.cursor = 'default';
    }
});

// ==========================================
// PLANETARY SHIELD (mengambang di samping bumi)
// ==========================================
const shieldGroup = new THREE.Group();
shieldGroup.position.set(3.3, 1.0, 0.6);
scene.add(shieldGroup);

function createHexagonShape(radius) {
    const shape = new THREE.Shape();
    for (let i = 0; i <= 6; i++) {
        const angle = (Math.PI / 3) * i;
        const x = radius * Math.cos(angle);
        const y = radius * Math.sin(angle);
        if (i === 0) shape.moveTo(x, y);
        else shape.lineTo(x, y);
    }
    return shape;
}

const hexRadius = 0.9;
const hexShape = createHexagonShape(hexRadius);

// Panel transparan hexagon
const hexFillGeo = new THREE.ShapeGeometry(hexShape);
const hexFillMat = new THREE.MeshBasicMaterial({
    color: 0x0a1a2a,
    transparent: true,
    opacity: 0.35,
    side: THREE.DoubleSide,
});
const hexFill = new THREE.Mesh(hexFillGeo, hexFillMat);
shieldGroup.add(hexFill);

// Garis tepi hexagon menyala
const hexEdges = new THREE.EdgesGeometry(hexFillGeo);
const hexOutline = new THREE.LineSegments(
    hexEdges,
    new THREE.LineBasicMaterial({ color: 0x4cc9f0 })
);
shieldGroup.add(hexOutline);

// Lock icon di tengah shield
const lockGroup = new THREE.Group();
lockGroup.position.z = 0.02;

const lockBody = new THREE.Mesh(
    new THREE.BoxGeometry(0.32, 0.38, 0.05),
    new THREE.MeshBasicMaterial({ color: 0x4cc9f0 })
);
lockBody.position.y = -0.08;
lockGroup.add(lockBody);

const lockShackle = new THREE.Mesh(
    new THREE.TorusGeometry(0.18, 0.045, 8, 16, Math.PI),
    new THREE.MeshBasicMaterial({ color: 0x4cc9f0 })
);
lockShackle.position.y = 0.12;
lockGroup.add(lockShackle);

shieldGroup.add(lockGroup);

// Scan ring yang bergerak naik-turun
const scanRingGeo = new THREE.RingGeometry(hexRadius * 0.45, hexRadius * 0.5, 6, 1);
const scanRingMat = new THREE.MeshBasicMaterial({
    color: 0xff3344,
    transparent: true,
    opacity: 0.7,
    side: THREE.DoubleSide,
});
const scanRing = new THREE.Mesh(scanRingGeo, scanRingMat);
scanRing.position.z = 0.03;
shieldGroup.add(scanRing);

// ==========================================
// SATELLITE ORBIT
// ==========================================
const orbitConfigs = [
    { radius: 3.0, tilt: 0.3, speed: 0.6, color: 0xfacc15 },
    { radius: 3.4, tilt: 1.1, speed: -0.4, color: 0x60a5fa },
    { radius: 3.8, tilt: 2.0, speed: 0.5, color: 0xf472b6 },
];

const satellites = [];

orbitConfigs.forEach(cfg => {
    // Cincin orbit transparan (garis putus)
    const ringPoints = [];
    const segments = 128;
    for (let i = 0; i <= segments; i++) {
        const a = (i / segments) * Math.PI * 2;
        const x = cfg.radius * Math.cos(a);
        const y = cfg.radius * Math.sin(a) * Math.sin(cfg.tilt);
        const z = cfg.radius * Math.sin(a) * Math.cos(cfg.tilt);
        ringPoints.push(new THREE.Vector3(x, y, z));
    }
    const ringGeo = new THREE.BufferGeometry().setFromPoints(ringPoints);
    const ringMat = new THREE.LineDashedMaterial({
        color: cfg.color,
        dashSize: 0.15,
        gapSize: 0.1,
        transparent: true,
        opacity: 0.4,
    });
    const ringLine = new THREE.Line(ringGeo, ringMat);
    ringLine.computeLineDistances();
    scene.add(ringLine);

    // Satelit (badan kotak + 2 panel surya)
    const satGroup = new THREE.Group();
    const body = new THREE.Mesh(
        new THREE.BoxGeometry(0.09, 0.09, 0.09),
        new THREE.MeshBasicMaterial({ color: cfg.color })
    );
    satGroup.add(body);

    const panelMat = new THREE.MeshBasicMaterial({ color: cfg.color, transparent: true, opacity: 0.6, side: THREE.DoubleSide });
    const panelL = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.08), panelMat);
    panelL.position.x = -0.18;
    satGroup.add(panelL);
    const panelR = new THREE.Mesh(new THREE.PlaneGeometry(0.22, 0.08), panelMat);
    panelR.position.x = 0.18;
    satGroup.add(panelR);

    scene.add(satGroup);

    // Sorot area di permukaan bumi saat satelit lewat
    const glowGeo = new THREE.CircleGeometry(0.18, 24);
    const glowMat = new THREE.MeshBasicMaterial({
        color: cfg.color,
        transparent: true,
        opacity: 0.35,
        side: THREE.DoubleSide,
    });
    const glow = new THREE.Mesh(glowGeo, glowMat);
    scene.add(glow);

    satellites.push({ ...cfg, satGroup, glow, angle: Math.random() * Math.PI * 2 });
});

function updateSatellites() {
    satellites.forEach(sat => {
        sat.angle += sat.speed * 0.01;
        const x = sat.radius * Math.cos(sat.angle);
        const y = sat.radius * Math.sin(sat.angle) * Math.sin(sat.tilt);
        const z = sat.radius * Math.sin(sat.angle) * Math.cos(sat.tilt);
        sat.satGroup.position.set(x, y, z);
        sat.satGroup.lookAt(0, 0, 0);

        const dir = new THREE.Vector3(x, y, z).normalize();
        sat.glow.position.copy(dir.clone().multiplyScalar(2.01));
        sat.glow.lookAt(dir.clone().multiplyScalar(4));
    });
}

// ==========================================
// HUD STAT OVERLAY (4 stat card + count-up)
// ==========================================
function animateCountUp(elementId, target, duration = 1500) {
    const el = document.getElementById(elementId);
    const start = performance.now();

    function step(now) {
        const progress = Math.min((now - start) / duration, 1);
        const value = Math.floor(progress * target);
        el.textContent = value.toLocaleString('id-ID');
        if (progress < 1) requestAnimationFrame(step);
    }
    requestAnimationFrame(step);
}

window.addEventListener('load', () => {
    animateCountUp('stat-critical', 7);
    animateCountUp('stat-high', 23);
    animateCountUp('stat-total', 1840);
    animateCountUp('stat-clean', 1810);
});

// ==========================================
// STAT CARD COUNT-UP
// ==========================================
const stats = {
  critical: 7,
  high: 23,
  total: 156,
  clean: 89
};

function countUp(id, target, duration) {
  const el = document.getElementById(id);
  const start = Date.now();
  const timer = setInterval(() => {
    const elapsed = Date.now() - start;
    const progress = Math.min(elapsed / duration, 1);
    el.textContent = Math.floor(progress * target);
    if (progress === 1) clearInterval(timer);
  }, 16);
}

countUp('stat-critical', stats.critical, 1500);
countUp('stat-high',     stats.high,     2000);
countUp('stat-total',    stats.total,    2500);
countUp('stat-clean',    stats.clean,    2000);

// ==========================================
// 9. ANIMATION LOOP & RESPONSIVENESS
// ==========================================
function animate() {
    requestAnimationFrame(animate);

    planet.rotation.y += 0.002;
    // Planetary Shield animation
    shieldGroup.rotation.y += 0.01;
    shieldGroup.position.y = 1.0 + Math.sin(Date.now() * 0.001) * 0.15;
    scanRing.position.y = Math.sin(Date.now() * 0.0015) * hexRadius * 0.25;
    atmosphere.rotation.y += 0.003;
    starField.rotation.y -= 0.0001;

    const rot = planet.rotation.y;
    nodeMeshes.forEach((m, i) => {
        const c = cities[i];
        const pos = latLon(c.lat, c.lon, 2.2);
        pos.applyAxisAngle(new THREE.Vector3(0, 1, 0), rot);
        m.position.copy(pos);
        const s = 1 + 0.3 * Math.sin(Date.now() * 0.003 + i);
        m.scale.setScalar(s);
    });

    lines.forEach((obj, idx) => {
        obj.t += 0.005;
        if (obj.t > 1) {
            obj.t = 0;
            threatsDetected++;
            hudThreats.textContent = threatsDetected;
            flashAttackStatus();
            markNodeAttacked(pairs[idx][1]); // node tujuan jadi merah + pulse
        }
        obj.line.material.opacity = Math.sin(obj.t * Math.PI) * 0.9;
    });

    updatePulses();
    updateSatellites();

    controls.update();
    renderer.render(scene, camera);
}

window.addEventListener('resize', () => {
    camera.aspect = window.innerWidth / window.innerHeight;
    camera.updateProjectionMatrix();
    renderer.setSize(window.innerWidth, window.innerHeight);
});

animate();