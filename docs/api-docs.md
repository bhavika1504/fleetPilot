# FleetPilot API reference

All endpoints are prefixed with `/api`. JSON responses use `{ "success": boolean, "data": ..., "message": "..." }`. Protected routes require `Authorization: Bearer <accessToken>`. Validation errors return 4xx responses; unexpected server errors hide internal details.

## Available endpoints

| Method | Path | Auth | Purpose |
|---|---|---:|---|
| GET | `/health` | No | API health and timestamp |
| POST | `/auth/register` | No | Create an account (`name`, `email`, `password`, optional `phone`, `role`) |
| POST | `/auth/login` | No | Sign in (`email`, `password`) |
| POST | `/auth/refresh` | No | Rotate a refresh token |
| POST | `/auth/logout` | No | Revoke the supplied refresh token |
| GET | `/vehicles` | Yes | List vehicles; optional `status`, `search`, and `limit` filters |
| POST | `/vehicles` | Yes (`admin`, `manager`) | Create a vehicle |
| GET | `/vehicles/:id` | Yes | Read a vehicle and its linked driver |
| PUT/PATCH | `/vehicles/:id` | Yes (`admin`, `manager`) | Update vehicle fields |
| DELETE | `/vehicles/:id` | Yes (`admin`, `manager`) | Delete a vehicle |
| GET | `/drivers` | Yes | List drivers; optional `status`, `search`, and `limit` filters |
| POST | `/drivers` | Yes (`admin`, `manager`) | Create a driver (`name`, `licenseNumber`, `licenseExpiry`, optional `phone`, `status`) |
| GET | `/drivers/:id` | Yes | Read a driver and their assigned vehicle |
| PUT/PATCH | `/drivers/:id` | Yes (`admin`, `manager`) | Update driver fields |
| PATCH | `/drivers/:id/assign` | Yes (`admin`, `manager`) | Assign or unassign a vehicle (`vehicleId`) to a driver |
| DELETE | `/drivers/:id` | Yes (`admin`, `manager`) | Delete a driver |
| GET | `/tracking/vehicles` | Yes | Latest known positions for map markers |
| GET | `/tracking/vehicles/status` | Yes | Latest known positions and movement status |
| POST | `/tracking/location` | Yes | Update a vehicle position; emits Socket.IO `vehicle:location` |
| GET/POST | `/tracking/geofences` | Yes | List/create geofences |
| PATCH/DELETE | `/tracking/geofences/:id` | Yes | Update/delete a geofence |
| POST | `/routes/optimize` | Yes | Optimize `stops` with optional `startIndex`, `averageSpeedKmh`, and `costPerKm` |

### Route optimization example

```json
{
  "stops": [
    { "name": "Depot", "latitude": 19.076, "longitude": 72.877 },
    { "name": "Customer A", "latitude": 19.218, "longitude": 72.978 },
    { "name": "Customer B", "latitude": 18.938, "longitude": 72.835 }
  ],
  "options": { "startIndex": 0, "averageSpeedKmh": 35, "costPerKm": 12 }
}
```

The optimizer returns stop order, Haversine distance in km, an estimated duration in minutes, estimated cost, and its method. These estimates are straight-line distances, not road directions; connect a routing engine such as OSRM for road-accurate estimates.

## Additional Implemented Endpoints

### Trips (`/trips`)
| Method | Path | Auth / Role | Purpose |
|---|---|---|---|
| GET | `/trips` | Yes | List trips (`status`, `search`, `limit`) |
| POST | `/trips` | Yes | Schedule trip (requires `available` driver & vehicle) |
| GET | `/trips/:id` | Yes | Read trip details |
| PUT/PATCH | `/trips/:id` | Yes | Update trip fields |
| PATCH | `/trips/:id/status` | Yes | Transition status (`scheduled` / `in_progress` / `completed` / `cancelled`) |
| DELETE | `/trips/:id` | Yes | Delete trip |

### Maintenance (`/maintenance`)
| Method | Path | Auth / Role | Purpose |
|---|---|---|---|
| GET | `/maintenance/upcoming` | Yes | Scheduled items in next 7 days |
| GET / GET `:id` | `/maintenance`, `/maintenance/:id` | Yes | List (`status`, `search`, `limit`) or read record |
| POST / PUT / PATCH / DELETE | `/maintenance`, `/maintenance/:id` | Yes (`admin`, `manager`) | Create, update, or delete maintenance record |
| PATCH | `/maintenance/:id/status` | Yes (`admin`, `manager`) | Set `in_progress` (`vehicle -> maintenance`) or `completed` (`vehicle -> available`) |

### Fuel & Expenses (`/fuel-expense`, `/expenses`)
| Method | Path | Auth / Role | Purpose |
|---|---|---|---|
| GET / POST | `/fuel-expense` | Yes | List (`vehicle`, `from`, `to`) or create fuel log |
| GET / PUT / PATCH / DELETE | `/fuel-expense/:id` | Yes | Read, update, or delete fuel log |
| GET / POST | `/expenses` | Yes | List (`vehicle`, `category`, `from`, `to`) or create expense |
| GET / PUT / PATCH / DELETE | `/expenses/:id` | Yes | Read, update, or delete expense |

### Dashboard, Admin & Notifications
| Method | Path | Auth / Role | Purpose |
|---|---|---|---|
| GET | `/dashboard/summary` | Yes | Vehicle/driver/trip status counts + next 5 upcoming maintenance |
| GET | `/admin/overview`, `/admin/activity` | Yes (`admin`) | System counts and recent activity (`user`, `date` filters) |
| GET / POST | `/admin/users` | Yes (`admin`) | List or create users |
| PATCH / DELETE | `/admin/users/:id` | Yes (`admin`) | Update role/active or delete user (blocks self-demotion/deletion) |
| GET | `/notifications` | Yes | Sync auto-alerts (`refKey`) and list non-dismissed alerts |
| PATCH | `/notifications/read-all`, `/notifications/:id/read` | Yes | Mark all or one notification as read |
| DELETE | `/notifications/:id` | Yes | Soft-dismiss notification (`dismissed: true`) |
