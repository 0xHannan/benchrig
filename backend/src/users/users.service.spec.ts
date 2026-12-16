import { BadRequestException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { User, UserRole } from '../database/entities/user.entity';
import { UsersService } from './users.service';

describe('UsersService', () => {
  let service: UsersService;

  const adminActor: RequestUser = {
    id: 'admin-1',
    email: 'admin@benchrig.dev',
    displayName: 'Admin',
    role: UserRole.Admin,
  };

  const mockRepo = {
    findOne: jest.fn(),
    save: jest.fn((e) => Promise.resolve(e)),
  };
  const mockAuditService = { record: jest.fn().mockResolvedValue({}) };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        UsersService,
        { provide: getRepositoryToken(User), useValue: mockRepo },
        { provide: AuditService, useValue: mockAuditService },
      ],
    }).compile();

    service = moduleRef.get(UsersService);
  });

  it('prevents admin from demoting self', async () => {
    mockRepo.findOne.mockResolvedValue({
      id: 'admin-1',
      email: 'admin@benchrig.dev',
      role: UserRole.Admin,
    });

    await expect(
      service.updateRole('admin-1', UserRole.User, adminActor),
    ).rejects.toThrow(BadRequestException);
  });

  it('updates another user role and records audit', async () => {
    mockRepo.findOne.mockResolvedValue({
      id: 'user-1',
      email: 'user@benchrig.dev',
      role: UserRole.User,
    });

    const updated = await service.updateRole(
      'user-1',
      UserRole.Admin,
      adminActor,
    );
    expect(updated.role).toBe(UserRole.Admin);
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'USER_ROLE_UPDATED' }),
    );
  });
});
