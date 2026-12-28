import {
  BadRequestException,
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { ForumComment } from '../database/entities/forum-comment.entity';
import { ForumPost } from '../database/entities/forum-post.entity';
import { PostRating } from '../database/entities/post-rating.entity';
import { UserRole } from '../database/entities/user.entity';
import { CreateCommentDto } from './dto/create-comment.dto';
import { CreatePostDto } from './dto/create-post.dto';
import { QueryPostsDto } from './dto/query-posts.dto';
import { RatePostDto } from './dto/rate-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';

const MAX_COMMENT_DEPTH = 3;

@Injectable()
export class ForumService {
  constructor(
    @InjectRepository(ForumPost)
    private readonly postRepo: Repository<ForumPost>,
    @InjectRepository(ForumComment)
    private readonly commentRepo: Repository<ForumComment>,
    @InjectRepository(PostRating)
    private readonly ratingRepo: Repository<PostRating>,
    private readonly auditService: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(query: QueryPostsDto): Promise<ForumPost[]> {
    const qb = this.postRepo.createQueryBuilder('post');

    if (query.search && query.search.trim()) {
      qb.andWhere(
        '(post.title ILIKE :search OR post.body ILIKE :search)',
        { search: `%${query.search.trim()}%` },
      );
    }

    if (query.tag && query.tag.trim()) {
      qb.andWhere('post.tags @> :tagJson::jsonb', {
        tagJson: JSON.stringify([query.tag.trim()]),
      });
    }

    switch (query.sort) {
      case 'oldest':
        qb.orderBy('post.createdAt', 'ASC');
        break;
      case 'rating':
        qb.orderBy('post.avgRating', 'DESC').addOrderBy(
          'post.ratingCount',
          'DESC',
        );
        break;
      case 'comments':
        qb.orderBy('post.commentCount', 'DESC').addOrderBy(
          'post.createdAt',
          'DESC',
        );
        break;
      case 'newest':
      default:
        qb.orderBy('post.createdAt', 'DESC');
        break;
    }

    if (query.page !== undefined || query.limit !== undefined) {
      const page = Math.max(1, query.page ?? 1);
      const limit = Math.min(100, Math.max(1, query.limit ?? 25));
      qb.skip((page - 1) * limit).take(limit);
    }

    return qb.getMany();
  }

  async findOne(id: string, user?: RequestUser) {
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) {
      throw new NotFoundException('Forum post not found');
    }

    const comments = await this.commentRepo.find({
      where: { postId: id },
      order: { createdAt: 'ASC' },
    });

    let userRating: number | null = null;
    if (user) {
      const existingRating = await this.ratingRepo.findOne({
        where: { postId: id, userId: user.id },
      });
      userRating = existingRating ? existingRating.stars : null;
    }

    return {
      ...post,
      comments,
      userRating,
    };
  }

  async createPost(
    dto: CreatePostDto,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<ForumPost> {
    const post = this.postRepo.create({
      title: dto.title.trim(),
      body: dto.body,
      tags: (dto.tags ?? []).map((t) => t.trim()).filter(Boolean),
      authorId: actor.id,
      authorName: actor.displayName,
    });

    const saved = await this.postRepo.save(post);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'FORUM_POST_CREATED',
      entityType: 'forum_post',
      entityId: saved.id,
      metadata: { title: saved.title, tags: saved.tags },
      ipAddress: ipAddress ?? null,
    });

    return saved;
  }

  async updatePost(
    id: string,
    dto: UpdatePostDto,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<ForumPost> {
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) {
      throw new NotFoundException('Forum post not found');
    }

    this.assertOwnerOrAdmin(post.authorId, actor);

    if (dto.title !== undefined) {
      post.title = dto.title.trim();
    }
    if (dto.body !== undefined) {
      post.body = dto.body;
    }
    if (dto.tags !== undefined) {
      post.tags = dto.tags.map((t) => t.trim()).filter(Boolean);
    }

    const saved = await this.postRepo.save(post);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'FORUM_POST_UPDATED',
      entityType: 'forum_post',
      entityId: saved.id,
      metadata: { title: saved.title, tags: saved.tags },
      ipAddress: ipAddress ?? null,
    });

    return saved;
  }

  async deletePost(
    id: string,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<{ deleted: true; id: string }> {
    const post = await this.postRepo.findOne({ where: { id } });
    if (!post) {
      throw new NotFoundException('Forum post not found');
    }

    this.assertOwnerOrAdmin(post.authorId, actor);

    await this.postRepo.remove(post);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'FORUM_POST_DELETED',
      entityType: 'forum_post',
      entityId: id,
      metadata: { title: post.title },
      ipAddress: ipAddress ?? null,
    });

    return { deleted: true, id };
  }

  async addComment(
    postId: string,
    dto: CreateCommentDto,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<ForumComment> {
    const saved = await this.dataSource.transaction(async (manager) => {
      const postRepo = manager.getRepository(ForumPost);
      const commentRepo = manager.getRepository(ForumComment);

      const post = await postRepo.findOne({ where: { id: postId } });
      if (!post) {
        throw new NotFoundException('Forum post not found');
      }

      let depth = 0;
      if (dto.parentCommentId) {
        const parent = await commentRepo.findOne({
          where: { id: dto.parentCommentId, postId },
        });
        if (!parent) {
          throw new NotFoundException('Parent comment not found');
        }
        depth = parent.depth + 1;
        if (depth > MAX_COMMENT_DEPTH) {
          throw new BadRequestException(
            `Maximum comment nesting depth (${MAX_COMMENT_DEPTH}) exceeded`,
          );
        }
      }

      const comment = commentRepo.create({
        postId,
        authorId: actor.id,
        authorName: actor.displayName,
        parentCommentId: dto.parentCommentId ?? null,
        depth,
        body: dto.body,
      });

      const created = await commentRepo.save(comment);
      post.commentCount = await commentRepo.count({ where: { postId } });
      await postRepo.save(post);
      return created;
    });

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'FORUM_COMMENT_CREATED',
      entityType: 'forum_comment',
      entityId: saved.id,
      metadata: {
        postId,
        parentCommentId: saved.parentCommentId,
        depth: saved.depth,
      },
      ipAddress: ipAddress ?? null,
    });

    return saved;
  }

  async deleteComment(
    postId: string,
    commentId: string,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<{ deleted: true; id: string }> {
    await this.dataSource.transaction(async (manager) => {
      const postRepo = manager.getRepository(ForumPost);
      const commentRepo = manager.getRepository(ForumComment);

      const comment = await commentRepo.findOne({
        where: { id: commentId, postId },
      });
      if (!comment) {
        throw new NotFoundException('Comment not found');
      }

      this.assertOwnerOrAdmin(comment.authorId, actor);

      await commentRepo.remove(comment);

      const post = await postRepo.findOne({ where: { id: postId } });
      if (post) {
        post.commentCount = await commentRepo.count({ where: { postId } });
        await postRepo.save(post);
      }
    });

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'FORUM_COMMENT_DELETED',
      entityType: 'forum_comment',
      entityId: commentId,
      metadata: { postId },
      ipAddress: ipAddress ?? null,
    });

    return { deleted: true, id: commentId };
  }

  async ratePost(
    postId: string,
    dto: RatePostDto,
    actor: RequestUser,
    ipAddress?: string,
  ) {
    const { avgRating, ratingCount } = await this.dataSource.transaction(
      async (manager) => {
        const postRepo = manager.getRepository(ForumPost);
        const ratingRepo = manager.getRepository(PostRating);

        const post = await postRepo.findOne({ where: { id: postId } });
        if (!post) {
          throw new NotFoundException('Forum post not found');
        }

        let rating = await ratingRepo.findOne({
          where: { postId, userId: actor.id },
        });

        if (rating) {
          rating.stars = dto.stars;
        } else {
          rating = ratingRepo.create({
            postId,
            userId: actor.id,
            stars: dto.stars,
          });
        }
        await ratingRepo.save(rating);

        const stats = await ratingRepo
          .createQueryBuilder('r')
          .select('COALESCE(AVG(r.stars), 0)', 'avg')
          .addSelect('COUNT(r.id)', 'count')
          .where('r.postId = :postId', { postId })
          .getRawOne<{ avg: string; count: string }>();

        const computedAvg = Number(parseFloat(stats?.avg ?? '0').toFixed(2));
        const computedCount = parseInt(stats?.count ?? '0', 10);

        post.avgRating = computedAvg;
        post.ratingCount = computedCount;
        await postRepo.save(post);

        return { avgRating: computedAvg, ratingCount: computedCount };
      },
    );

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'FORUM_POST_RATED',
      entityType: 'forum_post',
      entityId: postId,
      metadata: { stars: dto.stars, avgRating, ratingCount },
      ipAddress: ipAddress ?? null,
    });

    return {
      postId,
      stars: dto.stars,
      avgRating,
      ratingCount,
    };
  }

  private assertOwnerOrAdmin(ownerId: string | null, actor: RequestUser): void {
    if (actor.role === UserRole.Admin) {
      return;
    }
    if (!ownerId || ownerId !== actor.id) {
      throw new ForbiddenException(
        'You do not have permission to modify this resource',
      );
    }
  }
}
