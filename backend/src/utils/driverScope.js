const Driver = require('../modules/drivers/driver.model');
const Vehicle = require('../modules/vehicles/vehicle.model');

async function getDriverScope(reqUser) {
  if (!reqUser || reqUser.role !== 'driver') {
    return { isDriver: false, driver: null, driverId: null, vehicleIds: [] };
  }

  const orClauses = [{ user: reqUser.sub }];
  if (reqUser.email) {
    orClauses.push({ email: String(reqUser.email).toLowerCase() });
  }

  const driver = await Driver.findOne({ $or: orClauses }).lean();
  if (!driver) {
    return { isDriver: true, driver: null, driverId: null, vehicleIds: [] };
  }

  const assignedVehicles = await Vehicle.find({ driver: driver._id }).select('_id').lean();
  const idSet = new Set(assignedVehicles.map(v => String(v._id)));
  if (driver.assignedVehicle) {
    idSet.add(String(driver.assignedVehicle));
  }

  return {
    isDriver: true,
    driver,
    driverId: driver._id,
    vehicleIds: Array.from(idSet)
  };
}

module.exports = { getDriverScope };
