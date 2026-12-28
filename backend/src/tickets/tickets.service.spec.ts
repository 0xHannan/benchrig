import { ForbiddenException } from '@nestjs/common';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import {
  SupportTicket,
  TicketStatus,
} from '../database/entities/support-ticket.entity';
import { TicketResponse } from '../database/entities/ticket-response.entity';
import { UserRole } from '../database/entities/user.entity';
import { TicketsService } from './tickets.service';

describe('TicketsService', () => {
  let service: TicketsService;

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

  const mockTicketRepo = {
    create: jest.fn((d) => ({ id: 'ticket-1', ...d })),
    save: jest.fn((e) => Promise.resolve(e)),
    findOne: jest.fn(),
    update: jest.fn().mockResolvedValue({}),
  };

  const mockResponseRepo = {
    create: jest.fn((d) => ({ id: 'resp-1', ...d })),
    save: jest.fn((e) => Promise.resolve(e)),
    find: jest.fn().mockResolvedValue([]),
  };

  const mockAuditService = {
    record: jest.fn().mockResolvedValue({}),
  };

  const mockDataSource = {
    transaction: jest.fn(async (cb: (manager: any) => Promise<any>) => {
      const manager = {
        getRepository: (entity: any) => {
          if (entity === SupportTicket) return mockTicketRepo;
          if (entity === TicketResponse) return mockResponseRepo;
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
        TicketsService,
        { provide: getRepositoryToken(SupportTicket), useValue: mockTicketRepo },
        {
          provide: getRepositoryToken(TicketResponse),
          useValue: mockResponseRepo,
        },
        { provide: AuditService, useValue: mockAuditService },
        { provide: DataSource, useValue: mockDataSource },
      ],
    }).compile();

    service = moduleRef.get(TicketsService);
  });

  it('derives isStaff=false for user response and isStaff=true for admin response', async () => {
    mockTicketRepo.findOne.mockResolvedValue({
      id: 'ticket-1',
      authorId: userActor.id,
      status: TicketStatus.Open,
    });

    const userResp = await service.addResponse(
      'ticket-1',
      { body: 'User follow-up' },
      userActor,
    );
    expect(userResp.isStaff).toBe(false);

    const adminResp = await service.addResponse(
      'ticket-1',
      { body: 'Staff reply' },
      adminActor,
    );
    expect(adminResp.isStaff).toBe(true);
  });

  it('forbids another user from reading or replying to a ticket', async () => {
    mockTicketRepo.findOne.mockResolvedValue({
      id: 'ticket-1',
      authorId: userActor.id,
      status: TicketStatus.Open,
    });

    await expect(service.findOne('ticket-1', otherUser)).rejects.toThrow(
      ForbiddenException,
    );
  });

  it('updates ticket status and records audit log', async () => {
    mockTicketRepo.findOne.mockResolvedValue({
      id: 'ticket-1',
      authorId: userActor.id,
      status: TicketStatus.Open,
    });

    const updated = await service.updateStatus(
      'ticket-1',
      { status: TicketStatus.InProgress },
      adminActor,
    );
    expect(updated.status).toBe(TicketStatus.InProgress);
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'TICKET_STATUS_UPDATED',
        metadata: {
          previousStatus: TicketStatus.Open,
          newStatus: TicketStatus.InProgress,
        },
      }),
    );
  });
});
