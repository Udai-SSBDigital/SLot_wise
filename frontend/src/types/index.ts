export type Role = "PROVIDER" | "CUSTOMER";
export interface User {
  id: string;
  name: string;
  email: string;
  role: Role;
}
export interface Session {
  user: User;
  token: string;
}
export interface Provider {
  id: string;
  name: string;
}
export interface Slot {
  id: string;
  providerId: string;
  startsAt: string;
  endsAt: string;
  status: "OPEN" | "WITHDRAWN";
  createdAt: string;
}
export interface AvailableSlot extends Slot {
  provider: Provider;
}
export interface OwnedSlot extends Slot {
  bookings: { id: string; customer: Provider }[];
}
export interface Booking {
  id: string;
  slotId: string;
  customerId: string;
  status: "CONFIRMED" | "CANCELLED";
  createdAt: string;
  cancelledAt: string | null;
  slot: AvailableSlot;
}
export interface Page<T> {
  items: T[];
  hasMore: boolean;
}
