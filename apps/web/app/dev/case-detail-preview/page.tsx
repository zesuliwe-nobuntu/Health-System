import { notFound } from 'next/navigation';
import { CaseDetailView } from '../../../components/cases/CaseDetailView';
import { mockCaseDetail } from '../../../lib/mocks/case-detail';

export const metadata = { title: 'Case detail preview | Emergency Care Platform' };

export default function CaseDetailPreviewPage() {
  // Keep the mock-data preview out of production builds.
  if (process.env.NODE_ENV === 'production') notFound();
  return <CaseDetailView caseDetail={mockCaseDetail} />;
}
