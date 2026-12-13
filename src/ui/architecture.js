import { initDotMatrixBackground } from "./dot-matrix.js";

const btnThemeToggle = document.getElementById("btn-theme-toggle");
const iconSun = document.getElementById("icon-sun");
const iconMoon = document.getElementById("icon-moon");
const bgCanvas = document.getElementById("bg-motion-canvas");
const flowCanvas = document.getElementById("flow-canvas");
const flowCaption = document.getElementById("flow-caption");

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

const FLOWS = {
  handshake: {
    caption:
      "WebUSB Handshake: Browser prompts USB picker → AdbDaemonTransport generates/loads RSA keypair from IndexedDB → Android displays 'Allow USB debugging' → authenticated ADB session established.",
    packetLabel: "RSA AUTH",
    nodes: ["Browser UI", "AdbDevice", "WebUSB API", "IndexedDB", "Android Phone"],
    activeEdges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [2, 4],
    ],
  },
  scan: {
    caption:
      "Package Diff Scan: AdbDevice runs `pm list packages` (active) and `pm list packages -u` (all known) in parallel → DebloatSession diffs both sets so removed apps always appear in Rollback on any laptop.",
    packetLabel: "pm list -u",
    nodes: ["Browser UI", "DebloatSession", "AdbDevice", "WebUSB", "Package Mgr"],
    activeEdges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  debloat: {
    caption:
      "User 0 Debloat: ActionPlan builds preview commands → assertValidPackageId() enforces /^[a-zA-Z0-9._-]+$/ → AdbDevice executes `pm uninstall -k --user 0` without touching /system.",
    packetLabel: "pm uninstall",
    nodes: ["Preview Modal", "ActionPlan", "Regex Guard", "AdbDevice", "User 0 Profile"],
    activeEdges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
  apk: {
    caption:
      "APK Sync Pull: AdbDevice queries `pm path <pkg>` → opens binary `adb.sync()` stream → reads base.apk chunks into a local Blob → browser downloads `<pkg>.apk` with zero server hops.",
    packetLabel: "base.apk",
    nodes: ["Download Btn", "AdbDevice", "pm path", "adb.sync()", "Local Blob"],
    activeEdges: [
      [0, 1],
      [1, 2],
      [2, 3],
      [3, 4],
    ],
  },
};

let activeFlowKey = "handshake";

function initFlowSimulator() {
  if (!flowCanvas) return;
  const ctx = flowCanvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resize = () => {
    const rect = flowCanvas.getBoundingClientRect();
    width = rect.width || 800;
    height = rect.height || 240;
    flowCanvas.width = Math.floor(width * dpr);
    flowCanvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  let progress = 0;
  const draw = () => {
    progress = (progress + 0.008) % 1;
    const isDark = document.documentElement.classList.contains("dark");
    const flow = FLOWS[activeFlowKey];
    ctx.clearRect(0, 0, width, height);

    const count = flow.nodes.length;
    const padX = Math.max(64, width * 0.09);
    const spanX = Math.max(120, width - padX * 2);
    const cy = height * 0.5;
    const boxW = Math.min(132, Math.max(88, spanX / count - 18));
    const boxH = 48;

    const coords = flow.nodes.map((label, i) => ({
      label,
      x: padX + (spanX * i) / (count - 1),
      y: cy,
    }));

    // Draw connectors
    for (const [fromIdx, toIdx] of flow.activeEdges) {
      const a = coords[fromIdx];
      const b = coords[toIdx];
      ctx.strokeStyle = isDark ? "rgba(161, 161, 170, 0.35)" : "rgba(113, 113, 122, 0.35)";
      ctx.lineWidth = 2;
      ctx.beginPath();
      ctx.moveTo(a.x, a.y);
      ctx.lineTo(b.x, b.y);
      ctx.stroke();
    }

    // Animated packet traveling across the chain
    const totalEdges = flow.activeEdges.length;
    const scaled = progress * totalEdges;
    const edgeIdx = Math.min(totalEdges - 1, Math.floor(scaled));
    const localT = scaled - edgeIdx;
    const [fIdx, tIdx] = flow.activeEdges[edgeIdx];
    const pA = coords[fIdx];
    const pB = coords[tIdx];
    const px = pA.x + (pB.x - pA.x) * localT;
    const py = pA.y + (pB.y - pA.y) * localT;

    ctx.fillStyle = "rgba(249, 91, 36, 0.22)";
    ctx.beginPath();
    ctx.arc(px, py, 12, 0, Math.PI * 2);
    ctx.fill();

    ctx.fillStyle = "#F95B24";
    ctx.beginPath();
    ctx.arc(px, py, 5, 0, Math.PI * 2);
    ctx.fill();

    // Packet label pill
    ctx.font = "600 10px ui-monospace, SFMono-Regular, Menlo, monospace";
    ctx.textAlign = "center";
    ctx.fillStyle = isDark ? "#FDBA74" : "#C2410C";
    ctx.fillText(flow.packetLabel, px, py - 16);

    // Draw node cards
    for (let i = 0; i < coords.length; i++) {
      const n = coords[i];
      const isActive = i === fIdx || i === tIdx;
      const rx = n.x - boxW / 2;
      const ry = n.y - boxH / 2;

      ctx.fillStyle = isDark ? "#18181B" : "#FFFFFF";
      ctx.strokeStyle = isActive
        ? "#F95B24"
        : isDark
          ? "#27272A"
          : "#E4E4E7";
      ctx.lineWidth = isActive ? 2 : 1;

      ctx.beginPath();
      ctx.roundRect(rx, ry, boxW, boxH, 12);
      ctx.fill();
      ctx.stroke();

      ctx.font = "600 11px Inter, sans-serif";
      ctx.fillStyle = isDark ? "#F4F4F5" : "#18181B";
      ctx.textAlign = "center";
      ctx.textBaseline = "middle";
      ctx.fillText(n.label, n.x, n.y);
    }

    requestAnimationFrame(draw);
  };
  requestAnimationFrame(draw);
}

document.querySelectorAll(".flow-btn[data-flow]").forEach((btn) => {
  btn.addEventListener("click", () => {
    document.querySelectorAll(".flow-btn[data-flow]").forEach((b) => b.classList.remove("active"));
    btn.classList.add("active");
    activeFlowKey = btn.dataset.flow;
    if (flowCaption && FLOWS[activeFlowKey]) {
      flowCaption.textContent = FLOWS[activeFlowKey].caption;
    }
  });
});

initTheme();
initDotMatrixBackground(bgCanvas);
if (flowCaption) flowCaption.textContent = FLOWS[activeFlowKey].caption;
initFlowSimulator();
