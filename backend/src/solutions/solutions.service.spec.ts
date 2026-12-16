import { NotFoundException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import {
  ArticleCategory,
  SolutionArticle,
} from '../database/entities/solution-article.entity';
import { UserRole } from '../database/entities/user.entity';
import { SolutionsService } from './solutions.service';

describe('SolutionsService', () => {
  let service: SolutionsService;

  const adminActor: RequestUser = {
    id: 'admin-1',
    email: 'admin@benchrig.dev',
    displayName: 'Admin',
    role: UserRole.Admin,
  };
  const userActor: RequestUser = {
    id: 'user-1',
    email: 'user@benchrig.dev',
    displayName: 'User',
    role: UserRole.User,
  };

  const mockRepo = {
    create: jest.fn((d) => ({ id: 'sol-1', ...d })),
    save: jest.fn((e) => Promise.resolve(e)),
    findOne: jest.fn(),
    remove: jest.fn((e) => Promise.resolve(e)),
  };
  const mockAuditService = { record: jest.fn().mockResolvedValue({}) };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        SolutionsService,
        { provide: getRepositoryToken(SolutionArticle), useValue: mockRepo },
        { provide: AuditService, useValue: mockAuditService },
      ],
    }).compile();

    service = moduleRef.get(SolutionsService);
  });

  it('hides unpublished article from non-admins', async () => {
    mockRepo.findOne.mockResolvedValue({
      id: 'sol-1',
      title: 'Draft',
      isPublished: false,
    });

    await expect(service.findOne('sol-1', userActor)).rejects.toThrow(
      NotFoundException,
    );
    await expect(service.findOne('sol-1', adminActor)).resolves.toMatchObject({
      id: 'sol-1',
    });
  });

  it('creates solution and records audit', async () => {
    const created = await service.create(
      {
        title: 'Fix Latency',
        body: 'Steps...',
        category: ArticleCategory.Network,
        isPublished: true,
      },
      adminActor,
    );
    expect(created.isPublished).toBe(true);
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'SOLUTION_CREATED' }),
    );
  });
});
