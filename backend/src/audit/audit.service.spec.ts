import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditLog } from '../database/entities/audit-log.entity';
import { AuditService } from './audit.service';

describe('AuditService', () => {
  let service: AuditService;
  const mockRepo = {
    create: jest.fn((data) => ({ id: 'audit-1', ...data })),
    save: jest.fn((entity) => Promise.resolve(entity)),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuditService,
        { provide: getRepositoryToken(AuditLog), useValue: mockRepo },
      ],
    }).compile();

    service = moduleRef.get(AuditService);
  });

  it('strips sensitive keys recursively from metadata', async () => {
    const saved = await service.record({
      actorId: 'u1',
      actorEmail: 'user@benchrig.dev',
      actorRole: 'user',
      action: 'TEST_ACTION',
      entityType: 'user',
      entityId: 'u1',
      metadata: {
        password: 'plain-password',
        passwordHash: 'hash',
        token: 'jwt-token',
        secret: 'top-secret',
        authorization: 'Bearer xyz',
        nested: {
          accessToken: 'abc',
          safeField: 'visible',
        },
        safe: 42,
      },
    });

    expect(saved.metadata).toEqual({
      nested: { safeField: 'visible' },
      safe: 42,
    });
  });
});
