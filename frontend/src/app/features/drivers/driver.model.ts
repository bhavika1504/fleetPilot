export type DriverStatus = 'available' | 'on_duty' | 'off_duty' | 'inactive';

export interface AssignedVehicleRef {
  _id: string;
  registrationNumber?: string;
  plateNumber?: string;
  make: string;
  model: string;
  status?: string;
  year?: number;
  driver?: string | null;
}

export interface Driver {
  _id: string;
  name: string;
  licenseNumber: string;
  licenseExpiry: string;
  phone?: string;
  status: DriverStatus;
  assignedVehicle?: AssignedVehicleRef | null;
  createdAt?: string;
  updatedAt?: string;
}
