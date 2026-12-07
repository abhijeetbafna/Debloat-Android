import { BLOATWARE_DB, BLOATWARE_MAP } from "./bloatware-db.js";
import { DemoAdbClient, WebUsbAdbClient, isWebUsbSupported, watchWebUsbDevices } from "./adb-client.js";

const OEM_GUIDANCE = {
  samsung: "Samsung One UI detected: Bixby, AR Emoji, and Samsung Free are safe to remove. Keep Samsung Cloud if you sync Notes or Gallery.",
  xiaomi: "Xiaomi MIUI / HyperOS detected: Removing MIUI System Ads (msa) and MIUI Analytics stops most system ads.",
  redmi: "Xiaomi / Redmi detected: Removing MIUI System Ads (msa) and MIUI Analytics stops most system ads.",
  poco: "POCO / Xiaomi detected: Removing MIUI System Ads (msa) and MIUI Analytics stops most system ads.",
  motorola: "Motorola detected: Moto Notifications, Retail Demo, and AppBox are safe to remove.",
  vivo: "Vivo FuntouchOS detected: V-Appstore and Vivo Browser can be safely uninstalled for user 0.",
  oneplus: "OnePlus / Oppo detected: HeyTap Market, HeyTap Browser, and OPlus Games are safe to remove.",
  oppo: "Oppo ColorOS detected: HeyTap Market and HeyTap Browser are safe to remove.",
  google: "Google Pixel / AOSP detected: Only optional Google apps (Meet, News, YouTube Music, Wellbeing) are listed.",
};

const CATEGORY_BUCKETS = [
  { key: "Social & Ads", label: "Social" },
  { key: "OEM Duplicate Apps", label: "OEM" },
  { key: "Telemetry & Stubs", label: "Telemetry" },
  { key: "Entertainment", label: "Media" },
  { key: "Cloud & Productivity", label: "Cloud" },
  { key: "Carrier Bloat", label: "Carrier" },
  { key: "AI & Assistant", label: "AI" },
];

const state = {
  client: null,
  deviceInfo: null,
  deviceStats: null,
  installedSet: new Set(),
  allKnownSet: new Set(),
  selectedIds: new Set(),
  activeTab: "installed", // "installed" | "restorable" | "all"
  search: "",
  brandFilter: "all",
  safetyFilter: "all",
  busy: false,
};

const els = {
  webusbWarning: document.getElementById("webusb-warning"),
  oemInsightText: document.getElementById("oem-insight-text"),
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
  btnPreviewTop: document.getElementById("btn-preview-top"),
  btnPreviewLabel: document.getElementById("btn-preview-label"),
  btnToggleConsole: document.getElementById("btn-toggle-console"),
  consoleCard: document.getElementById("console-card"),

  statusDot: document.getElementById("status-dot"),
  deviceName: document.getElementById("device-name"),
  deviceMeta: document.getElementById("device-meta"),

  metricStorage: document.getElementById("metric-storage"),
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
  btnClosePrivacy: document.getElementById("btn-close-privacy"),
  btnOkPrivacy: document.getElementById("btn-ok-privacy"),

  toastContainer: document.getElementById("toast-container"),
};

const PACKAGE_ID_REGEX = /^[a-zA-Z0-9._-]+$/;

function showToast(level, message) {
  if (!els.toastContainer) return;
  const palette = {
    info: "bg-zinc-900 text-white border-zinc-800",
    success: "bg-emerald-700 text-white border-emerald-600",
    warn: "bg-amber-600 text-white border-amber-500",
    error: "bg-red-600 text-white border-red-500",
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

function initBrandFilter() {
  const brands = Array.from(new Set(BLOATWARE_DB.map((b) => b.brand))).sort();
  for (const brand of brands) {
    const opt = document.createElement("option");
    opt.value = brand;
    opt.textContent = brand;
    els.filterBrand.appendChild(opt);
  }
}

function getDetectedBloatware() {
  return BLOATWARE_DB.filter((item) => state.installedSet.has(item.id));
}

function getRestorablePackages() {
  const restorable = [];
  for (const pkgId of state.allKnownSet) {
    if (!state.installedSet.has(pkgId)) {
      const known = BLOATWARE_MAP.get(pkgId);
      restorable.push(
        known || {
          id: pkgId,
          name: pkgId.split(".").pop(),
          brand: "Device",
          category: "Uninstalled",
          safety: "advanced",
          estStorageMb: 0,
          estRamMb: 0,
          description: "Previously uninstalled for user 0. Available to restore.",
        }
      );
    }
  }
  return restorable;
}

function getAllDevicePackages() {
  return Array.from(state.installedSet)
    .sort()
    .map((pkgId) => {
      const known = BLOATWARE_MAP.get(pkgId);
      if (known) return known;
      return {
        id: pkgId,
        name: pkgId,
        brand: "System / User",
        category: "Unlisted",
        safety: "advanced",
        estStorageMb: 0,
        estRamMb: 0,
        description: "Not in curated bloatware list. Verify before removing.",
      };
    });
}

function getCurrentTabItems() {
  let items = [];
  if (state.activeTab === "installed") items = getDetectedBloatware();
  else if (state.activeTab === "restorable") items = getRestorablePackages();
  else items = getAllDevicePackages();

  const q = state.search.trim().toLowerCase();
  return items.filter((item) => {
    if (state.brandFilter !== "all" && item.brand !== state.brandFilter) return false;
    if (state.safetyFilter !== "all" && item.safety !== state.safetyFilter) return false;
    if (q) {
      const hay = `${item.name} ${item.id} ${item.brand} ${item.category}`.toLowerCase();
      if (!hay.includes(q)) return false;
    }
    return true;
  });
}

function renderCategoryBars(detected) {
  const totals = CATEGORY_BUCKETS.map((b) => {
    const mb = detected
      .filter((item) => item.category === b.key)
      .reduce((sum, item) => sum + item.estStorageMb, 0);
    return { ...b, mb };
  });

  const maxMb = Math.max(100, ...totals.map((t) => t.mb));
  const peakKey = totals.reduce((a, b) => (b.mb > a.mb ? b : a), totals[0]).key;

  els.categoryBars.innerHTML = totals
    .map((t) => {
      const pct = t.mb > 0 ? Math.max(18, Math.round((t.mb / maxMb) * 100)) : 14;
      const isPeak = t.mb > 0 && t.key === peakKey;
      const barBg = isPeak
        ? "bg-gradient-to-b from-[#F95B24] to-orange-100"
        : "bg-[#F3F4F6] hover:bg-orange-100/70";
      return `
        <div class="flex flex-col items-center gap-1.5 h-full justify-end" title="${escapeHtml(t.key)}: ~${escapeHtml(t.mb)} MB">
          <div class="w-full rounded-xl ${barBg} transition-all duration-300" style="height: ${pct}%"></div>
          <span class="text-[10px] font-medium text-zinc-500">${escapeHtml(t.label)}</span>
        </div>
      `;
    })
    .join("");
}

function renderGauge(detectedCount, recCount, advCount) {
  const totalSegments = 20;
  const cx = 110;
  const cy = 104;
  const r = 82;

  const recSegs =
    detectedCount > 0 ? Math.round((recCount / detectedCount) * totalSegments) : 0;
  const advSegs =
    detectedCount > 0 ? Math.round((advCount / detectedCount) * totalSegments) : 0;

  let svg = "";
  for (let i = 0; i < totalSegments; i++) {
    const angleDeg = 180 + (i / (totalSegments - 1)) * 180;
    const rad = (angleDeg * Math.PI) / 180;
    const x = cx + r * Math.cos(rad);
    const y = cy + r * Math.sin(rad);
    const rot = angleDeg + 90;

    let fill = "#E4E4E7";
    if (i < recSegs) fill = "#F95B24";
    else if (i < recSegs + advSegs) fill = "#FBBF24";

    svg += `<rect x="-3.5" y="-9" width="7" height="18" rx="3.5" fill="${fill}" transform="translate(${x.toFixed(1)}, ${y.toFixed(1)}) rotate(${rot.toFixed(1)})" />`;
  }
  els.gaugeSegments.innerHTML = svg;
}

function updateMetrics() {
  const detected = getDetectedBloatware();
  const restorable = getRestorablePackages();
  const recCount = detected.filter((i) => i.safety === "recommended").length;
  const advCount = detected.length - recCount;

  const totalStorage = detected.reduce((sum, i) => sum + i.estStorageMb, 0);
  const totalRam = detected.reduce((sum, i) => sum + i.estRamMb, 0);

  let selectedStorage = 0;
  let selectedRam = 0;
  for (const id of state.selectedIds) {
    const item = BLOATWARE_MAP.get(id);
    if (item) {
      selectedStorage += item.estStorageMb;
      selectedRam += item.estRamMb;
    }
  }

  els.metricStorage.textContent = totalStorage;
  els.metricRam.textContent = totalRam;
  els.metricDetected.textContent = detected.length;
  els.metricRestorable.textContent = restorable.length;
  els.metricRecCount.textContent = recCount;
  els.metricStorageSub.textContent = `${selectedStorage} MB selected`;

  els.badgeInstalled.textContent = detected.length;
  els.badgeRestorable.textContent = restorable.length;
  els.badgeAll.textContent = state.installedSet.size;

  els.metricTotalPkgs.textContent = state.deviceInfo
    ? `${state.installedSet.size} scanned`
    : "0 scanned";

  els.statStorageFree.textContent =
    state.deviceStats?.storageFreeGb ? `${state.deviceStats.storageFreeGb} GB` : "--";
  els.statRamFree.textContent =
    state.deviceStats?.ramFreeGb ? `${state.deviceStats.ramFreeGb} GB` : "--";

  renderCategoryBars(detected);
  renderGauge(detected.length, recCount, advCount);

  const count = state.selectedIds.size;
  const previewDisabled = count === 0 || !state.client;
  els.selectedCount.textContent = count;
  els.btnPreview.disabled = previewDisabled;
  els.btnPreviewTop.disabled = previewDisabled;
  if (state.activeTab === "restorable") {
    els.selectedImpact.textContent = count > 0 ? "Ready to restore to user 0" : "Select apps to restore";
    els.btnPreviewLabel.textContent = "Restore";
  } else {
    els.selectedImpact.textContent = `${selectedStorage} MB storage, ${selectedRam} MB RAM`;
    els.btnPreviewLabel.textContent = "Preview";
  }
}

function escapeHtml(str) {
  return String(str)
    .replace(/&/g, "&amp;")
    .replace(/</g, "&lt;")
    .replace(/>/g, "&gt;")
    .replace(/"/g, "&quot;");
}

function renderPackageList() {
  if (!state.client) {
    els.packageList.innerHTML = `
      <div class="py-12 text-center text-zinc-400">
        <div class="w-12 h-12 rounded-2xl bg-orange-50 text-[#F95B24] grid place-items-center mx-auto mb-3 text-2xl">
          <i class="at-mobile-portrait"></i>
        </div>
        <div class="font-display font-semibold text-zinc-800 text-base">Ready to Scan Your Android Device</div>
        <p class="text-xs text-zinc-500 max-w-md mx-auto mt-1">
          No software or ADB drivers to install. Connect your phone via USB and click <strong>Connect USB</strong>, or test with <strong>Try Demo</strong>.
        </p>
      </div>`;
    return;
  }

  const items = getCurrentTabItems();
  if (items.length === 0) {
    els.packageList.innerHTML = `
      <div class="py-12 text-center text-zinc-400">
        <div class="w-12 h-12 rounded-2xl bg-emerald-50 text-emerald-600 grid place-items-center mx-auto mb-3 text-2xl">
          <i class="at-check-circle"></i>
        </div>
        <div class="font-display font-semibold text-zinc-800 text-base">No matching packages</div>
        <p class="text-xs text-zinc-500 mt-1">Try adjusting your search or filters, or switch tabs.</p>
      </div>`;
    return;
  }

  const frag = document.createDocumentFragment();
  for (const item of items) {
    const isSelected = state.selectedIds.has(item.id);
    const row = document.createElement("label");
    row.className = `grid grid-cols-1 sm:grid-cols-12 items-center gap-3 px-3 py-3 cursor-pointer rounded-2xl transition ${
      isSelected ? "bg-orange-50/70" : "hover:bg-zinc-50"
    }`;

    const safetyDot =
      item.safety === "recommended"
        ? `<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-600"><span class="w-1.5 h-1.5 rounded-full bg-emerald-500"></span>Recommended</span>`
        : item.safety === "expert"
          ? `<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-red-600"><span class="w-1.5 h-1.5 rounded-full bg-red-500"></span>Expert</span>`
          : `<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-600"><span class="w-1.5 h-1.5 rounded-full bg-amber-500"></span>Advanced</span>`;

    const impact =
      item.estStorageMb > 0 || item.estRamMb > 0
        ? `<div class="text-xs font-semibold text-zinc-800">${item.estStorageMb} MB</div><div class="text-[11px] text-zinc-400">${item.estRamMb} MB RAM</div>`
        : `<div class="text-xs text-zinc-400">${escapeHtml(item.category)}</div>`;

    const colMain = document.createElement("div");
    colMain.className = "sm:col-span-5 flex items-start gap-3 min-w-0";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "mt-1 w-4 h-4 accent-[#F95B24] rounded cursor-pointer shrink-0";
    checkbox.checked = isSelected;
    checkbox.addEventListener("change", () => {
      if (checkbox.checked) state.selectedIds.add(item.id);
      else state.selectedIds.delete(item.id);
      row.classList.toggle("bg-orange-50/70", checkbox.checked);
      row.classList.toggle("hover:bg-zinc-50", !checkbox.checked);
      updateMetrics();
    });

    const textWrap = document.createElement("div");
    textWrap.className = "min-w-0";
    textWrap.innerHTML = `
      <div class="text-sm font-semibold text-zinc-900 truncate">${escapeHtml(item.name)}</div>
      <div class="text-[11px] font-mono text-zinc-400 truncate">${escapeHtml(item.id)}</div>
    `;
    colMain.append(checkbox, textWrap);

    const colBrand = document.createElement("div");
    colBrand.className = "sm:col-span-2 text-xs font-medium text-zinc-600";
    colBrand.textContent = item.brand;

    const colImpact = document.createElement("div");
    colImpact.className = "sm:col-span-2";
    colImpact.innerHTML = impact;

    const colSafety = document.createElement("div");
    colSafety.className = "sm:col-span-3 sm:text-right";
    colSafety.innerHTML = safetyDot;

    row.append(colMain, colBrand, colImpact, colSafety);
    frag.appendChild(row);
  }

  els.packageList.innerHTML = "";
  els.packageList.appendChild(frag);
}

function updateConnectionUI(connected) {
  els.btnConnect.classList.toggle("hidden", connected);
  els.btnDemo.classList.toggle("hidden", connected);
  els.btnDisconnect.classList.toggle("hidden", !connected);
  els.btnExportJson.disabled = !connected;
  els.btnImportJson.disabled = !connected;
  els.btnRescan.disabled = !connected;
  els.btnSelectRec.disabled = !connected;
  els.btnClearSel.disabled = !connected;

  if (connected && state.deviceInfo) {
    els.statusDot.className = "w-2.5 h-2.5 rounded-full bg-emerald-500 inline-block";
    els.deviceName.textContent = `${state.deviceInfo.manufacturer} ${state.deviceInfo.model}`;
    els.deviceMeta.textContent = `• Android ${state.deviceInfo.androidVersion} (SDK ${state.deviceInfo.sdk})`;

    const mfgKey = (state.deviceInfo.manufacturer || "").toLowerCase();
    const matchedKey = Object.keys(OEM_GUIDANCE).find((k) => mfgKey.includes(k));
    els.oemInsightText.textContent = matchedKey
      ? OEM_GUIDANCE[matchedKey]
      : `Connected to ${state.deviceInfo.manufacturer} ${state.deviceInfo.model}. Review Recommended packages before removing.`;
  } else {
    els.statusDot.className = "w-2.5 h-2.5 rounded-full bg-zinc-300 inline-block";
    els.deviceName.textContent = "No device connected";
    els.deviceMeta.textContent = "• Enable USB Debugging";
    els.oemInsightText.innerHTML =
      "Connect an Android phone via USB or click <strong>Try Demo</strong> to receive manufacturer-specific debloat recommendations.";
  }
}

async function scanDevice() {
  if (!state.client) return;
  try {
    appendLog("info", "Scanning installed & uninstalled packages on device...");
    const [{ installed, allKnown }, stats] = await Promise.all([
      state.client.listPackages(),
      state.client.getDeviceStats(),
    ]);
    state.installedSet = installed;
    state.allKnownSet = allKnown;
    state.deviceStats = stats;
    state.selectedIds.clear();
    updateConnectionUI(true);
    appendLog(
      "success",
      `Scan complete: ${installed.size} active packages, ${getDetectedBloatware().length} known bloatware detected.`
    );
    updateMetrics();
    renderPackageList();
  } catch (err) {
    const msg = err?.message || String(err);
    appendLog("error", `Scan failed: ${msg}`);
    showToast("error", `Scan failed: ${msg}`);
  }
}

async function connectClient(client, existingDevice = null) {
  if (state.busy) return;
  state.busy = true;
  els.btnConnect.disabled = true;
  els.btnDemo.disabled = true;

  try {
    const info = await client.connect(existingDevice);
    state.client = client;
    state.deviceInfo = info;
    updateConnectionUI(true);
    await scanDevice();
  } catch (err) {
    const msg = err?.message || String(err);
    appendLog("error", msg);
    showToast("error", msg);
    await client.disconnect().catch(() => {});
    state.client = null;
    state.deviceInfo = null;
    state.deviceStats = null;
    updateConnectionUI(false);
  } finally {
    state.busy = false;
    els.btnConnect.disabled = false;
    els.btnDemo.disabled = false;
  }
}

async function disconnectClient() {
  if (state.client) {
    await state.client.disconnect();
  }
  state.client = null;
  state.deviceInfo = null;
  state.deviceStats = null;
  state.installedSet.clear();
  state.allKnownSet.clear();
  state.selectedIds.clear();
  updateConnectionUI(false);
  updateMetrics();
  renderPackageList();
}

function getSelectedRemovalMode() {
  const checked = document.querySelector('input[name="removal-mode"]:checked');
  return checked ? checked.value : "uninstall";
}

function renderCommandPreview() {
  const ids = Array.from(state.selectedIds);
  const isRestore = state.activeTab === "restorable";
  const mode = getSelectedRemovalMode();

  const lines = ids.map((id) => {
    if (isRestore) return `adb shell cmd package install-existing ${id}`;
    return mode === "disable"
      ? `adb shell pm disable-user --user 0 ${id}`
      : `adb shell pm uninstall -k --user 0 ${id}`;
  });

  els.modalCommandList.innerHTML = lines
    .map((line) => `<div>${escapeHtml(line)}</div>`)
    .join("");
}

function openConfirmModal() {
  if (state.selectedIds.size === 0) return;
  const isRestore = state.activeTab === "restorable";
  els.modalTitle.textContent = isRestore
    ? "Preview & Confirm Restore"
    : "Preview & Confirm Debloat";
  els.modalDesc.textContent = isRestore
    ? `You are about to restore ${state.selectedIds.size} package(s) for user 0:`
    : `You are about to remove or disable ${state.selectedIds.size} package(s) from your device:`;
  els.removalModeGroup.classList.toggle("hidden", isRestore);
  renderCommandPreview();
  els.confirmModal.classList.remove("hidden");
}

function closeConfirmModal() {
  els.confirmModal.classList.add("hidden");
}

async function executeSelectedActions() {
  if (!state.client || state.selectedIds.size === 0 || state.busy) return;
  state.busy = true;
  els.btnExecuteModal.disabled = true;
  const ids = Array.from(state.selectedIds);
  const isRestore = state.activeTab === "restorable";
  const mode = getSelectedRemovalMode();

  closeConfirmModal();

  let successCount = 0;
  try {
    for (const id of ids) {
      try {
        const res = isRestore
          ? await state.client.restorePackage(id)
          : mode === "disable"
            ? await state.client.disablePackage(id)
            : await state.client.uninstallPackage(id);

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

    const summary = `Completed ${successCount}/${ids.length} ${isRestore ? "restore" : "debloat"} action(s).`;
    appendLog("info", summary);
    showToast(successCount === ids.length ? "success" : "warn", summary);

    await scanDevice();
  } finally {
    state.busy = false;
    els.btnExecuteModal.disabled = false;
  }
}

// === Event Listeners ===
initBrandFilter();
updateMetrics();

if (!isWebUsbSupported()) {
  els.webusbWarning.classList.remove("hidden");
}

els.btnConnect.addEventListener("click", () => {
  connectClient(new WebUsbAdbClient(appendLog));
});

els.btnDemo.addEventListener("click", () => {
  connectClient(new DemoAdbClient(appendLog));
});

els.btnDisconnect.addEventListener("click", disconnectClient);
els.btnRescan.addEventListener("click", scanDevice);

els.btnSelectRec.addEventListener("click", () => {
  if (state.activeTab === "restorable") return;
  for (const item of getCurrentTabItems()) {
    if (item.safety === "recommended") {
      state.selectedIds.add(item.id);
    }
  }
  updateMetrics();
  renderPackageList();
});

els.btnClearSel.addEventListener("click", () => {
  state.selectedIds.clear();
  updateMetrics();
  renderPackageList();
});

els.btnClearLog.addEventListener("click", () => {
  els.adbLog.innerHTML = "";
});

els.btnToggleConsole.addEventListener("click", () => {
  const hidden = els.consoleCard.classList.toggle("hidden");
  els.btnToggleConsole.classList.toggle("active", !hidden);
  els.btnToggleConsole.setAttribute("aria-pressed", String(!hidden));
  if (!hidden) {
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
    state.activeTab = tabEl.dataset.tab;
    state.selectedIds.clear();
    els.explorerTitle.textContent =
      state.activeTab === "restorable"
        ? "Removed Apps (Rollback)"
        : state.activeTab === "all"
          ? "All Device Packages"
          : "Detected Bloatware";
    updateMetrics();
    renderPackageList();
  });
});

els.searchInput.addEventListener("input", (e) => {
  state.search = e.target.value;
  renderPackageList();
});

els.filterBrand.addEventListener("change", (e) => {
  state.brandFilter = e.target.value;
  renderPackageList();
});

els.filterSafety.addEventListener("change", (e) => {
  state.safetyFilter = e.target.value;
  renderPackageList();
});

els.btnPreview.addEventListener("click", openConfirmModal);
els.btnPreviewTop.addEventListener("click", openConfirmModal);
els.btnCloseModal.addEventListener("click", closeConfirmModal);
els.btnCancelModal.addEventListener("click", closeConfirmModal);
els.btnExecuteModal.addEventListener("click", executeSelectedActions);

document.querySelectorAll('input[name="removal-mode"]').forEach((radio) => {
  radio.addEventListener("change", renderCommandPreview);
});

els.btnGuide.addEventListener("click", () => els.guideModal.classList.remove("hidden"));
els.btnCloseGuide.addEventListener("click", () => els.guideModal.classList.add("hidden"));
els.btnOkGuide.addEventListener("click", () => els.guideModal.classList.add("hidden"));

els.btnPrivacy.addEventListener("click", () => els.privacyModal.classList.remove("hidden"));
els.btnClosePrivacy.addEventListener("click", () => els.privacyModal.classList.add("hidden"));
els.btnOkPrivacy.addEventListener("click", () => els.privacyModal.classList.add("hidden"));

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
  const packages =
    state.selectedIds.size > 0
      ? Array.from(state.selectedIds)
      : getRestorablePackages().map((p) => p.id);

  if (packages.length === 0) {
    const msg = "Select packages or remove some apps first to export a JSON preset.";
    appendLog("warn", msg);
    showToast("warn", msg);
    return;
  }

  const payload = {
    exportedAt: new Date().toISOString(),
    device: state.deviceInfo,
    packages,
  };
  const blob = new Blob([JSON.stringify(payload, null, 2)], { type: "application/json" });
  const url = URL.createObjectURL(blob);
  const a = document.createElement("a");
  a.href = url;
  a.download = `debloat-preset-${(state.deviceInfo?.model || "android").replace(/\s+/g, "-").toLowerCase()}.json`;
  a.click();
  URL.revokeObjectURL(url);
  appendLog("success", `Exported ${packages.length} package(s) to JSON preset.`);
  showToast("success", `Exported ${packages.length} package(s) to JSON preset.`);
});

els.btnImportJson.addEventListener("click", () => els.inputImportJson.click());

els.inputImportJson.addEventListener("change", async (e) => {
  const file = e.target.files?.[0];
  e.target.value = "";
  if (!file) return;
  try {
    const parsed = JSON.parse(await file.text());
    const list = Array.isArray(parsed) ? parsed : parsed.packages;
    if (!Array.isArray(list)) {
      throw new Error("Invalid preset format: expected a `packages` array.");
    }
    const visibleIds = new Set(getCurrentTabItems().map((i) => i.id));
    let matched = 0;
    for (const id of list) {
      if (typeof id === "string" && PACKAGE_ID_REGEX.test(id) && visibleIds.has(id)) {
        state.selectedIds.add(id);
        matched++;
      }
    }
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

appendLog("info", "DebloatOS initialized. Zero-install WebUSB mode ready.");

watchWebUsbDevices((devices) => {
  if (devices.length > 0 && !state.client && !state.busy) {
    appendLog(
      "info",
      `Detected ${devices.length} authorized USB device(s). Auto-connecting to ${devices[0].name || devices[0].serial}...`
    );
    connectClient(new WebUsbAdbClient(appendLog), devices[0]);
  }
});
