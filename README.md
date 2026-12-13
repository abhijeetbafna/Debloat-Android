# Debloat Android

Debloat Android is a browser-based Android debloater that runs over WebUSB. It lets you inspect, uninstall, disable, or restore preinstalled apps on an Android phone from Chrome, Edge, or Brave without installing desktop ADB (`platform-tools`), Node.js, or Python on the host machine.

All code, styles, icons, and WebUSB ADB libraries are served from this repository. Nothing is sent to a backend server, and no external CDN scripts are loaded at runtime.

## Requirements

- **Browser:** Google Chrome, Microsoft Edge, or Brave (WebUSB is not supported in Firefox or Safari).
- **Origin:** Must be served over `https://` or `http://localhost` (WebUSB requires a secure context).
- **Phone:** Android device with **USB Debugging** enabled in Developer Options and a data-capable USB cable.
- **No competing ADB server:** If you have desktop `adb` running, run `adb kill-server` first so the browser can claim the USB interface.

## How to Run Locally

Serve the repository folder with any static HTTP server:

```bash
python -m http.server 6919
```

Then open `http://localhost:6919` in Chrome, Edge, or Brave.

If you do not have a phone plugged in, click **Try Demo** in the top bar to load a simulated Samsung Galaxy S24 and test scanning, filtering, command preview, removal, and rollback.

## How It Works

1. **Connect:** Click **Connect USB**, pick your phone in the browser's USB prompt, and tap **Allow** on the phone's RSA debugging prompt. Your browser stores the generated RSA keypair in local `IndexedDB` (`ZeroInstallAndroidDebloater`) so you do not have to re-approve on every reconnect.
2. **Scan:** Debloat Android runs `pm list packages` and `pm list packages -u` over WebUSB, along with `df -k /data` and `cat /proc/meminfo` for free storage and RAM.
3. **Filter, Inspect, and Select:** Browse detected bloatware in **Dashboard**, previously removed apps in **Rollback**, or every package on the device in **All Apps**. Click **Device Info** in the top bar to inspect model, codename, Android/SDK version, security patch, build ID, CPU ABI, kernel, battery, storage, and RAM, or **Architecture** to inspect the client-side layers and security boundaries. You can filter by publisher (populated dynamically from the active tab), safety tier, or search text, or click **Select Safe** to select all visible `Recommended` packages.
4. **Download APKs:** Select one or more installed packages and click **Download APK** to pull the package's `base.apk` over WebUSB ADB (`pm path` + ADB sync) directly to your computer.
5. **Preview and Run:** Click **Preview** to review the exact `adb shell` commands before anything runs on the phone:
   - **Uninstall for User 0:** `pm uninstall -k --user 0 <package>`
   - **Disable Only:** `pm disable-user --user 0 <package>`
5. **Rollback:** Switch to the **Rollback** tab, select any uninstalled package, and click **Restore** (`cmd package install-existing <package>`).
6. **Presets and Key Cleanup:** Export or import package selections as `.json` files. To delete your stored ADB RSA keys from the browser, open **Privacy & Security Notice** in the footer and click **Clear Local ADB Keys**.

## Safety Tiers and Limitations

- **Recommended:** Third-party preloads, adware stubs, and optional companion apps that can be removed without affecting core OS behavior.
- **Advanced:** OEM features (such as Bixby, Game Optimizing Service, or Samsung Cloud) that are safe to remove only if you do not use them.
- **Expert:** Packages that other apps or system flows may depend on. Review carefully before removing.

Debloat Android never requires root and never modifies the read-only `/system` partition. Removing a package for user 0 hides it from your user profile and stops it from running, and a factory reset restores all system apps.

## Security Model

- **Self-hosted assets:** `@yume-chan/adb`, `@yume-chan/adb-daemon-webusb`, `@yume-chan/adb-credential-web`, compiled Tailwind CSS, and Atlas Icons are bundled locally in `vendor/`.
- **Strict Content Security Policy:** `index.html` enforces `default-src 'self'`, `script-src 'self'`, `style-src 'self' 'unsafe-inline'`, `img-src 'self' data:`, `font-src 'self'`, `connect-src 'self'`, `object-src 'none'`, and `base-uri 'self'`, alongside `<meta name="referrer" content="no-referrer">`.
- **Input validation:** Every package ID is checked against `^[a-zA-Z0-9._-]+$` before constructing shell commands or importing JSON presets. Preset imports also enforce a 1 MB size limit and strip `__proto__`, `constructor`, and `prototype` keys.
- **XSS protection:** Package names, IDs, descriptions, and command previews are escaped before rendering.

- **Unit, Regression & Security Tests:** `tests/core.test.mjs` includes 8 automated tests covering package ID injection guards, ADB stdout parsers, `DebloatSession` state and publisher filtering, `ActionPlan` command parity, preset import/export security limits, and static CSP/referrer/dependency checks.

## Project Structure

```text
.
├── index.html                   # Main debloater app shell, CSP, modals, and layout
├── architecture.html            # Standalone PM case study, live flow simulator, and architecture page
├── README.md                    # Documentation
├── SECURITY.md                  # Security reporting policy
├── robots.txt
├── docs/
│   ├── PRIVACY_AND_SECURITY.md  # Local-first privacy and security details
│   └── THIRD_PARTY_NOTICES.md   # MIT licenses for bundled packages
├── src/
│   ├── adb/
│   │   └── client.js            # AdbDevice, WebUsbTransport, DemoTransport, and stdout parsers
│   ├── domain/
│   │   ├── bloatware-db.js      # Curated package catalog and safety tiers
│   │   ├── constants.js         # Package ID regex, ADB command templates, and limits
│   │   └── session.js           # DebloatSession state, filters, metrics, presets, ActionPlan
│   ├── styles/
│   │   └── main.css             # Custom component styles
│   └── ui/
│       ├── app.js               # DOM bindings, rendering, and event handlers
│       ├── architecture.js      # Interactive architecture flow simulator and page script
│       └── dot-matrix.js        # Interactive dot-matrix grid with pointer ripple background
├── tests/
│   └── core.test.mjs            # Unit tests (Node built-in test runner)
└── vendor/
    ├── adb.bundle.js            # Bundled @yume-chan/adb* WebUSB runtime
    ├── anime.bundle.js          # Bundled animejs animation helper
    ├── zdog.bundle.js           # Bundled Zdog 3D isometric vector engine
    ├── tailwind.css             # Compiled static Tailwind CSS
    └── atlas-icons/             # Local icon font and CSS
```

## Running Tests

Requires Node.js 20+:

```bash
node --test tests/core.test.mjs
```
