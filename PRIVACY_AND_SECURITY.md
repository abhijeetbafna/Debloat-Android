# Privacy Policy, Security Architecture & Legal Notice

**Effective Date:** December 7, 2026  
**Application:** DebloatOS — Zero-Install WebUSB Android Debloater  
**Repository:** https://gitea.com/abhijeetbafna/debloat-os

> **Important Notice:** This document describes the data handling, security controls, and terms of use for DebloatOS. It is provided for transparency and informational purposes and does not constitute formal legal advice.

---

## 1. Zero-Backend Architecture & Data We Do (and Do Not) Collect

DebloatOS is a **100% client-side, static web application**. There is no backend server, no cloud database, and no user account system.

- **Device & Package Data (Local Memory Only):** When you connect an Android device via WebUSB (or run Demo Mode), your device serial number, manufacturer, model, Android/SDK version, free storage/RAM statistics, installed/uninstalled package lists, and ADB command outputs are processed **exclusively in your browser's local memory**. None of this data is transmitted to, logged by, or stored on any server operated by DebloatOS.
- **No Personal Information:** DebloatOS does not ask for, collect, or store your name, email address, phone number, payment details, or location data.
- **No Cookies, Analytics, or Behavioral Tracking:** DebloatOS does not set HTTP cookies, does not run analytics or telemetry scripts, and does not track or profile your usage.

---

## 2. Local Browser Storage (`IndexedDB` & JSON Presets)

- **ADB RSA Authentication Keys (`IndexedDB`):** To establish an encrypted/authenticated ADB session over WebUSB without re-approving your computer on every connection, `@yume-chan/adb-credential-web` generates an RSA keypair locally and stores it in your browser's `IndexedDB` (`ZeroInstallAndroidDebloater`). You may revoke or delete this key at any time by clearing site data in your browser settings and/or revoking USB debugging authorizations in Android Developer Options.
- **JSON Preset Export & Import:** Exporting a preset creates a local `.json` file directly in your browser. Importing a preset reads a `.json` file locally via the browser File API; no file contents are uploaded to any server.

---

## 3. Third-Party Content Delivery Networks (CDNs)

While DebloatOS itself operates no backend, loading the static web page in your browser fetches open-source libraries, stylesheets, icons, and fonts from the following third-party CDNs:

| Provider | Purpose | Data Exposed to Provider |
|---|---|---|
| `esm.sh` | Loads `@yume-chan/adb`, `@yume-chan/adb-daemon-webusb`, and `@yume-chan/adb-credential-web` | Standard HTTP request metadata (IP address, User-Agent, referrer) |
| `cdn.tailwindcss.com` | Loads Tailwind CSS runtime | Standard HTTP request metadata |
| `unpkg.com` | Loads `@vectopus/atlas-icons` icon font | Standard HTTP request metadata |
| `fonts.googleapis.com` / `fonts.gstatic.com` | Loads Inter & Plus Jakarta Sans fonts | Standard HTTP request metadata |

Each third-party provider processes standard HTTP access logs under its own privacy policy. If you self-host all assets offline/locally, zero external network requests are made.

---

## 4. Security Controls & Safeguards

- **Secure Context Enforcement:** WebUSB is restricted by browser security policy to HTTPS (`https://`) or `http://localhost`.
- **Dual Explicit Consent:** Physical USB access requires (1) selecting the specific USB device in your browser's native WebUSB permission prompt, and (2) tapping **Allow USB debugging** on your Android device's screen.
- **Command Injection & XSS Prevention:**
  - All Android package identifiers are validated against `^[a-zA-Z0-9._-]+$` before constructing `adb shell` commands (`pm uninstall -k --user 0`, `pm disable-user --user 0`, `cmd package install-existing`) or importing JSON presets.
  - Dynamic package metadata rendered in the UI is HTML-escaped.
- **Non-Destructive User 0 Operations & Rollback:** DebloatOS does not require root access, does not unlock your bootloader, and does not modify the read-only `/system` partition. Package removals use `pm uninstall -k --user 0` or `pm disable-user --user 0`, which can be reversed via the **Rollback** tab (`cmd package install-existing`).

---

## 5. Your Privacy Rights (GDPR, CCPA/CPRA & Global Frameworks)

Because DebloatOS does not collect, store, sell, or share personal data on any server:
- **Access, Portability & Deletion:** All local state lives solely in your browser session (`IndexedDB` and in-memory). Clearing your browser's site data for this origin permanently deletes any stored ADB RSA keys.
- **No Sale or Sharing of Personal Data:** DebloatOS never sells or shares personal information with third parties.

---

## 6. Children's Privacy

DebloatOS is a technical utility not directed at children under the age of 13 (or 16 in the EEA). We do not knowingly collect personal information from children.

---

## 7. Disclaimer of Warranties, Device Risk & Limitation of Liability

- **Use at Your Own Risk:** Modifying, disabling, or uninstalling preinstalled system or OEM packages—particularly those marked **Advanced** or **Expert**—may cause dependent applications, OEM services, or system features to malfunction, and in rare cases may cause OS instability requiring a factory reset.
- **No Warranty:** DebloatOS is provided **"AS IS"** and **"AS AVAILABLE"**, without warranties of any kind, express or implied, including but not limited to merchantability, fitness for a particular purpose, or non-infringement.
- **User Responsibility:** You are solely responsible for reviewing the exact `adb shell` commands shown in the **Preview & Confirm** modal prior to execution, maintaining backups of important device data, and ensuring compliance with applicable laws and manufacturer/carrier terms.
- **Limitation of Liability:** To the maximum extent permitted by applicable law, the authors and contributors of DebloatOS shall not be liable for any direct, indirect, incidental, special, consequential, or punitive damages, or any loss of data, functionality, or device warranty resulting from your use of or inability to use DebloatOS.

---

## 8. Contact & Security Reporting

Questions, privacy inquiries, or security vulnerability reports may be submitted via the project repository at https://gitea.com/abhijeetbafna/debloat-os.
