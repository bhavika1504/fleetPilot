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
| POST | `/vehicles` | Yes | Create a vehicle |
| GET | `/vehicles/:id` | Yes | Read a vehicle and its linked driver/documents |
| PUT/PATCH | `/vehicles/:id` | Yes | Update vehicle fields |
| DELETE | `/vehicles/:id` | Yes | Delete a vehicle |
| GET | `/drivers` | Yes | List drivers; optional `status`, `search`, and `limit` filters |
| POST | `/drivers` | Yes | Create a driver (`name`, `licenseNumber`, `licenseExpiry`, optional `phone`, `status`) |
| GET | `/drivers/:id` | Yes | Read a driver and their assigned vehicle |
| PUT/PATCH | `/drivers/:id` | Yes | Update driver fields |
| PATCH | `/drivers/:id/assign` | Yes | Assign or unassign a vehicle (`vehicleId`) to a driver |
| DELETE | `/drivers/:id` | Yes | Delete a driver |
| GET | `/tracking/vehicles` | No | Latest known positions for map markers |
| GET | `/tracking/vehicles/status` | No | Latest known positions and movement status |
| POST | `/tracking/location` | Yes | Update a vehicle position; emits Socket.IO `vehicle:location` |
| GET/POST | `/tracking/geofences` | Yes | List/create geofences |
| PATCH/DELETE | `/tracking/geofences/:id` | Yes | Update/delete a geofence |
| POST | `/routes/optimize` | No | Optimize `stops` with optional `startIndex`, `averageSpeedKmh`, and `costPerKm` |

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

## Planned module endpoints

Trips, maintenance, fuel/expense, analytics export, and notification APIs remain in their respective module folders and need controller/model implementation before they are available. Keep future additions under the module-specific prefix and retain the common response envelope.
