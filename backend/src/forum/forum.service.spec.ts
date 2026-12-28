import {
  BadRequestException,
  ForbiddenException,
  NotFoundException,
} from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { ForumComment } from '../database/entities/forum-comment.entity';
import { ForumPost } from '../database/entities/forum-post.entity';
import { PostRating } from '../database/entities/post-rating.entity';
import { UserRole } from '../database/entities/user.entity';
import { ForumService } from './forum.service';

describe('ForumService', () => {
  let service: ForumService;

  const userActor: RequestUser = {
    id: 'user-1',
    email: 'user@benchrig.dev',
    displayName: 'Standard User',
    role: UserRole.User,
  };
  const otherUser: RequestUser = {
    id: 'user-2',
    email: 'other@benchrig.dev',
    displayName: 'Other User',
    role: UserRole.User,
  };
  const adminActor: RequestUser = {
    id: 'admin-1',
    email: 'admin@benchrig.dev',
    displayName: 'Admin User',
    role: UserRole.Admin,
  };

  const mockPostRepo = {
    create: jest.fn((d) => ({
      id: 'post-1',
      avgRating: 0,
      ratingCount: 0,
      commentCount: 0,
      ...d,
    })),
    save: jest.fn((e) => Promise.resolve(e)),
    findOne: jest.fn(),
    remove: jest.fn((e) => Promise.resolve(e)),
  };

  const mockCommentRepo = {
    create: jest.fn((d) => ({ id: 'comment-1', ...d })),
    save: jest.fn((e) => Promise.resolve(e)),
    findOne: jest.fn(),
    find: jest.fn(),
    count: jest.fn().mockResolvedValue(1),
    remove: jest.fn((e) => Promise.resolve(e)),
  };

  const mockRatingQb = {
    select: jest.fn().mockReturnThis(),
    addSelect: jest.fn().mockReturnThis(),
    where: jest.fn().mockReturnThis(),
    getRawOne: jest.fn().mockResolvedValue({ avg: '4.5', count: '2' }),
  };

  const mockRatingRepo = {
    findOne: jest.fn(),
    create: jest.fn((d) => ({ id: 'rating-1', ...d })),
    save: jest.fn((e) => Promise.resolve(e)),
    createQueryBuilder: jest.fn(() => mockRatingQb),
  };

  const mockAuditService = {
    record: jest.fn().mockResolvedValue({}),
  };

  const mockDataSource = {
    transaction: jest.fn(async (cb: (manager: any) => Promise<any>) => {
      const manager = {
        getRepository: (entity: any) => {
          if (entity === ForumPost) return mockPostRepo;
          if (entity === ForumComment) return mockCommentRepo;
          if (entity === PostRating) return mockRatingRepo;
          return null;
        },
      };
      return cb(manager);
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        ForumService,
        { provide: getRepositoryToken(ForumPost), useValue: mockPostRepo },
        { provide: getRepositoryToken(ForumComment), useValue: mockCommentRepo },
        { provide: getRepositoryToken(PostRating), useValue: mockRatingRepo },
        { provide: AuditService, useValue: mockAuditService },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = moduleRef.get(ForumService);
  });

  it('creates a post and records audit log', async () => {
    const created = await service.createPost(
      { title: 'My Post', body: 'Hello', tags: ['cpu'] },
      userActor,
      '127.0.0.1',
    );
    expect(created.title).toBe('My Post');
    expect(created.authorId).toBe(userActor.id);
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'FORUM_POST_CREATED',
        entityType: 'forum_post',
      }),
    );
  });

  it('forbids non-owner non-admin from updating a post', async () => {
    mockPostRepo.findOne.mockResolvedValue({
      id: 'post-1',
      authorId: userActor.id,
      title: 'Old',
      body: 'Body',
    });

    await expect(
      service.updatePost('post-1', { title: 'New' }, otherUser),
    ).rejects.toThrow(ForbiddenException);
  });

  it('allows admin to delete any post and records audit', async () => {
    mockPostRepo.findOne.mockResolvedValue({
      id: 'post-1',
      authorId: userActor.id,
      title: 'Post',
    });

    const res = await service.deletePost('post-1', adminActor);
    expect(res).toEqual({ deleted: true, id: 'post-1' });
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'FORUM_POST_DELETED' }),
    );
  });

  it('enforces comment depth <= 3', async () => {
    mockPostRepo.findOne.mockResolvedValue({ id: 'post-1', commentCount: 0 });
    mockCommentRepo.findOne.mockResolvedValue({
      id: 'parent-3',
      postId: 'post-1',
      depth: 3,
    });

    await expect(
      service.addComment(
        'post-1',
        { body: 'Too deep', parentCommentId: 'parent-3' },
        userActor,
      ),
    ).rejects.toThrow(BadRequestException);
  });

  it('allows comment at depth 3 when parent is depth 2', async () => {
    mockPostRepo.findOne.mockResolvedValue({ id: 'post-1', commentCount: 0 });
    mockCommentRepo.findOne.mockResolvedValue({
      id: 'parent-2',
      postId: 'post-1',
      depth: 2,
    });

    const comment = await service.addComment(
      'post-1',
      { body: 'Depth 3 ok', parentCommentId: 'parent-2' },
      userActor,
    );
    expect(comment.depth).toBe(3);
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'FORUM_COMMENT_CREATED' }),
    );
  });

  it('recomputes avgRating and ratingCount on ratePost', async () => {
    mockPostRepo.findOne.mockResolvedValue({
      id: 'post-1',
      avgRating: 0,
      ratingCount: 0,
    });
    mockRatingRepo.findOne.mockResolvedValue(null);

    const res = await service.ratePost('post-1', { stars: 5 }, userActor);
    expect(res).toEqual({
      postId: 'post-1',
      stars: 5,
      avgRating: 4.5,
      ratingCount: 2,
    });
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({ action: 'FORUM_POST_RATED' }),
    );
  });

  it('throws NotFoundException when post does not exist', async () => {
    mockPostRepo.findOne.mockResolvedValue(null);
    await expect(service.findOne('missing')).rejects.toThrow(NotFoundException);
  });
});
