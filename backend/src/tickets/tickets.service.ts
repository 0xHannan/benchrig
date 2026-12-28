import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import {
  SupportTicket,
  TicketStatus,
} from '../database/entities/support-ticket.entity';
import { TicketResponse } from '../database/entities/ticket-response.entity';
import { UserRole } from '../database/entities/user.entity';
import { CreateResponseDto } from './dto/create-response.dto';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { QueryTicketsDto } from './dto/query-tickets.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';

@Injectable()
export class TicketsService {
  constructor(
    @InjectRepository(SupportTicket)
    private readonly ticketRepo: Repository<SupportTicket>,
    @InjectRepository(TicketResponse)
    private readonly responseRepo: Repository<TicketResponse>,
    private readonly auditService: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  async findAll(
    query: QueryTicketsDto,
    actor: RequestUser,
  ): Promise<SupportTicket[]> {
    const qb = this.ticketRepo
      .createQueryBuilder('ticket')
      .orderBy('ticket.updatedAt', 'DESC');

    if (actor.role !== UserRole.Admin) {
      qb.andWhere('ticket.authorId = :authorId', { authorId: actor.id });
    }

    if (query.status) {
      qb.andWhere('ticket.status = :status', { status: query.status });
    }

    if (query.search && query.search.trim()) {
      qb.andWhere(
        '(ticket.subject ILIKE :search OR ticket.body ILIKE :search)',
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

  async findOne(id: string, actor: RequestUser) {
    const ticket = await this.ticketRepo.findOne({ where: { id } });
    if (!ticket) {
      throw new NotFoundException('Support ticket not found');
    }

    this.assertOwnerOrAdmin(ticket.authorId, actor);

    const responses = await this.responseRepo.find({
      where: { ticketId: id },
      order: { createdAt: 'ASC' },
    });

    return {
      ...ticket,
      responses,
    };
  }

  async create(
    dto: CreateTicketDto,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<SupportTicket> {
    const ticket = this.ticketRepo.create({
      subject: dto.subject.trim(),
      category: dto.category?.trim() ?? null,
      body: dto.body,
      authorId: actor.id,
      authorName: actor.displayName,
      status: TicketStatus.Open,
    });

    const saved = await this.ticketRepo.save(ticket);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'TICKET_CREATED',
      entityType: 'support_ticket',
      entityId: saved.id,
      metadata: {
        subject: saved.subject,
        category: saved.category,
        status: saved.status,
      },
      ipAddress: ipAddress ?? null,
    });

    return saved;
  }

  async updateStatus(
    id: string,
    dto: UpdateTicketStatusDto,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<SupportTicket> {
    const ticket = await this.ticketRepo.findOne({ where: { id } });
    if (!ticket) {
      throw new NotFoundException('Support ticket not found');
    }

    const previousStatus = ticket.status;
    ticket.status = dto.status;
    const saved = await this.ticketRepo.save(ticket);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'TICKET_STATUS_UPDATED',
      entityType: 'support_ticket',
      entityId: saved.id,
      metadata: { previousStatus, newStatus: saved.status },
      ipAddress: ipAddress ?? null,
    });

    return saved;
  }

  async addResponse(
    ticketId: string,
    dto: CreateResponseDto,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<TicketResponse> {
    const isStaff = actor.role === UserRole.Admin;

    const saved = await this.dataSource.transaction(async (manager) => {
      const ticketRepo = manager.getRepository(SupportTicket);
      const responseRepo = manager.getRepository(TicketResponse);

      const ticket = await ticketRepo.findOne({ where: { id: ticketId } });
      if (!ticket) {
        throw new NotFoundException('Support ticket not found');
      }

      this.assertOwnerOrAdmin(ticket.authorId, actor);

      const response = responseRepo.create({
        ticketId,
        authorId: actor.id,
        authorName: actor.displayName,
        body: dto.body,
        isStaff,
      });

      const created = await responseRepo.save(response);
      await ticketRepo.update(ticketId, { updatedAt: new Date() });
      return created;
    });

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'TICKET_RESPONSE_CREATED',
      entityType: 'ticket_response',
      entityId: saved.id,
      metadata: { ticketId, isStaff },
      ipAddress: ipAddress ?? null,
    });

    return saved;
  }

  private assertOwnerOrAdmin(ownerId: string | null, actor: RequestUser): void {
    if (actor.role === UserRole.Admin) {
      return;
    }
    if (!ownerId || ownerId !== actor.id) {
      throw new ForbiddenException(
        'You do not have permission to access this ticket',
      );
    }
  }
}
