import { DemoAdbClient, WebUsbAdbClient, isWebUsbSupported, watchWebUsbDevices } from "../adb/client.js";
import { ADB_CREDENTIAL_DB_NAME, MAX_PRESET_BYTES } from "../domain/constants.js";
import { DebloatSession, getAvailableBrands, getOemGuidance, resolveActionPlan } from "../domain/session.js";

const session = new DebloatSession();
let activeClient = null;
let busy = false;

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
  scanBreakdownBar: document.getElementById("scan-breakdown-bar"),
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

function initBrandFilter() {
  for (const brand of getAvailableBrands()) {
    const opt = document.createElement("option");
    opt.value = brand;
    opt.textContent = brand;
    els.filterBrand.appendChild(opt);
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
          ? "bg-zinc-100"
          : isPeak
            ? "bg-[#F95B24]"
            : "bg-orange-300";
      const valLabel = t.mb > 0 ? `${t.mb}` : "";
      return `
        <div class="flex flex-col items-center gap-1 h-full justify-end" title="${escapeHtml(t.key)}: ~${escapeHtml(t.mb)} MB">
          <span class="text-[10px] font-semibold text-zinc-600 tabular-nums leading-none h-3">${escapeHtml(valLabel)}</span>
          <div class="w-full rounded-md ${barBg} transition-all duration-300" style="height: ${pct}%"></div>
          <span class="text-[10px] font-medium text-zinc-500">${escapeHtml(t.label)}</span>
        </div>
      `;
    })
    .join("");
}

function renderBreakdownBar(detectedCount, recCount, advCount, expCount) {
  els.countRec.textContent = recCount;
  els.countAdv.textContent = advCount;
  els.countExp.textContent = expCount;

  if (detectedCount === 0) {
    els.scanBreakdownBar.innerHTML = `<div class="h-full w-full bg-zinc-100"></div>`;
    return;
  }

  const recPct = (recCount / detectedCount) * 100;
  const advPct = (advCount / detectedCount) * 100;
  const expPct = (expCount / detectedCount) * 100;
  els.scanBreakdownBar.innerHTML = `
    ${recCount > 0 ? `<div class="h-full bg-[#F95B24]" style="width: ${recPct.toFixed(1)}%" title="Recommended: ${recCount}"></div>` : ""}
    ${advCount > 0 ? `<div class="h-full bg-amber-400" style="width: ${advPct.toFixed(1)}%" title="Advanced: ${advCount}"></div>` : ""}
    ${expCount > 0 ? `<div class="h-full bg-red-600" style="width: ${expPct.toFixed(1)}%" title="Expert: ${expCount}"></div>` : ""}
  `;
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

  els.metricStorage.textContent = m.totalStorageMb;
  els.metricRam.textContent = m.totalRamMb;
  els.metricDetected.textContent = m.detectedCount;
  els.metricRestorable.textContent = m.restorableCount;
  els.metricRecCount.textContent = m.recCount;
  els.metricStorageSub.textContent = `~${m.selectedStorageMb} MB selected`;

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
  renderBreakdownBar(m.detectedCount, m.recCount, m.advCount, m.expCount);

  const previewDisabled = m.selectedCount === 0 || !activeClient;
  els.selectedCount.textContent = m.selectedCount;
  els.btnPreview.disabled = previewDisabled;
  els.btnClearSel.disabled = m.selectedCount === 0 || !activeClient;

  if (session.activeTab === "restorable") {
    els.selectedImpact.textContent =
      m.selectedCount > 0 ? "Ready to restore to user 0" : "Select apps to restore";
    els.btnPreviewLabel.textContent = "Restore";
  } else {
    els.selectedImpact.textContent = `~${m.selectedStorageMb} MB storage, ~${m.selectedRamMb} MB RAM`;
    els.btnPreviewLabel.textContent = "Preview";
  }
  syncSelectAllCheckbox();
}

function renderPackageList() {
  if (!activeClient) {
    els.explorerVisibleCount.textContent = "";
    syncSelectAllCheckbox();
    els.packageList.innerHTML = `
      <div class="py-12 text-center text-zinc-500">
        <div class="w-11 h-11 rounded-xl bg-orange-50 text-[#D9480F] grid place-items-center mx-auto mb-3 text-xl">
          <i class="at-mobile-portrait"></i>
        </div>
        <div class="font-display font-semibold text-zinc-800 text-sm">No device connected</div>
        <p class="text-xs text-zinc-600 max-w-md mx-auto mt-1">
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
      <div class="py-10 text-center text-zinc-500">
        <div class="w-11 h-11 rounded-xl bg-emerald-50 text-emerald-700 grid place-items-center mx-auto mb-3 text-xl">
          <i class="at-check-circle"></i>
        </div>
        <div class="font-display font-semibold text-zinc-800 text-sm">No matching packages</div>
        <p class="text-xs text-zinc-600 mt-1">Try adjusting your search or filters, or switch tabs.</p>
      </div>`;
    return;
  }

  const frag = document.createDocumentFragment();
  for (const item of items) {
    const isSelected = session.selectedIds.has(item.id);
    const row = document.createElement("label");
    row.className = `grid grid-cols-1 sm:grid-cols-12 items-center gap-3 px-3 py-2.5 cursor-pointer rounded-xl transition ${
      isSelected ? "bg-orange-50/70" : "hover:bg-zinc-50"
    }`;

    const safetyDot =
      item.safety === "recommended"
        ? `<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-emerald-700"><span class="w-1.5 h-1.5 rounded-full bg-emerald-600"></span>Recommended</span>`
        : item.safety === "expert"
          ? `<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-red-700"><span class="w-1.5 h-1.5 rounded-full bg-red-600"></span>Expert</span>`
          : `<span class="inline-flex items-center gap-1.5 text-xs font-semibold text-amber-700"><span class="w-1.5 h-1.5 rounded-full bg-amber-600"></span>Advanced</span>`;

    const impact =
      item.estStorageMb > 0 || item.estRamMb > 0
        ? `<div class="text-xs font-semibold text-zinc-800 tabular-nums">~${item.estStorageMb} MB</div><div class="text-[11px] text-zinc-500 tabular-nums">~${item.estRamMb} MB RAM</div>`
        : `<div class="text-xs text-zinc-500">${escapeHtml(item.category)}</div>`;

    const colMain = document.createElement("div");
    colMain.className = "sm:col-span-6 flex items-start gap-3 min-w-0";

    const checkbox = document.createElement("input");
    checkbox.type = "checkbox";
    checkbox.className = "mt-1 w-4 h-4 accent-[#F95B24] rounded cursor-pointer shrink-0";
    checkbox.checked = isSelected;
    checkbox.addEventListener("change", () => {
      session.toggleSelection(item.id, checkbox.checked);
      row.classList.toggle("bg-orange-50/70", checkbox.checked);
      row.classList.toggle("hover:bg-zinc-50", !checkbox.checked);
      updateMetrics();
    });

    const textWrap = document.createElement("div");
    textWrap.className = "min-w-0";
    textWrap.innerHTML = `
      <div class="flex items-baseline gap-2 flex-wrap">
        <span class="text-sm font-semibold text-zinc-900 truncate">${escapeHtml(item.name)}</span>
        <span class="text-[11px] font-mono text-zinc-500 truncate">${escapeHtml(item.id)}</span>
      </div>
      ${item.description ? `<div class="text-xs text-zinc-600 truncate mt-0.5">${escapeHtml(item.description)}</div>` : ""}
    `;
    colMain.append(checkbox, textWrap);

    const colBrand = document.createElement("div");
    colBrand.className = "sm:col-span-2 text-xs font-medium text-zinc-600";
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
    els.statusDot.className = "w-2 h-2 rounded-full bg-zinc-300 inline-block";
    els.deviceName.textContent = "No device connected";
    els.deviceMeta.textContent = "• Enable USB Debugging";
    els.oemInsightText.innerHTML =
      "Connect an Android phone via USB or click <strong>Try Demo</strong> for manufacturer-specific guidance.";
  }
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
    session.setTab(tabEl.dataset.tab);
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

els.btnPrivacy.addEventListener("click", () => els.privacyModal.classList.remove("hidden"));
els.btnClosePrivacy.addEventListener("click", () => els.privacyModal.classList.add("hidden"));
els.btnOkPrivacy.addEventListener("click", () => els.privacyModal.classList.add("hidden"));
els.btnClearLocalData.addEventListener("click", () => {
  if (typeof indexedDB === "undefined") {
    showToast("warn", "IndexedDB is unavailable in this browser context.");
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
