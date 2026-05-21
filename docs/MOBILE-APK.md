# Macike Motohub — Android APK

## You do NOT need a new APK for most updates

The app loads the **live website** from your server. When you fix logging, dashboard, trips, or anything on the web/API:

1. `git push`
2. On VPS: `git pull && bash deploy/install-ubuntu.sh`
3. On phone: **pull down to refresh** in any tab

That is the normal workflow. See **[UPDATES.md](./UPDATES.md)** for the full table.

---

## How the app works

After native **Sign in**, each tab opens the website:

| Tab | Page |
|-----|------|
| Dashboard | `/` |
| Log | `/log` |
| History | `/history` |
| Bikes | `/bikes` |
| Admin (staff) | `/admin/` |

Embed mode (`?app=1`) hides duplicate website navigation; only the bottom tabs navigate.

---

## Build APK (first time, or rare native changes)

```powershell
cd "c:\Users\macike\Desktop\macike motohub\mobile"
npm install
npm install -g eas-cli
eas login
npm run build:apk
```

Install the `.apk` from the Expo build link.

**After the first OTA-ready build**, shell tweaks use `npm run push:update` instead of rebuilding — see [UPDATES.md](./UPDATES.md).

---

## Push a native shell update (no new APK)

```powershell
cd mobile
npm run push:update
```

Close and reopen the app on the phone.

---

## Django admin

```bash
cd /var/www/macike-motohub
export MOTOHUB_ADMIN_PASSWORD='your-password'
bash deploy/create-admin.sh
```

Admin tab appears only for `is_staff` users.

---

## URLs

| Variable | Default |
|----------|---------|
| `EXPO_PUBLIC_WEB_URL` | `https://motohub.macike.space` |
| `EXPO_PUBLIC_API_URL` | `https://motohub.macike.space/api` |
