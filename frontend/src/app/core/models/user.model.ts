export interface User {
  _id: string;
  name: string;
  email: string;
  role: 'admin' | 'manager' | 'driver';
  phone?: string;
  avatar?: string;
  isActive: boolean;
  createdAt: string;
  updatedAt?: string;
}

export interface AuthResponse {
  user: User;
  accessToken: string;
  refreshToken: string;
}

export type UserRole = User['role'];
