import { ROLES } from '../constants/roles';
export const homePathOf = (role) => {
  if (role === ROLES.CUSTOMER) return '/';
  if (role === ROLES.HOUSEKEEPING) return '/admin/rooms';
  return '/admin/dashboard';
};
export const changePasswordPathOf = () => '/change-password';
export const safeRedirectPath = (role, from) => {
  if (typeof from !== 'string' || !from.startsWith('/')) return homePathOf(role);
  const path = from.split(/[?#]/, 1)[0];
  const sharedPaths = ['/booking', '/booking-lookup'];
  const isRoomTypePath = path.startsWith('/room-types/');
  const isCustomerPath = role === ROLES.CUSTOMER
    && (path === '/' || path === '/my-bookings' || path === '/change-password');
  const isStaffPath = role !== ROLES.CUSTOMER
    && (path.startsWith('/admin/') || path === '/403');
  return path !== '/login' && (sharedPaths.includes(path) || isRoomTypePath || isCustomerPath || isStaffPath)
    ? from
    : homePathOf(role);
};
