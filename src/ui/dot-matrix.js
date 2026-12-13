export function initDotMatrixBackground(canvas) {
  if (
    !canvas ||
    (typeof window !== "undefined" &&
      window.matchMedia?.("(prefers-reduced-motion: reduce)").matches)
  ) {
    return;
  }
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);
  const pointer = { x: -9999, y: -9999, tx: -9999, ty: -9999, active: false };
  const ripples = [];

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  window.addEventListener(
    "pointermove",
    (e) => {
      pointer.tx = e.clientX;
      pointer.ty = e.clientY;
      if (!pointer.active) {
        pointer.x = e.clientX;
        pointer.y = e.clientY;
        pointer.active = true;
      }
    },
    { passive: true }
  );

  window.addEventListener(
    "pointerdown",
    (e) => {
      ripples.push({ x: e.clientX, y: e.clientY, r: 0, alpha: 1 });
      if (ripples.length > 5) ripples.shift();
    },
    { passive: true }
  );

  let t = 0;
  let lastAutoRipple = 0;
  const spacing = 24;
  const hoverRadius = 155;

  const frame = (now) => {
    t += 0.025;
    if (pointer.active) {
      pointer.x += (pointer.tx - pointer.x) * 0.16;
      pointer.y += (pointer.ty - pointer.y) * 0.16;
    }

    if (now - lastAutoRipple > 4200 && width > 0 && height > 0) {
      lastAutoRipple = now;
      ripples.push({
        x: width * (0.25 + (Math.sin(t) + 1) * 0.25),
        y: height * (0.25 + (Math.cos(t * 0.7) + 1) * 0.25),
        r: 0,
        alpha: 0.65,
      });
      if (ripples.length > 5) ripples.shift();
    }

    for (let i = ripples.length - 1; i >= 0; i--) {
      ripples[i].r += 4.2;
      ripples[i].alpha *= 0.972;
      if (ripples[i].alpha < 0.02 || ripples[i].r > 360) {
        ripples.splice(i, 1);
      }
    }

    const isDark = document.documentElement.classList.contains("dark");
    ctx.clearRect(0, 0, width, height);

    const cols = Math.ceil(width / spacing) + 1;
    const rows = Math.ceil(height / spacing) + 1;
    const offsetX = (width % spacing) * 0.5;
    const offsetY = (height % spacing) * 0.5;

    for (let row = 0; row < rows; row++) {
      const y = offsetY + row * spacing;
      for (let col = 0; col < cols; col++) {
        const x = offsetX + col * spacing;
        const shimmer = (Math.sin(col * 0.28 + row * 0.22 - t) + 1) * 0.5;
        let energy = shimmer * 0.18;

        if (pointer.active) {
          const dist = Math.hypot(x - pointer.x, y - pointer.y);
          if (dist < hoverRadius) {
            const p = 1 - dist / hoverRadius;
            energy = Math.max(energy, p * p * 0.95);
          }
        }

        for (const rip of ripples) {
          const dist = Math.hypot(x - rip.x, y - rip.y);
          const ringDist = Math.abs(dist - rip.r);
          if (ringDist < 34) {
            const wave = (1 - ringDist / 34) * rip.alpha;
            energy = Math.max(energy, wave);
          }
        }

        const radius = 1.0 + energy * 1.65;
        if (energy > 0.28) {
          const alpha = isDark ? 0.22 + energy * 0.65 : 0.18 + energy * 0.60;
          ctx.fillStyle = `rgba(249, 91, 36, ${alpha.toFixed(3)})`;
        } else {
          const baseAlpha = isDark ? 0.10 + shimmer * 0.08 : 0.11 + shimmer * 0.07;
          ctx.fillStyle = isDark
            ? `rgba(255, 255, 255, ${baseAlpha.toFixed(3)})`
            : `rgba(24, 24, 27, ${baseAlpha.toFixed(3)})`;
        }

        ctx.beginPath();
        ctx.arc(x, y, radius, 0, Math.PI * 2);
        ctx.fill();
      }
    }

    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}
