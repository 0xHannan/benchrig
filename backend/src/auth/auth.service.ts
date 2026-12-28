import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { DataSource, Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { AuditLog } from '../database/entities/audit-log.entity';
import { User, UserRole } from '../database/entities/user.entity';
import { ChangePasswordDto } from './dto/change-password.dto';
import { LoginDto } from './dto/login.dto';
import { RegisterDto } from './dto/register.dto';
import { UpdateProfileDto } from './dto/update-profile.dto';

const BCRYPT_ROUNDS = 12;

@Injectable()
export class AuthService {
  constructor(
    @InjectRepository(User)
    private readonly usersRepo: Repository<User>,
    private readonly jwtService: JwtService,
    private readonly auditService: AuditService,
    private readonly dataSource: DataSource,
  ) {}

  private sanitizeUser(user: User) {
    return {
      id: user.id,
      email: user.email,
      displayName: user.displayName,
      photoUrl: user.photoUrl,
      role: user.role,
      createdAt: user.createdAt,
      lastLoginAt: user.lastLoginAt,
      updatedAt: user.updatedAt,
    };
  }

  private async signToken(user: User): Promise<string> {
    return this.jwtService.signAsync({
      sub: user.id,
      email: user.email,
      role: user.role,
      tokenVersion: user.tokenVersion ?? 0,
    });
  }

  async register(dto: RegisterDto, ipAddress?: string) {
    const email = dto.email.trim().toLowerCase();
    const existing = await this.usersRepo.findOne({ where: { email } });
    if (existing) {
      throw new ConflictException('Email is already registered');
    }

    const passwordHash = await bcrypt.hash(dto.password, BCRYPT_ROUNDS);
    const user = this.usersRepo.create({
      email,
      passwordHash,
      displayName: dto.displayName.trim(),
      role: UserRole.User,
      lastLoginAt: new Date(),
    });
    const saved = await this.usersRepo.save(user);
    const accessToken = await this.signToken(saved);

    await this.auditService.record({
      actorId: saved.id,
      actorEmail: saved.email,
      actorRole: saved.role,
      action: 'auth.register',
      entityType: 'user',
      entityId: saved.id,
      metadata: { displayName: saved.displayName },
      ipAddress,
    });

    return {
      accessToken,
      user: this.sanitizeUser(saved),
    };
  }

  async login(dto: LoginDto, ipAddress?: string) {
    const email = dto.email.trim().toLowerCase();
    const user = await this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.email = :email', { email })
      .getOne();

    if (!user) {
      throw new UnauthorizedException('Invalid email or password');
    }

    const valid = await bcrypt.compare(dto.password, user.passwordHash);
    if (!valid) {
      throw new UnauthorizedException('Invalid email or password');
    }

    user.lastLoginAt = new Date();
    const saved = await this.usersRepo.save(user);
    const accessToken = await this.signToken(saved);

    await this.auditService.record({
      actorId: saved.id,
      actorEmail: saved.email,
      actorRole: saved.role,
      action: 'auth.login',
      entityType: 'user',
      entityId: saved.id,
      ipAddress,
    });

    return {
      accessToken,
      user: this.sanitizeUser(saved),
    };
  }

  async logout(currentUser: RequestUser, ipAddress?: string) {
    await this.usersRepo.increment({ id: currentUser.id }, 'tokenVersion', 1);

    await this.auditService.record({
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      actorRole: currentUser.role,
      action: 'auth.logout',
      entityType: 'user',
      entityId: currentUser.id,
      ipAddress,
    });

    return { message: 'Logged out successfully' };
  }

  async getMe(userId: string) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }
    return this.sanitizeUser(user);
  }

  async updateProfile(
    userId: string,
    dto: UpdateProfileDto,
    ipAddress?: string,
  ) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    if (dto.displayName !== undefined) {
      user.displayName = dto.displayName.trim();
    }
    if (dto.photoUrl !== undefined) {
      user.photoUrl = dto.photoUrl;
    }

    const saved = await this.usersRepo.save(user);

    await this.auditService.record({
      actorId: saved.id,
      actorEmail: saved.email,
      actorRole: saved.role,
      action: 'auth.profile.update',
      entityType: 'user',
      entityId: saved.id,
      metadata: {
        displayName: saved.displayName,
        photoUrlUpdated: dto.photoUrl !== undefined,
      },
      ipAddress,
    });

    return this.sanitizeUser(saved);
  }

  async changePassword(
    userId: string,
    dto: ChangePasswordDto,
    ipAddress?: string,
  ) {
    const user = await this.usersRepo
      .createQueryBuilder('user')
      .addSelect('user.passwordHash')
      .where('user.id = :id', { id: userId })
      .getOne();

    if (!user) {
      throw new NotFoundException('User not found');
    }

    const matches = await bcrypt.compare(
      dto.currentPassword,
      user.passwordHash,
    );
    if (!matches) {
      throw new UnauthorizedException('Current password is incorrect');
    }

    user.passwordHash = await bcrypt.hash(dto.newPassword, BCRYPT_ROUNDS);
    user.tokenVersion = (user.tokenVersion ?? 0) + 1;
    await this.usersRepo.save(user);

    await this.auditService.record({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'auth.password.change',
      entityType: 'user',
      entityId: user.id,
      ipAddress,
    });

    return { message: 'Password updated successfully' };
  }

  async deleteAccount(userId: string, ipAddress?: string) {
    await this.dataSource.transaction(async (manager) => {
      const userRepo = manager.getRepository(User);
      const auditRepo = manager.getRepository(AuditLog);

      const user = await userRepo.findOne({ where: { id: userId } });
      if (!user) {
        throw new NotFoundException('User not found');
      }

      const auditEntry = auditRepo.create({
        actorId: user.id,
        actorEmail: user.email,
        actorRole: user.role,
        action: 'auth.account.delete',
        entityType: 'user',
        entityId: user.id,
        metadata: null,
        ipAddress: ipAddress ?? null,
      });
      await auditRepo.save(auditEntry);

      await userRepo.delete(user.id);
    });

    return { message: 'Account deleted successfully' };
  }
}
