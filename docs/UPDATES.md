# Pushing updates to phones (without a new APK)

Your Motohub app is mostly a **browser window** pointed at `https://motohub.macike.space`. Almost everything users see is the **website**, not code baked into the APK.

## The rule

| What you changed | What you run | New APK? |
|------------------|--------------|----------|
| Trips, log, dashboard, bikes, API, admin, styles on the **website** | Deploy VPS (below) | **No** |
| Login screen, tab bar, WebView shell (files under `mobile/`) | `npm run push:update` in `mobile/` | **No** (after one “OTA-ready” APK below) |
| New Expo package, Android permissions, app icon | `npm run build:apk` | **Yes** (rare) |

---

## 1. Normal updates (99% of the time) — VPS only

On your PC:

```bash
git push
```

On the VPS:

```bash
cd /var/www/macike-motohub
git pull
bash deploy/install-ubuntu.sh
```

On the phone: open any tab and **pull down to refresh**, or switch tabs.  
No APK. No Expo. Same install forever.

This covers: new features, bug fixes, return-to-base logic, charts, Savitok/Bolt forms, embed layout, etc.

---

## 2. Native shell updates — EAS Update (no APK)

Use when you only changed files in `mobile/` (tabs, colors, OTA hook, etc.).

**One-time:** install an APK built **after** channel support was added (`eas.json` has `"channel": "preview"`). If your current APK is older, build once:

```powershell
cd mobile
npm run build:apk
```

Then for every shell change:

```powershell
cd mobile
npm run push:update
```

Users: **close the app completely and open it again** (or wait for the next cold start). The app checks Expo’s servers on launch and reloads the new JS bundle.

Custom message:

```powershell
eas update --channel preview --message "Dark tab bar fix"
```

---

## 3. New APK (almost never)

Only when you add a **new native dependency** (camera, maps SDK, etc.) or change **Android permissions / icon / package name**.

```powershell
cd mobile
npm run build:apk
```

---

## Quick reference

```text
Website/API change  →  VPS deploy  →  pull to refresh in app
Mobile UI change    →  eas update  →  restart app
New native module   →  new APK build
```
