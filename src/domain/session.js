import { BLOATWARE_DB, BLOATWARE_MAP } from "./bloatware-db.js";
import { ADB_COMMANDS, MAX_PRESET_BYTES, assertValidPackageId } from "./constants.js";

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

const ACTION_PLANS = {
  restore: {
    key: "restore",
    noun: "restore",
    modalTitle: "Preview & Confirm Restore",
    describe: (count) => `You are about to restore ${count} package(s) for user 0:`,
    buildCommand: (id) => `adb shell ${ADB_COMMANDS.restore(id)}`,
    execute: (device, id) => device.restorePackage(id),
  },
  disable: {
    key: "disable",
    noun: "debloat",
    modalTitle: "Preview & Confirm Debloat",
    describe: (count) => `You are about to remove or disable ${count} package(s) from your device:`,
    buildCommand: (id) => `adb shell ${ADB_COMMANDS.disable(id)}`,
    execute: (device, id) => device.disablePackage(id),
  },
  uninstall: {
    key: "uninstall",
    noun: "debloat",
    modalTitle: "Preview & Confirm Debloat",
    describe: (count) => `You are about to remove or disable ${count} package(s) from your device:`,
    buildCommand: (id) => `adb shell ${ADB_COMMANDS.uninstall(id)}`,
    execute: (device, id) => device.uninstallPackage(id),
  },
};

export function resolveActionPlan(activeTab, removalMode = "uninstall") {
  if (activeTab === "restorable") return ACTION_PLANS.restore;
  return removalMode === "disable" ? ACTION_PLANS.disable : ACTION_PLANS.uninstall;
}

export function getOemGuidance(manufacturer = "", model = "") {
  const mfgKey = String(manufacturer).toLowerCase();
  const matchedKey = Object.keys(OEM_GUIDANCE).find((k) => mfgKey.includes(k));
  if (matchedKey) return OEM_GUIDANCE[matchedKey];
  return `Connected to ${manufacturer} ${model}. Review Recommended packages before removing.`;
}

/**
 * Pure, DOM-free domain module managing package inventory, filters,
 * selection state, recovery metrics, and JSON preset import/export.
 */
export class DebloatSession {
  constructor() {
    this.deviceInfo = null;
    this.deviceStats = null;
    this.installedSet = new Set();
    this.allKnownSet = new Set();
    this.selectedIds = new Set();
    this.activeTab = "installed";
    this.search = "";
    this.brandFilter = "all";
    this.safetyFilter = "all";
  }

  setScanResult({ installed, allKnown }, stats) {
    this.installedSet = installed;
    this.allKnownSet = allKnown;
    this.deviceStats = stats;
    this.selectedIds.clear();
  }

  reset() {
    this.deviceInfo = null;
    this.deviceStats = null;
    this.installedSet.clear();
    this.allKnownSet.clear();
    this.selectedIds.clear();
  }

  setTab(tab) {
    this.activeTab = tab;
    this.selectedIds.clear();
  }

  toggleSelection(id, checked) {
    if (checked) this.selectedIds.add(id);
    else this.selectedIds.delete(id);
  }

  setSelectionForVisible(checked) {
    for (const item of this.getVisibleItems()) {
      if (checked) this.selectedIds.add(item.id);
      else this.selectedIds.delete(item.id);
    }
  }

  selectRecommendedInView() {
    if (this.activeTab === "restorable") return;
    for (const item of this.getVisibleItems()) {
      if (item.safety === "recommended") {
        this.selectedIds.add(item.id);
      }
    }
  }

  clearSelection() {
    this.selectedIds.clear();
  }

  getDetectedBloatware() {
    return BLOATWARE_DB.filter((item) => this.installedSet.has(item.id));
  }

  getRestorablePackages() {
    const restorable = [];
    for (const pkgId of Array.from(this.allKnownSet).sort()) {
      if (!this.installedSet.has(pkgId)) {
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

  getAllDevicePackages() {
    return Array.from(this.installedSet)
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

  getVisibleItems({ ignoreBrand = false } = {}) {
    let items = [];
    if (this.activeTab === "installed") items = this.getDetectedBloatware();
    else if (this.activeTab === "restorable") items = this.getRestorablePackages();
    else items = this.getAllDevicePackages();

    const q = this.search.trim().toLowerCase();
    return items.filter((item) => {
      if (!ignoreBrand && this.brandFilter !== "all" && item.brand !== this.brandFilter) return false;
      if (this.safetyFilter !== "all" && item.safety !== this.safetyFilter) return false;
      if (q) {
        const hay = `${item.name} ${item.id} ${item.brand} ${item.category}`.toLowerCase();
        if (!hay.includes(q)) return false;
      }
      return true;
    });
  }

  getAvailablePublishers() {
    let items = [];
    if (this.activeTab === "installed") items = this.getDetectedBloatware();
    else if (this.activeTab === "restorable") items = this.getRestorablePackages();
    else items = this.getAllDevicePackages();
    const synthetic = new Set(["Device", "System / User"]);
    return Array.from(new Set(items.map((item) => item.brand))).sort((a, b) => {
      const aSyn = synthetic.has(a);
      const bSyn = synthetic.has(b);
      if (aSyn !== bSyn) return aSyn ? 1 : -1;
      return a.localeCompare(b);
    });
  }

  getMetrics() {
    const detected = this.getDetectedBloatware();
    const restorable = this.getRestorablePackages();
    const recCount = detected.filter((i) => i.safety === "recommended").length;
    const advCount = detected.filter((i) => i.safety === "advanced").length;
    const expCount = detected.filter((i) => i.safety === "expert").length;

    const totalStorageMb = detected.reduce((sum, i) => sum + i.estStorageMb, 0);
    const totalRamMb = detected.reduce((sum, i) => sum + i.estRamMb, 0);

    let selectedStorageMb = 0;
    let selectedRamMb = 0;
    for (const id of this.selectedIds) {
      const item = BLOATWARE_MAP.get(id);
      if (item) {
        selectedStorageMb += item.estStorageMb;
        selectedRamMb += item.estRamMb;
      }
    }

    const categoryTotals = CATEGORY_BUCKETS.map((b) => {
      const mb = detected
        .filter((item) => item.category === b.key)
        .reduce((sum, item) => sum + item.estStorageMb, 0);
      return { ...b, mb };
    });

    return {
      totalStorageMb,
      totalRamMb,
      selectedStorageMb,
      selectedRamMb,
      detectedCount: detected.length,
      restorableCount: restorable.length,
      totalInstalledCount: this.installedSet.size,
      recCount,
      advCount,
      expCount,
      selectedCount: this.selectedIds.size,
      categoryTotals,
    };
  }

  buildPresetPayload() {
    const packages =
      this.selectedIds.size > 0
        ? Array.from(this.selectedIds)
        : this.getRestorablePackages().map((p) => p.id);

    if (packages.length === 0) return null;
    return {
      exportedAt: new Date().toISOString(),
      device: this.deviceInfo,
      packages,
    };
  }

  importPresetJson(text) {
    if (typeof text !== "string" || text.length > MAX_PRESET_BYTES) {
      throw new Error("Preset file exceeds the 1 MB safety limit.");
    }
    const parsed = JSON.parse(text, (key, value) => {
      if (key === "__proto__" || key === "constructor" || key === "prototype") {
        return undefined;
      }
      return value;
    });
    const list = Array.isArray(parsed) ? parsed : parsed?.packages;
    if (!Array.isArray(list)) {
      throw new Error("Invalid preset format: expected a `packages` array.");
    }
    const visibleIds = new Set(this.getVisibleItems().map((i) => i.id));
    let matched = 0;
    for (const id of list) {
      if (typeof id !== "string") continue;
      try {
        assertValidPackageId(id);
      } catch {
        continue;
      }
      if (visibleIds.has(id)) {
        this.selectedIds.add(id);
        matched++;
      }
    }
    return matched;
  }
}
