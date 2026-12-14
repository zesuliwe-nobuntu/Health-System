import { BadRequestException, NotFoundException } from '@nestjs/common';
import { CareTasksService } from './care-tasks.service';

describe('CareTasksService (BE-HOSP-05)', () => {
  let service: CareTasksService;
  let prisma: any;
  let audit: any;
  let escalation: any;

  const actor = { id: 'user-1', role: 'CLINICIAN' };

  const baseTask = {
    id: 'ct1',
    wardId: 'w1',
    caseId: 'c1',
    taskType: 'ASSESSMENT',
    description: 'Neuro assessment',
    assigneeId: 'user-2',
    authorId: 'user-1',
    dueAt: new Date(Date.now() + 60_000), // 1 min in the future
    status: 'DUE',
    outcome: null,
    deferralReason: null,
    completedAt: null,
    deferredAt: null,
    flaggedForReview: false,
    flagNote: null,
  };

  beforeEach(() => {
    prisma = {
      ward:          { findUnique: jest.fn() },
      emergencyCase: { findUnique: jest.fn() },
      user:          { findUnique: jest.fn(), findFirst: jest.fn() },
      careTask: {
        findUnique:  jest.fn(),
        findMany:    jest.fn(),
        create:      jest.fn(),
        update:      jest.fn(),
        updateMany:  jest.fn(),
      },
    };
    audit     = { record: jest.fn().mockResolvedValue(undefined) };
    escalation = { createAlert: jest.fn().mockResolvedValue('job-1') };
    service   = new CareTasksService(prisma, audit, escalation);
  });

  // ── Create ──────────────────────────────────────────────────────────────────

  it('creates a task and records audit', async () => {
    prisma.ward.findUnique.mockResolvedValue({ id: 'w1' });
    prisma.emergencyCase.findUnique.mockResolvedValue({ id: 'c1' });
    prisma.user.findUnique.mockResolvedValue({ id: 'user-2' });
    prisma.careTask.create.mockResolvedValue(baseTask);

    const res = await service.createTask(
      { wardId: 'w1', caseId: 'c1', taskType: 'ASSESSMENT', description: 'Neuro assessment', assigneeId: 'user-2', dueAt: new Date(Date.now() + 60_000).toISOString() },
      actor,
    );

    expect(res.id).toBe('ct1');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'CARE_TASK_CREATED' }));
  });

  it('throws NotFoundException when ward does not exist', async () => {
    prisma.ward.findUnique.mockResolvedValue(null);
    await expect(
      service.createTask({ wardId: 'bad', taskType: 'REVIEW', description: 'x', assigneeId: 'u1', dueAt: new Date().toISOString() }, actor),
    ).rejects.toThrow(NotFoundException);
  });

  it('throws NotFoundException when assignee does not exist', async () => {
    prisma.ward.findUnique.mockResolvedValue({ id: 'w1' });
    prisma.user.findUnique.mockResolvedValue(null);
    await expect(
      service.createTask({ wardId: 'w1', taskType: 'REVIEW', description: 'x', assigneeId: 'bad', dueAt: new Date().toISOString() }, actor),
    ).rejects.toThrow(NotFoundException);
  });

  // ── Complete ────────────────────────────────────────────────────────────────

  it('completes a task with an outcome and records audit', async () => {
    prisma.careTask.findUnique.mockResolvedValue(baseTask);
    prisma.careTask.update.mockResolvedValue({ ...baseTask, status: 'COMPLETED', outcome: 'GCS 15, normal.' });

    const res = await service.completeTask('ct1', { outcome: 'GCS 15, normal.' }, actor);

    expect(res.status).toBe('COMPLETED');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'CARE_TASK_COMPLETED' }));
  });

  it('rejects completing an already-completed task', async () => {
    prisma.careTask.findUnique.mockResolvedValue({ ...baseTask, status: 'COMPLETED' });
    await expect(service.completeTask('ct1', { outcome: 'done' }, actor)).rejects.toThrow(BadRequestException);
  });

  // ── Defer ───────────────────────────────────────────────────────────────────

  it('defers a task with a reason and records audit', async () => {
    prisma.careTask.findUnique.mockResolvedValue(baseTask);
    prisma.careTask.update.mockResolvedValue({ ...baseTask, status: 'DEFERRED', deferralReason: 'CT scan' });

    const res = await service.deferTask('ct1', { deferralReason: 'Patient in CT' }, actor);

    expect(res.status).toBe('DEFERRED');
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'CARE_TASK_DEFERRED' }));
  });

  it('rejects deferring a completed task', async () => {
    prisma.careTask.findUnique.mockResolvedValue({ ...baseTask, status: 'COMPLETED' });
    await expect(service.deferTask('ct1', { deferralReason: 'x' }, actor)).rejects.toThrow(BadRequestException);
  });

  // ── Flag for review ─────────────────────────────────────────────────────────

  it('flags a task for review — missing records flagged, not treated as proof of no care', async () => {
    prisma.careTask.findUnique.mockResolvedValue(baseTask);
    prisma.careTask.update.mockResolvedValue({ ...baseTask, flaggedForReview: true, flagNote: 'Verbal confirmation only' });

    const res = await service.flagForReview('ct1', { flagNote: 'Verbal confirmation only' }, actor);

    expect(res.flaggedForReview).toBe(true);
    expect(audit.record).toHaveBeenCalledWith(expect.objectContaining({ action: 'CARE_TASK_FLAGGED' }));
  });

  // ── Update ──────────────────────────────────────────────────────────────────

  it('updates the assignee on a task', async () => {
    prisma.careTask.findUnique.mockResolvedValue(baseTask);
    prisma.user.findUnique.mockResolvedValue({ id: 'user-3' });
    prisma.careTask.update.mockResolvedValue({ ...baseTask, assigneeId: 'user-3' });

    const res = await service.updateTask('ct1', { assigneeId: 'user-3' }, actor);
    expect(res.assigneeId).toBe('user-3');
  });

  it('rejects editing a completed task', async () => {
    prisma.careTask.findUnique.mockResolvedValue({ ...baseTask, status: 'COMPLETED' });
    await expect(service.updateTask('ct1', { description: 'new' }, actor)).rejects.toThrow(BadRequestException);
  });

  // ── Overdue detection ───────────────────────────────────────────────────────

  it('marks DUE tasks past their due time as OVERDUE and escalates', async () => {
    prisma.careTask.updateMany.mockResolvedValue({ count: 1 });
    prisma.careTask.findMany.mockResolvedValue([
      {
        ...baseTask,
        status: 'OVERDUE',
        flaggedForReview: false,
        escalated: false,
        ward: { hospital: { id: 'h1' } },
      },
    ]);
    prisma.user.findFirst.mockResolvedValue({ id: 'dc-1' });
    prisma.careTask.update.mockResolvedValue({});

    await service.markOverdueAndEscalate();

    expect(prisma.careTask.updateMany).toHaveBeenCalledWith(
      expect.objectContaining({ data: { status: 'OVERDUE' } }),
    );
    expect(escalation.createAlert).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'CARE_TASK_OVERDUE', ownerId: 'dc-1' }),
    );
    // Sets escalated flag, not flaggedForReview
    expect(prisma.careTask.update).toHaveBeenCalledWith(
      expect.objectContaining({ data: { escalated: true } }),
    );
  });

  it('escalates with null owner when no duty coordinator found', async () => {
    prisma.careTask.updateMany.mockResolvedValue({ count: 1 });
    prisma.careTask.findMany.mockResolvedValue([
      { ...baseTask, status: 'OVERDUE', flaggedForReview: false, escalated: false, ward: { hospital: { id: 'h1' } } },
    ]);
    prisma.user.findFirst.mockResolvedValue(null);
    prisma.careTask.update.mockResolvedValue({});

    await service.markOverdueAndEscalate();

    expect(escalation.createAlert).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'CARE_TASK_OVERDUE', ownerId: null }),
    );
  });

  it('escalates a manually-flagged task because escalated and flaggedForReview are separate', async () => {
    prisma.careTask.updateMany.mockResolvedValue({ count: 0 });
    // flaggedForReview=true but escalated=false — should still be escalated
    prisma.careTask.findMany.mockResolvedValue([
      { ...baseTask, status: 'OVERDUE', flaggedForReview: true, escalated: false, ward: { hospital: { id: 'h1' } } },
    ]);
    prisma.user.findFirst.mockResolvedValue({ id: 'dc-1' });
    prisma.careTask.update.mockResolvedValue({});

    await service.markOverdueAndEscalate();

    expect(escalation.createAlert).toHaveBeenCalledWith(
      expect.objectContaining({ kind: 'CARE_TASK_OVERDUE' }),
    );
  });

  it('continues escalating remaining tasks when one fails', async () => {
    prisma.careTask.updateMany.mockResolvedValue({ count: 0 });
    prisma.careTask.findMany.mockResolvedValue([
      { ...baseTask, id: 'ct-fail', status: 'OVERDUE', escalated: false, flaggedForReview: false, ward: { hospital: { id: 'h1' } } },
      { ...baseTask, id: 'ct-ok',   status: 'OVERDUE', escalated: false, flaggedForReview: false, ward: { hospital: { id: 'h1' } } },
    ]);
    prisma.user.findFirst.mockResolvedValue({ id: 'dc-1' });
    escalation.createAlert
      .mockRejectedValueOnce(new Error('Redis down'))
      .mockResolvedValueOnce('job-2');
    prisma.careTask.update.mockResolvedValue({});

    await service.markOverdueAndEscalate();

    // Second task was still escalated despite the first failing
    expect(escalation.createAlert).toHaveBeenCalledTimes(2);
  });
});
