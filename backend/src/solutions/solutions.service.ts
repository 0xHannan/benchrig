import { Injectable, NotFoundException } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import {
  ArticleCategory,
  SolutionArticle,
} from '../database/entities/solution-article.entity';
import { UserRole } from '../database/entities/user.entity';
import { CreateSolutionDto } from './dto/create-solution.dto';
import { QuerySolutionsDto } from './dto/query-solutions.dto';
import { UpdateSolutionDto } from './dto/update-solution.dto';

@Injectable()
export class SolutionsService {
  constructor(
    @InjectRepository(SolutionArticle)
    private readonly solutionRepo: Repository<SolutionArticle>,
    private readonly auditService: AuditService,
  ) {}

  async findAll(
    query: QuerySolutionsDto,
    user?: RequestUser,
  ): Promise<SolutionArticle[]> {
    const qb = this.solutionRepo
      .createQueryBuilder('article')
      .orderBy('article.isPinned', 'DESC')
      .addOrderBy('article.createdAt', 'DESC');

    const canSeeUnpublished =
      query.includeUnpublished === true && user?.role === UserRole.Admin;

    if (!canSeeUnpublished) {
      qb.andWhere('article.isPublished = :isPublished', { isPublished: true });
    }

    if (query.category) {
      qb.andWhere('article.category = :category', { category: query.category });
    }

    if (query.search && query.search.trim()) {
      qb.andWhere(
        '(article.title ILIKE :search OR article.body ILIKE :search)',
        { search: `%${query.search.trim()}%` },
      );
    }

    if (query.page !== undefined || query.limit !== undefined) {
      const page = Math.max(1, query.page ?? 1);
      const limit = Math.min(100, Math.max(1, query.limit ?? 25));
      qb.skip((page - 1) * limit).take(limit);
    }

    return qb.getMany();
  }

  async findOne(id: string, user?: RequestUser): Promise<SolutionArticle> {
    const article = await this.solutionRepo.findOne({ where: { id } });
    if (!article) {
      throw new NotFoundException('Solution article not found');
    }

    if (!article.isPublished && user?.role !== UserRole.Admin) {
      throw new NotFoundException('Solution article not found');
    }

    return article;
  }

  async create(
    dto: CreateSolutionDto,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<SolutionArticle> {
    const article = this.solutionRepo.create({
      title: dto.title.trim(),
      body: dto.body,
      category: dto.category ?? ArticleCategory.General,
      tags: (dto.tags ?? []).map((t) => t.trim()).filter(Boolean),
      isPublished: dto.isPublished ?? false,
      isPinned: dto.isPinned ?? false,
      authorId: actor.id,
      authorName: actor.displayName,
    });

    const saved = await this.solutionRepo.save(article);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'SOLUTION_CREATED',
      entityType: 'solution_article',
      entityId: saved.id,
      metadata: {
        title: saved.title,
        category: saved.category,
        isPublished: saved.isPublished,
        isPinned: saved.isPinned,
      },
      ipAddress: ipAddress ?? null,
    });

    return saved;
  }

  async update(
    id: string,
    dto: UpdateSolutionDto,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<SolutionArticle> {
    const article = await this.solutionRepo.findOne({ where: { id } });
    if (!article) {
      throw new NotFoundException('Solution article not found');
    }

    if (dto.title !== undefined) {
      article.title = dto.title.trim();
    }
    if (dto.body !== undefined) {
      article.body = dto.body;
    }
    if (dto.category !== undefined) {
      article.category = dto.category;
    }
    if (dto.tags !== undefined) {
      article.tags = dto.tags.map((t) => t.trim()).filter(Boolean);
    }
    if (dto.isPublished !== undefined) {
      article.isPublished = dto.isPublished;
    }
    if (dto.isPinned !== undefined) {
      article.isPinned = dto.isPinned;
    }

    const saved = await this.solutionRepo.save(article);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'SOLUTION_UPDATED',
      entityType: 'solution_article',
      entityId: saved.id,
      metadata: {
        title: saved.title,
        category: saved.category,
        isPublished: saved.isPublished,
        isPinned: saved.isPinned,
      },
      ipAddress: ipAddress ?? null,
    });

    return saved;
  }

  async remove(
    id: string,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<{ deleted: true; id: string }> {
    const article = await this.solutionRepo.findOne({ where: { id } });
    if (!article) {
      throw new NotFoundException('Solution article not found');
    }

    await this.solutionRepo.remove(article);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'SOLUTION_DELETED',
      entityType: 'solution_article',
      entityId: id,
      metadata: { title: article.title },
      ipAddress: ipAddress ?? null,
    });

    return { deleted: true, id };
  }
}
