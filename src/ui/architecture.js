import { animate, stagger } from "../../vendor/anime.bundle.js";
import { initDotMatrixBackground } from "./dot-matrix.js";

const btnThemeToggle = document.getElementById("btn-theme-toggle");
const iconSun = document.getElementById("icon-sun");
const iconMoon = document.getElementById("icon-moon");
const bgCanvas = document.getElementById("bg-motion-canvas");
const flowCanvas = document.getElementById("flow-canvas");
const flowCaption = document.getElementById("flow-caption");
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

// Animate Hero Isometric SVG Layers & Floating Cubes using animejs
function initHeroIsometricMotion() {
  if (prefersReducedMotion()) return;
  try {
    animate("#hero-iso-svg .iso-layer", {
      translateY: [14, 0],
      opacity: [0, 1],
      duration: 600,
      delay: stagger(110),
      ease: "outCubic",
    });
    animate("#hero-iso-svg .iso-cube", {
      translateY: [-6, 6],
      duration: 2400,
      delay: stagger(400),
      direction: "alternate",
      loop: true,
      ease: "inOutSine",
    });
  } catch {
    // ignore animation errors
  }
}

const SCENE_ORDER = ["handshake", "scan", "debloat", "apk"];
const FLOWS = {
  handshake: {
    title: "01 · Connect Phone",
    caption:
      "1. Connect Phone: You click Connect USB, pick your phone in Chrome's popup, and tap Allow on your phone. A local RSA key is saved in your browser so you don't have to re-approve next time.",
    packetLabel: "RSA KEY",
    packetColor: "#38BDF8",
    fromNode: 0,
    toNode: 3,
  },
  scan: {
    title: "02 · Scan Apps",
    caption:
      "2. Scan Apps: The app asks your phone for active apps and previously removed apps, then matches them against a curated safety catalog so you see clear names and risk levels.",
    packetLabel: "APP LIST",
    packetColor: "#F95B24",
    fromNode: 3,
    toNode: 0,
  },
  debloat: {
    title: "03 · Remove Safely",
    caption:
      "3. Remove Safely: Before anything changes, you review the exact commands in a Preview popup. Apps are removed only from your User 0 profile—keeping phone updates and banking apps intact.",
    packetLabel: "USER 0",
    packetColor: "#22C55E",
    fromNode: 0,
    toNode: 3,
  },
  apk: {
    title: "04 · Backup APK",
    caption:
      "4. Backup APK: Need a copy of an app before removing it? Click Download APK to pull the installer file straight from your phone to your computer with zero cloud uploads.",
    packetLabel: "app.apk",
    packetColor: "#A855F7",
    fromNode: 3,
    toNode: 1,
  },
};

let activeFlowKey = "handshake";
let isPlaying = true;
let playbackSpeed = 1;
let sceneProgress = 0;

function setActiveFlow(key) {
  if (!FLOWS[key]) return;
  activeFlowKey = key;
  sceneProgress = 0;
  document.querySelectorAll(".flow-btn[data-flow]").forEach((b) => {
    b.classList.toggle("active", b.dataset.flow === key);
  });
  if (flowCaption) flowCaption.textContent = FLOWS[key].caption;
}

function initIsometricStoryboard() {
  if (!flowCanvas) return;
  const ctx = flowCanvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resize = () => {
    const rect = flowCanvas.getBoundingClientRect();
    width = rect.width || 860;
    height = rect.height || 340;
    flowCanvas.width = Math.floor(width * dpr);
    flowCanvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  // Isometric 2.5D projection helper (30-degree isometric axes)
  const cos30 = 0.8660254;
  const sin30 = 0.5;
  const project = (ix, iy, iz, scale, ox, oy) => ({
    x: ox + (ix - iy) * cos30 * scale,
    y: oy + (ix + iy) * sin30 * scale - iz * scale,
  });

  const drawIsoBox = (ix, iy, iz, w, d, h, colors, scale, ox, oy) => {
    const p = (dx, dy, dz) => project(ix + dx, iy + dy, iz + dz, scale, ox, oy);
    const t0 = p(0, 0, h);
    const t1 = p(w, 0, h);
    const t2 = p(w, d, h);
    const t3 = p(0, d, h);
    const b1 = p(w, 0, 0);
    const b2 = p(w, d, 0);
    const b3 = p(0, d, 0);

    // Top face
    ctx.beginPath();
    ctx.moveTo(t0.x, t0.y);
    ctx.lineTo(t1.x, t1.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(t3.x, t3.y);
    ctx.closePath();
    ctx.fillStyle = colors.top;
    ctx.fill();
    if (colors.stroke) {
      ctx.strokeStyle = colors.stroke;
      ctx.lineWidth = 1.2;
      ctx.stroke();
    }

    // Left face (y = d)
    ctx.beginPath();
    ctx.moveTo(t3.x, t3.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(b3.x, b3.y);
    ctx.closePath();
    ctx.fillStyle = colors.left;
    ctx.fill();
    if (colors.stroke) ctx.stroke();

    // Right face (x = w)
    ctx.beginPath();
    ctx.moveTo(t1.x, t1.y);
    ctx.lineTo(t2.x, t2.y);
    ctx.lineTo(b2.x, b2.y);
    ctx.lineTo(b1.x, b1.y);
    ctx.closePath();
    ctx.fillStyle = colors.right;
    ctx.fill();
    if (colors.stroke) ctx.stroke();
  };

  let hoverPulse = 0;
  const frame = () => {
    hoverPulse += 0.04;
    if (isPlaying && !prefersReducedMotion()) {
      sceneProgress += 0.0045 * playbackSpeed;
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

    const isDark = document.documentElement.classList.contains("dark");
    ctx.clearRect(0, 0, width, height);

    const scale = Math.min(width / 30, height / 15.5);
    const ox = width * 0.5;
    const oy = height * 0.58;

    // Subtle Isometric Floor Grid
    ctx.strokeStyle = isDark ? "rgba(255,255,255,0.05)" : "rgba(24,24,27,0.06)";
    ctx.lineWidth = 1;
    for (let g = -8; g <= 8; g += 2) {
      const a = project(g, -6, 0, scale, ox, oy);
      const b = project(g, 6, 0, scale, ox, oy);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();

      const c = project(-8, g * 0.75, 0, scale, ox, oy);
      const d = project(8, g * 0.75, 0, scale, ox, oy);
      ctx.beginPath();
      ctx.moveTo(c.x, c.y);
      ctx.lineTo(d.x, d.y);
      ctx.stroke();
    }

    const flow = FLOWS[activeFlowKey];
    const floatZ = Math.sin(hoverPulse) * 0.22;

    // Platform coordinates in isometric space
    const stations = [
      { ix: -6.8, iy: -1.5, iz: 0, label: "Your Browser" },
      { ix: -2.6, iy: 2.2, iz: 0, label: "Local Vault" },
      { ix: 0.6, iy: -0.4, iz: 0, label: "USB Bridge" },
      { ix: 4.5, iy: -1.4, iz: 0, label: "Android Phone" },
    ];

    // Draw Isometric Data Pipes between stations
    const pipePairs = [
      [0, 2],
      [1, 2],
      [2, 3],
    ];
    for (const [iA, iB] of pipePairs) {
      const a = project(stations[iA].ix + 1.2, stations[iA].iy + 1.2, 0.5, scale, ox, oy);
      const b = project(stations[iB].ix + 1.2, stations[iB].iy + 1.2, 0.5, scale, ox, oy);
      ctx.strokeStyle = isDark ? "rgba(249,91,36,0.35)" : "rgba(249,91,36,0.45)";
      ctx.lineWidth = 2.5;
      ctx.setLineDash([5, 4]);
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
      ctx.setLineDash([]);
    }

    // 1. Your Browser (Isometric Platform + Screen)
    drawIsoBox(
      stations[0].ix,
      stations[0].iy,
      0.1 + floatZ * 0.4,
      3.0,
      2.4,
      0.7,
      {
        top: isDark ? "#27272A" : "#FFFFFF",
        left: isDark ? "#18181B" : "#E4E4E7",
        right: isDark ? "#09090B" : "#D4D4D8",
        stroke: isDark ? "#3F3F46" : "#CBD5E1",
      },
      scale,
      ox,
      oy
    );
    drawIsoBox(
      stations[0].ix + 0.4,
      stations[0].iy + 0.4,
      0.85 + floatZ * 0.4,
      2.2,
      1.6,
      0.35,
      {
        top: "#F95B24",
        left: "#EA580C",
        right: "#9A3412",
        stroke: "#FB923C",
      },
      scale,
      ox,
      oy
    );

    // 2. Local Key Vault / Storage Cube
    drawIsoBox(
      stations[1].ix,
      stations[1].iy,
      0.1 + Math.cos(hoverPulse) * 0.15,
      2.0,
      2.0,
      1.1,
      {
        top: isDark ? "#1E293B" : "#EFF6FF",
        left: isDark ? "#0F172A" : "#DBEAFE",
        right: isDark ? "#020617" : "#BFDBFE",
        stroke: "#38BDF8",
      },
      scale,
      ox,
      oy
    );

    // 3. USB Bridge Node
    drawIsoBox(
      stations[2].ix,
      stations[2].iy,
      0.1,
      1.7,
      1.7,
      0.65,
      {
        top: isDark ? "#27272A" : "#F4F4F5",
        left: isDark ? "#18181B" : "#E4E4E7",
        right: isDark ? "#09090B" : "#D4D4D8",
        stroke: "#F95B24",
      },
      scale,
      ox,
      oy
    );

    // 4. Android Phone (2 stacked layers: /system base + User 0 top!)
    drawIsoBox(
      stations[3].ix,
      stations[3].iy,
      0.05,
      2.4,
      3.4,
      0.55,
      {
        top: isDark ? "#3F3F46" : "#E4E4E7",
        left: isDark ? "#27272A" : "#D4D4D8",
        right: isDark ? "#18181B" : "#A1A1AA",
        stroke: isDark ? "#52525B" : "#94A3B8",
      },
      scale,
      ox,
      oy
    );
    const liftZ = activeFlowKey === "debloat" ? 0.55 + Math.sin(sceneProgress * Math.PI) * 0.45 : 0.65;
    drawIsoBox(
      stations[3].ix + 0.15,
      stations[3].iy + 0.15,
      liftZ + floatZ * 0.5,
      2.1,
      3.1,
      0.45,
      {
        top: activeFlowKey === "debloat" ? "#22C55E" : "#18181B",
        left: activeFlowKey === "debloat" ? "#16A34A" : "#27272A",
        right: activeFlowKey === "debloat" ? "#15803D" : "#09090B",
        stroke: activeFlowKey === "debloat" ? "#86EFAC" : "#F95B24",
      },
      scale,
      ox,
      oy
    );

    // Animated Isometric 3D Data Packet traveling between stations
    const path =
      flow.fromNode === 0 && flow.toNode === 3
        ? [0, 2, 3]
        : flow.fromNode === 3 && flow.toNode === 0
          ? [3, 2, 0]
          : [3, 2, 1];
    const segCount = path.length - 1;
    const raw = sceneProgress * segCount;
    const segIdx = Math.min(segCount - 1, Math.floor(raw));
    const localT = raw - segIdx;
    const sA = stations[path[segIdx]];
    const sB = stations[path[segIdx + 1]];
    const px = sA.ix + (sB.ix - sA.ix) * localT + 0.8;
    const py = sA.iy + (sB.iy - sA.iy) * localT + 0.8;
    const pz = 1.45 + Math.sin(localT * Math.PI) * 0.65;

    drawIsoBox(
      px,
      py,
      pz,
      0.7,
      0.7,
      0.7,
      {
        top: flow.packetColor,
        left: flow.packetColor,
        right: "#18181B",
        stroke: "#FFFFFF",
      },
      scale,
      ox,
      oy
    );

    // Packet floating label
    const pScreen = project(px + 0.35, py + 0.35, pz + 1.15, scale, ox, oy);
    ctx.font = "700 11px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = isDark ? "#FDBA74" : "#C2410C";
    ctx.fillText(flow.packetLabel, pScreen.x, pScreen.y);

    // Station Labels
    ctx.font = "600 11px Inter, sans-serif";
    ctx.textAlign = "center";
    for (const st of stations) {
      const lp = project(st.ix + 1.2, st.iy + 2.7, -0.35, scale, ox, oy);
      ctx.fillStyle = isDark ? "#E4E4E7" : "#27272A";
      ctx.fillText(st.label, lp.x, lp.y);
    }

    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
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
initHeroIsometricMotion();
setActiveFlow("handshake");
initIsometricStoryboard();
