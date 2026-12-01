# DebloatOS — Zero-Install WebUSB Android Debloater

**DebloatOS** is a 100% browser-based, plug-and-play Android debloater powered by **WebUSB** (`@yume-chan/adb`). Visitors do **not** need to install `adb`, Node.js, Python, or any desktop software — just enable USB Debugging on your Android phone, connect via USB, and debloat safely from Chrome, Edge, or Brave.

---

## Key Features

- **Zero-Install WebUSB ADB:** Connects directly from Chromium browsers (`https://` or `http://localhost`) with `IndexedDB` RSA key persistence and USB hot-plugging (`getDevices` / `trackDevices`).
- **Curated Bloatware Scanner:** Scans `pm list packages` and `pm list packages -u` against a categorized database covering **Samsung**, **Xiaomi (MIUI/HyperOS)**, **Google**, **Motorola**, **Vivo**, **Oppo / OnePlus**, **Carrier**, and **Third-Party** preloads.
- **Visual Recovery Dashboard:**
  - **Storage Recovery** card with a 7-bar category breakdown chart (`Social`, `OEM`, `Telemetry`, `Media`, `Cloud`, `Carrier`, `AI`).
  - **Bloatware Scan** 20-segment semicircular gauge + live device `Storage Free` and `RAM Free` telemetry (`df -k /data` & `cat /proc/meminfo`).
  - **OEM Insight** card with one-click **Select Safe** and manufacturer-specific guidance.
- **Preview & Confirm Safety Flow:** Inspect exact `pm uninstall -k --user 0` or `pm disable-user --user 0` commands before executing.
- **One-Click Rollback:** Restore previously uninstalled apps via `cmd package install-existing`.
- **JSON Preset Export / Import:** Save or share your debloated package list as a `.json` backup.
- **Built-in Demo Mode:** Test the full scan, preview, removal, and rollback workflow without plugging in a phone.

---

## Tech Stack

- **Protocol:** `@yume-chan/adb`, `@yume-chan/adb-daemon-webusb`, `@yume-chan/adb-credential-web` (loaded via `esm.sh`)
- **UI & Styling:** Tailwind CSS + light Bento dashboard design
- **Icons & Typography:** [Atlas Icons](https://github.com/Vectopus/Atlas-icons-font) (`@vectopus/atlas-icons`) + Plus Jakarta Sans / Inter

---

## Quick Start (Local or Static Hosting)

WebUSB requires a secure context (`https://` or `http://localhost`). Host the static files on **GitHub Pages**, **Cloudflare Pages**, **Netlify**, or **Gitea Pages**, or run locally:

```bash
python3 -m http.server 8766
```

Then open **http://localhost:8766** in **Google Chrome**, **Microsoft Edge**, or **Brave**.

> **Tip:** If you have desktop `adb` running in the background, run `adb kill-server` first so your browser can claim the USB interface.
