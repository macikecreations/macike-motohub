# Macike Motohub

Personal motorcycle and gig-rider hub: track bikes, trips, fuel, expenses, income, and service intervals in **Kenyan Shillings (KES)**. Built for riders who mix personal and business use (e.g. delivery/gig work) without treating one bike’s settings as defaults for everyone.

---

## What it does

| Area | Features |
|------|----------|
| **Bikes** | Per-bike odometer, **your own** service interval (e.g. 2200 km, not a global default), fuel tank (main + reserve), service alerts |
| **Trips** | Start/end odometer, usage (personal / business / mixed), optional **fare + platform fee**, **from/to** on a map with **auto driving distance** (OSRM) |
| **Daily km** | Total km for a day (e.g. personal errands) without logging each trip |
| **Expenses** | Categories (fuel, repair, servicing, …), KES, fuel liters, **full tank** fill from bike tank capacity |
| **Income** | Gross fare, platform fee, net (also on trips) |
| **Dashboard** | Monthly profit, distance, fuel km/L, service countdown (ok / near / due / past) |
| **History** | View and delete trips, daily km, expenses, income |

**Not included:** tax reports (income tax is handled outside this app).

**Mobile:** Expo app loads the live website — **most updates need no new APK** ([docs/UPDATES.md](docs/UPDATES.md)). **APK build:** [docs/MOBILE-APK.md](docs/MOBILE-APK.md). **Launch guide:** [docs/LAUNCH.md](docs/LAUNCH.md).

---

## Project skeleton

```
macike motohub/
├── README.md                 ← this file
├── backend/                  ← Django REST API
│   ├── manage.py
│   ├── requirements.txt
│   ├── .env.example
│   ├── db.sqlite3            ← local DB (created after migrate)
│   ├── config/               ← Django project settings
│   │   ├── settings.py
│   │   └── urls.py           → /api/...
│   └── core/                 ← main app
│       ├── models.py         ← Bike, Trip, Expense, IncomeEntry, DailyDistance
│       ├── serializers.py
│       ├── views.py          ← ViewSets + dashboard, activity, geocode, route-distance
│       ├── services.py       ← monthly dashboard math
│       ├── bike_sync.py      ← odometer, fuel level, service baseline sync
│       ├── routing.py        ← OSRM driving distance
│       ├── urls.py
│       ├── admin.py
│       ├── tests.py
│       └── migrations/
├── web/                      ← React + Vite frontend
│   ├── package.json
│   ├── vite.config.ts        ← proxies /api → Django :8000
│   ├── index.html
│   └── src/
│       ├── main.tsx
│       ├── App.tsx           ← routes
│       ├── app.css           ← global theme
│       ├── api/              ← client, types, errors
│       ├── context/          ← auth, selected bike
│       ├── components/       ← layout, map picker, service countdown
│       ├── pages/            ← login, dashboard, log, bikes, history
│       └── utils/            ← KES format, maps helpers
└── mobile/                   ← Expo app → same /api as web (APK via EAS)
    ├── package.json
    └── app/                  ← expo-router tabs (not wired to API yet)
```

---

## Requirements

### System

- **Python** 3.10+ (backend)
- **Node.js** 18+ and npm (web)
- Windows, macOS, or Linux

### Backend (`backend/requirements.txt`)

- Django 5.x
- Django REST Framework
- django-cors-headers
- djangorestframework-simplejwt
- python-dotenv

### Web (`web/package.json`)

- React 19, React Router 7
- Vite 8, TypeScript 6
- Leaflet (maps)

### External services (no API keys required for dev)

- **OpenStreetMap** tiles (map display)
- **Nominatim** (place search / reverse geocode) — via backend proxy
- **OSRM** public router (driving distance) — via backend proxy

Use responsibly: geocoding/routing are rate-limited on free tiers; the backend sends a `User-Agent` identifier.

---

## Quick start

### 1. Backend

```powershell
cd backend
python -m venv venv
.\venv\Scripts\activate          # macOS/Linux: source venv/bin/activate
pip install -r requirements.txt
copy .env.example .env           # optional; defaults work for local dev
python manage.py migrate
python manage.py runserver
```

API base: `http://127.0.0.1:8000/api/`

Optional superuser for Django admin:

```powershell
python manage.py createsuperuser
```

Admin: `http://127.0.0.1:8000/admin/`

### 2. Web

```powershell
cd web
npm install
npm run dev
```

App: `http://localhost:5173/` (Vite proxies `/api` to Django).

### 3. First use

1. Open the web app → **Register**
2. **Bikes** → add a bike (odometer, **your** service interval km, optional tank liters)
3. **Log** → trips, daily km, expenses, income
4. **Dashboard** → monthly summary for the selected bike

---

## API overview

All JSON under `/api/`. Authenticated routes need header:

`Authorization: Bearer <access_token>`

| Method | Path | Description |
|--------|------|-------------|
| POST | `/api/auth/register/` | Create user |
| POST | `/api/auth/token/` | Login → access + refresh JWT |
| POST | `/api/auth/token/refresh/` | Refresh access token |
| GET | `/api/auth/me/` | Current user |
| CRUD | `/api/bikes/` | Bikes (+ `service_status`, `last_trip_odo_end`, tank fields) |
| CRUD | `/api/trips/` | Trips (locations, fare, map distance) |
| CRUD | `/api/expenses/` | Expenses (KES, fuel liters, full tank flag) |
| CRUD | `/api/income/` | Income entries |
| CRUD | `/api/daily-km/` | Daily distance logs |
| GET | `/api/dashboard/?bike=&year=&month=` | Monthly stats |
| GET | `/api/activity/?bike=&limit=` | Recent mixed feed |
| GET | `/api/geocode/?q=` or `?lat=&lng=` | Place search / reverse |
| GET | `/api/route-distance/?from_lat=&from_lng=&to_lat=&to_lng=` | Driving km |

Trip create tips:

- Send **`map_distance_km`** and/or **from/to coordinates** to auto-fill odometer from last trip end + route length.
- Coordinates: max **6 decimal places** (enforced in API and UI).
- **`odo_start`** defaults from **last trip’s `odo_end`**, then bike `odometer_current`.

---

## Data model (core)

- **Bike** — owner, name, odometer, per-bike service interval & alert km, fuel tank (main/reserve/level), last service fields
- **Trip** — times, odo start/end, distance, usage, locations + lat/lng, optional fare/platform fee
- **Expense** — category, KES amount, fuel liters, full-tank flag, usage split
- **IncomeEntry** — gross, platform fee, net
- **DailyDistance** — one row per bike per calendar day (total km, usage)

---

## Configuration

`backend/.env.example`:

| Variable | Purpose |
|----------|---------|
| `DJANGO_SECRET_KEY` | Secret key (change in production) |
| `DJANGO_DEBUG` | `True` for local dev |
| `DJANGO_ALLOWED_HOSTS` | Comma-separated hosts |

`backend/config/settings.py` — CORS allows `http://localhost:5173` and Expo default `8081`.

---

## Scripts

| Location | Command | Purpose |
|----------|---------|---------|
| `backend` | `python manage.py runserver` | Run API |
| `backend` | `python manage.py test core` | Run tests |
| `backend` | `python manage.py migrate` | Apply DB migrations |
| `web` | `npm run dev` | Dev server |
| `web` | `npm run build` | Production build → `web/dist` |
| `mobile` | `npm start` | Expo dev · `npm run build:apk` for Android APK |

---

## Production notes (brief)

- Use PostgreSQL instead of SQLite, set `DEBUG=False`, strong `SECRET_KEY`, HTTPS
- Serve `web/dist` behind nginx (or similar) and Gunicorn/uWSGI for Django
- Do not rely on public OSRM/Nominatim at high volume; consider hosted alternatives or caching

---

## License

Private project — add a license if you open-source or share the repo.
