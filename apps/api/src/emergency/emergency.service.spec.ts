import { CASE_TRANSITIONS, CaseStatus } from '@ecp/shared-types';
describe('Case state machine', () => {
  it('rejects invalid forward jump', () => {
    expect(CASE_TRANSITIONS[CaseStatus.RECEIVED]).not.toContain(CaseStatus.TRANSPORTING);
  });
  it('allows the required demo path', () => {
    const path = [CaseStatus.RECEIVED, CaseStatus.CALLBACK_CONFIRMED, CaseStatus.TRIAGED, CaseStatus.ASSIGNED, CaseStatus.ACCEPTED, CaseStatus.DEPARTED, CaseStatus.AT_SCENE, CaseStatus.TRANSPORTING, CaseStatus.AT_HOSPITAL, CaseStatus.HANDOVER_ACCEPTED, CaseStatus.CLOSED];
    for (let i = 0; i < path.length - 1; i++) expect(CASE_TRANSITIONS[path[i]]).toContain(path[i + 1]);
  });
});
