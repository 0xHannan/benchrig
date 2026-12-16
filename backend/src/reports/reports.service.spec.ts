import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { DiagnosticReport } from '../database/entities/diagnostic-report.entity';
import { UserRole } from '../database/entities/user.entity';
import { ReportsService } from './reports.service';

describe('ReportsService', () => {
  let service: ReportsService;

  const userActor: RequestUser = {
    id: 'user-1',
    email: 'user@benchrig.dev',
    displayName: 'User',
    role: UserRole.User,
  };
  const otherUser: RequestUser = {
    id: 'user-2',
    email: 'other@benchrig.dev',
    displayName: 'Other',
    role: UserRole.User,
  };

  const mockRepo = {
    create: jest.fn((d) => ({ id: 'rep-1', ...d })),
    save: jest.fn((e) => Promise.resolve(e)),
    find: jest.fn().mockResolvedValue([]),
    findOne: jest.fn(),
    remove: jest.fn((e) => Promise.resolve(e)),
  };
  const mockAuditService = { record: jest.fn().mockResolvedValue({}) };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ReportsService,
        { provide: getRepositoryToken(DiagnosticReport), useValue: mockRepo },
        { provide: AuditService, useValue: mockAuditService },
      ],
    }).compile();

    service = moduleRef.get(ReportsService);
  });

  it('forbids accessing another user report', async () => {
    mockRepo.findOne.mockResolvedValue({
      id: 'rep-1',
      ownerId: userActor.id,
    });

    await expect(service.findOne('rep-1', otherUser)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('creates report and records audit', async () => {
    const created = await service.create(
      { summary: 'All good', sections: [{ kind: 'Network' }] },
      userActor,
    );
    expect(created.ownerId).toBe(userActor.id);
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'REPORT_CREATED' }),
    );
  });
});
