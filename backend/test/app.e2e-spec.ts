import { INestApplication, ValidationPipe } from '@nestjs/common';
import { ConfigModule } from '@nestjs/config';
import { JwtModule, JwtService } from '@nestjs/jwt';
import { PassportModule } from '@nestjs/passport';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as request from 'supertest';
import { DataSource } from 'typeorm';
import { AuditController } from '../src/audit/audit.controller';
import { AuditService } from '../src/audit/audit.service';
import { JwtStrategy } from '../src/auth/jwt.strategy';
import { HttpExceptionFilter } from '../src/common/filters/http-exception.filter';
import { AuditLog } from '../src/database/entities/audit-log.entity';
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
import { NetworkController } from '../src/network/network.controller';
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

  const usersStore: User[] = [
    {
      id: userId,
      email: 'user@benchrig.dev',
      displayName: 'Standard User',
      role: UserRole.User,
      tokenVersion: 0,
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
      tokenVersion: 0,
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

  beforeAll(async () => {
    const postRepoMock = {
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
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn(() => Promise.resolve(posts)),
      })),
    };

    const commentRepoMock = {
      find: jest.fn(() => Promise.resolve([])),
      findOne: jest.fn(() => Promise.resolve(null)),
      count: jest.fn(() => Promise.resolve(0)),
      create: jest.fn((d) => d),
      save: jest.fn((d) => Promise.resolve(d)),
      remove: jest.fn((d) => Promise.resolve(d)),
    };

    const ratingRepoMock = {
      findOne: jest.fn(() => Promise.resolve(null)),
      create: jest.fn((d) => d),
      save: jest.fn((d) => Promise.resolve(d)),
    };

    const ticketRepoMock = {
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
        skip: jest.fn().mockReturnThis(),
        take: jest.fn().mockReturnThis(),
        getMany: jest.fn(() => Promise.resolve(tickets)),
      })),
    };

    const responseRepoMock = {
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
    };

    const dataSourceMock = {
      transaction: jest.fn(async (cb: (manager: any) => Promise<any>) => {
        const manager = {
          getRepository: (entity: any) => {
            if (entity === ForumPost) return postRepoMock;
            if (entity === ForumComment) return commentRepoMock;
            if (entity === PostRating) return ratingRepoMock;
            if (entity === SupportTicket) return ticketRepoMock;
            if (entity === TicketResponse) return responseRepoMock;
            return null;
          },
        };
        return cb(manager);
      }),
    };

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
        NetworkController,
        UsersController,
        ForumController,
        TicketsController,
        SolutionsController,
      ],
      providers: [
        JwtStrategy,
        AuditService,
        UsersService,
        ForumService,
        TicketsService,
        SolutionsService,
        { provide: DataSource, useValue: dataSourceMock },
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
              skip: jest.fn().mockReturnThis(),
              take: jest.fn().mockReturnThis(),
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
        { provide: getRepositoryToken(ForumPost), useValue: postRepoMock },
        { provide: getRepositoryToken(ForumComment), useValue: commentRepoMock },
        { provide: getRepositoryToken(PostRating), useValue: ratingRepoMock },
        { provide: getRepositoryToken(SupportTicket), useValue: ticketRepoMock },
        { provide: getRepositoryToken(TicketResponse), useValue: responseRepoMock },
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
              addOrderBy: jest.fn().mockReturnThis(),
              andWhere: jest.fn().mockReturnThis(),
              skip: jest.fn().mockReturnThis(),
              take: jest.fn().mockReturnThis(),
              getMany: jest.fn(() => Promise.resolve(solutions)),
            })),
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
      tokenVersion: 0,
    });
    adminToken = jwtService.sign({
      sub: adminId,
      email: 'admin@benchrig.dev',
      role: UserRole.Admin,
      tokenVersion: 0,
    });
  });

  afterAll(async () => {
    await app.close();
  });

  it('rejects unauthenticated access to protected routes with 401', async () => {
    await request(app.getHttpServer()).get('/api/users').expect(401);
    await request(app.getHttpServer()).get('/api/tickets').expect(401);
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

  it('supports forum CRUD, ticket workflow with isStaff, solutions, and audit trail', async () => {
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
      .send({ subject: 'Help', category: 'network', body: 'Need support' })
      .expect(201);

    // Admin updates ticket status
    await request(app.getHttpServer())
      .patch(`/api/tickets/${ticketId}/status`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ status: TicketStatus.Closed })
      .expect(200);

    // Admin posts response -> isStaff: true
    const respRes = await request(app.getHttpServer())
      .post(`/api/tickets/${ticketId}/responses`)
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ body: 'Looking into this' })
      .expect(201);
    expect(respRes.body.isStaff).toBe(true);

    // Admin creates solution
    const solRes = await request(app.getHttpServer())
      .post('/api/solutions')
      .set('Authorization', `Bearer ${adminToken}`)
      .send({ title: 'Guide', body: 'Details', isPublished: true, isPinned: true })
      .expect(201);
    expect(solRes.body.isPinned).toBe(true);

    // Network time calibration endpoint
    const timeRes = await request(app.getHttpServer())
      .get('/api/network/time')
      .expect(200);
    expect(typeof timeRes.body.serverTimeMs).toBe('number');

    // Network download returns Content-Encoding: identity
    const downRes = await request(app.getHttpServer())
      .get('/api/network/down?bytes=64')
      .expect(200);
    expect(downRes.headers['content-encoding']).toBe('identity');

    // Admin reads audit logs and verifies mutations were recorded
    const auditRes = await request(app.getHttpServer())
      .get('/api/audit-logs')
      .set('Authorization', `Bearer ${adminToken}`)
      .expect(200);
    expect(auditRes.body.total).toBeGreaterThanOrEqual(5);
  });
});
