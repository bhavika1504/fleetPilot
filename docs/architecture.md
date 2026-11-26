# FleetPilot architecture

FleetPilot is split into an Angular single page application and an Express API. MongoDB is accessed through Mongoose. The frontend uses standalone Angular components and lazy feature routes under `frontend/src/app/features`; shared HTTP, authentication, role guards, and interceptors live under `core`.

## Runtime flow

1. Angular calls the API at `http://localhost:3000` (configurable in `frontend/src/environments/`).
2. Express applies security headers, CORS, JSON parsing, request logging, and a common `{ success, data, message }` response shape.
3. Protected requests use `Authorization: Bearer <accessToken>`. Access tokens are short lived; refresh tokens are rotated and stored as hashes in the user record.
4. Mongoose models persist accounts, vehicles, locations, and geofences. Socket.IO emits `vehicle:location` when a location is updated.
5. Route optimization uses an in-process Haversine distance matrix calculation with nearest-neighbour initialization followed by 2-opt refinement. This works without a paid routing API; the displayed travel estimate is based on a configurable average speed and cost per kilometre.

## Module ownership

The feature folder ownership is listed in the root README. Backend modules follow `model / controller / routes` where implemented. The API currently has working foundations for authentication, vehicle records, tracking/geofences, and route optimization. Other module folders are scaffolded for continued implementation.

## Local setup

- MongoDB: local instance or a MongoDB URI in `backend/.env`.
- Backend: `cd backend`, `npm install`, copy `.env.example` to `.env`, then `npm run dev`.
- Frontend: `cd frontend`, `npm install`, then `npm start`.
- The frontend expects API port 3000 and the API allows the Angular origin at port 4200 by default.

For deployment, set a strong `JWT_SECRET`, `MONGO_URI`, `CLIENT_ORIGIN`, and `PORT` in the host environment. Serve Angular over HTTPS and configure the API CORS origin to that exact frontend origin. Do not commit `.env` or production credentials.

## Production CORS

The API allows the local Angular dev origin and https://fleet-pilot-weld.vercel.app by default. On Render, set CORS_ORIGINS to a comma-separated allowlist, for example https://fleet-pilot-weld.vercel.app,https://your-preview-domain.vercel.app. CLIENT_ORIGIN is also accepted for a single additional origin. The Angular production build points to https://fleetpilot-ma5e.onrender.com; update the Vercel domain and CORS allowlist together if the frontend project uses another domain.
