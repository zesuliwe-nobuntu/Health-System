import { Role } from '@ecp/shared-types';
import type { AuthSession } from '../session';

// These accounts are for local UI learning only; they are not real staff accounts.
export const developmentDemoAccounts = [
  { email: 'handler.demo@ecp.test', password: 'Demo123!', role: Role.CALL_HANDLER, fullName: 'Demo Call Handler' },
  { email: 'hospital.demo@ecp.test', password: 'Demo123!', role: Role.HOSPITAL_RECEPTION, fullName: 'Demo Hospital Reception' },
  { email: 'clinician.demo@ecp.test', password: 'Demo123!', role: Role.CLINICIAN, fullName: 'Demo Hospital Clinician' },
] as const;

// The browser session checks the token expiry, so this mock token only carries an expiry claim.
// It is not signed and must never be used as proof of identity by a real API.
export function getDevelopmentDemoSession(email: string, password: string): AuthSession | null {
  if (process.env.NODE_ENV !== 'development') return null;

  const account = developmentDemoAccounts.find(
    (demoAccount) => demoAccount.email === email.trim().toLowerCase() && demoAccount.password === password,
  );
  if (!account) return null;

  const expiresAt = Math.floor(Date.now() / 1000) + 60 * 60 * 8;
  const claims = btoa(JSON.stringify({ exp: expiresAt })).replace(/=/g, '').replace(/\+/g, '-').replace(/\//g, '_');

  return {
    accessToken: `demo.${claims}.local-only`,
    refreshToken: 'local-demo-refresh-token',
    user: {
      id: `mock-${account.role.toLowerCase()}`,
      email: account.email,
      fullName: account.fullName,
      role: account.role,
    },
  };
}
