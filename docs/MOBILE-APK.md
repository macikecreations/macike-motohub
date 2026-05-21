# Macike Motohub — Android APK

The mobile app uses the **same Django API** as the website (`https://motohub.macike.space/api`). One account, one database on the server.

## What the app does

- Sign in / register (JWT, same as web)
- Dashboard (today + month stats, recent activity)
- Log **Savitok** / **Bolt** deliveries and **fuel** expenses
- Select / add bikes

## Dev on your PC

```bash
cd mobile
npm install
copy .env.example .env
npx expo start
```

Scan the QR code with **Expo Go**, or press `a` for Android emulator.

## Build an installable APK (EAS)

Requires a free [Expo](https://expo.dev) account.

```bash
cd mobile
npm install
npm install -g eas-cli
eas login
eas build:configure
eas build -p android --profile preview
```

When the build finishes, Expo gives a **download link** for the `.apk`. Install it on your phone (allow “unknown sources” if asked).

### Profiles (`eas.json`)

| Profile | Output | API URL |
|---------|--------|---------|
| `preview` | APK (internal) | `https://motohub.macike.space/api` |
| `production` | APK | same |

Change the API URL in `eas.json` → `build.*.env.EXPO_PUBLIC_API_URL` or in `mobile/.env` before building.

## Local APK without EAS (advanced)

```bash
cd mobile
npx expo prebuild --platform android
cd android
./gradlew assembleRelease
```

You must configure signing. EAS is the recommended path.

## Backend notes

- Native apps **do not need CORS** (only browsers do).
- Ensure the VPS API is up and nginx routes `motohub.macike.space` to Motohub (not sme_erp).
- Use the **same username/password** you created on the website (or `createsuperuser` on the server).

## Troubleshooting

| Issue | Fix |
|-------|-----|
| “Session expired” / 401 | Sign in again; server `.env` must allow your domain |
| Network error | Check `EXPO_PUBLIC_API_URL`; phone needs internet |
| Empty bikes | Add a bike in the app or on the website (same account) |
| Can’t install APK | Enable install from unknown sources for your browser/files app |
