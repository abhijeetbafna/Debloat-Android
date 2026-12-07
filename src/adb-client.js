/**
 * Zero-Install Browser ADB Client
 * Uses WebUSB + Tango (@yume-chan/adb) loaded via esm.sh so no local ADB binary,
 * Node.js server, or installation of any kind is required.
 *
 * Also provides DemoAdbClient so users can explore and test the full workflow
 * (scanning, previewing, removing, and rolling back) without a physical device.
 */

const ESM_ADB = "https://esm.sh/@yume-chan/adb@2.1.0";
const ESM_WEBUSB = "https://esm.sh/@yume-chan/adb-daemon-webusb@2.1.0";
const ESM_CREDENTIAL = "https://esm.sh/@yume-chan/adb-credential-web@2.1.0";

const PACKAGE_ID_REGEX = /^[a-zA-Z0-9._-]+$/;

/**
 * Validates an Android package identifier to prevent shell command injection.
 */
export function assertValidPackageId(pkgId) {
  if (typeof pkgId !== "string" || !PACKAGE_ID_REGEX.test(pkgId)) {
    throw new Error(`Invalid Android package identifier: ${String(pkgId)}`);
  }
  return pkgId;
}

export function isWebUsbSupported() {
  return typeof navigator !== "undefined" && "usb" in navigator;
}

/**
 * Watches for already-authorized WebUSB devices and hot-plug events.
 */
export async function watchWebUsbDevices(onUpdate) {
  if (!isWebUsbSupported()) return null;
  try {
    const { AdbDaemonWebUsbDeviceManager } = await import(ESM_WEBUSB);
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

export class WebUsbAdbClient {
  constructor(onLog = () => {}) {
    this.onLog = onLog;
    this.adb = null;
    this.transport = null;
    this.device = null;
    this.isDemo = false;
  }

  async connect(existingDevice = null) {
    if (!isWebUsbSupported()) {
      throw new Error(
        "WebUSB is not supported in this browser. Please use Google Chrome, Microsoft Edge, Brave, or another Chromium-based browser over HTTPS or localhost."
      );
    }

    this.onLog("info", "Loading WebUSB ADB modules from esm.sh...");
    const [{ Adb, AdbDaemonTransport }, { AdbDaemonWebUsbDeviceManager }, credMod] =
      await Promise.all([
        import(ESM_ADB),
        import(ESM_WEBUSB),
        import(ESM_CREDENTIAL),
      ]);

    const AdbWebCredentialStore = credMod.default || credMod.AdbWebCredentialStore;
    const manager = AdbDaemonWebUsbDeviceManager.BROWSER;

    if (!manager) {
      throw new Error("WebUSB Device Manager unavailable in this context.");
    }

    let device = existingDevice;
    if (!device) {
      this.onLog("info", "Opening browser USB device picker...");
      device = await manager.requestDevice();
    }
    if (!device) {
      throw new Error("No device selected.");
    }

    this.device = device;
    this.onLog("info", `Selected USB device: ${device.name || device.serial}`);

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

    this.onLog("warn", "Check your Android screen and tap 'Allow USB debugging' if prompted.");
    const credentialStore = new AdbWebCredentialStore("ZeroInstallAndroidDebloater");

    this.transport = await AdbDaemonTransport.authenticate({
      serial: device.serial,
      connection,
      credentialStore,
    });

    this.adb = new Adb(this.transport);
    this.onLog("success", "ADB session authenticated over WebUSB!");
    return this.getDeviceInfo();
  }

  async disconnect() {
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
  }

  async shell(command) {
    if (!this.adb) {
      throw new Error("Not connected to an ADB device.");
    }
    this.onLog("cmd", `$ adb shell ${command}`);

    // Support both Tango v2 noneProtocol/shellProtocol and direct spawnWaitText
    if (this.adb.subprocess?.noneProtocol?.spawnWaitText) {
      const res = await this.adb.subprocess.noneProtocol.spawnWaitText(command);
      return typeof res === "string" ? res : res?.stdout ?? "";
    }
    if (this.adb.subprocess?.shellProtocol?.spawnWaitText) {
      const res = await this.adb.subprocess.shellProtocol.spawnWaitText(command);
      return typeof res === "string" ? res : res?.stdout ?? "";
    }
    if (this.adb.subprocess?.spawnWaitText) {
      const res = await this.adb.subprocess.spawnWaitText(command);
      return typeof res === "string" ? res : res?.stdout ?? "";
    }
    throw new Error("Unsupported @yume-chan/adb subprocess API.");
  }

  async getDeviceInfo() {
    const [manufacturer, model, androidVersion, sdk] = await Promise.all([
      this.shell("getprop ro.product.manufacturer"),
      this.shell("getprop ro.product.model"),
      this.shell("getprop ro.build.version.release"),
      this.shell("getprop ro.build.version.sdk"),
    ]);

    return {
      serial: this.device?.serial || "USB-Device",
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

      let storageFreeGb = null;
      let storageTotalGb = null;
      const dfLines = dfRaw.trim().split(/\r?\n/);
      if (dfLines.length >= 2) {
        const parts = dfLines[dfLines.length - 1].trim().split(/\s+/);
        const totalKb = parseInt(parts[1], 10);
        const availKb = parseInt(parts[3], 10);
        if (!Number.isNaN(totalKb) && !Number.isNaN(availKb)) {
          storageTotalGb = (totalKb / 1048576).toFixed(1);
          storageFreeGb = (availKb / 1048576).toFixed(1);
        }
      }

      let ramFreeGb = null;
      let ramTotalGb = null;
      const totalMatch = memRaw.match(/MemTotal:\s+(\d+)\s+kB/i);
      const availMatch = memRaw.match(/MemAvailable:\s+(\d+)\s+kB/i);
      if (totalMatch && availMatch) {
        ramTotalGb = (parseInt(totalMatch[1], 10) / 1048576).toFixed(1);
        ramFreeGb = (parseInt(availMatch[1], 10) / 1048576).toFixed(1);
      }

      return { storageFreeGb, storageTotalGb, ramFreeGb, ramTotalGb };
    } catch {
      return { storageFreeGb: null, storageTotalGb: null, ramFreeGb: null, ramTotalGb: null };
    }
  }

  /**
   * Returns { installed: Set<string>, allKnown: Set<string> }
   * `pm list packages` -> currently active for user 0
   * `pm list packages -u` -> includes uninstalled-for-user-0 packages that can be restored
   */
  async listPackages() {
    const [activeRaw, allRaw] = await Promise.all([
      this.shell("pm list packages"),
      this.shell("pm list packages -u"),
    ]);

    const parseList = (raw) => {
      const set = new Set();
      for (const line of raw.split(/\r?\n/)) {
        const trimmed = line.trim();
        if (trimmed.startsWith("package:")) {
          set.add(trimmed.slice("package:".length).trim());
        }
      }
      return set;
    };

    const installed = parseList(activeRaw);
    const allKnown = parseList(allRaw);
    return { installed, allKnown };
  }

  async uninstallPackage(pkgId) {
    assertValidPackageId(pkgId);
    const out = await this.shell(`pm uninstall -k --user 0 ${pkgId}`);
    const ok = out.toLowerCase().includes("success");
    return { ok, output: out.trim() };
  }

  async disablePackage(pkgId) {
    assertValidPackageId(pkgId);
    const out = await this.shell(`pm disable-user --user 0 ${pkgId}`);
    const ok = out.toLowerCase().includes("disabled") || out.toLowerCase().includes("new state");
    return { ok, output: out.trim() };
  }

  async restorePackage(pkgId) {
    assertValidPackageId(pkgId);
    const out = await this.shell(`cmd package install-existing ${pkgId}`);
    const ok =
      out.toLowerCase().includes("installed for user") ||
      out.toLowerCase().includes("success");
    return { ok, output: out.trim() };
  }
}

/**
 * Built-in Demo Client for testing without a physical phone.
 */
export class DemoAdbClient {
  constructor(onLog = () => {}) {
    this.onLog = onLog;
    this.isDemo = true;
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

  async connect() {
    this.onLog("info", "Connecting in Demo Simulation Mode (no USB device needed)...");
    await new Promise((r) => setTimeout(r, 350));
    this.onLog("success", "Connected to simulated Samsung Galaxy S24 (Android 14).");
    return this.getDeviceInfo();
  }

  async disconnect() {
    this.onLog("info", "Disconnected demo device.");
  }

  async getDeviceInfo() {
    return {
      serial: "DEMO-SM-S921B",
      manufacturer: "Samsung",
      model: "Galaxy S24 (Demo)",
      androidVersion: "14",
      sdk: "34",
    };
  }

  async getDeviceStats() {
    return {
      storageFreeGb: "68.4",
      storageTotalGb: "128.0",
      ramFreeGb: "3.2",
      ramTotalGb: "8.0",
    };
  }

  async listPackages() {
    this.onLog("cmd", "$ adb shell pm list packages");
    this.onLog("cmd", "$ adb shell pm list packages -u");
    await new Promise((r) => setTimeout(r, 250));
    return {
      installed: new Set(this.installed),
      allKnown: new Set(this.allKnown),
    };
  }

  async uninstallPackage(pkgId) {
    assertValidPackageId(pkgId);
    this.onLog("cmd", `$ adb shell pm uninstall -k --user 0 ${pkgId}`);
    await new Promise((r) => setTimeout(r, 120));
    this.installed.delete(pkgId);
    return { ok: true, output: "Success" };
  }

  async disablePackage(pkgId) {
    assertValidPackageId(pkgId);
    this.onLog("cmd", `$ adb shell pm disable-user --user 0 ${pkgId}`);
    await new Promise((r) => setTimeout(r, 120));
    this.installed.delete(pkgId);
    return { ok: true, output: `Package ${pkgId} new state: disabled-user` };
  }

  async restorePackage(pkgId) {
    assertValidPackageId(pkgId);
    this.onLog("cmd", `$ adb shell cmd package install-existing ${pkgId}`);
    await new Promise((r) => setTimeout(r, 140));
    this.installed.add(pkgId);
    this.allKnown.add(pkgId);
    return { ok: true, output: `Package ${pkgId} installed for user: 0` };
  }
}
