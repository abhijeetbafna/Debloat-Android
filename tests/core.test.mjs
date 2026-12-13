import test from "node:test";
import assert from "node:assert/strict";
import fs from "node:fs";
import path from "node:path";
import { fileURLToPath } from "node:url";

import {
  AdbDevice,
  DemoTransport,
  parseDfOutput,
  parseMemInfoOutput,
  parsePackageList,
  parsePmPathOutput,
} from "../src/adb/client.js";
import { MAX_PRESET_BYTES, assertValidPackageId, formatSizeMb, formatSizeText } from "../src/domain/constants.js";
import {
  DebloatSession,
  getOemGuidance,
  resolveActionPlan,
} from "../src/domain/session.js";

test("assertValidPackageId accepts valid IDs and rejects shell injection", () => {
  assert.equal(assertValidPackageId("com.facebook.katana"), "com.facebook.katana");
  assert.equal(assertValidPackageId("com.example.app_1-beta"), "com.example.app_1-beta");
  assert.throws(() => assertValidPackageId("com.foo; rm -rf /"));
  assert.throws(() => assertValidPackageId("com.foo && id"));
  assert.throws(() => assertValidPackageId("com.foo$(whoami)"));
  assert.throws(() => assertValidPackageId(""));
  assert.throws(() => assertValidPackageId(null));
});

test("parsePackageList, parseDfOutput, and parseMemInfoOutput handle valid and malformed inputs", () => {
  const pkgs = parsePackageList("package:com.a\r\npackage:com.b\n\n");
  assert.deepEqual(Array.from(pkgs), ["com.a", "com.b"]);
  assert.equal(parsePackageList("").size, 0);

  assert.deepEqual(
    parsePmPathOutput("package:/data/app/~~abc/com.a-1/base.apk\npackage:/data/app/~~abc/com.a-1/split_config.arm64_v8a.apk\n"),
    ["/data/app/~~abc/com.a-1/base.apk", "/data/app/~~abc/com.a-1/split_config.arm64_v8a.apk"]
  );
  assert.deepEqual(parsePmPathOutput(""), []);

  const df = parseDfOutput(
    "Filesystem 1K-blocks Used Available Use% Mounted on\n/dev/block/dm-0 134217728 62495129 71722599 47% /data\n"
  );
  assert.equal(df.storageTotalGb, "128.0");
  assert.equal(df.storageFreeGb, "68.4");
  assert.deepEqual(parseDfOutput(""), { storageFreeGb: null, storageTotalGb: null });
  assert.deepEqual(parseDfOutput("header\nbad row"), { storageFreeGb: null, storageTotalGb: null });

  const mem = parseMemInfoOutput("MemTotal: 8388608 kB\nMemAvailable: 3355443 kB\n");
  assert.equal(mem.ramTotalGb, "8.0");
  assert.equal(mem.ramFreeGb, "3.2");
  assert.deepEqual(parseMemInfoOutput("no match"), { ramFreeGb: null, ramTotalGb: null });
});

test("AdbDevice supports connect, list, disable, uninstall, restore, and stats fallback", async () => {
  const device = new AdbDevice(new DemoTransport());
  const info = await device.connect();
  assert.equal(info.manufacturer, "Samsung");
  assert.equal(info.device, "e1q");
  assert.equal(info.abi, "arm64-v8a");
  assert.equal(info.batteryLevel, "84%");

  const apk = await device.downloadPackageApk("com.facebook.katana");
  assert.equal(apk.filename, "com.facebook.katana.apk");
  assert.equal(apk.remotePath, "/data/app/~~demo/com.facebook.katana-1/base.apk");
  assert.ok(apk.bytes instanceof Uint8Array && apk.bytes.byteLength > 0);
  await assert.rejects(() => device.downloadPackageApk("com.not.installed"), /No APK path found/);

  const resDisable = await device.disablePackage("com.facebook.system");
  assert.equal(resDisable.ok, true);

  const resUninstall = await device.uninstallPackage("com.facebook.katana");
  assert.equal(resUninstall.ok, true);

  const afterUninstall = await device.listPackages();
  assert.equal(afterUninstall.installed.has("com.facebook.katana"), false);
  assert.equal(afterUninstall.installed.has("com.facebook.system"), false);
  assert.equal(afterUninstall.allKnown.has("com.facebook.katana"), true);

  const resRestore = await device.restorePackage("com.facebook.katana");
  assert.equal(resRestore.ok, true);

  const brokenDevice = new AdbDevice({
    isDemo: true,
    async shell() {
      throw new Error("boom");
    },
  });
  const fallback = await brokenDevice.getDeviceStats();
  assert.deepEqual(fallback, {
    storageFreeGb: null,
    storageTotalGb: null,
    ramFreeGb: null,
    ramTotalGb: null,
  });
});

test("DebloatSession handles tabs, selections, filters, sorting, and metrics", async () => {
  const device = new AdbDevice(new DemoTransport());
  await device.connect();
  const packages = await device.listPackages();
  const stats = await device.getDeviceStats();

  const session = new DebloatSession();
  session.setScanResult(packages, stats);

  const m = session.getMetrics();
  assert.equal(m.detectedCount, 25);
  assert.equal(m.restorableCount, 2);
  assert.equal(m.recCount, 21);
  assert.equal(m.advCount, 4);
  assert.equal(m.expCount, 0);
  assert.equal(m.totalStorageMb, 1562);

  session.toggleSelection("com.facebook.katana", true);
  assert.equal(session.selectedIds.has("com.facebook.katana"), true);
  session.toggleSelection("com.facebook.katana", false);
  assert.equal(session.selectedIds.has("com.facebook.katana"), false);

  session.brandFilter = "Samsung";
  session.safetyFilter = "advanced";
  assert.ok(session.getVisibleItems().some((i) => i.id === "com.samsung.android.game.gos"));

  session.brandFilter = "all";
  session.safetyFilter = "all";
  assert.deepEqual(session.getAvailablePublishers(), ["Carrier", "Google", "Samsung", "Third-Party"]);
  session.setSelectionForVisible(true);
  assert.equal(session.selectedIds.size, 25);
  session.setSelectionForVisible(false);
  assert.equal(session.selectedIds.size, 0);

  session.setTab("all");
  assert.equal(session.getVisibleItems().length, 27);
  assert.ok(session.getVisibleItems().some((i) => i.id === "com.android.settings" && i.category === "Unlisted"));

  session.installedSet.delete("com.custom.unlisted");
  session.allKnownSet.add("com.custom.unlisted");
  session.setTab("restorable");
  const restorableIds = session.getRestorablePackages().map((p) => p.id);
  assert.deepEqual(restorableIds, [...restorableIds].sort());
  assert.ok(restorableIds.includes("com.custom.unlisted"));
});

test("DebloatSession preset export/import enforces size, format, and prototype safety", async () => {
  const device = new AdbDevice(new DemoTransport());
  await device.connect();
  const session = new DebloatSession();
  session.setScanResult(await device.listPackages(), await device.getDeviceStats());

  const restorablePayload = session.buildPresetPayload();
  assert.equal(restorablePayload.packages.length, 2);

  const matched = session.importPresetJson(
    '{"packages":["com.facebook.katana","bad;id","com.not.installed"],"__proto__":{"polluted":true}}'
  );
  assert.equal(matched, 1);
  assert.equal(({}).polluted, undefined);
  assert.equal(session.selectedIds.has("com.facebook.katana"), true);

  assert.throws(() => session.importPresetJson("x".repeat(MAX_PRESET_BYTES + 1)), /1 MB/);
  assert.throws(() => session.importPresetJson('{"wrong":123}'), /Invalid preset format/);
});

test("resolveActionPlan, getAvailableBrands, and getOemGuidance work consistently", () => {
  const uninstallPlan = resolveActionPlan("installed", "uninstall");
  assert.equal(uninstallPlan.buildCommand("com.a"), "adb shell pm uninstall -k --user 0 com.a");

  const disablePlan = resolveActionPlan("installed", "disable");
  assert.equal(disablePlan.buildCommand("com.a"), "adb shell pm disable-user --user 0 com.a");

  const restorePlan = resolveActionPlan("restorable", "uninstall");
  assert.equal(restorePlan.buildCommand("com.a"), "adb shell cmd package install-existing com.a");

  assert.match(getOemGuidance("Samsung", "S24"), /Bixby/);
  assert.match(getOemGuidance("Nothing", "Phone 2"), /Connected to Nothing Phone 2/);

  assert.deepEqual(formatSizeMb(1024), { value: "1024", unit: "MB" });
  assert.deepEqual(formatSizeMb(1562), { value: "1.53", unit: "GB" });
  assert.equal(formatSizeText(955), "955 MB");
  assert.equal(formatSizeText(2048), "2.00 GB");
});

test("Regression: getAvailablePublishers pins synthetic labels last and returns empty before scan", () => {
  const session = new DebloatSession();
  assert.deepEqual(session.getAvailablePublishers(), []);

  session.installedSet = new Set(["com.android.settings", "com.facebook.katana"]);
  session.allKnownSet = new Set(["com.android.settings", "com.facebook.katana", "com.custom.unlisted"]);
  session.setTab("all");
  assert.deepEqual(session.getAvailablePublishers(), ["Third-Party", "System / User"]);

  session.setTab("restorable");
  assert.deepEqual(session.getAvailablePublishers(), ["Device"]);
});

test("Security Regression: CSP, referrer policy, zero external scripts/styles, and no eval", () => {
  const rootDir = path.resolve(path.dirname(fileURLToPath(import.meta.url)), "..");
  for (const page of ["index.html", "architecture.html"]) {
    const html = fs.readFileSync(path.join(rootDir, page), "utf8");
    assert.match(html, /http-equiv="Content-Security-Policy"[^>]*script-src 'self'/, `${page} missing CSP`);
    assert.match(html, /http-equiv="Content-Security-Policy"[^>]*object-src 'none'/, `${page} missing object-src`);
    assert.match(html, /name="referrer"\s+content="no-referrer"/, `${page} missing referrer policy`);
    assert.equal(/<(script|link)[^>]+(src|href)=["']https?:\/\//i.test(html), false, `${page} has external CDN`);

    const externalLinks = html.match(/<a\b[^>]*href="https?:\/\/[^"]+"[^>]*>/gi) || [];
    for (const tag of externalLinks) {
      assert.match(tag, /rel="noopener noreferrer"/);
    }
  }

  for (const rel of [
    "src/adb/client.js",
    "src/domain/constants.js",
    "src/domain/session.js",
    "src/ui/app.js",
    "src/ui/architecture.js",
    "src/ui/dot-matrix.js",
  ]) {
    const code = fs.readFileSync(path.join(rootDir, rel), "utf8");
    assert.equal(/\beval\s*\(|new\s+Function\s*\(/.test(code), false, `${rel} must not use eval/Function`);
  }
});
