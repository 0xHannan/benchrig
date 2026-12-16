import {
  ConflictException,
  Injectable,
  NotFoundException,
  UnauthorizedException,
} from '@nestjs/common';
import { JwtService } from '@nestjs/jwt';
import { InjectRepository } from '@nestjs/typeorm';
import * as bcrypt from 'bcrypt';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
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
      entityType: 'User',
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
      entityType: 'User',
      entityId: saved.id,
      ipAddress,
    });

    return {
      accessToken,
      user: this.sanitizeUser(saved),
    };
  }

  async logout(currentUser: RequestUser, ipAddress?: string) {
    await this.auditService.record({
      actorId: currentUser.id,
      actorEmail: currentUser.email,
      actorRole: currentUser.role,
      action: 'auth.logout',
      entityType: 'User',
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
      entityType: 'User',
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
    await this.usersRepo.save(user);

    await this.auditService.record({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'auth.password.change',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
    });

    return { message: 'Password updated successfully' };
  }

  async deleteAccount(userId: string, ipAddress?: string) {
    const user = await this.usersRepo.findOne({ where: { id: userId } });
    if (!user) {
      throw new NotFoundException('User not found');
    }

    await this.auditService.record({
      actorId: user.id,
      actorEmail: user.email,
      actorRole: user.role,
      action: 'auth.account.delete',
      entityType: 'User',
      entityId: user.id,
      ipAddress,
    });

    await this.usersRepo.delete(user.id);
    return { message: 'Account deleted successfully' };
  }
}
