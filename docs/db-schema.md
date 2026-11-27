# FleetPilot database schema

MongoDB collections are managed by Mongoose. ObjectId references connect operational records; timestamps are enabled on the implemented schemas.

## Implemented collections

- **users**: `name`, unique normalized `email`, `passwordHash` (excluded from normal reads), `phone`, role (`admin | manager | driver`), hashed refresh token, active flag, timestamps.
- **vehicles**: unique normalized `plateNumber`, make/model/year/type, status (`available | in_use | maintenance | inactive`), capacity, current odometer, optional driver reference, document references, timestamps.
- **locations**: unique latest position per vehicle, latitude/longitude, speed, heading, movement status, recorded time. Old records expire after 30 days.
- **geofences**: name, shape (`circle | rectangle`), shape coordinates, alert mode (`enter | exit | both`), active flag, creator reference, timestamps.
- **drivers**: `name`, unique uppercase `licenseNumber`, `licenseExpiry`, `phone`, `status` (`available | on_duty | off_duty | inactive`), `assignedVehicle` (`Vehicle` ref), timestamps.
- **trips**: `origin`, `destination`, `driver` (`Driver` ref), `vehicle` (`Vehicle` ref), `scheduledStart`, `scheduledEnd`, `actualStart`, `actualEnd`, `distanceKm`, `status` (`scheduled | in_progress | completed | cancelled`), `notes`, timestamps.
- **maintenances**: `vehicle` (`Vehicle` ref), `type` (`oil_change | tyre | brake | inspection | repair | other`), `description`, `scheduledDate`, `completedDate`, `cost`, `status` (`scheduled | in_progress | completed`), `notes`, timestamps.
- **fuellogs**: `vehicle` (`Vehicle` ref), `date`, `liters`, `pricePerLiter`, `totalCost` (computed in pre-validate hook), `odometer`, `notes`, timestamps.
- **expenses**: `vehicle` (`Vehicle` ref), `category` (`toll | parking | repair | insurance | other`), `amount`, `date`, `notes`, timestamps.
- **notifications**: `userId` (`User` ref), `type` (`maintenance_due | trip_update | license_expiry | system`), `title`, `message`, `severity`, `route`, `refKey` (unique per `userId`), `read`, `dismissed`, `createdAt`.

## Planned relationships

Drivers link to assigned vehicles. Trips link a vehicle, driver, route stops, status, and start/end times. Maintenance records link a vehicle and store service due date/odometer and service history. Fuel and expense entries link a vehicle and optionally a driver or trip. Notifications link recipients and the source record that triggered an alert. Add schemas and indexes in their owning module directories as those APIs are implemented.
