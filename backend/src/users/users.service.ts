import {
  BadRequestException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { User, UserRole } from '../database/entities/user.entity';

@Injectable()
export class UsersService {
  constructor(
    @InjectRepository(User)
    private readonly userRepo: Repository<User>,
    private readonly auditService: AuditService,
  ) {}

  async findAll(
    search?: string,
    page?: number,
    limit?: number,
  ): Promise<User[]> {
    const qb = this.userRepo
      .createQueryBuilder('user')
      .orderBy('user.createdAt', 'DESC');

    if (search && search.trim()) {
      qb.andWhere(
        '(user.email ILIKE :search OR user.displayName ILIKE :search)',
        { search: `%${search.trim()}%` },
      );
    }

    if (page !== undefined || limit !== undefined) {
      const safePage = Math.max(1, page ?? 1);
      const safeLimit = Math.min(100, Math.max(1, limit ?? 25));
      qb.skip((safePage - 1) * safeLimit).take(safeLimit);
    }

    return qb.getMany();
  }

  async updateRole(
    id: string,
    role: UserRole,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<User> {
    const user = await this.userRepo.findOne({ where: { id } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (user.id === actor.id && role !== UserRole.Admin) {
      throw new BadRequestException('Cannot demote your own admin role');
    }

    const previousRole = user.role;
    user.role = role;
    const saved = await this.userRepo.save(user);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'USER_ROLE_UPDATED',
      entityType: 'user',
      entityId: saved.id,
      metadata: {
        targetEmail: saved.email,
        previousRole,
        newRole: saved.role,
      },
      ipAddress: ipAddress ?? null,
    });

    return saved;
  }
}
