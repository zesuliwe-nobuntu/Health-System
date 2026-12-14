import type { ReactNode } from 'react';
import { StaffShell } from '../../components/layouts/StaffShell';

export default function HospitalLayout({ children }: { children: ReactNode }) {
  return <StaffShell>{children}</StaffShell>;
}
