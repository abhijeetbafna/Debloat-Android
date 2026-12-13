/**
 * Browser ADB Device Module & Transport Adapters
 * Uses local vendored @yume-chan/adb* bundle (WebUSB + Tango) so no external CDN
 * scripts or desktop ADB binaries are required.
 */

import { ADB_COMMANDS, ADB_CREDENTIAL_DB_NAME } from "../domain/constants.js";

export function isWebUsbSupported() {
  return typeof navigator !== "undefined" && "usb" in navigator;
}

/**
 * Parses `pm list packages` stdout into a Set of package IDs.
 */
export function parsePackageList(raw) {
  const set = new Set();
  for (const line of String(raw || "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("package:")) {
      const id = trimmed.slice("package:".length).trim();
      if (id) set.add(id);
    }
  }
  return set;
}

/**
 * Parses `df -k /data` stdout into { storageFreeGb, storageTotalGb }.
 */
export function parseDfOutput(dfRaw) {
  const lines = String(dfRaw || "").trim().split(/\r?\n/);
  if (lines.length < 2) {
    return { storageFreeGb: null, storageTotalGb: null };
  }
  const parts = lines[lines.length - 1].trim().split(/\s+/);
  const totalKb = parseInt(parts[1], 10);
  const availKb = parseInt(parts[3], 10);
  if (Number.isNaN(totalKb) || Number.isNaN(availKb)) {
    return { storageFreeGb: null, storageTotalGb: null };
  }
  return {
    storageTotalGb: (totalKb / 1048576).toFixed(1),
    storageFreeGb: (availKb / 1048576).toFixed(1),
  };
}

/**
 * Parses `/proc/meminfo` stdout into { ramFreeGb, ramTotalGb }.
 */
export function parseMemInfoOutput(memRaw) {
  const text = String(memRaw || "");
  const totalMatch = text.match(/MemTotal:\s+(\d+)\s+kB/i);
  const availMatch = text.match(/MemAvailable:\s+(\d+)\s+kB/i);
  if (!totalMatch || !availMatch) {
    return { ramFreeGb: null, ramTotalGb: null };
  }
  return {
    ramTotalGb: (parseInt(totalMatch[1], 10) / 1048576).toFixed(1),
    ramFreeGb: (parseInt(availMatch[1], 10) / 1048576).toFixed(1),
  };
}

/**
 * Watches for already-authorized WebUSB devices and hot-plug events.
 */
export async function watchWebUsbDevices(onUpdate) {
  if (!isWebUsbSupported()) return null;
  try {
    const { AdbDaemonWebUsbDeviceManager } = await import("../../vendor/adb.bundle.js");
    const manager = AdbDaemonWebUsbDeviceManager.BROWSER;
    if (!manager) return null;

    const initial = await manager.getDevices();
    onUpdate(initial);

    const observer = await manager.trackDevices();
    observer.onListChange((devices) => onUpdate(devices));
    return observer;
  } catch {
    return null;
  }
}

class WebUsbTransport {
  constructor() {
    this.adb = null;
    this.transport = null;
    this.device = null;
    this.isDemo = false;
  }

  async connect(existingDevice = null, onLog = () => {}) {
    if (!isWebUsbSupported()) {
      throw new Error(
        "WebUSB is not supported in this browser. Please use Google Chrome, Microsoft Edge, Brave, or another Chromium-based browser over HTTPS or localhost."
      );
    }

    onLog("info", "Loading local WebUSB ADB runtime...");
    const { Adb, AdbDaemonTransport, AdbDaemonWebUsbDeviceManager, AdbWebCredentialStore } =
      await import("../../vendor/adb.bundle.js");

    const manager = AdbDaemonWebUsbDeviceManager.BROWSER;
    if (!manager) {
      throw new Error("WebUSB Device Manager unavailable in this context.");
    }

    let device = existingDevice;
    if (!device) {
      onLog("info", "Opening browser USB device picker...");
      device = await manager.requestDevice();
    }
    if (!device) {
      throw new Error("No device selected.");
    }

    this.device = device;
    onLog("info", `Selected USB device: ${device.name || device.serial}`);

    let connection;
    try {
      connection = await device.connect();
    } catch (err) {
      const msg = err?.message || String(err);
      if (msg.toLowerCase().includes("claim") || msg.toLowerCase().includes("unable")) {
        throw new Error(
          "Could not claim USB interface. If you have desktop `adb` running in the background, run `adb kill-server` in a terminal and try again."
        );
      }
      throw err;
    }

    onLog("warn", "Check your Android screen and tap 'Allow USB debugging' if prompted.");
    const credentialStore = new AdbWebCredentialStore(ADB_CREDENTIAL_DB_NAME);

    this.transport = await AdbDaemonTransport.authenticate({
      serial: device.serial,
      connection,
      credentialStore,
    });

    this.adb = new Adb(this.transport);
    onLog("success", "ADB session authenticated over WebUSB!");
    return { serial: device.serial || "USB-Device" };
  }

  async disconnect(onLog = () => {}) {
    try {
      if (this.adb) {
        await this.adb.close();
      }
    } catch {
      // ignore close errors
    }
    this.adb = null;
    this.transport = null;
    this.device = null;
    onLog("info", "Disconnected USB device.");
  }

  async shell(command) {
    if (!this.adb) {
      throw new Error("Not connected to an ADB device.");
    }
    const runner = this.adb.subprocess?.shellProtocol || this.adb.subprocess?.noneProtocol;
    if (!runner?.spawnWaitText) {
      throw new Error("Unsupported @yume-chan/adb subprocess API.");
    }
    const res = await runner.spawnWaitText(command);
    return typeof res === "string" ? res : res?.stdout ?? "";
  }
}

/**
 * Transport adapter simulating a Samsung Galaxy S24 for demo mode.
 */
export class DemoTransport {
  constructor() {
    this.isDemo = true;
    this.connected = false;
    this.installed = new Set([
      "com.facebook.katana",
      "com.facebook.system",
      "com.facebook.appmanager",
      "com.facebook.services",
      "com.netflix.mediaclient",
      "com.netflix.partner.activation",
      "com.microsoft.skydrive",
      "com.microsoft.office.officehubrow",
      "com.linkedin.android",
      "com.google.android.apps.tachyon",
      "com.google.android.videos",
      "com.google.android.apps.youtube.music",
      "com.google.android.feedback",
      "com.google.android.apps.wellbeing",
      "com.samsung.android.bixby.agent",
      "com.samsung.android.bixby.wakeup",
      "com.samsung.android.app.spage",
      "com.samsung.android.game.gamehome",
      "com.samsung.android.game.gos",
      "com.samsung.android.ardrawing",
      "com.samsung.android.aremoji",
      "com.samsung.android.app.tips",
      "com.samsung.android.scloud",
      "com.samsung.android.messaging",
      "com.ironsource.appcloud.oobe",
      "com.android.settings",
      "com.android.systemui",
    ]);
    this.allKnown = new Set([
      ...this.installed,
      "com.amazon.mShop.android.shopping",
      "com.amazon.appmanager",
    ]);
  }

  async connect(_existingDevice = null, onLog = () => {}) {
    onLog("info", "Connecting in Demo Simulation Mode (no USB device needed)...");
    await new Promise((r) => setTimeout(r, 250));
    this.connected = true;
    onLog("success", "Connected to simulated Samsung Galaxy S24 (Android 14).");
    return { serial: "DEMO-SM-S921B" };
  }

  async disconnect(onLog = () => {}) {
    this.connected = false;
    onLog("info", "Disconnected demo device.");
  }

  async shell(command) {
    if (!this.connected) {
      throw new Error("Not connected to demo device.");
    }
    if (command === "getprop ro.product.manufacturer") return "Samsung\n";
    if (command === "getprop ro.product.model") return "Galaxy S24 (Demo)\n";
    if (command === "getprop ro.build.version.release") return "14\n";
    if (command === "getprop ro.build.version.sdk") return "34\n";
    if (command === "df -k /data") {
      return "Filesystem 1K-blocks Used Available Use% Mounted on\n/dev/block/dm-0 134217728 62495129 71722599 47% /data\n";
    }
    if (command === "cat /proc/meminfo") {
      return "MemTotal:        8388608 kB\nMemFree:          524288 kB\nMemAvailable:    3355443 kB\n";
    }
    if (command === "pm list packages") {
      await new Promise((r) => setTimeout(r, 120));
      return Array.from(this.installed).map((id) => `package:${id}`).join("\n");
    }
    if (command === "pm list packages -u") {
      return Array.from(this.allKnown).map((id) => `package:${id}`).join("\n");
    }
    if (command.startsWith("pm uninstall -k --user 0 ")) {
      const pkgId = command.slice("pm uninstall -k --user 0 ".length).trim();
      await new Promise((r) => setTimeout(r, 80));
      this.installed.delete(pkgId);
      return "Success\n";
    }
    if (command.startsWith("pm disable-user --user 0 ")) {
      const pkgId = command.slice("pm disable-user --user 0 ".length).trim();
      await new Promise((r) => setTimeout(r, 80));
      this.installed.delete(pkgId);
      return `Package ${pkgId} new state: disabled-user\n`;
    }
    if (command.startsWith("cmd package install-existing ")) {
      const pkgId = command.slice("cmd package install-existing ".length).trim();
      await new Promise((r) => setTimeout(r, 80));
      this.installed.add(pkgId);
      this.allKnown.add(pkgId);
      return `Package ${pkgId} installed for user: 0\n`;
    }
    return "";
  }
}

/**
 * Deep ADB Device module owning command construction and output parsing.
 */
export class AdbDevice {
  constructor(transport, onLog = () => {}) {
    this.transport = transport;
    this.onLog = onLog;
    this.serial = null;
    this.isDemo = Boolean(transport.isDemo);
  }

  async connect(existingDevice = null) {
    const meta = await this.transport.connect(existingDevice, this.onLog);
    this.serial = meta?.serial || "USB-Device";
    return this.getDeviceInfo();
  }

  async disconnect() {
    await this.transport.disconnect(this.onLog);
    this.serial = null;
  }

  async shell(command) {
    this.onLog("cmd", `$ adb shell ${command}`);
    return this.transport.shell(command);
  }

  async getDeviceInfo() {
    const [manufacturer, model, androidVersion, sdk] = await Promise.all([
      this.shell("getprop ro.product.manufacturer"),
      this.shell("getprop ro.product.model"),
      this.shell("getprop ro.build.version.release"),
      this.shell("getprop ro.build.version.sdk"),
    ]);

    return {
      serial: this.serial || "USB-Device",
      manufacturer: manufacturer.trim() || "Android",
      model: model.trim() || "Unknown Model",
      androidVersion: androidVersion.trim() || "?",
      sdk: sdk.trim() || "?",
    };
  }

  async getDeviceStats() {
    try {
      const [dfRaw, memRaw] = await Promise.all([
        this.shell("df -k /data"),
        this.shell("cat /proc/meminfo"),
      ]);
      return {
        ...parseDfOutput(dfRaw),
        ...parseMemInfoOutput(memRaw),
      };
    } catch {
      return { storageFreeGb: null, storageTotalGb: null, ramFreeGb: null, ramTotalGb: null };
    }
  }

  async listPackages() {
    const [activeRaw, allRaw] = await Promise.all([
      this.shell("pm list packages"),
      this.shell("pm list packages -u"),
    ]);
    return {
      installed: parsePackageList(activeRaw),
      allKnown: parsePackageList(allRaw),
    };
  }

  async uninstallPackage(pkgId) {
    const out = await this.shell(ADB_COMMANDS.uninstall(pkgId));
    return { ok: out.toLowerCase().includes("success"), output: out.trim() };
  }

  async disablePackage(pkgId) {
    const out = await this.shell(ADB_COMMANDS.disable(pkgId));
    const lower = out.toLowerCase();
    return {
      ok: lower.includes("disabled") || lower.includes("new state"),
      output: out.trim(),
    };
  }

  async restorePackage(pkgId) {
    const out = await this.shell(ADB_COMMANDS.restore(pkgId));
    const lower = out.toLowerCase();
    return {
      ok: lower.includes("installed for user") || lower.includes("success"),
      output: out.trim(),
    };
  }
}

export class WebUsbAdbClient extends AdbDevice {
  constructor(onLog = () => {}) {
    super(new WebUsbTransport(), onLog);
  }
}

export class DemoAdbClient extends AdbDevice {
  constructor(onLog = () => {}) {
    super(new DemoTransport(), onLog);
  }
}
