import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as request from 'supertest';
import { AuditController } from '../src/audit/audit.controller';
import { AuditService } from '../src/audit/audit.service';
import { JwtStrategy } from '../src/auth/jwt.strategy';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuditLog } from '../src/database/entities/audit-log.entity';
import { DiagnosticReport } from '../src/database/entities/diagnostic-report.entity';
import { ForumComment } from '../src/database/entities/forum-comment.entity';
import { ForumPost } from '../src/database/entities/forum-post.entity';
import { PostRating } from '../src/database/entities/post-rating.entity';
import { SolutionArticle } from '../src/database/entities/solution-article.entity';
import {
  SupportTicket,
  TicketStatus,
} from '../src/database/entities/support-ticket.entity';
import { TicketResponse } from '../src/database/entities/ticket-response.entity';
import { User, UserRole } from '../src/database/entities/user.entity';
import { ForumController } from '../src/forum/forum.controller';
import { ForumService } from '../src/forum/forum.service';
import { ReportsController } from '../src/reports/reports.controller';
import { ReportsService } from '../src/reports/reports.service';
import { SolutionsController } from '../src/solutions/solutions.controller';
import { SolutionsService } from '../src/solutions/solutions.service';
import { TicketsController } from '../src/tickets/tickets.controller';
import { TicketsService } from '../src/tickets/tickets.service';
import { UsersController } from '../src/users/users.controller';
import { UsersService } from '../src/users/users.service';

describe('BenchRig API RBAC, DTO Validation, CRUD & Audit (e2e)', () => {
  let app: INestApplication;
  let jwtService: JwtService;
  let userToken: string;
  let adminToken: string;

  const userId = '11111111-1111-4111-8111-111111111111';
  const adminId = '22222222-2222-4222-8222-222222222222';
  const postId = '33333333-3333-4333-8333-333333333333';
  const ticketId = '44444444-4444-4444-8444-444444444444';
  const solutionId = '55555555-5555-4555-8555-555555555555';
  const reportId = '66666666-6666-4666-8666-666666666666';

  const usersStore: User[] = [
    {
      id: userId,
      email: 'user@benchrig.dev',
      displayName: 'Standard User',
      role: UserRole.User,
      photoUrl: null,
      passwordHash: 'hidden',
      createdAt: new Date(),
      lastLoginAt: new Date(),
      updatedAt: new Date(),
    } as User,
    {
      id: adminId,
      email: 'admin@benchrig.dev',
      displayName: 'Admin User',
      role: UserRole.Admin,
      photoUrl: null,
      passwordHash: 'hidden',
      createdAt: new Date(),
      lastLoginAt: new Date(),
      updatedAt: new Date(),
    } as User,
  ];

  const auditLogs: AuditLog[] = [];
  const posts: ForumPost[] = [];
  const tickets: SupportTicket[] = [];
  const responses: TicketResponse[] = [];
  const solutions: SolutionArticle[] = [];
  const reports: DiagnosticReport[] = [];

  beforeAll(async () => {
    const moduleRef = await Test.createTestingModule({
      imports: [
        ConfigModule.forRoot({ isGlobal: true }),
        PassportModule.register({ defaultStrategy: 'jwt' }),
        JwtModule.register({
          secret: 'dev-secret-change-in-production',
          signOptions: { expiresIn: '1h' },
        }),
      ],
      controllers: [
        AuditController,
        UsersController,
        ForumController,
        TicketsController,
        SolutionsController,
        ReportsController,
      ],
      providers: [
        JwtStrategy,
        AuditService,
        UsersService,
        ForumService,
        TicketsService,
        SolutionsService,
        ReportsService,
        {
          provide: getRepositoryToken(User),
          useValue: {
            findOne: jest.fn(({ where: { id } }) =>
              Promise.resolve(usersStore.find((u) => u.id === id) ?? null),
            ),
            save: jest.fn((u) => Promise.resolve(u)),
            createQueryBuilder: jest.fn(() => ({
              orderBy: jest.fn().mockReturnThis(),
              andWhere: jest.fn().mockReturnThis(),
              getMany: jest.fn(() => Promise.resolve(usersStore)),
            })),
          },
        },
        {
          provide: getRepositoryToken(AuditLog),
          useValue: {
            create: jest.fn((d) => ({
              id: `audit-${auditLogs.length + 1}`,
              createdAt: new Date(),
              ...d,
            })),
            save: jest.fn((e) => {
              auditLogs.push(e);
              return Promise.resolve(e);
            }),
            createQueryBuilder: jest.fn(() => ({
              orderBy: jest.fn().mockReturnThis(),
              andWhere: jest.fn().mockReturnThis(),
              skip: jest.fn().mockReturnThis(),
              take: jest.fn().mockReturnThis(),
              getManyAndCount: jest.fn(() =>
                Promise.resolve([auditLogs, auditLogs.length]),
              ),
            })),
          },
        },
        {
          provide: getRepositoryToken(ForumPost),
          useValue: {
            create: jest.fn((d) => ({
              id: postId,
              avgRating: 0,
              ratingCount: 0,
              commentCount: 0,
              createdAt: new Date(),
              updatedAt: new Date(),
              ...d,
            })),
            save: jest.fn((p) => {
              const idx = posts.findIndex((x) => x.id === p.id);
              if (idx >= 0) posts[idx] = p;
              else posts.push(p);
              return Promise.resolve(p);
            }),
            findOne: jest.fn(({ where: { id } }) =>
              Promise.resolve(posts.find((p) => p.id === id) ?? null),
            ),
            remove: jest.fn((p) => {
              const idx = posts.findIndex((x) => x.id === p.id);
              if (idx >= 0) posts.splice(idx, 1);
              return Promise.resolve(p);
            }),
            createQueryBuilder: jest.fn(() => ({
              andWhere: jest.fn().mockReturnThis(),
              orderBy: jest.fn().mockReturnThis(),
              addOrderBy: jest.fn().mockReturnThis(),
              getMany: jest.fn(() => Promise.resolve(posts)),
            })),
          },
        },
        {
          provide: getRepositoryToken(ForumComment),
          useValue: {
            find: jest.fn(() => Promise.resolve([])),
            findOne: jest.fn(() => Promise.resolve(null)),
            count: jest.fn(() => Promise.resolve(0)),
            create: jest.fn((d) => d),
            save: jest.fn((d) => Promise.resolve(d)),
            remove: jest.fn((d) => Promise.resolve(d)),
          },
        },
        {
          provide: getRepositoryToken(PostRating),
          useValue: {
            findOne: jest.fn(() => Promise.resolve(null)),
            create: jest.fn((d) => d),
            save: jest.fn((d) => Promise.resolve(d)),
          },
        },
        {
          provide: getRepositoryToken(SupportTicket),
          useValue: {
            create: jest.fn((d) => ({
              id: ticketId,
              createdAt: new Date(),
              updatedAt: new Date(),
              ...d,
            })),
            save: jest.fn((t) => {
              const idx = tickets.findIndex((x) => x.id === t.id);
              if (idx >= 0) tickets[idx] = t;
              else tickets.push(t);
              return Promise.resolve(t);
            }),
            findOne: jest.fn(({ where: { id } }) =>
              Promise.resolve(tickets.find((t) => t.id === id) ?? null),
            ),
            update: jest.fn(() => Promise.resolve({})),
            createQueryBuilder: jest.fn(() => ({
              orderBy: jest.fn().mockReturnThis(),
              andWhere: jest.fn().mockReturnThis(),
              getMany: jest.fn(() => Promise.resolve(tickets)),
            })),
          },
        },
        {
          provide: getRepositoryToken(TicketResponse),
          useValue: {
            create: jest.fn((d) => ({
              id: `resp-${responses.length + 1}`,
              createdAt: new Date(),
              ...d,
            })),
            save: jest.fn((r) => {
              responses.push(r);
              return Promise.resolve(r);
            }),
            find: jest.fn(() => Promise.resolve(responses)),
          },
        },
        {
          provide: getRepositoryToken(SolutionArticle),
          useValue: {
            create: jest.fn((d) => ({
              id: solutionId,
              createdAt: new Date(),
              updatedAt: new Date(),
              ...d,
            })),
            save: jest.fn((s) => {
              const idx = solutions.findIndex((x) => x.id === s.id);
              if (idx >= 0) solutions[idx] = s;
              else solutions.push(s);
              return Promise.resolve(s);
            }),
            findOne: jest.fn(({ where: { id } }) =>
              Promise.resolve(solutions.find((s) => s.id === id) ?? null),
            ),
            remove: jest.fn((s) => Promise.resolve(s)),
            createQueryBuilder: jest.fn(() => ({
              orderBy: jest.fn().mockReturnThis(),
              andWhere: jest.fn().mockReturnThis(),
              getMany: jest.fn(() => Promise.resolve(solutions)),
            })),
          },
        },
        {
          provide: getRepositoryToken(DiagnosticReport),
          useValue: {
            create: jest.fn((d) => ({
              id: reportId,
              generatedAt: new Date(),
              ...d,
            })),
            save: jest.fn((r) => {
              reports.push(r);
              return Promise.resolve(r);
            }),
            find: jest.fn(() => Promise.resolve(reports)),
            findOne: jest.fn(({ where: { id } }) =>
              Promise.resolve(reports.find((r) => r.id === id) ?? null),
            ),
            remove: jest.fn((r) => Promise.resolve(r)),
          },
        },
      ],
    }).compile();

    app = moduleRef.createNestApplication();
    app.setGlobalPrefix('api');
    app.useGlobalPipes(
      new ValidationPipe({
        whitelist: true,
        forbidNonWhitelisted: true,
        transform: true,
      }),
    );
    app.useGlobalFilters(new HttpExceptionFilter());
    await app.init();

    jwtService = moduleRef.get(JwtService);
    userToken = jwtService.sign({
      sub: userId,
      email: 'user@benchrig.dev',
      role: UserRole.User,
    });
    adminToken = jwtService.sign({
      sub: adminId,
      email: 'admin@benchrig.dev',
      role: UserRole.Admin,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects unauthenticated access to protected routes with 401', async () => {
    await request(app.getHttpServer()).get('/api/users').expect(401);
    await request(app.getHttpServer()).get('/api/tickets').expect(401);
    await request(app.getHttpServer()).get('/api/reports').expect(401);
  });

  it('forbids standard user from admin-only endpoints with 403', async () => {
    await request(app.getHttpServer())
      .get('/api/users')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${userToken}`)
      .expect(403);

    await request(app.getHttpServer())
      .post('/api/solutions')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'Test', body: 'Body' })
      .expect(403);
  });

  it('validates DTOs and returns 400 for invalid payloads', async () => {
    await request(app.getHttpServer())
      .post('/api/forum/posts')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: '', extraUnknownField: true })
      .expect(400);
  });

  it('supports forum CRUD, ticket workflow with isStaff, solutions, reports, and audit trail', async () => {
    // User creates forum post
    const postRes = await request(app.getHttpServer())
      .post('/api/forum/posts')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ title: 'BenchRig Test', body: 'Works!', tags: ['network'] })
      .expect(201);
    expect(postRes.body.id).toBe(postId);

    // User creates ticket
    await request(app.getHttpServer())
      .post('/api/tickets')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ subject: 'Help', body: 'Need support' })
      .expect(201);

    // Admin updates ticket status
    await request(app.getHttpServer())
      .patch(`/api/tickets/${ticketId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: TicketStatus.InProgress })
      .expect(200);

    // Admin posts response -> isStaff: true
    const respRes = await request(app.getHttpServer())
      .post(`/api/tickets/${ticketId}/responses`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ body: 'Looking into this' })
      .expect(201);
    expect(respRes.body.isStaff).toBe(true);

    // Admin creates solution
    await request(app.getHttpServer())
      .post('/api/solutions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Guide', body: 'Details', isPublished: true })
      .expect(201);

    // User creates report
    await request(app.getHttpServer())
      .post('/api/reports')
      .set('Authorization', `Bearer ${userToken}`)
      .send({ summary: 'Diagnostic OK', sections: [] })
      .expect(201);

    // Admin reads audit logs and verifies mutations were recorded
    const auditRes = await request(app.getHttpServer())
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(auditRes.body.total).toBeGreaterThanOrEqual(6);
  });
});
