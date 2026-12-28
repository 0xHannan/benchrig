import {
  ConflictException,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { ConfigService } from '@nestjs/config';
import { JwtService } from '@nestjs/jwt';
import { Test } from '@nestjs/testing';
import { getRepositoryToken } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { AuditLog } from '../database/entities/audit-log.entity';
import { User, UserRole } from '../database/entities/user.entity';
import { AuthService } from './auth.service';
import { JwtStrategy } from './jwt.strategy';

describe('AuthService', () => {
  let service: AuthService;
  let jwtStrategy: JwtStrategy;

  const mockUserRepo = {
    findOne: jest.fn(),
    create: jest.fn((d) => ({
      id: 'user-1',
      tokenVersion: 0,
      createdAt: new Date(),
      updatedAt: new Date(),
      photoUrl: null,
      ...d,
    })),
    save: jest.fn((e) => Promise.resolve(e)),
    increment: jest.fn().mockResolvedValue({ affected: 1 }),
    delete: jest.fn().mockResolvedValue({ affected: 1 }),
    createQueryBuilder: jest.fn(),
  };

  const mockAuditRepo = {
    create: jest.fn((d) => ({ id: 'audit-1', ...d })),
    save: jest.fn((e) => Promise.resolve(e)),
  };

  const mockDataSource = {
    transaction: jest.fn(async (cb: (manager: any) => Promise<any>) => {
      const manager = {
        getRepository: (entity: any) => {
          if (entity === User) return mockUserRepo;
          if (entity === AuditLog) return mockAuditRepo;
          return null;
        },
      };
      return cb(manager);
    }),
  };

  const mockJwtService = {
    signAsync: jest.fn().mockResolvedValue('signed-jwt-token'),
  };

  const mockAuditService = {
    record: jest.fn().mockResolvedValue({}),
  };

  const mockConfigService = {
    get: jest.fn((key: string, fallback?: string) => {
      if (key === 'JWT_SECRET') return 'test-secret-key-not-for-prod-12345';
      if (key === 'NODE_ENV') return 'test';
      return fallback;
    }),
  };

  beforeEach(async () => {
    jest.clearAllMocks();
    const moduleRef = await Test.createTestingModule({
      providers: [
        AuthService,
        JwtStrategy,
        { provide: getRepositoryToken(User), useValue: mockUserRepo },
        { provide: JwtService, useValue: mockJwtService },
        { provide: AuditService, useValue: mockAuditService },
        { provide: DataSource, useValue: mockDataSource },
        { provide: ConfigService, useValue: mockConfigService },
      ],
    }).compile();

    service = moduleRef.get(AuthService);
    jwtStrategy = moduleRef.get(JwtStrategy);
  });

  it('registers a new user, hashes password, embeds tokenVersion, and records user audit', async () => {
    mockUserRepo.findOne.mockResolvedValue(null);

    const result = await service.register(
      {
        email: 'NewUser@BenchRig.dev',
        password: 'Password123!',
        displayName: 'New User',
      },
      '127.0.0.1',
    );

    expect(result.accessToken).toBe('signed-jwt-token');
    expect(result.user.email).toBe('newuser@benchrig.dev');
    expect(result.user.role).toBe(UserRole.User);
    expect(mockJwtService.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({
        sub: 'user-1',
        email: 'newuser@benchrig.dev',
        role: UserRole.User,
        tokenVersion: 0,
      }),
    );
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'auth.register',
        entityType: 'user',
      }),
    );
  });

  it('rejects duplicate email registration with ConflictException', async () => {
    mockUserRepo.findOne.mockResolvedValue({ id: 'existing' });

    await expect(
      service.register({
        email: 'dup@benchrig.dev',
        password: 'Password123!',
        displayName: 'Dup',
      }),
    ).rejects.toThrow(ConflictException);
  });

  it('logs in valid user and rejects wrong password', async () => {
    const hash = await bcrypt.hash('CorrectPass123!', 4);
    const qb = {
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue({
        id: 'user-1',
        email: 'user@benchrig.dev',
        displayName: 'User',
        role: UserRole.User,
        passwordHash: hash,
        tokenVersion: 2,
      }),
    };
    mockUserRepo.createQueryBuilder.mockReturnValue(qb);

    await expect(
      service.login({
        email: 'user@benchrig.dev',
        password: 'WrongPassword!',
      }),
    ).rejects.toThrow(UnauthorizedException);

    const ok = await service.login(
      { email: 'user@benchrig.dev', password: 'CorrectPass123!' },
      '127.0.0.1',
    );
    expect(ok.accessToken).toBe('signed-jwt-token');
    expect(mockJwtService.signAsync).toHaveBeenCalledWith(
      expect.objectContaining({ tokenVersion: 2 }),
    );
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'auth.login',
        entityType: 'user',
      }),
    );
  });

  it('increments tokenVersion on logout and records audit log', async () => {
    const res = await service.logout(
      {
        id: 'user-1',
        email: 'user@benchrig.dev',
        displayName: 'User',
        role: UserRole.User,
      },
      '127.0.0.1',
    );
    expect(res.message).toBe('Logged out successfully');
    expect(mockUserRepo.increment).toHaveBeenCalledWith(
      { id: 'user-1' },
      'tokenVersion',
      1,
    );
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'auth.logout',
        entityType: 'user',
      }),
    );
  });

  it('rejects JWT in JwtStrategy.validate when tokenVersion does not match', async () => {
    mockUserRepo.findOne.mockResolvedValue({
      id: 'user-1',
      email: 'user@benchrig.dev',
      displayName: 'User',
      role: UserRole.User,
      tokenVersion: 1,
    });

    await expect(
      jwtStrategy.validate({
        sub: 'user-1',
        email: 'user@benchrig.dev',
        role: UserRole.User,
        tokenVersion: 0,
      }),
    ).rejects.toThrow(UnauthorizedException);

    const valid = await jwtStrategy.validate({
      sub: 'user-1',
      email: 'user@benchrig.dev',
      role: UserRole.User,
      tokenVersion: 1,
    });
    expect(valid.id).toBe('user-1');
  });

  it('changes password and increments tokenVersion', async () => {
    const hash = await bcrypt.hash('OldPass123!', 4);
    const userRecord = {
      id: 'user-1',
      email: 'user@benchrig.dev',
      role: UserRole.User,
      passwordHash: hash,
      tokenVersion: 0,
    };
    mockUserRepo.createQueryBuilder.mockReturnValue({
      addSelect: jest.fn().mockReturnThis(),
      where: jest.fn().mockReturnThis(),
      getOne: jest.fn().mockResolvedValue(userRecord),
    });

    await expect(
      service.changePassword('user-1', {
        currentPassword: 'WrongOldPassword!',
        newPassword: 'NewPassword123!',
      }),
    ).rejects.toThrow(UnauthorizedException);

    const res = await service.changePassword('user-1', {
      currentPassword: 'OldPass123!',
      newPassword: 'NewPassword123!',
    });
    expect(res.message).toBe('Password updated successfully');
    expect(userRecord.tokenVersion).toBe(1);
    expect(mockAuditService.record).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'auth.password.change',
        entityType: 'user',
      }),
    );
  });

  it('deletes account and writes audit inside a single transaction', async () => {
    mockUserRepo.findOne.mockResolvedValue({
      id: 'user-1',
      email: 'user@benchrig.dev',
      role: UserRole.User,
    });

    const res = await service.deleteAccount('user-1', '127.0.0.1');
    expect(res.message).toBe('Account deleted successfully');
    expect(mockDataSource.transaction).toHaveBeenCalledTimes(1);
    expect(mockAuditRepo.save).toHaveBeenCalledWith(
      expect.objectContaining({
        action: 'auth.account.delete',
        entityType: 'user',
        entityId: 'user-1',
      }),
    );
    expect(mockUserRepo.delete).toHaveBeenCalledWith('user-1');

    mockUserRepo.findOne.mockResolvedValue(null);
    await expect(service.deleteAccount('missing')).rejects.toThrow(
      NotFoundException,
    );
  });
});
