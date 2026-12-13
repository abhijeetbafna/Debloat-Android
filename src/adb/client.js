/**
 * Browser ADB Device Module & Transport Adapters
 * Uses local vendored @yume-chan/adb* bundle (WebUSB + Tango) so no external CDN
 * scripts or desktop ADB binaries are required.
 */

import { ADB_COMMANDS, ADB_CREDENTIAL_DB_NAME, assertValidPackageId } from "../domain/constants.js";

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
 * Parses `pm path <pkgId>` stdout into an array of remote APK paths.
 */
export function parsePmPathOutput(raw) {
  const paths = [];
  for (const line of String(raw || "").split(/\r?\n/)) {
    const trimmed = line.trim();
    if (trimmed.startsWith("package:")) {
      const p = trimmed.slice("package:".length).trim();
      if (p) paths.push(p);
    }
  }
  return paths;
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

  async pullFile(remotePath) {
    if (!this.adb) {
      throw new Error("Not connected to an ADB device.");
    }
    const sync = await this.adb.sync();
    try {
      const stream = sync.read(remotePath);
      const reader = stream.getReader();
      const chunks = [];
      let total = 0;
      while (true) {
        const { done, value } = await reader.read();
        if (done) break;
        chunks.push(value);
        total += value.byteLength;
      }
      const bytes = new Uint8Array(total);
      let offset = 0;
      for (const chunk of chunks) {
        bytes.set(chunk, offset);
        offset += chunk.byteLength;
      }
      return bytes;
    } finally {
      await sync.dispose().catch(() => {});
    }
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
    const props = {
      "getprop ro.product.manufacturer": "Samsung\n",
      "getprop ro.product.brand": "samsung\n",
      "getprop ro.product.model": "Galaxy S24 (Demo)\n",
      "getprop ro.product.device": "e1q\n",
      "getprop ro.build.version.release": "14\n",
      "getprop ro.build.version.sdk": "34\n",
      "getprop ro.build.version.security_patch": "2026-11-05\n",
      "getprop ro.build.display.id": "UP1A.231005.007.S921BXXS3AXJ1\n",
      "getprop ro.product.cpu.abi": "arm64-v8a\n",
      "uname -r": "6.1.75-android14-11-g8c9f01a\n",
      "cat /sys/class/power_supply/battery/capacity": "84\n",
    };
    if (command in props) return props[command];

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
    if (command.startsWith("pm path ")) {
      const pkgId = command.slice("pm path ".length).trim();
      if (!this.installed.has(pkgId) && !this.allKnown.has(pkgId)) return "";
      return `package:/data/app/~~demo/${pkgId}-1/base.apk\n`;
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

  async pullFile(remotePath) {
    if (!this.connected) {
      throw new Error("Not connected to demo device.");
    }
    await new Promise((r) => setTimeout(r, 80));
    const note = `Debloat Android Demo APK placeholder for ${remotePath}\nConnect a physical Android phone over WebUSB to extract the real base.apk.\n`;
    return new TextEncoder().encode(note);
  }
}

/**
 * Deep ADB Device module owning command construction, APK extraction, and output parsing.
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
    const safeShell = (cmd) => this.shell(cmd).catch(() => "");
    const [
      manufacturer,
      brand,
      model,
      device,
      androidVersion,
      sdk,
      securityPatch,
      buildId,
      abi,
      kernel,
      batteryRaw,
    ] = await Promise.all([
      safeShell("getprop ro.product.manufacturer"),
      safeShell("getprop ro.product.brand"),
      safeShell("getprop ro.product.model"),
      safeShell("getprop ro.product.device"),
      safeShell("getprop ro.build.version.release"),
      safeShell("getprop ro.build.version.sdk"),
      safeShell("getprop ro.build.version.security_patch"),
      safeShell("getprop ro.build.display.id"),
      safeShell("getprop ro.product.cpu.abi"),
      safeShell("uname -r"),
      safeShell("cat /sys/class/power_supply/battery/capacity"),
    ]);

    const batteryNum = parseInt(batteryRaw.trim(), 10);
    return {
      serial: this.serial || "USB-Device",
      manufacturer: manufacturer.trim() || "Android",
      brand: brand.trim() || "—",
      model: model.trim() || "Unknown Model",
      device: device.trim() || "—",
      androidVersion: androidVersion.trim() || "?",
      sdk: sdk.trim() || "?",
      securityPatch: securityPatch.trim() || "—",
      buildId: buildId.trim() || "—",
      abi: abi.trim() || "—",
      kernel: kernel.trim() || "—",
      batteryLevel: Number.isNaN(batteryNum) ? null : `${batteryNum}%`,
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

  async downloadPackageApk(pkgId) {
    assertValidPackageId(pkgId);
    const raw = await this.shell(`pm path ${pkgId}`);
    const paths = parsePmPathOutput(raw);
    if (paths.length === 0) {
      throw new Error(`No APK path found for ${pkgId}.`);
    }
    const basePath = paths.find((p) => p.endsWith("/base.apk")) || paths[0];
    this.onLog("info", `Pulling ${basePath}...`);
    const bytes = await this.transport.pullFile(basePath);
    return {
      filename: `${pkgId}.apk`,
      remotePath: basePath,
      bytes,
      isDemo: this.isDemo,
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
