/**
 * Curated Android Bloatware Database
 * Categorized by brand/OEM, safety tier, and estimated storage/RAM impact.
 * Safety tiers:
 *  - recommended: Safe to remove for almost all users; no core OS impact.
 *  - advanced: Safe if you don't use the specific OEM/ecosystem feature.
 *  - expert: May break dependent features; remove only if you know what you're doing.
 */
export const BLOATWARE_DB = [
  // === META / FACEBOOK / PARTNER PRELOADS ===
  {
    id: "com.facebook.katana",
    name: "Facebook (Preinstalled)",
    brand: "Third-Party",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 185,
    estRamMb: 120,
    description: "Preinstalled Facebook app. Can be reinstalled anytime from Play Store."
  },
  {
    id: "com.facebook.system",
    name: "Facebook App Installer",
    brand: "Third-Party",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 12,
    estRamMb: 28,
    description: "Background stub service that silently installs/updates Facebook apps."
  },
  {
    id: "com.facebook.appmanager",
    name: "Facebook App Manager",
    brand: "Third-Party",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 18,
    estRamMb: 35,
    description: "Background updater for Meta apps. Safe to remove."
  },
  {
    id: "com.facebook.services",
    name: "Facebook Services",
    brand: "Third-Party",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 14,
    estRamMb: 40,
    description: "Persistent background telemetry and push service for Meta apps."
  },
  {
    id: "com.instagram.android",
    name: "Instagram (Preinstalled)",
    brand: "Third-Party",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 160,
    estRamMb: 95,
    description: "Preinstalled Instagram stub/app."
  },
  {
    id: "com.amazon.mShop.android.shopping",
    name: "Amazon Shopping",
    brand: "Third-Party",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 140,
    estRamMb: 65,
    description: "Preinstalled Amazon shopping app."
  },
  {
    id: "com.amazon.appmanager",
    name: "Amazon App Manager",
    brand: "Third-Party",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 10,
    estRamMb: 22,
    description: "Background preload manager for Amazon apps."
  },
  {
    id: "com.netflix.mediaclient",
    name: "Netflix (Preinstalled)",
    brand: "Third-Party",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 95,
    estRamMb: 45,
    description: "Preinstalled Netflix client."
  },
  {
    id: "com.netflix.partner.activation",
    name: "Netflix Partner Activation",
    brand: "Third-Party",
    category: "Telemetry & Stubs",
    safety: "recommended",
    estStorageMb: 4,
    estRamMb: 15,
    description: "Partner activation stub for preinstalled Netflix."
  },
  {
    id: "com.microsoft.skydrive",
    name: "Microsoft OneDrive",
    brand: "Third-Party",
    category: "Cloud & Productivity",
    safety: "recommended",
    estStorageMb: 130,
    estRamMb: 55,
    description: "Preinstalled OneDrive cloud sync app."
  },
  {
    id: "com.microsoft.office.officehubrow",
    name: "Microsoft 365 (Office)",
    brand: "Third-Party",
    category: "Cloud & Productivity",
    safety: "recommended",
    estStorageMb: 210,
    estRamMb: 70,
    description: "Preinstalled Microsoft Office suite."
  },
  {
    id: "com.linkedin.android",
    name: "LinkedIn",
    brand: "Third-Party",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 115,
    estRamMb: 50,
    description: "Preinstalled LinkedIn app."
  },
  {
    id: "com.spotify.music",
    name: "Spotify (Preinstalled)",
    brand: "Third-Party",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 120,
    estRamMb: 60,
    description: "Preinstalled Spotify stub/app."
  },

  // === GOOGLE / AOSP BLOAT ===
  {
    id: "com.google.android.apps.tachyon",
    name: "Google Meet (Duo)",
    brand: "Google",
    category: "OEM Duplicate Apps",
    safety: "recommended",
    estStorageMb: 85,
    estRamMb: 30,
    description: "Google Meet video calling app."
  },
  {
    id: "com.google.android.videos",
    name: "Google TV (Play Movies)",
    brand: "Google",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 65,
    estRamMb: 25,
    description: "Google TV / Play Movies & TV."
  },
  {
    id: "com.google.android.apps.youtube.music",
    name: "YouTube Music",
    brand: "Google",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 90,
    estRamMb: 45,
    description: "Preinstalled YouTube Music client."
  },
  {
    id: "com.google.android.apps.magazines",
    name: "Google News",
    brand: "Google",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 55,
    estRamMb: 25,
    description: "Google News aggregator."
  },
  {
    id: "com.google.android.apps.subscriptions.red",
    name: "Google One",
    brand: "Google",
    category: "Cloud & Productivity",
    safety: "recommended",
    estStorageMb: 45,
    estRamMb: 20,
    description: "Google One storage & backup upsell app."
  },
  {
    id: "com.google.android.feedback",
    name: "Market Feedback Agent",
    brand: "Google",
    category: "Telemetry & Stubs",
    safety: "recommended",
    estStorageMb: 6,
    estRamMb: 12,
    description: "Sends crash and feedback telemetry to Google."
  },
  {
    id: "com.google.android.partnersetup",
    name: "Google Partner Setup",
    brand: "Google",
    category: "Telemetry & Stubs",
    safety: "advanced",
    estStorageMb: 8,
    estRamMb: 18,
    description: "Configures partner bookmarks and preloads."
  },
  {
    id: "com.google.android.apps.wellbeing",
    name: "Digital Wellbeing",
    brand: "Google",
    category: "Telemetry & Stubs",
    safety: "advanced",
    estStorageMb: 38,
    estRamMb: 35,
    description: "Tracks screen time and app usage stats in background."
  },
  {
    id: "com.google.ar.core",
    name: "Google Play Services for AR",
    brand: "Google",
    category: "System Services",
    safety: "advanced",
    estStorageMb: 70,
    estRamMb: 20,
    description: "ARCore runtime; remove only if you don't use AR apps."
  },

  // === SAMSUNG (ONE UI) ===
  {
    id: "com.samsung.android.bixby.agent",
    name: "Bixby Voice",
    brand: "Samsung",
    category: "AI & Assistant",
    safety: "recommended",
    estStorageMb: 95,
    estRamMb: 65,
    description: "Samsung Bixby voice assistant."
  },
  {
    id: "com.samsung.android.bixby.wakeup",
    name: "Bixby Voice Wakeup",
    brand: "Samsung",
    category: "AI & Assistant",
    safety: "recommended",
    estStorageMb: 15,
    estRamMb: 30,
    description: "Always-listening Bixby hotword service."
  },
  {
    id: "com.samsung.android.app.spage",
    name: "Samsung Free / Discover",
    brand: "Samsung",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 60,
    estRamMb: 45,
    description: "Left-most home screen news & ad feed."
  },
  {
    id: "com.samsung.android.game.gamehome",
    name: "Samsung Gaming Hub",
    brand: "Samsung",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 55,
    estRamMb: 35,
    description: "Game Launcher / Gaming Hub."
  },
  {
    id: "com.samsung.android.game.gos",
    name: "Game Optimizing Service (GOS)",
    brand: "Samsung",
    category: "System Services",
    safety: "advanced",
    estStorageMb: 18,
    estRamMb: 28,
    description: "Throttles CPU/GPU in games; many users remove for better performance."
  },
  {
    id: "com.samsung.android.ardrawing",
    name: "AR Doodle",
    brand: "Samsung",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 42,
    estRamMb: 15,
    description: "Samsung AR Doodle camera add-on."
  },
  {
    id: "com.samsung.android.aremoji",
    name: "AR Emoji",
    brand: "Samsung",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 68,
    estRamMb: 20,
    description: "Samsung AR Emoji creator."
  },
  {
    id: "com.samsung.android.app.tips",
    name: "Samsung Tips",
    brand: "Samsung",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 24,
    estRamMb: 15,
    description: "One UI tips and promotional notifications."
  },
  {
    id: "com.samsung.android.scloud",
    name: "Samsung Cloud",
    brand: "Samsung",
    category: "Cloud & Productivity",
    safety: "advanced",
    estStorageMb: 48,
    estRamMb: 32,
    description: "Samsung Cloud backup (keep if you use Samsung Notes/Gallery sync)."
  },
  {
    id: "com.samsung.android.messaging",
    name: "Samsung Messages",
    brand: "Samsung",
    category: "OEM Duplicate Apps",
    safety: "advanced",
    estStorageMb: 52,
    estRamMb: 30,
    description: "Samsung's SMS app (safe to remove if using Google Messages)."
  },

  // === XIAOMI / MIUI / HYPEROS ===
  {
    id: "com.miui.msa.global",
    name: "MIUI System Ads (msa)",
    brand: "Xiaomi",
    category: "Telemetry & Stubs",
    safety: "recommended",
    estStorageMb: 12,
    estRamMb: 45,
    description: "Core ad-serving daemon in MIUI/HyperOS. High priority to remove."
  },
  {
    id: "com.miui.analytics",
    name: "MIUI Analytics",
    brand: "Xiaomi",
    category: "Telemetry & Stubs",
    safety: "recommended",
    estStorageMb: 16,
    estRamMb: 40,
    description: "Xiaomi background usage & ad telemetry."
  },
  {
    id: "com.miui.daemon",
    name: "MIUI Daemon",
    brand: "Xiaomi",
    category: "Telemetry & Stubs",
    safety: "recommended",
    estStorageMb: 10,
    estRamMb: 35,
    description: "Background diagnostic & telemetry collector."
  },
  {
    id: "com.xiaomi.mipicks",
    name: "GetApps (Xiaomi Store)",
    brand: "Xiaomi",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 65,
    estRamMb: 50,
    description: "Xiaomi's secondary app store with frequent ad notifications."
  },
  {
    id: "com.miui.player",
    name: "Mi Music",
    brand: "Xiaomi",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 58,
    estRamMb: 35,
    description: "Ad-supported MIUI music player."
  },
  {
    id: "com.miui.videoplayer",
    name: "Mi Video",
    brand: "Xiaomi",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 72,
    estRamMb: 40,
    description: "Ad-supported MIUI video player."
  },
  {
    id: "com.mi.globalbrowser",
    name: "Mi Browser",
    brand: "Xiaomi",
    category: "OEM Duplicate Apps",
    safety: "recommended",
    estStorageMb: 88,
    estRamMb: 55,
    description: "Xiaomi's preinstalled browser."
  },
  {
    id: "com.xiaomi.joyose",
    name: "Joyose",
    brand: "Xiaomi",
    category: "System Services",
    safety: "advanced",
    estStorageMb: 14,
    estRamMb: 30,
    description: "Xiaomi cloud/game performance & analytics service."
  },

  // === MOTOROLA ===
  {
    id: "com.motorola.ccc.notification",
    name: "Moto Notifications",
    brand: "Motorola",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 18,
    estRamMb: 20,
    description: "Motorola promotional & tips notifications."
  },
  {
    id: "com.motorola.demo",
    name: "Motorola Retail Demo",
    brand: "Motorola",
    category: "Telemetry & Stubs",
    safety: "recommended",
    estStorageMb: 22,
    estRamMb: 15,
    description: "Retail store demo mode."
  },
  {
    id: "com.motorola.genie",
    name: "Moto Device Help",
    brand: "Motorola",
    category: "OEM Duplicate Apps",
    safety: "recommended",
    estStorageMb: 35,
    estRamMb: 22,
    description: "Motorola support & diagnostics app."
  },
  {
    id: "com.motorola.brapps",
    name: "Moto Apps / AppBox",
    brand: "Motorola",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 14,
    estRamMb: 25,
    description: "Carrier/OEM recommended app installer."
  },

  // === VIVO / OPPO / ONEPLUS ===
  {
    id: "com.vivo.appstore",
    name: "Vivo V-Appstore",
    brand: "Vivo",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 55,
    estRamMb: 45,
    description: "Vivo's preinstalled app store."
  },
  {
    id: "com.vivo.browser",
    name: "Vivo Browser",
    brand: "Vivo",
    category: "OEM Duplicate Apps",
    safety: "recommended",
    estStorageMb: 78,
    estRamMb: 50,
    description: "Vivo's preinstalled browser."
  },
  {
    id: "com.heytap.market",
    name: "HeyTap App Market",
    brand: "Oppo / OnePlus",
    category: "Social & Ads",
    safety: "recommended",
    estStorageMb: 52,
    estRamMb: 40,
    description: "Oppo/Realme/OnePlus secondary app store."
  },
  {
    id: "com.heytap.browser",
    name: "HeyTap Browser",
    brand: "Oppo / OnePlus",
    category: "OEM Duplicate Apps",
    safety: "recommended",
    estStorageMb: 75,
    estRamMb: 45,
    description: "ColorOS / OxygenOS preinstalled browser."
  },
  {
    id: "com.oplus.games",
    name: "OPlus Games",
    brand: "Oppo / OnePlus",
    category: "Entertainment",
    safety: "recommended",
    estStorageMb: 48,
    estRamMb: 32,
    description: "OnePlus/Oppo game hub."
  },

  // === CARRIER BLOAT ===
  {
    id: "com.ironsource.appcloud.oobe",
    name: "ironSource AppCloud",
    brand: "Carrier",
    category: "Telemetry & Stubs",
    safety: "recommended",
    estStorageMb: 18,
    estRamMb: 35,
    description: "Carrier adware that pushes sponsored app installs during setup."
  },
  {
    id: "com.dti.att",
    name: "AT&T Mobile Services",
    brand: "Carrier",
    category: "Carrier Bloat",
    safety: "recommended",
    estStorageMb: 28,
    estRamMb: 30,
    description: "AT&T app installer & telemetry."
  },
  {
    id: "com.verizon.mips.services",
    name: "Verizon App Manager",
    brand: "Carrier",
    category: "Carrier Bloat",
    safety: "recommended",
    estStorageMb: 25,
    estRamMb: 28,
    description: "Verizon background app installer."
  },
  {
    id: "com.tmobile.pr.adapt",
    name: "T-Mobile AppSelector",
    brand: "Carrier",
    category: "Carrier Bloat",
    safety: "recommended",
    estStorageMb: 20,
    estRamMb: 25,
    description: "T-Mobile sponsored app recommender."
  }
];

export const BLOATWARE_MAP = new Map(BLOATWARE_DB.map((item) => [item.id, item]));
