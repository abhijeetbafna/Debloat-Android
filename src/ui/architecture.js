import { animate, stagger } from "../../vendor/anime.bundle.js";
import { initDotMatrixBackground } from "./dot-matrix.js";

const btnThemeToggle = document.getElementById("btn-theme-toggle");
const iconSun = document.getElementById("icon-sun");
const iconMoon = document.getElementById("icon-moon");
const bgCanvas = document.getElementById("bg-motion-canvas");
const flowCaption = document.getElementById("flow-caption");
const flowSceneBadge = document.getElementById("flow-scene-badge");
const flowTimecode = document.getElementById("flow-timecode");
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

function playHeroEntrance() {
  if (prefersReducedMotion()) return;
  try {
    animate("#hero-stage .hero-tier", {
      opacity: [0, 1],
      translateY: [10, 0],
      duration: 420,
      delay: stagger(90),
      ease: "outCubic",
    });
  } catch {
    // ignore animation errors
  }
}

const SCENE_ORDER = ["handshake", "scan", "debloat", "apk"];
const SCENE_DURATION_MS = 4500;

const FLOWS = {
  handshake: {
    badge: "Scene 1/4 · Connect Over USB",
    caption:
      "1. Connect Phone: You click Connect USB, pick your phone in Chrome's popup, and tap Allow on your phone. A local RSA key is saved in your browser so you don't have to re-approve next time.",
    animateScene: () => {
      animate("#scene-handshake .s1-picker-row", {
        scale: [0.96, 1],
        opacity: [0, 1],
        duration: 450,
        ease: "outBack",
      });
      animate("#scene-handshake .s1-pulse", {
        translateY: [0, 24],
        opacity: [1, 0.25],
        duration: 900,
        loop: true,
        direction: "alternate",
        ease: "inOutSine",
      });
      animate("#scene-handshake .s1-allow-btn", {
        scale: [1, 1.08, 1],
        delay: 700,
        duration: 500,
        ease: "inOutQuad",
      });
      animate("#scene-handshake .s1-status", {
        opacity: [0, 1],
        translateY: [6, 0],
        delay: 1100,
        duration: 380,
        ease: "outQuad",
      });
      animate("#scene-handshake .s1-key-badge", {
        opacity: [0, 1],
        delay: 1350,
        duration: 350,
      });
    },
  },
  scan: {
    badge: "Scene 2/4 · Scan & Classify Apps",
    caption:
      "2. Scan Apps: The app reads installed and removed packages from your phone and translates cryptic IDs into plain-English descriptions with Safe, Optional, and Protected badges.",
    animateScene: () => {
      animate("#scene-scan .s2-scanline", {
        top: ["0%", "100%"],
        duration: 1400,
        loop: true,
        ease: "inOutSine",
      });
      animate("#scene-scan .s2-row", {
        opacity: [0, 1],
        translateX: [-12, 0],
        duration: 360,
        delay: stagger(160),
        ease: "outCubic",
      });
    },
  },
  debloat: {
    badge: "Scene 3/4 · Remove Safely (User 0)",
    caption:
      "3. Remove Safely: Exact commands are previewed before running. Bloatware is detached only from your User 0 profile—moving to Rollback while /system, OTAs, and banking apps stay untouched.",
    animateScene: () => {
      animate("#scene-debloat .s3-cmd", {
        opacity: [0, 1],
        translateX: [-8, 0],
        duration: 350,
        delay: stagger(180),
        ease: "outQuad",
      });
      animate("#scene-debloat .s3-rollback", {
        translateY: [10, 0],
        opacity: [0.3, 1],
        delay: 650,
        duration: 450,
        ease: "outCubic",
      });
      animate("#scene-debloat .s3-user0", {
        scale: [0.97, 1],
        delay: 850,
        duration: 350,
      });
    },
  },
  apk: {
    badge: "Scene 4/4 · Backup APK Locally",
    caption:
      "4. Backup APK: Need a copy before removing? Click Download APK to stream the installer directly from your phone to your computer's Downloads folder with zero cloud uploads.",
    animateScene: () => {
      const pctEl = document.querySelector("#scene-apk .s4-pct");
      animate("#scene-apk .s4-bar", {
        width: ["0%", "100%"],
        duration: 2100,
        ease: "outCubic",
        onUpdate: (anim) => {
          if (pctEl) pctEl.textContent = `${Math.round(anim.progress * 100)}%`;
        },
      });
      animate("#scene-apk .s4-toast", {
        opacity: [0, 1],
        translateY: [8, 0],
        delay: 2050,
        duration: 360,
        ease: "outQuad",
      });
    },
  },
};

let activeFlowKey = "handshake";
let isPlaying = true;
let playbackSpeed = 1;
let elapsedMs = 0;
let lastFrameTime = performance.now();

function setActiveFlow(key) {
  if (!FLOWS[key]) return;
  activeFlowKey = key;
  elapsedMs = 0;

  document.querySelectorAll(".flow-btn[data-flow]").forEach((b) => {
    b.classList.toggle("active", b.dataset.flow === key);
  });

  for (const k of SCENE_ORDER) {
    const panel = document.getElementById(`scene-${k}`);
    if (!panel) continue;
    const active = k === key;
    panel.classList.toggle("hidden", !active);
    panel.classList.toggle(k === "handshake" || k === "debloat" ? "grid" : "flex", active);
  }

  if (flowSceneBadge) flowSceneBadge.textContent = FLOWS[key].badge;
  if (flowCaption) flowCaption.textContent = FLOWS[key].caption;

  if (!prefersReducedMotion()) {
    try {
      FLOWS[key].animateScene();
    } catch {
      // ignore animation errors
    }
  }
}

function tickPlayback(now) {
  const dt = Math.min(100, now - lastFrameTime);
  lastFrameTime = now;

  if (isPlaying && !prefersReducedMotion()) {
    elapsedMs += dt * playbackSpeed;
    if (elapsedMs >= SCENE_DURATION_MS) {
      const nextIdx = (SCENE_ORDER.indexOf(activeFlowKey) + 1) % SCENE_ORDER.length;
      setActiveFlow(SCENE_ORDER[nextIdx]);
    }
  }

  const idx = SCENE_ORDER.indexOf(activeFlowKey);
  const scenePct = Math.min(1, elapsedMs / SCENE_DURATION_MS);
  const totalPct = ((idx + scenePct) / SCENE_ORDER.length) * 100;
  if (flowProgressBar) flowProgressBar.style.width = `${totalPct.toFixed(1)}%`;

  if (flowTimecode) {
    const sec = Math.floor((idx * SCENE_DURATION_MS + elapsedMs) / 1000);
    const totalSec = Math.floor((SCENE_ORDER.length * SCENE_DURATION_MS) / 1000);
    flowTimecode.textContent = `00:${String(sec).padStart(2, "0")} / 00:${String(totalSec).padStart(2, "0")}`;
  }

  requestAnimationFrame(tickPlayback);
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
playHeroEntrance();
setActiveFlow("handshake");
requestAnimationFrame(tickPlayback);
