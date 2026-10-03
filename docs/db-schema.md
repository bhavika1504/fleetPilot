# FleetPilot database schema

MongoDB collections are managed by Mongoose. ObjectId references connect operational records; timestamps are enabled on the implemented schemas.

## Implemented collections

- **users**: `name`, unique normalized `email`, `passwordHash` (excluded from normal reads), `phone`, role (`admin | manager | driver`), hashed refresh token, active flag, timestamps.
- **vehicles**: unique normalized `plateNumber`, make/model/year/type, status (`available | in_use | maintenance | inactive`), capacity, current odometer, optional driver reference, document references, timestamps.
- **locations**: unique latest position per vehicle, latitude/longitude, speed, heading, movement status, recorded time. Old records expire after 30 days.
- **geofences**: name, shape (`circle | rectangle`), shape coordinates, alert mode (`enter | exit | both`), active flag, creator reference, timestamps.

## Planned relationships

Drivers link to assigned vehicles. Trips link a vehicle, driver, route stops, status, and start/end times. Maintenance records link a vehicle and store service due date/odometer and service history. Fuel and expense entries link a vehicle and optionally a driver or trip. Notifications link recipients and the source record that triggered an alert. Add schemas and indexes in their owning module directories as those APIs are implemented.
