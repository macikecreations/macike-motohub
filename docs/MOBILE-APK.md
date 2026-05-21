# Macike Motohub — Android APK

The mobile app uses the **same website and API** as your VPS deployment.

## How the app works (feature parity)

After native **Sign in**, each tab loads the **live website** inside the app:

| Tab | Website page |
|-----|----------------|
| Dashboard | `/` |
| Log | `/log` |
| History | `/history` |
| Bikes | `/bikes` |
| Admin (staff only) | `/admin/` |

The website hides its own top nav when opened in the app (`?app=1`), so you only see the **native bottom tabs** and a slim bike selector bar — no duplicate Dashboard/Log/History/Bikes row.

Your JWT tokens are injected into the page, so you see the **exact same UI and features** as Chrome — including maps, full Savitok/Bolt logging, bike edit, charts, and deletes.

When you **deploy updates to the VPS** (`git pull` + `install-ubuntu.sh`), the app picks them up on the next refresh **without rebuilding the APK**.

## Push updates to phones

### Website / in-app UI changes (most updates)

Deploy on the server only:

```bash
cd /var/www/macike-motohub && git pull && bash deploy/install-ubuntu.sh
```

Users: pull down to refresh in the app, or reopen a tab.

### App shell changes (login screen, tabs, WebView)

Rebuild APK on your PC:

```powershell
cd "c:\Users\macike\Desktop\macike motohub\mobile"
npm run build:apk
```

Install the new `.apk` from the Expo build link.

Optional — small native JS changes without new APK ([EAS Update](https://docs.expo.dev/eas-update/introduction/)):

```powershell
cd mobile
eas update:configure
eas update --branch production --message "Describe change"
```

## Build APK (first time)

```powershell
cd "c:\Users\macike\Desktop\macike motohub\mobile"
npm install
npm install -g eas-cli
eas login
npm run build:apk
```

`app.config.ts` must include your EAS `projectId` (from `eas build:configure`).

## Dev on PC

```powershell
cd mobile
npx expo start
```

Expo Go will not inject auth into the website the same way — use a **preview APK** or the website in Chrome for full testing.

## URLs

| Variable | Default |
|----------|---------|
| `EXPO_PUBLIC_WEB_URL` | `https://motohub.macike.space` |
| `EXPO_PUBLIC_API_URL` | `https://motohub.macike.space/api` |

Change in `mobile/eas.json` before `npm run build:apk` if needed.

## Django admin (superuser)

On the VPS, create or reset an admin account (not sme_erp):

```bash
cd /var/www/macike-motohub
export MOTOHUB_ADMIN_PASSWORD='choose-a-strong-password'
bash deploy/create-admin.sh
```

Optional: `MOTOHUB_ADMIN_USER=macike` `MOTOHUB_ADMIN_EMAIL=you@example.com`

Then open **https://motohub.macike.space/admin/** in a browser, or use the **Admin** tab in the APK (only visible when `is_staff` is true for your user).

## Requirements

- Phone has internet
- `https://motohub.macike.space` must be up (Motohub nginx + `motohub-api`, not sme_erp)
- Same username/password as the website
