import type { ReactNode } from 'react';
import { StaffShell } from '../../components/layouts/StaffShell';

export default function WorkspaceLayout({ children }: { children: ReactNode }) {
  return <StaffShell>{children}</StaffShell>;
}
