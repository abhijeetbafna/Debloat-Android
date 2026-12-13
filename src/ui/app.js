import { animate, stagger } from "../../vendor/anime.bundle.js";
import { DemoAdbClient, WebUsbAdbClient, isWebUsbSupported, watchWebUsbDevices } from "../adb/client.js";
import { ADB_CREDENTIAL_DB_NAME, MAX_PRESET_BYTES, formatSizeMb, formatSizeText } from "../domain/constants.js";
import { DebloatSession, getOemGuidance, resolveActionPlan } from "../domain/session.js";

const prefersReducedMotion = () =>
  typeof window !== "undefined" &&
  window.matchMedia?.("(prefers-reduced-motion: reduce)").matches;

function runAnimation(targets, props) {
  if (prefersReducedMotion()) return;
  try {
    animate(targets, props);
  } catch {
    // ignore animation errors in non-DOM contexts
  }
}

const session = new DebloatSession();
let activeClient = null;
let busy = false;

const els = {
  webusbWarning: document.getElementById("webusb-warning"),
  oemInsightText: document.getElementById("oem-insight-text"),
  btnThemeToggle: document.getElementById("btn-theme-toggle"),
  iconSun: document.getElementById("icon-sun"),
  iconMoon: document.getElementById("icon-moon"),
  btnConnect: document.getElementById("btn-connect"),
  btnDemo: document.getElementById("btn-demo"),
  btnDisconnect: document.getElementById("btn-disconnect"),
  btnGuide: document.getElementById("btn-guide"),
  btnExportJson: document.getElementById("btn-export-json"),
  btnImportJson: document.getElementById("btn-import-json"),
  inputImportJson: document.getElementById("input-import-json"),
  btnRescan: document.getElementById("btn-rescan"),
  btnSelectRec: document.getElementById("btn-select-rec"),
  btnClearSel: document.getElementById("btn-clear-sel"),
  btnClearLog: document.getElementById("btn-clear-log"),
  btnPreview: document.getElementById("btn-preview"),
  btnPreviewLabel: document.getElementById("btn-preview-label"),
  btnDownloadApk: document.getElementById("btn-download-apk"),
  btnToggleDevice: document.getElementById("btn-toggle-device"),
  deviceInfoCard: document.getElementById("device-info-card"),
  deviceInfoGrid: document.getElementById("device-info-grid"),
  deviceInfoTransport: document.getElementById("device-info-transport"),
  btnToggleConsole: document.getElementById("btn-toggle-console"),
  consoleCard: document.getElementById("console-card"),

  statusDot: document.getElementById("status-dot"),
  deviceName: document.getElementById("device-name"),
  deviceMeta: document.getElementById("device-meta"),

  metricStorage: document.getElementById("metric-storage"),
  metricStorageUnit: document.getElementById("metric-storage-unit"),
  metricStorageSub: document.getElementById("metric-storage-sub"),
  metricRam: document.getElementById("metric-ram"),
  metricDetected: document.getElementById("metric-detected"),
  metricRestorable: document.getElementById("metric-restorable"),
  metricTotalPkgs: document.getElementById("metric-total-pkgs"),
  metricRecCount: document.getElementById("metric-rec-count"),
  statStorageFree: document.getElementById("stat-storage-free"),
  statRamFree: document.getElementById("stat-ram-free"),
  categoryBars: document.getElementById("category-bars"),
  gaugeSegments: document.getElementById("gauge-segments"),
  countRec: document.getElementById("count-rec"),
  countAdv: document.getElementById("count-adv"),
  countExp: document.getElementById("count-exp"),
  explorerVisibleCount: document.getElementById("explorer-visible-count"),
  checkboxSelectAll: document.getElementById("checkbox-select-all"),

  badgeInstalled: document.getElementById("badge-installed"),
  badgeRestorable: document.getElementById("badge-restorable"),
  badgeAll: document.getElementById("badge-all"),

  explorerTitle: document.getElementById("explorer-title"),
  searchInput: document.getElementById("search-input"),
  filterBrand: document.getElementById("filter-brand"),
  filterSafety: document.getElementById("filter-safety"),
  packageList: document.getElementById("package-list"),
  adbLog: document.getElementById("adb-log"),

  selectedCount: document.getElementById("selected-count"),
  selectedImpact: document.getElementById("selected-impact"),
  queueCoveragePct: document.getElementById("queue-coverage-pct"),
  queueCoverageBar: document.getElementById("queue-coverage-bar"),
  queueRecCount: document.getElementById("queue-rec-count"),
  queueAdvCount: document.getElementById("queue-adv-count"),
  queueExpCount: document.getElementById("queue-exp-count"),
  queueScopeNote: document.getElementById("queue-scope-note"),
  bgCanvas: document.getElementById("bg-motion-canvas"),

  confirmModal: document.getElementById("confirm-modal"),
  modalTitle: document.getElementById("modal-title"),
  modalDesc: document.getElementById("modal-desc"),
  removalModeGroup: document.getElementById("removal-mode-group"),
  modalCommandList: document.getElementById("modal-command-list"),
  btnCloseModal: document.getElementById("btn-close-modal"),
  btnCancelModal: document.getElementById("btn-cancel-modal"),
  btnExecuteModal: document.getElementById("btn-execute-modal"),

  guideModal: document.getElementById("guide-modal"),
  btnCloseGuide: document.getElementById("btn-close-guide"),
  btnOkGuide: document.getElementById("btn-ok-guide"),

  privacyModal: document.getElementById("privacy-modal"),
  btnPrivacy: document.getElementById("btn-privacy"),
  btnSecurityPolicy: document.getElementById("btn-security-policy"),
  btnLicenses: document.getElementById("btn-licenses"),
  btnFooterGuide: document.getElementById("btn-footer-guide"),
  btnFooterClearKeys: document.getElementById("btn-footer-clear-keys"),
  btnFooterDevice: document.getElementById("btn-footer-device"),
  btnFooterDemo: document.getElementById("btn-footer-demo"),
  btnFooterConsole: document.getElementById("btn-footer-console"),
  btnClosePrivacy: document.getElementById("btn-close-privacy"),
  btnOkPrivacy: document.getElementById("btn-ok-privacy"),
  btnClearLocalData: document.getElementById("btn-clear-local-data"),

  toastContainer: document.getElementById("toast-container"),
};

function showToast(level, message) {
  if (!els.toastContainer) return;
  const palette = {
    info: "bg-zinc-900 text-white border-zinc-800",
    success: "bg-emerald-700 text-white border-emerald-600",
    warn: "bg-amber-800 text-white border-amber-700",
    error: "bg-red-700 text-white border-red-600",
  };
  const toast = document.createElement("div");
  toast.className = `pointer-events-auto rounded-2xl border px-4 py-2.5 text-xs font-medium shadow-lg transition-opacity duration-200 ${palette[level] || palette.info}`;
  toast.textContent = message;
  els.toastContainer.appendChild(toast);
  setTimeout(() => {
    toast.classList.add("opacity-0");
    setTimeout(() => toast.remove(), 220);
  }, 4000);
}

function appendLog(level, message) {
  const line = document.createElement("div");
  line.className = `log-line log-${level}`;
  const time = new Date().toLocaleTimeString([], { hour12: false });
  line.textContent = `[${time}] ${message}`;
  els.adbLog.appendChild(line);
  els.adbLog.scrollTop = els.adbLog.scrollHeight;
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;")
    .replace(/'/g, "&#39;");
}

function applyTheme(dark) {
  document.documentElement.classList.toggle("dark", dark);
  els.iconSun?.classList.toggle("hidden", !dark);
  els.iconMoon?.classList.toggle("hidden", dark);
  els.btnThemeToggle?.setAttribute("aria-pressed", String(dark));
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

function updatePublisherFilter() {
  const publishers = session.getAvailablePublishers();
  const prev = session.brandFilter;
  els.filterBrand.innerHTML = `<option value="all">All Publishers</option>`;
  for (const pub of publishers) {
    const opt = document.createElement("option");
    opt.value = pub;
    opt.textContent = pub;
    els.filterBrand.appendChild(opt);
  }
  els.filterBrand.disabled = publishers.length === 0;
  if (prev !== "all" && publishers.includes(prev)) {
    els.filterBrand.value = prev;
  } else {
    session.brandFilter = "all";
    els.filterBrand.value = "all";
  }
}

function renderCategoryBars(totals) {
  const maxMb = Math.max(100, ...totals.map((t) => t.mb));
  const peakKey = totals.reduce((a, b) => (b.mb > a.mb ? b : a), totals[0]).key;

  els.categoryBars.innerHTML = totals
    .map((t) => {
      const pct = t.mb > 0 ? Math.max(14, Math.round((t.mb / maxMb) * 100)) : 8;
      const isPeak = t.mb > 0 && t.key === peakKey;
      const barBg =
        t.mb === 0
          ? "bg-zinc-100 dark:bg-zinc-800"
          : isPeak
            ? "bg-[#F95B24]"
            : "bg-orange-300 dark:bg-orange-400/80";
      const valLabel = t.mb > 0 ? (t.mb > 1024 ? formatSizeText(t.mb) : `${t.mb}`) : "";
      return `
        <div class="flex flex-col items-center gap-1 h-full justify-end" title="${escapeHtml(t.key)}: ~${escapeHtml(formatSizeText(t.mb))}">
          <span class="text-[10px] font-semibold text-zinc-600 dark:text-zinc-300 tabular-nums leading-none h-3">${escapeHtml(valLabel)}</span>
          <div class="cat-bar w-full rounded-md ${barBg} origin-bottom" style="height: ${pct}%"></div>
          <span class="text-[10px] font-medium text-zinc-500 dark:text-zinc-400">${escapeHtml(t.label)}</span>
        </div>
      `;
    })
    .join("");

  runAnimation("#category-bars .cat-bar", {
    scaleY: [0.65, 1],
    opacity: [0.5, 1],
    duration: 280,
    delay: stagger(28),
    ease: "outCubic",
  });
}

function renderGauge(detectedCount, recCount, advCount, expCount) {
  els.countRec.textContent = recCount;
  els.countAdv.textContent = advCount;
  els.countExp.textContent = expCount;

  if (!els.gaugeSegments) return;
  const totalSegments = 20;
  const cx = 110;
  const cy = 104;
  const r = 82;

  const recSegs =
    detectedCount > 0 ? Math.round((recCount / detectedCount) * totalSegments) : 0;
  const advSegs =
    detectedCount > 0 ? Math.round((advCount / detectedCount) * totalSegments) : 0;
  const expSegs =
    detectedCount > 0 ? Math.max(expCount > 0 ? 1 : 0, Math.round((expCount / detectedCount) * totalSegments)) : 0;

  const isDark = document.documentElement.classList.contains("dark");
  const emptyFill = isDark ? "#27272A" : "#E4E4E7";

  let svg = "";
  for (let i = 0; i < totalSegments; i++) {
    const angleDeg = 180 + (i / (totalSegments - 1)) * 180;
    const rad = (angleDeg * Math.PI) / 180;
    const x = cx + r * Math.cos(rad);
    const y = cy + r * Math.sin(rad);
    const rot = angleDeg + 90;

    let fill = emptyFill;
    if (i < recSegs) fill = "#F95B24";
    else if (i < recSegs + advSegs) fill = "#FBBF24";
    else if (i < recSegs + advSegs + expSegs) fill = "#DC2626";

    svg += `<rect x="-3.5" y="-9" width="7" height="18" rx="3.5" fill="${fill}" transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rot.toFixed(1)})" />`;
  }
  els.gaugeSegments.innerHTML = svg;
}

function syncSelectAllCheckbox() {
  if (!els.checkboxSelectAll) return;
  if (!activeClient) {
    els.checkboxSelectAll.disabled = true;
    els.checkboxSelectAll.checked = false;
    els.checkboxSelectAll.indeterminate = false;
    return;
  }
  const items = session.getVisibleItems();
  els.checkboxSelectAll.disabled = items.length === 0;
  if (items.length === 0) {
    els.checkboxSelectAll.checked = false;
    els.checkboxSelectAll.indeterminate = false;
    return;
  }
  const selectedInView = items.filter((i) => session.selectedIds.has(i.id)).length;
  els.checkboxSelectAll.checked = selectedInView === items.length;
  els.checkboxSelectAll.indeterminate = selectedInView > 0 && selectedInView < items.length;
}

function updateMetrics() {
  const m = session.getMetrics();
  const totalStorage = formatSizeMb(m.totalStorageMb);

  els.metricStorage.textContent = totalStorage.value;
  if (els.metricStorageUnit) els.metricStorageUnit.textContent = totalStorage.unit;
  els.metricRam.textContent = formatSizeText(m.totalRamMb);
  els.metricDetected.textContent = m.detectedCount;
  els.metricRestorable.textContent = m.restorableCount;
  els.metricRecCount.textContent = m.recCount;
  els.metricStorageSub.textContent = `~${formatSizeText(m.selectedStorageMb)} selected`;

  els.badgeInstalled.textContent = m.detectedCount;
  els.badgeRestorable.textContent = m.restorableCount;
  els.badgeAll.textContent = m.totalInstalledCount;

  els.metricTotalPkgs.textContent = session.deviceInfo
    ? `${m.totalInstalledCount} scanned`
    : "0 scanned";

  els.statStorageFree.textContent =
    session.deviceStats?.storageFreeGb ? `${session.deviceStats.storageFreeGb} GB` : "--";
  els.statRamFree.textContent =
    session.deviceStats?.ramFreeGb ? `${session.deviceStats.ramFreeGb} GB` : "--";

  renderCategoryBars(m.categoryTotals);
  renderGauge(m.detectedCount, m.recCount, m.advCount, m.expCount);

  const previewDisabled = m.selectedCount === 0 || !activeClient;
  els.selectedCount.textContent = m.selectedCount;
  els.btnPreview.disabled = previewDisabled;
  els.btnClearSel.disabled = m.selectedCount === 0 || !activeClient;
  els.btnDownloadApk.disabled = previewDisabled || session.activeTab === "restorable";

  if (session.activeTab === "restorable") {
    els.selectedImpact.textContent =
      m.selectedCount > 0 ? "Ready to restore to user 0" : "Select apps to restore";
    els.btnPreviewLabel.textContent = "Restore";
  } else {
    els.selectedImpact.textContent = `~${formatSizeText(m.selectedStorageMb)} storage, ~${formatSizeText(m.selectedRamMb)} RAM`;
    els.btnPreviewLabel.textContent = "Preview";
  }

  let qRec = 0;
  let qAdv = 0;
  let qExp = 0;
  const visibleMap = new Map(session.getVisibleItems({ ignoreBrand: true }).map((i) => [i.id, i]));
  for (const id of session.selectedIds) {
    const item = visibleMap.get(id);
    if (!item || item.safety === "recommended") qRec++;
    else if (item.safety === "expert") qExp++;
    else qAdv++;
  }
  const denom = session.activeTab === "restorable" ? m.restorableCount : session.activeTab === "all" ? m.totalInstalledCount : m.detectedCount;
  const covPct = denom > 0 ? Math.min(100, Math.round((m.selectedCount / denom) * 100)) : 0;
  if (els.queueCoveragePct) {
    els.queueCoveragePct.textContent =
      session.activeTab === "restorable" ? `${covPct}% of restorable` : `${covPct}% of detected`;
  }
  if (els.queueCoverageBar) els.queueCoverageBar.style.width = `${covPct}%`;
  if (els.queueRecCount) els.queueRecCount.textContent = qRec;
  if (els.queueAdvCount) els.queueAdvCount.textContent = qAdv;
  if (els.queueExpCount) els.queueExpCount.textContent = qExp;
  if (els.queueScopeNote) {
    els.queueScopeNote.textContent =
      session.activeTab === "restorable"
        ? "Action: cmd package install-existing"
        : "Scope: User 0 (non-root, reversible)";
  }
  syncSelectAllCheckbox();
}

function renderPackageList() {
  if (!activeClient) {
    els.explorerVisibleCount.textContent = "";
    syncSelectAllCheckbox();
    els.packageList.innerHTML = `
      <div class="py-12 text-center text-zinc-500 dark:text-zinc-400">
        <div class="w-11 h-11 rounded-xl bg-orange-50 dark:bg-orange-950/60 text-[#D9480F] dark:text-orange-400 grid place-items-center mx-auto mb-3 text-xl">
          <i class="at-mobile-portrait"></i>
        </div>
        <div class="font-display font-semibold text-zinc-800 dark:text-zinc-100 text-sm">No device connected</div>
        <p class="text-xs text-zinc-600 dark:text-zinc-400 max-w-md mx-auto mt-1">
          Connect your Android phone via USB and click <strong>Connect USB</strong>, or click <strong>Try Demo</strong> to inspect a sample device.
        </p>
      </div>`;
    return;
  }

  const items = session.getVisibleItems();
  els.explorerVisibleCount.textContent = `${items.length} shown`;
  syncSelectAllCheckbox();

  if (items.length === 0) {
    els.packageList.innerHTML = `
      <div class="py-10 text-center text-zinc-500 dark:text-zinc-400">
        <div class="w-11 h-11 rounded-xl bg-emerald-50 dark:bg-emerald-950/60 text-emerald-700 dark:text-emerald-300 grid place-items-center mx-auto mb-3 text-xl">
          <i class="at-check-circle"></i>
        </div>
        <div class="font-display font-semibold text-zinc-800 dark:text-zinc-100 text-sm">No matching packages</div>
        <p class="text-xs text-zinc-600 dark:text-zinc-400 mt-1">Try adjusting your search or filters, or switch tabs.</p>
      </div>`;
    return;
  }

  const frag = document.createDocumentFragment();
  for (const item of items) {
    const isSelected = session.selectedIds.has(item.id);
    const row = document.createElement("label");
    row.className = `grid grid-cols-1 sm:grid-cols-12 items-center gap-3 px-3 py-2.5 cursor-pointer rounded-xl transition ${
      isSelected ? "bg-orange-50/70 dark:bg-orange-950/40" : "hover:bg-zinc-50 dark:hover:bg-zinc-800/60"
    }`;

    const safetyDot =
      item.safety === "recommended"
        ? `<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700 dark:text-emerald-300"><span class="w-1.5 h-1.5 rounded-full bg-emerald-600 dark:bg-emerald-400"></span>Recommended</span>`
        : item.safety === "expert"
          ? `<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700 dark:text-red-300"><span class="w-1.5 h-1.5 rounded-full bg-red-600 dark:bg-red-400"></span>Expert</span>`
          : `<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700 dark:text-amber-300"><span class="w-1.5 h-1.5 rounded-full bg-amber-600 dark:bg-amber-400"></span>Advanced</span>`;

    const impact =
      item.estStorageMb > 0 || item.estRamMb > 0
        ? `<div class="text-xs font-semibold text-zinc-800 dark:text-zinc-100 tabular-nums">~${formatSizeText(item.estStorageMb)}</div><div class="text-[11px] text-zinc-500 dark:text-zinc-400 tabular-nums">~${formatSizeText(item.estRamMb)} RAM</div>`
        : `<div class="text-xs text-zinc-500 dark:text-zinc-400">${escapeHtml(item.category)}</div>`;

    const colMain = document.createElement("div");
    colMain.className = "sm:col-span-6 flex items-start gap-3 min-w-0";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "mt-1 w-4 h-4 accent-[#F95B24] rounded cursor-pointer shrink-0";
    checkbox.checked = isSelected;
    checkbox.addEventListener("change", () => {
      session.toggleSelection(item.id, checkbox.checked);
      row.classList.toggle("bg-orange-50/70", checkbox.checked);
      row.classList.toggle("dark:bg-orange-950/40", checkbox.checked);
      row.classList.toggle("hover:bg-zinc-50", !checkbox.checked);
      row.classList.toggle("dark:hover:bg-zinc-800/60", !checkbox.checked);
      updateMetrics();
    });

    const textWrap = document.createElement("div");
    textWrap.className = "min-w-0";
    textWrap.innerHTML = `
      <div class="flex items-baseline gap-2 flex-wrap">
        <span class="text-sm font-semibold text-zinc-900 dark:text-zinc-100 truncate">${escapeHtml(item.name)}</span>
        <span class="text-[11px] font-mono text-zinc-500 dark:text-zinc-400 truncate">${escapeHtml(item.id)}</span>
      </div>
      ${item.description ? `<div class="text-xs text-zinc-600 dark:text-zinc-400 truncate mt-0.5">${escapeHtml(item.description)}</div>` : ""}
    `;
    colMain.append(checkbox, textWrap);

    const colBrand = document.createElement("div");
    colBrand.className = "sm:col-span-2 text-xs font-medium text-zinc-600 dark:text-zinc-300";
    colBrand.textContent = item.brand;

    const colImpact = document.createElement("div");
    colImpact.className = "sm:col-span-2";
    colImpact.innerHTML = impact;

    const colSafety = document.createElement("div");
    colSafety.className = "sm:col-span-2 sm:text-right";
    colSafety.innerHTML = safetyDot;

    row.append(colMain, colBrand, colImpact, colSafety);
    frag.appendChild(row);
  }

  els.packageList.innerHTML = "";
  els.packageList.appendChild(frag);

  const animRows = Array.from(els.packageList.children).slice(0, 12);
  if (animRows.length > 0) {
    runAnimation(animRows, {
      opacity: [0, 1],
      translateY: [5, 0],
      duration: 200,
      delay: stagger(16),
      ease: "outQuad",
    });
  }
}

function renderDeviceInfo() {
  if (!els.deviceInfoGrid) return;
  if (!activeClient || !session.deviceInfo) {
    els.deviceInfoTransport.textContent = "Not connected";
    els.deviceInfoGrid.innerHTML = `
      <div class="bg-zinc-50 dark:bg-zinc-800/60 rounded-xl p-3 border border-zinc-100 dark:border-zinc-800 col-span-full text-zinc-600 dark:text-zinc-400">
        Connect a device over USB or click <strong>Try Demo</strong> to inspect hardware, OS, security patch, and memory details.
      </div>`;
    return;
  }

  const d = session.deviceInfo;
  const s = session.deviceStats || {};
  const m = session.getMetrics();
  els.deviceInfoTransport.textContent = activeClient.isDemo ? "Demo Simulation" : "WebUSB ADB";

  const entries = [
    ["Manufacturer", `${d.manufacturer} (${d.brand})`],
    ["Model", d.model],
    ["Codename", d.device],
    ["Android / SDK", `Android ${d.androidVersion} (SDK ${d.sdk})`],
    ["Security Patch", d.securityPatch],
    ["Build ID", d.buildId],
    ["CPU ABI", d.abi],
    ["Kernel", d.kernel],
    ["Serial", d.serial],
    ["Battery", d.batteryLevel || "—"],
    ["Storage", s.storageFreeGb ? `${s.storageFreeGb} GB free / ${s.storageTotalGb} GB` : "—"],
    ["RAM", s.ramFreeGb ? `${s.ramFreeGb} GB free / ${s.ramTotalGb} GB` : `${m.totalInstalledCount} pkgs`],
  ];

  els.deviceInfoGrid.innerHTML = entries
    .map(
      ([label, value]) => `
        <div class="bg-zinc-50 dark:bg-zinc-800/60 rounded-xl p-2.5 border border-zinc-100 dark:border-zinc-800 min-w-0">
          <dt class="text-[11px] font-medium text-zinc-500 dark:text-zinc-400">${escapeHtml(label)}</dt>
          <dd class="font-semibold text-zinc-900 dark:text-zinc-100 truncate mt-0.5 tabular-nums" title="${escapeHtml(value)}">${escapeHtml(value)}</dd>
        </div>
      `
    )
    .join("");
}

function updateConnectionUI(connected) {
  els.btnConnect.classList.toggle("hidden", connected);
  els.btnDemo.classList.toggle("hidden", connected);
  els.btnDisconnect.classList.toggle("hidden", !connected);
  els.btnExportJson.disabled = !connected;
  els.btnImportJson.disabled = !connected;
  els.btnRescan.disabled = !connected;
  els.btnSelectRec.disabled = !connected;

  if (connected && session.deviceInfo) {
    els.statusDot.className = "w-2 h-2 rounded-full bg-emerald-500 inline-block";
    els.deviceName.textContent = `${session.deviceInfo.manufacturer} ${session.deviceInfo.model}`;
    els.deviceMeta.textContent = `• Android ${session.deviceInfo.androidVersion} (SDK ${session.deviceInfo.sdk})`;
    els.oemInsightText.textContent = getOemGuidance(
      session.deviceInfo.manufacturer,
      session.deviceInfo.model
    );
  } else {
    els.statusDot.className = "w-2 h-2 rounded-full bg-zinc-300 dark:bg-zinc-600 inline-block";
    els.deviceName.textContent = "No device connected";
    els.deviceMeta.textContent = "• Enable USB Debugging";
    els.oemInsightText.innerHTML =
      "Connect an Android phone via USB or click <strong>Try Demo</strong> for manufacturer-specific guidance.";
  }
  renderDeviceInfo();
}

async function scanDevice({ rethrow = false } = {}) {
  if (!activeClient) return;
  try {
    appendLog("info", "Scanning installed & uninstalled packages on device...");
    const [packages, stats] = await Promise.all([
      activeClient.listPackages(),
      activeClient.getDeviceStats(),
    ]);
    session.setScanResult(packages, stats);
    updatePublisherFilter();
    updateConnectionUI(true);
    const detectedCount = session.getDetectedBloatware().length;
    appendLog(
      "success",
      `Scan complete: ${packages.installed.size} active packages, ${detectedCount} known bloatware detected.`
    );
    updateMetrics();
    renderPackageList();
  } catch (err) {
    const msg = err?.message || String(err);
    appendLog("error", `Scan failed: ${msg}`);
    showToast("error", `Scan failed: ${msg}`);
    if (rethrow) throw err;
  }
}

async function connectClient(client, existingDevice = null) {
  if (busy) return;
  busy = true;
  els.btnConnect.disabled = true;
  els.btnDemo.disabled = true;

  try {
    const info = await client.connect(existingDevice);
    activeClient = client;
    session.deviceInfo = info;
    updateConnectionUI(true);
    await scanDevice({ rethrow: true });
  } catch (err) {
    const msg = err?.message || String(err);
    appendLog("error", msg);
    showToast("error", msg);
    await client.disconnect().catch(() => {});
    activeClient = null;
    session.reset();
    updateConnectionUI(false);
    updateMetrics();
    renderPackageList();
  } finally {
    busy = false;
    els.btnConnect.disabled = false;
    els.btnDemo.disabled = false;
  }
}

async function disconnectClient() {
  if (activeClient) {
    await activeClient.disconnect();
  }
  activeClient = null;
  session.reset();
  updatePublisherFilter();
  updateConnectionUI(false);
  updateMetrics();
  renderPackageList();
}

function getSelectedRemovalMode() {
  const checked = document.querySelector('input[name="removal-mode"]:checked');
  return checked ? checked.value : "uninstall";
}

function getActiveActionPlan() {
  return resolveActionPlan(session.activeTab, getSelectedRemovalMode());
}

function renderCommandPreview() {
  const plan = getActiveActionPlan();
  const ids = Array.from(session.selectedIds);
  els.modalCommandList.innerHTML = ids
    .map((id) => `<div>${escapeHtml(plan.buildCommand(id))}</div>`)
    .join("");
}

function openConfirmModal() {
  if (session.selectedIds.size === 0) return;
  const plan = getActiveActionPlan();
  els.modalTitle.textContent = plan.modalTitle;
  els.modalDesc.textContent = plan.describe(session.selectedIds.size);
  els.removalModeGroup.classList.toggle("hidden", plan.key === "restore");
  renderCommandPreview();
  els.confirmModal.classList.remove("hidden");
  const dialog = els.confirmModal.firstElementChild;
  if (dialog) {
    runAnimation(dialog, { opacity: [0, 1], scale: [0.97, 1], duration: 170, ease: "outQuad" });
  }
}

function closeConfirmModal() {
  els.confirmModal.classList.add("hidden");
}

async function executeSelectedActions() {
  if (!activeClient || session.selectedIds.size === 0 || busy) return;
  busy = true;
  els.btnExecuteModal.disabled = true;

  const plan = getActiveActionPlan();
  const ids = Array.from(session.selectedIds);
  closeConfirmModal();

  let successCount = 0;
  try {
    for (const id of ids) {
      try {
        const res = await plan.execute(activeClient, id);
        if (res.ok) {
          successCount++;
          appendLog("success", `${id}: ${res.output}`);
        } else {
          appendLog("warn", `${id}: ${res.output || "Unexpected output"}`);
        }
      } catch (err) {
        appendLog("error", `${id}: ${err?.message || String(err)}`);
      }
    }

    const summary = `Completed ${successCount}/${ids.length} ${plan.noun} action(s).`;
    appendLog("info", summary);
    showToast(successCount === ids.length ? "success" : "warn", summary);

    await scanDevice();
  } finally {
    busy = false;
    els.btnExecuteModal.disabled = false;
  }
}

async function downloadSelectedApks() {
  if (!activeClient || session.selectedIds.size === 0 || busy) return;
  busy = true;
  els.btnDownloadApk.disabled = true;
  const ids = Array.from(session.selectedIds);
  let downloaded = 0;

  try {
    for (const id of ids) {
      try {
        const { filename, bytes, remotePath, isDemo } = await activeClient.downloadPackageApk(id);
        const blob = new Blob([bytes], { type: "application/vnd.android.package-archive" });
        const url = URL.createObjectURL(blob);
        const a = document.createElement("a");
        a.href = url;
        a.download = filename;
        a.click();
        URL.revokeObjectURL(url);
        downloaded++;
        appendLog(
          "success",
          `Downloaded ${filename} (${bytes.byteLength} bytes from ${remotePath})${isDemo ? " [demo placeholder]" : ""}.`
        );
      } catch (err) {
        appendLog("error", `APK download failed for ${id}: ${err?.message || String(err)}`);
      }
    }
    const suffix = activeClient.isDemo ? " (demo placeholder files)" : "";
    showToast(
      downloaded === ids.length ? "success" : "warn",
      `Downloaded ${downloaded}/${ids.length} APK file(s)${suffix}.`
    );
  } finally {
    busy = false;
    updateMetrics();
  }
}

function initAmbientBackground() {
  const canvas = els.bgCanvas;
  if (!canvas || prefersReducedMotion()) return;
  const ctx = canvas.getContext("2d");
  if (!ctx) return;

  let width = 0;
  let height = 0;
  const dpr = Math.min(window.devicePixelRatio || 1, 2);

  const resize = () => {
    width = window.innerWidth;
    height = window.innerHeight;
    canvas.width = Math.floor(width * dpr);
    canvas.height = Math.floor(height * dpr);
    ctx.setTransform(dpr, 0, 0, dpr, 0, 0);
  };
  resize();
  window.addEventListener("resize", resize);

  const particles = Array.from({ length: 18 }, (_, i) => ({
    x: ((i * 97) % 100) / 100,
    y: ((i * 53) % 100) / 100,
    vx: ((i % 2 === 0 ? 1 : -1) * (0.00012 + (i % 5) * 0.00003)),
    vy: ((i % 3 === 0 ? 1 : -1) * (0.0001 + (i % 4) * 0.00003)),
    r: 1.4 + (i % 3) * 0.7,
  }));

  let t = 0;
  const frame = () => {
    t += 0.004;
    const isDark = document.documentElement.classList.contains("dark");
    ctx.clearRect(0, 0, width, height);

    const blobs = [
      {
        x: width * (0.18 + 0.06 * Math.sin(t * 0.8)),
        y: height * (0.22 + 0.05 * Math.cos(t * 0.7)),
        r: Math.max(width, height) * 0.36,
        color: isDark ? "rgba(249, 91, 36, 0.075)" : "rgba(249, 91, 36, 0.055)",
      },
      {
        x: width * (0.82 + 0.05 * Math.cos(t * 0.6)),
        y: height * (0.28 + 0.06 * Math.sin(t * 0.9)),
        r: Math.max(width, height) * 0.32,
        color: isDark ? "rgba(56, 189, 248, 0.055)" : "rgba(251, 146, 60, 0.045)",
      },
      {
        x: width * (0.5 + 0.07 * Math.sin(t * 0.5)),
        y: height * (0.82 + 0.04 * Math.cos(t * 0.6)),
        r: Math.max(width, height) * 0.34,
        color: isDark ? "rgba(161, 161, 170, 0.045)" : "rgba(148, 163, 184, 0.065)",
      },
    ];

    for (const b of blobs) {
      const grad = ctx.createRadialGradient(b.x, b.y, 0, b.x, b.y, b.r);
      grad.addColorStop(0, b.color);
      grad.addColorStop(1, "rgba(0, 0, 0, 0)");
      ctx.fillStyle = grad;
      ctx.beginPath();
      ctx.arc(b.x, b.y, b.r, 0, Math.PI * 2);
      ctx.fill();
    }

    const dotColor = isDark ? "rgba(255, 255, 255, 0.14)" : "rgba(24, 24, 27, 0.09)";
    const lineColor = isDark ? "rgba(255, 255, 255, 0.045)" : "rgba(24, 24, 27, 0.035)";

    for (const p of particles) {
      p.x = (p.x + p.vx + 1) % 1;
      p.y = (p.y + p.vy + 1) % 1;
      ctx.fillStyle = dotColor;
      ctx.beginPath();
      ctx.arc(p.x * width, p.y * height, p.r, 0, Math.PI * 2);
      ctx.fill();
    }

    ctx.strokeStyle = lineColor;
    ctx.lineWidth = 1;
    const maxDist = 150;
    for (let i = 0; i < particles.length; i++) {
      for (let j = i + 1; j < particles.length; j++) {
        const dx = (particles[i].x - particles[j].x) * width;
        const dy = (particles[i].y - particles[j].y) * height;
        if (dx * dx + dy * dy < maxDist * maxDist) {
          ctx.beginPath();
          ctx.moveTo(particles[i].x * width, particles[i].y * height);
          ctx.lineTo(particles[j].x * width, particles[j].y * height);
          ctx.stroke();
        }
      }
    }

    requestAnimationFrame(frame);
  };
  requestAnimationFrame(frame);
}

// === Event Listeners ===
initTheme();
initAmbientBackground();
updatePublisherFilter();
updateMetrics();
renderDeviceInfo();
runAnimation("#summary-cards .summary-card", {
  opacity: [0, 1],
  translateY: [8, 0],
  duration: 240,
  delay: stagger(45),
  ease: "outCubic",
});

if (!isWebUsbSupported()) {
  els.webusbWarning.classList.remove("hidden");
}
updateConnectionUI(false);

els.btnThemeToggle?.addEventListener("click", () => {
  const isDark = !document.documentElement.classList.contains("dark");
  applyTheme(isDark);
  updateMetrics();
  try {
    localStorage.setItem("debloat-theme", isDark ? "dark" : "light");
  } catch {
    // ignore storage errors
  }
});

els.btnConnect.addEventListener("click", () => {
  connectClient(new WebUsbAdbClient(appendLog));
});

els.btnDemo.addEventListener("click", () => {
  connectClient(new DemoAdbClient(appendLog));
});

els.btnDisconnect.addEventListener("click", disconnectClient);
els.btnRescan.addEventListener("click", () => scanDevice());

els.btnSelectRec.addEventListener("click", () => {
  session.selectRecommendedInView();
  updateMetrics();
  renderPackageList();
});

els.btnClearSel.addEventListener("click", () => {
  session.clearSelection();
  updateMetrics();
  renderPackageList();
});

els.btnClearLog.addEventListener("click", () => {
  els.adbLog.innerHTML = "";
});

els.btnToggleDevice.addEventListener("click", () => {
  const hidden = els.deviceInfoCard.classList.toggle("hidden");
  els.btnToggleDevice.classList.toggle("active", !hidden);
  els.btnToggleDevice.setAttribute("aria-pressed", String(!hidden));
  if (!hidden) {
    renderDeviceInfo();
    runAnimation(els.deviceInfoCard, { opacity: [0, 1], translateY: [-6, 0], duration: 180, ease: "outQuad" });
    els.deviceInfoCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});

els.btnToggleConsole.addEventListener("click", () => {
  const hidden = els.consoleCard.classList.toggle("hidden");
  els.btnToggleConsole.classList.toggle("active", !hidden);
  els.btnToggleConsole.setAttribute("aria-pressed", String(!hidden));
  if (!hidden) {
    runAnimation(els.consoleCard, { opacity: [0, 1], translateY: [6, 0], duration: 180, ease: "outQuad" });
    els.consoleCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});

document.querySelectorAll(".nav-pill[data-tab]").forEach((tabEl) => {
  tabEl.addEventListener("click", () => {
    document.querySelectorAll(".nav-pill[data-tab]").forEach((t) => {
      t.classList.remove("active");
      t.setAttribute("aria-selected", "false");
    });
    tabEl.classList.add("active");
    tabEl.setAttribute("aria-selected", "true");
    session.setTab(tabEl.dataset.tab);
    updatePublisherFilter();
    els.explorerTitle.textContent =
      session.activeTab === "restorable"
        ? "Removed Apps (Rollback)"
        : session.activeTab === "all"
          ? "All Device Packages"
          : "Detected Bloatware";
    updateMetrics();
    renderPackageList();
  });
});

els.searchInput.addEventListener("input", (e) => {
  session.search = e.target.value;
  renderPackageList();
});

els.filterBrand.addEventListener("change", (e) => {
  session.brandFilter = e.target.value;
  renderPackageList();
});

els.filterSafety.addEventListener("change", (e) => {
  session.safetyFilter = e.target.value;
  renderPackageList();
});

els.btnPreview.addEventListener("click", openConfirmModal);
els.btnDownloadApk.addEventListener("click", downloadSelectedApks);
els.checkboxSelectAll.addEventListener("change", () => {
  session.setSelectionForVisible(els.checkboxSelectAll.checked);
  updateMetrics();
  renderPackageList();
});

els.btnCloseModal.addEventListener("click", closeConfirmModal);
els.btnCancelModal.addEventListener("click", closeConfirmModal);
els.btnExecuteModal.addEventListener("click", executeSelectedActions);

document.querySelectorAll('input[name="removal-mode"]').forEach((radio) => {
  radio.addEventListener("change", renderCommandPreview);
});

els.btnGuide.addEventListener("click", () => els.guideModal.classList.remove("hidden"));
els.btnCloseGuide.addEventListener("click", () => els.guideModal.classList.add("hidden"));
els.btnOkGuide.addEventListener("click", () => els.guideModal.classList.add("hidden"));

function openPolicyModal(tab = "privacy") {
  document.querySelectorAll(".policy-tab[data-policy-tab]").forEach((btn) => {
    const active = btn.dataset.policyTab === tab;
    btn.classList.toggle("active", active);
    btn.setAttribute("aria-selected", String(active));
  });
  ["privacy", "security", "licenses"].forEach((name) => {
    const panel = document.getElementById(`policy-panel-${name}`);
    if (!panel) return;
    const active = name === tab;
    panel.classList.toggle("hidden", !active);
    panel.classList.toggle("flex", active);
  });
  els.privacyModal.classList.remove("hidden");
  const dialog = els.privacyModal.firstElementChild;
  if (dialog) {
    runAnimation(dialog, { opacity: [0, 1], scale: [0.97, 1], duration: 170, ease: "outQuad" });
  }
}

function clearLocalAdbKeys() {
  if (typeof indexedDB === "undefined") {
    showToast("warn", "IndexedDB is unavailable in this browser context.");
    return;
  }
  if (typeof window !== "undefined" && !window.confirm("Delete stored local ADB RSA keys? You will need to re-approve USB debugging on your phone next time.")) {
    return;
  }
  const req = indexedDB.deleteDatabase(ADB_CREDENTIAL_DB_NAME);
  req.onsuccess = () => {
    appendLog("info", `Cleared local IndexedDB ADB RSA keys (${ADB_CREDENTIAL_DB_NAME}).`);
    showToast("success", "Local ADB RSA keys deleted from browser storage.");
  };
  req.onerror = () => {
    showToast("error", "Could not delete local IndexedDB keys.");
  };
  req.onblocked = () => {
    showToast("warn", "Close other tabs using Debloat Android to finish clearing local keys.");
  };
}

els.btnPrivacy.addEventListener("click", () => openPolicyModal("privacy"));
els.btnSecurityPolicy.addEventListener("click", () => openPolicyModal("security"));
els.btnLicenses.addEventListener("click", () => openPolicyModal("licenses"));
els.btnFooterGuide?.addEventListener("click", () => els.guideModal.classList.remove("hidden"));
els.btnFooterClearKeys?.addEventListener("click", clearLocalAdbKeys);
els.btnFooterDemo?.addEventListener("click", () => {
  window.scrollTo({ top: 0, behavior: "smooth" });
  connectClient(new DemoAdbClient(appendLog));
});
els.btnFooterDevice?.addEventListener("click", () => {
  if (els.deviceInfoCard.classList.contains("hidden")) {
    els.btnToggleDevice.click();
  } else {
    els.deviceInfoCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});
els.btnFooterConsole?.addEventListener("click", () => {
  if (els.consoleCard.classList.contains("hidden")) {
    els.btnToggleConsole.click();
  } else {
    els.consoleCard.scrollIntoView({ behavior: "smooth", block: "nearest" });
  }
});
document.querySelectorAll("[data-footer-tab]").forEach((btn) => {
  btn.addEventListener("click", () => {
    const targetTab = document.querySelector(`.nav-pill[data-tab="${btn.dataset.footerTab}"]`);
    if (targetTab) {
      targetTab.click();
      window.scrollTo({ top: 0, behavior: "smooth" });
    }
  });
});
els.btnClosePrivacy.addEventListener("click", () => els.privacyModal.classList.add("hidden"));
els.btnOkPrivacy.addEventListener("click", () => els.privacyModal.classList.add("hidden"));
els.btnClearLocalData.addEventListener("click", clearLocalAdbKeys);

document.querySelectorAll(".policy-tab[data-policy-tab]").forEach((btn) => {
  btn.addEventListener("click", () => openPolicyModal(btn.dataset.policyTab));
});

[els.confirmModal, els.guideModal, els.privacyModal].forEach((modal) => {
  modal.addEventListener("click", (e) => {
    if (e.target === modal) modal.classList.add("hidden");
  });
});

document.addEventListener("keydown", (e) => {
  if (e.key === "Escape") {
    closeConfirmModal();
    els.guideModal.classList.add("hidden");
    els.privacyModal.classList.add("hidden");
  }
});

els.btnExportJson.addEventListener("click", () => {
  const payload = session.buildPresetPayload();
  if (!payload) {
    const msg = "Select packages or remove some apps first to export a JSON preset.";
    appendLog("warn", msg);
    showToast("warn", msg);
    return;
  }

  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `debloat-preset-${(session.deviceInfo?.model || "android").replace(/\s+/g, "-").toLowerCase()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  appendLog("success", `Exported ${payload.packages.length} package(s) to JSON preset.`);
  showToast("success", `Exported ${payload.packages.length} package(s) to JSON preset.`);
});

els.btnImportJson.addEventListener("click", () => els.inputImportJson.click());

els.inputImportJson.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    if (file.size > MAX_PRESET_BYTES) {
      throw new Error("Preset file exceeds the 1 MB safety limit.");
    }
    const matched = session.importPresetJson(await file.text());
    updateMetrics();
    renderPackageList();
    const msg = `Imported preset: matched ${matched} package(s) in current view.`;
    appendLog("success", msg);
    showToast("success", msg);
  } catch (err) {
    const msg = `Failed to import preset: ${err?.message || err}`;
    appendLog("error", msg);
    showToast("error", msg);
  }
});

appendLog("info", "Debloat Android initialized. Local WebUSB mode ready.");

watchWebUsbDevices((devices) => {
  if (devices.length > 0 && !activeClient && !busy) {
    appendLog(
      "info",
      `Detected ${devices.length} authorized USB device(s). Auto-connecting to ${devices[0].name || devices[0].serial}...`
    );
    connectClient(new WebUsbAdbClient(appendLog), devices[0]);
  }
});
