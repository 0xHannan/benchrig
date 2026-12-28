import { Injectable } from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditLog } from '../database/entities/audit-log.entity';

export interface RecordAuditInput {
  actorId?: string | null;
  actorEmail?: string | null;
  actorRole?: string | null;
  action: string;
  entityType?: string | null;
  entityId?: string | null;
  metadata?: Record<string, any> | null;
  ipAddress?: string | null;
}

export interface QueryAuditLogsInput {
  page?: number;
  limit?: number;
  action?: string;
  actorId?: string;
  entityType?: string;
}

const SENSITIVE_KEYS = new Set([
  'password',
  'passwordhash',
  'currentpassword',
  'newpassword',
  'confirmpassword',
  'token',
  'accesstoken',
  'refreshtoken',
  'secret',
  'authorization',
  'cookie',
]);

@Injectable()
export class AuditService {
  constructor(
    @InjectRepository(AuditLog)
    private readonly auditRepo: Repository<AuditLog>,
  ) {}

  sanitizeMetadata(value: unknown): any {
    if (value === null || value === undefined) {
      return value ?? null;
    }
    if (Array.isArray(value)) {
      return value.map((item) => this.sanitizeMetadata(item));
    }
    if (value instanceof Date) {
      return value.toISOString();
    }
    if (typeof value === 'object') {
      const result: Record<string, any> = {};
      for (const [key, val] of Object.entries(value as Record<string, any>)) {
        if (SENSITIVE_KEYS.has(key.toLowerCase())) {
          continue;
        }
        result[key] = this.sanitizeMetadata(val);
      }
      return result;
    }
    return value;
  }

  async record(input: RecordAuditInput): Promise<AuditLog> {
    const sanitizedMetadata = input.metadata
      ? (this.sanitizeMetadata(input.metadata) as Record<string, any>)
      : null;

    const entry = this.auditRepo.create({
      actorId: input.actorId ?? null,
      actorEmail: input.actorEmail ?? null,
      actorRole: input.actorRole ?? null,
      action: input.action,
      entityType: input.entityType ?? null,
      entityId: input.entityId ?? null,
      metadata: sanitizedMetadata,
      ipAddress: input.ipAddress ?? null,
    });

    return this.auditRepo.save(entry);
  }

  async findAll(query: QueryAuditLogsInput) {
    const page = Math.max(1, query.page ?? 1);
    const limit = Math.min(100, Math.max(1, query.limit ?? 25));

    const qb = this.auditRepo
      .createQueryBuilder('log')
      .orderBy('log.createdAt', 'DESC');

    if (query.action) {
      qb.andWhere('log.action ILIKE :action', { action: `%${query.action}%` });
    }
    if (query.actorId) {
      qb.andWhere('log.actorId = :actorId', { actorId: query.actorId });
    }
    if (query.entityType) {
      const raw = query.entityType.trim();
      const snake = raw
        .replace(/([a-z0-9])([A-Z])/g, '$1_$2')
        .replace(/[-\s]+/g, '_')
        .toLowerCase();
      const compact = raw.replace(/[_\-\s]+/g, '').toLowerCase();
      qb.andWhere(
        '(LOWER(log.entityType) = LOWER(:raw) OR LOWER(log.entityType) = :snake OR REPLACE(LOWER(log.entityType), \'_\', \'\') = :compact)',
        { raw, snake, compact },
      );
    }

    const [items, total] = await qb
      .skip((page - 1) * limit)
      .take(limit)
      .getManyAndCount();

    return {
      items,
      total,
      page,
      limit,
      totalPages: Math.ceil(total / limit) || 1,
    };
  }
}
