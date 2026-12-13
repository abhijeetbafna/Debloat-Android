import Zdog from "../../vendor/zdog.bundle.js";
import { animate, stagger } from "../../vendor/anime.bundle.js";
import { initDotMatrixBackground } from "./dot-matrix.js";

const btnThemeToggle = document.getElementById("btn-theme-toggle");
const iconSun = document.getElementById("icon-sun");
const iconMoon = document.getElementById("icon-moon");
const bgCanvas = document.getElementById("bg-motion-canvas");
const heroCanvas = document.getElementById("hero-canvas");
const flowCanvas = document.getElementById("flow-canvas");
const flowCaption = document.getElementById("flow-caption");
const flowSceneBadge = document.getElementById("flow-scene-badge");
const flowLegend = document.getElementById("flow-legend");
const flowProgressBar = document.getElementById("flow-progress-bar");
const btnFlowPlay = document.getElementById("btn-flow-play");
const flowPlayLabel = document.getElementById("flow-play-label");
const btnFlowSpeed = document.getElementById("btn-flow-speed");

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function applyTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  iconSun?.classList.toggle("hidden", !dark);
  iconMoon?.classList.toggle("hidden", dark);
  btnThemeToggle?.setAttribute("aria-pressed", String(dark));
}

function initTheme() {
  let saved = null;
  try {
    saved = localStorage.getItem("debloat-theme");
  } catch {
    // ignore storage errors
  }
  const prefersDark = window.matchMedia?.("(prefers-color-scheme: dark)").matches;
  applyTheme(saved ? saved === "dark" : Boolean(prefersDark));
}

btnThemeToggle?.addEventListener("click", () => {
  const isDark = !document.documentElement.classList.contains("dark");
  applyTheme(isDark);
  try {
    localStorage.setItem("debloat-theme", isDark ? "dark" : "light");
  } catch {
    // ignore storage errors
  }
});

// === 1. Interactive 3D Isometric Hero Model (Zdog) ===
function initHeroZdog() {
  if (!heroCanvas) return;

  let isDragging = false;
  const iso = new Zdog.Illustration({
    element: heroCanvas,
    zoom: 1.25,
    dragRotate: true,
    resize: true,
    rotate: { x: -Math.PI / 7, y: Math.PI / 5 },
    onDragStart: () => {
      isDragging = true;
    },
    onDragEnd: () => {
      isDragging = false;
    },
  });

  const root = new Zdog.Anchor({ addTo: iso });

  // Layer 1 (Bottom): /system partition (locked)
  new Zdog.Box({
    addTo: root,
    width: 112,
    height: 16,
    depth: 76,
    translate: { y: 42 },
    stroke: false,
    color: "#D4D4D8",
    topFace: "#E4E4E7",
    leftFace: "#A1A1AA",
    rightFace: "#71717A",
  });

  // Layer 2 (Middle): User 0 profile (reversible)
  const userLayer = new Zdog.Box({
    addTo: root,
    width: 112,
    height: 14,
    depth: 76,
    translate: { y: 8 },
    stroke: false,
    color: "#FB923C",
    topFace: "#F95B24",
    leftFace: "#EA580C",
    rightFace: "#9A3412",
  });

  // Layer 3 (Top): Browser WebUSB control slab
  const browserLayer = new Zdog.Box({
    addTo: root,
    width: 96,
    height: 12,
    depth: 64,
    translate: { y: -26 },
    stroke: false,
    color: "#27272A",
    topFace: "#18181B",
    leftFace: "#3F3F46",
    rightFace: "#09090B",
  });

  // Floating 3D App Cubes around User 0
  const cubes = [
    new Zdog.Box({
      addTo: root,
      width: 16,
      height: 16,
      depth: 16,
      translate: { x: 68, y: -12, z: 18 },
      color: "#38BDF8",
      topFace: "#7DD3FC",
      leftFace: "#0284C7",
      rightFace: "#0369A1",
    }),
    new Zdog.Box({
      addTo: root,
      width: 14,
      height: 14,
      depth: 14,
      translate: { x: -66, y: 2, z: -16 },
      color: "#22C55E",
      topFace: "#4ADE80",
      leftFace: "#16A34A",
      rightFace: "#15803D",
    }),
    new Zdog.Box({
      addTo: root,
      width: 14,
      height: 14,
      depth: 14,
      translate: { x: 46, y: -48, z: -26 },
      color: "#FBBF24",
      topFace: "#FDE047",
      leftFace: "#D97706",
      rightFace: "#B45309",
    }),
  ];

  let t = 0;
  const tick = () => {
    t += 0.025;
    if (!prefersReducedMotion()) {
      if (!isDragging) {
        iso.rotate.y = Math.PI / 5 + Math.sin(t * 0.45) * 0.25;
      }
      userLayer.translate.y = 8 + Math.sin(t) * 2.5;
      browserLayer.translate.y = -26 + Math.sin(t + 0.8) * 3.5;
      cubes.forEach((c, idx) => {
        c.translate.y += Math.sin(t * 1.4 + idx * 1.8) * 0.16;
        c.rotate.y += 0.015;
      });
    }
    iso.updateRenderGraph();
    requestAnimationFrame(tick);
  };
  tick();
}

// === 2. Four Distinct 3D Isometric Storyboard Scenes (Zdog + animejs) ===
const SCENE_ORDER = ["handshake", "scan", "debloat", "apk"];
const FLOWS = {
  handshake: {
    badge: "Scene 1/4 · USB Handshake",
    caption:
      "1. Connect Phone: You click Connect USB, pick your phone in Chrome's popup, and tap Allow on your phone. A local RSA key is saved in your browser so you don't have to re-approve next time.",
    legend: [
      { color: "#18181B", label: "Browser Laptop" },
      { color: "#FBBF24", label: "RSA Trust Key" },
      { color: "#F95B24", label: "USB-C Cable" },
      { color: "#22C55E", label: "Authorized Phone" },
    ],
  },
  scan: {
    badge: "Scene 2/4 · Radar App Scan",
    caption:
      "2. Scan Apps: A sweeping scan reads active and removed apps from your phone and sorts them into plain-English risk tiers: Safe (green), Optional (amber), and System (gray).",
    legend: [
      { color: "#38BDF8", label: "Radar Sweep" },
      { color: "#22C55E", label: "Safe to Remove" },
      { color: "#FBBF24", label: "Optional (Advanced)" },
      { color: "#71717A", label: "Protected System" },
    ],
  },
  debloat: {
    badge: "Scene 3/4 · Safe User 0 Removal",
    caption:
      "3. Remove Safely: A protective shield locks /system untouched while selected bloatware lifts off your User 0 layer into the Rollback archive—so updates and banking apps stay safe.",
    legend: [
      { color: "#38BDF8", label: "/system Shield (Locked)" },
      { color: "#F95B24", label: "User 0 Profile" },
      { color: "#A855F7", label: "Rollback Archive" },
    ],
  },
  apk: {
    badge: "Scene 4/4 · Binary APK Backup",
    caption:
      "4. Backup APK: Need a copy before removing? Click Download APK to stream the app installer directly through the USB pipe into a local folder on your PC.",
    legend: [
      { color: "#F95B24", label: "base.apk Source" },
      { color: "#A855F7", label: "USB Binary Stream" },
      { color: "#22C55E", label: "Saved PC Folder" },
    ],
  },
};

let activeFlowKey = "handshake";
let isPlaying = true;
let playbackSpeed = 1;
let sceneProgress = 0;
let storyboardIso = null;
let storyboardScenes = null;

function setActiveFlow(key) {
  if (!FLOWS[key]) return;
  activeFlowKey = key;
  sceneProgress = 0;
  if (storyboardIso && storyboardScenes) {
    Object.values(storyboardScenes).forEach((s) => storyboardIso.removeChild(s));
    storyboardIso.addChild(storyboardScenes[key]);
    storyboardIso.updateGraph();
  }
  document.querySelectorAll(".flow-btn[data-flow]").forEach((b) => {
    b.classList.toggle("active", b.dataset.flow === key);
  });
  if (flowSceneBadge) flowSceneBadge.textContent = FLOWS[key].badge;
  if (flowCaption) flowCaption.textContent = FLOWS[key].caption;
  if (flowLegend) {
    flowLegend.innerHTML = FLOWS[key].legend
      .map(
        (item) =>
          `<span class="inline-flex items-center gap-1.5"><span class="w-2.5 h-2.5 rounded-sm" style="background:${item.color}"></span>${item.label}</span>`
      )
      .join("");
  }
  if (!prefersReducedMotion() && flowCanvas) {
    try {
      animate(flowCanvas, { opacity: [0.45, 1], scale: [0.985, 1], duration: 260, ease: "outQuad" });
    } catch {
      // ignore
    }
  }
}

function initStoryboardZdog() {
  if (!flowCanvas) return;

  let isDragging = false;
  const iso = new Zdog.Illustration({
    element: flowCanvas,
    zoom: 1.35,
    dragRotate: true,
    resize: true,
    rotate: { x: -Math.PI / 8, y: Math.PI / 6 },
    onDragStart: () => {
      isDragging = true;
    },
    onDragEnd: () => {
      isDragging = false;
    },
  });
  storyboardIso = iso;

  // ------------------------------------------------------------------
  // SCENE 1: WebUSB Handshake (Laptop -> USB-C Cable -> Phone + Key)
  // ------------------------------------------------------------------
  const sceneHandshake = new Zdog.Anchor();

  // Isometric Laptop (left)
  const laptop = new Zdog.Anchor({ addTo: sceneHandshake, translate: { x: -95, y: 12 } });
  new Zdog.Box({
    addTo: laptop,
    width: 68,
    height: 8,
    depth: 50,
    color: "#3F3F46",
    topFace: "#52525B",
    leftFace: "#27272A",
    rightFace: "#18181B",
  });
  new Zdog.Box({
    addTo: laptop,
    width: 68,
    height: 44,
    depth: 6,
    translate: { y: -24, z: -24 },
    rotate: { x: -0.2 },
    color: "#18181B",
    topFace: "#27272A",
    frontFace: "#F95B24",
  });

  // Arching USB-C Cable
  new Zdog.Shape({
    addTo: sceneHandshake,
    path: [
      { x: -55, y: 12, z: 0 },
      { bezier: [{ x: -20, y: 34, z: 22 }, { x: 20, y: 34, z: -18 }, { x: 58, y: 12, z: 0 }] },
    ],
    closed: false,
    stroke: 5,
    color: "#F95B24",
  });

  // Isometric Phone (right)
  const phone1 = new Zdog.Anchor({ addTo: sceneHandshake, translate: { x: 90, y: 2 } });
  new Zdog.Box({
    addTo: phone1,
    width: 44,
    height: 74,
    depth: 10,
    color: "#27272A",
    frontFace: "#18181B",
    topFace: "#3F3F46",
    leftFace: "#09090B",
  });
  const phone1Screen = new Zdog.RoundedRect({
    addTo: phone1,
    width: 34,
    height: 58,
    cornerRadius: 4,
    translate: { z: 6 },
    fill: true,
    color: "#FBBF24",
  });

  // Flying Golden RSA Key
  const rsaKey = new Zdog.Anchor({ addTo: sceneHandshake });
  new Zdog.Ellipse({
    addTo: rsaKey,
    diameter: 18,
    stroke: 4,
    color: "#FBBF24",
  });
  new Zdog.Box({
    addTo: rsaKey,
    width: 16,
    height: 4,
    depth: 4,
    translate: { x: 14 },
    color: "#F59E0B",
  });

  // ------------------------------------------------------------------
  // SCENE 2: Radar App Scan (Flat Phone + Sweeping Torus + 6 Sorting Cubes)
  // ------------------------------------------------------------------
  const sceneScan = new Zdog.Anchor();

  // Flat Phone Scanner Bed
  new Zdog.Box({
    addTo: sceneScan,
    width: 110,
    height: 12,
    depth: 74,
    translate: { y: 38 },
    color: "#27272A",
    topFace: "#18181B",
    leftFace: "#3F3F46",
    rightFace: "#09090B",
  });

  const radarRing = new Zdog.Ellipse({
    addTo: sceneScan,
    diameter: 60,
    stroke: 3,
    rotate: { x: Math.PI / 2 },
    translate: { y: 24 },
    color: "#38BDF8",
  });

  const scanCubes = [
    { color: "#22C55E", targetX: -62, targetY: -22, targetZ: -18 },
    { color: "#22C55E", targetX: -62, targetY: -22, targetZ: 18 },
    { color: "#FBBF24", targetX: 0, targetY: -36, targetZ: -18 },
    { color: "#FBBF24", targetX: 0, targetY: -36, targetZ: 18 },
    { color: "#71717A", targetX: 62, targetY: -12, targetZ: -18 },
    { color: "#71717A", targetX: 62, targetY: -12, targetZ: 18 },
  ].map((cfg) => ({
    cfg,
    mesh: new Zdog.Box({
      addTo: sceneScan,
      width: 18,
      height: 18,
      depth: 18,
      color: cfg.color,
      topFace: cfg.color,
    }),
  }));

  // ------------------------------------------------------------------
  // SCENE 3: Safe User 0 Removal (Protected /system + Detaching User 0 Cubes)
  // ------------------------------------------------------------------
  const sceneDebloat = new Zdog.Anchor();

  // Locked /system base + glowing cyan shield ring
  new Zdog.Box({
    addTo: sceneDebloat,
    width: 126,
    height: 20,
    depth: 82,
    translate: { y: 42 },
    color: "#52525B",
    topFace: "#71717A",
    leftFace: "#3F3F46",
    rightFace: "#27272A",
  });
  const shieldRing = new Zdog.Ellipse({
    addTo: sceneDebloat,
    diameter: 150,
    stroke: 3.5,
    rotate: { x: Math.PI / 2 },
    translate: { y: 42 },
    color: "#38BDF8",
  });

  // User 0 Orange Platform
  new Zdog.Box({
    addTo: sceneDebloat,
    width: 112,
    height: 12,
    depth: 70,
    translate: { y: 10 },
    color: "#EA580C",
    topFace: "#F95B24",
    leftFace: "#C2410C",
    rightFace: "#9A3412",
  });

  // Rollback Halo at top
  new Zdog.Ellipse({
    addTo: sceneDebloat,
    diameter: 95,
    stroke: 3,
    rotate: { x: Math.PI / 2 },
    translate: { y: -52 },
    color: "#A855F7",
  });

  const debloatCubes = [-32, 0, 32].map(
    (xOff) =>
      new Zdog.Box({
        addTo: sceneDebloat,
        width: 18,
        height: 18,
        depth: 18,
        translate: { x: xOff, y: -4 },
        color: "#A855F7",
        topFace: "#C084FC",
        leftFace: "#9333EA",
        rightFace: "#7E22CE",
      })
  );

  // ------------------------------------------------------------------
  // SCENE 4: Binary APK Backup (Phone Crate -> Conduit Rings -> PC Folder)
  // ------------------------------------------------------------------
  const sceneApk = new Zdog.Anchor();

  // Left: Phone + base.apk crate
  new Zdog.Box({
    addTo: sceneApk,
    width: 46,
    height: 70,
    depth: 12,
    translate: { x: -102, y: 4 },
    color: "#27272A",
    frontFace: "#18181B",
    topFace: "#3F3F46",
  });
  new Zdog.Box({
    addTo: sceneApk,
    width: 24,
    height: 24,
    depth: 24,
    translate: { x: -102, y: -44, z: 8 },
    color: "#F95B24",
    topFace: "#FB923C",
    leftFace: "#EA580C",
    rightFace: "#9A3412",
  });

  // Middle: 3 Conduit Rings
  [-36, 0, 36].forEach((rx) => {
    new Zdog.Ellipse({
      addTo: sceneApk,
      diameter: 32,
      stroke: 2.5,
      rotate: { y: Math.PI / 2 },
      translate: { x: rx, y: 0 },
      color: "#A855F7",
    });
  });

  // Streaming binary packets
  const apkPackets = [0, 0.33, 0.66].map((offset) => ({
    offset,
    mesh: new Zdog.Box({
      addTo: sceneApk,
      width: 12,
      height: 12,
      depth: 12,
      color: "#A855F7",
      topFace: "#D8B4FE",
      leftFace: "#9333EA",
    }),
  }));

  // Right: Saved PC Folder
  const folder = new Zdog.Anchor({ addTo: sceneApk, translate: { x: 100, y: 10 } });
  new Zdog.Box({
    addTo: folder,
    width: 56,
    height: 44,
    depth: 18,
    color: "#22C55E",
    topFace: "#4ADE80",
    leftFace: "#16A34A",
    rightFace: "#15803D",
  });
  new Zdog.Box({
    addTo: folder,
    width: 24,
    height: 10,
    depth: 14,
    translate: { x: -14, y: -26 },
    color: "#4ADE80",
  });

  const scenes = {
    handshake: sceneHandshake,
    scan: sceneScan,
    debloat: sceneDebloat,
    apk: sceneApk,
  };
  storyboardScenes = scenes;
  iso.addChild(scenes[activeFlowKey]);
  iso.updateGraph();

  let t = 0;
  const tick = () => {
    t += 0.03;
    if (isPlaying && !prefersReducedMotion()) {
      sceneProgress += 0.0042 * playbackSpeed;
      if (sceneProgress >= 1) {
        const nextIdx = (SCENE_ORDER.indexOf(activeFlowKey) + 1) % SCENE_ORDER.length;
        setActiveFlow(SCENE_ORDER[nextIdx]);
      }
    }

    if (flowProgressBar) {
      const idx = SCENE_ORDER.indexOf(activeFlowKey);
      const totalPct = ((idx + sceneProgress) / SCENE_ORDER.length) * 100;
      flowProgressBar.style.width = `${Math.min(100, totalPct).toFixed(1)}%`;
    }

    // Gentle idle turntable
    if (!isDragging && !prefersReducedMotion()) {
      iso.rotate.y = Math.PI / 6 + Math.sin(t * 0.3) * 0.18;
    }

    // Per-scene custom choreography
    if (activeFlowKey === "handshake") {
      const fly = Math.min(1, sceneProgress * 1.35);
      rsaKey.translate.x = -55 + fly * 135;
      rsaKey.translate.y = -10 - Math.sin(fly * Math.PI) * 32;
      rsaKey.rotate.z = t * 1.4;
      phone1Screen.color = sceneProgress > 0.65 ? "#22C55E" : "#FBBF24";
    } else if (activeFlowKey === "scan") {
      const wave = (sceneProgress * 2) % 1;
      radarRing.scale = 0.5 + wave * 1.5;
      radarRing.translate.y = 28 - wave * 42;
      const lift = Math.min(1, sceneProgress * 1.5);
      scanCubes.forEach((item, idx) => {
        item.mesh.translate.x = item.cfg.targetX * lift;
        item.mesh.translate.y = 26 + (item.cfg.targetY - 26) * lift + Math.sin(t + idx) * 3;
        item.mesh.translate.z = item.cfg.targetZ * lift;
        item.mesh.rotate.y = t * 0.6;
      });
    } else if (activeFlowKey === "debloat") {
      shieldRing.rotate.z = t * 0.4;
      const lift = Math.sin(Math.min(1, sceneProgress * 1.25) * (Math.PI / 2));
      debloatCubes.forEach((c, idx) => {
        c.translate.y = -4 - lift * 48 + Math.sin(t + idx) * 2.5;
        c.rotate.y = t * 0.8 + idx;
      });
    } else if (activeFlowKey === "apk") {
      apkPackets.forEach((p) => {
        const u = (sceneProgress * 1.8 + p.offset) % 1;
        p.mesh.translate.x = -75 + u * 155;
        p.mesh.translate.y = -12 + Math.sin(u * Math.PI) * -10;
        p.mesh.rotate.x = t;
        p.mesh.rotate.y = t;
      });
      folder.scale = 1 + Math.sin(sceneProgress * Math.PI * 6) * 0.04;
    }

    iso.updateRenderGraph();
    requestAnimationFrame(tick);
  };
  tick();
}

document.querySelectorAll(".flow-btn[data-flow]").forEach((btn) => {
  btn.addEventListener("click", () => {
    setActiveFlow(btn.dataset.flow);
  });
});

btnFlowPlay?.addEventListener("click", () => {
  isPlaying = !isPlaying;
  if (flowPlayLabel) flowPlayLabel.textContent = isPlaying ? "Pause" : "Play";
});

btnFlowSpeed?.addEventListener("click", () => {
  playbackSpeed = playbackSpeed === 1 ? 1.5 : 1;
  btnFlowSpeed.textContent = `${playbackSpeed}x`;
});

initTheme();
initDotMatrixBackground(bgCanvas);
initHeroZdog();
setActiveFlow("handshake");
initStoryboardZdog();
