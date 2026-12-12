import { Role } from '@ecp/shared-types';
import type { StaffUser } from './session';

export type StaffNavigationItem = {
  href: '/call-centre' | '/hospital';
  label: string;
  description: string;
  roles: Role[];
};

// Keep frontend visibility aligned with the API's role guards.
export const staffNavigation: StaffNavigationItem[] = [
  {
    href: '/call-centre',
    label: 'Call centre',
    description: 'Emergency case coordination',
    roles: [Role.CALL_HANDLER, Role.CLINICAL_SUPERVISOR, Role.DUTY_COORDINATOR],
  },
  {
    href: '/hospital',
    label: 'Hospital workspace',
    description: 'Arrival and readiness workspace',
    roles: [Role.HOSPITAL_RECEPTION, Role.CLINICIAN, Role.WARD_MANAGER, Role.DUTY_COORDINATOR, Role.SYSTEM_ADMIN],
  },
];

export function canAccessStaffPortal(user: StaffUser): boolean {
  return Object.values(Role).includes(user.role) && user.role !== Role.PATIENT;
}

export function canAccessStaffPath(role: Role, pathname: string): boolean {
  if (pathname.startsWith('/call-centre')) {
    return staffNavigation[0].roles.includes(role);
  }
  if (pathname.startsWith('/hospital')) {
    return staffNavigation[1].roles.includes(role);
  }
  return true;
}

export function getStaffHomePath(role: Role): string {
  const firstItem = staffNavigation.find((item) => item.roles.includes(role));
  return firstItem?.href ?? '/workspace';
}

export function getRoleLabel(role: Role): string {
  return role
    .split('_')
    .map((word) => word.charAt(0) + word.slice(1).toLowerCase())
    .join(' ');
}
