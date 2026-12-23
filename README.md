# RescueBeacon Console

The web console for [RescueBeacon](https://github.com/Visnusah/Rescuebeacon), a trekking safety app for Nepal. Hikers scan a QR sign at each checkpoint. This console shows ward offices and rescue coordinators which group is overdue and where it was last seen.

## What it does

- **Groups:** every group on the trail, most urgent first, refreshed every 30 seconds. Each shows when it should arrive, why it has its status, what to do next, where to search first, its check-ins, contacts and an action log.
- **Forecasts:** whether the forecast service is running, how its arrival times compare with real arrivals on your trails, how each alert ended, and the test results with their limits.
- **Routes:** create, edit, reorder and publish routes and their checkpoints, or import them from a CSV file. Each leg shows its walking time, and legs too long for one day are marked.
- **QR signs:** generate a sign for each checkpoint and base station, then print it or download it as SVG or PNG.
- **Staff:** invite people by email, assign roles and checkpoints, suspend access.
- **Audit log:** who changed what, and when.

## Roles

| | Ward officer | Coordinator | Admin |
|---|:---:|:---:|:---:|
| See groups | Own checkpoint | All | All |
| Log sightings, calls and notes | ✓ | ✓ | ✓ |
| Mark safe, start a search, close a record | | ✓ | ✓ |
| See contacts and medical notes | When a group is orange or red | ✓ | ✓ |
| View routes, print QR signs | ✓ | ✓ | ✓ |
| See forecasts and their accuracy | | ✓ | ✓ |
| Manage routes, stations and staff, read the audit log | | | ✓ |

The console hides what a role can't use, but the API is what enforces it, on every request.

## Status colours

| Colour | Meaning |
|---|---|
| Green | On schedule, or no later than nine groups in ten would be |
| Yellow | Later than that. The check-in may still be on its way |
| Orange | Late enough that a coordinator should check on the group |
| Red | The group raised an SOS |

The times come from a forecast for each leg, based on distance, climb, altitude, group size and the group's own pace. A slower plan is believed. When the forecast service is down, a simpler built-in formula takes over and the console says so. Nobody is sent out automatically: a person decides.

## Getting started

You need [Bun](https://bun.sh) 1.1 or newer, a Firebase project with email sign-in enabled, and the RescueBeacon API running on port 4000. The API is not part of this repository.

```bash
git clone https://github.com/Visnusah/rescuebeacon-web.git
cd rescuebeacon-web
bun install
cp .env.example .env.local
```

Fill in the Firebase values in `.env.local`, then start the console:

```bash
bun run dev
```

Open http://localhost:5173. The first admin is the address set as `ADMIN_EMAILS` on the API. Everyone else needs an invitation.

### Settings

| Variable | Needed | Purpose |
|---|---|---|
| `EXPO_PUBLIC_FIREBASE_API_KEY` | Yes | Firebase web config |
| `EXPO_PUBLIC_FIREBASE_AUTH_DOMAIN` | Yes | Firebase web config |
| `EXPO_PUBLIC_FIREBASE_PROJECT_ID` | Yes | Firebase web config |
| `EXPO_PUBLIC_FIREBASE_APP_ID` | Yes | Firebase web config |
| `VITE_API_URL` | When deployed | Address of the API |

The prefix is shared with the mobile app. If this folder sits next to it as `apps/web`, the console reads `apps/mobile/.env.local` and you can skip this step.

### Commands

| Command | Purpose |
|---|---|
| `bun run dev` | Development server on port 5173 |
| `bun run demo` | Demo sign-in on port 5174; needs the API's demo server on port 4100 |
| `bun run test` | Unit tests |
| `bun run typecheck` | TypeScript check |
| `bun run build` | Type check and production build into `dist/` |

## Importing routes

Go to **Routes → Import CSV**. Use one row per checkpoint, in walking order; the first row of a route is its trailhead. [`public/nepal-treks.csv`](public/nepal-treks.csv) has 32 Nepal treks to start from.

| Columns | |
|---|---|
| Required | `route`, `region`, `difficulty`, `distance_km`, `checkpoint`, `latitude`, `longitude`, `elevation_m` |
| Optional | `overnight`, `internet`, `station_code`, `route_id`, `checkpoint_id` |

`difficulty` is `easy`, `moderate`, `challenging` or `alpine`. `internet` is `yes` or `no`, and empty when nobody knows; it decides how soon silence is worrying. Keep the ID columns when you re-import, because printed QR signs depend on them.

> Positions come from map data and have not been checked on the ground. Verify them before relying on a route.

## Project structure

```
src/
├── components/   Shell, trail map, trail line, forms, dialogs
├── lib/          API client, sign-in, QR signs, forecast wording, formatting, types
├── pages/        One file per page
└── App.tsx       Routes and role guards
public/           Icon and the Nepal trek list
```

Built with React, TypeScript, Vite, Tailwind CSS, TanStack Query, Leaflet and Firebase Authentication.

## Deploying

1. Set `VITE_API_URL` and the Firebase values, then run `bun run build`.
2. Host `dist/` on any static host, and serve `index.html` for unknown paths.
3. Add the console's address to `WEB_ORIGINS` on the API.
4. Add its domain in Firebase → Authentication → Settings → Authorized domains.

## Security

- No secrets belong in this repository or in `VITE_` / `EXPO_PUBLIC_` variables, which are visible in the browser. Database and storage keys stay on the API.
- The Firebase web config identifies the project and is public by design. Access is decided by the API from a verified sign-in token.
- `.env.local` is ignored by git.

## Limits

- RescueBeacon does not replace emergency services.
- Forecasts were tested on recorded hikes, mostly in the Alps. Alerts and search areas were tested only on simulated treks, never on real incidents.
- The search area is an estimate along straight lines between checkpoints.
- Nobody is emailed when a group turns orange or red, so someone has to have the console open.

## Licence

Proprietary. All rights reserved. Trek positions © [OpenStreetMap contributors](https://www.openstreetmap.org/copyright), under the ODbL.
