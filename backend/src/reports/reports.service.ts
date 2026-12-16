import {
  ForbiddenException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import { InjectRepository } from '@nestjs/typeorm';
import { Repository } from 'typeorm';
import { AuditService } from '../audit/audit.service';
import { RequestUser } from '../common/decorators/current-user.decorator';
import { DiagnosticReport } from '../database/entities/diagnostic-report.entity';
import { UserRole } from '../database/entities/user.entity';
import { CreateReportDto } from './dto/create-report.dto';

@Injectable()
export class ReportsService {
  constructor(
    @InjectRepository(DiagnosticReport)
    private readonly reportRepo: Repository<DiagnosticReport>,
    private readonly auditService: AuditService,
  ) {}

  async findAll(actor: RequestUser): Promise<DiagnosticReport[]> {
    return this.reportRepo.find({
      where: { ownerId: actor.id },
      order: { generatedAt: 'DESC' },
    });
  }

  async findOne(id: string, actor: RequestUser): Promise<DiagnosticReport> {
    const report = await this.reportRepo.findOne({ where: { id } });
    if (!report) {
      throw new NotFoundException('Diagnostic report not found');
    }

    this.assertOwnerOrAdmin(report.ownerId, actor);
    return report;
  }

  async create(
    dto: CreateReportDto,
    actor: RequestUser,
    ipAddress?: string,
  ): Promise<DiagnosticReport> {
    const report = this.reportRepo.create({
      ownerId: actor.id,
      summary: dto.summary ?? '',
      speed: dto.speed ?? null,
      stability: dto.stability ?? null,
      click: dto.click ?? null,
      mousePolling: dto.mousePolling ?? null,
      typing: dto.typing ?? null,
      refreshRate: dto.refreshRate ?? null,
      benchmarks: dto.benchmarks ?? null,
      sections: dto.sections ?? [],
    });

    const saved = await this.reportRepo.save(report);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'REPORT_CREATED',
      entityType: 'diagnostic_report',
      entityId: saved.id,
      metadata: {
        summary: saved.summary,
        sectionCount: saved.sections.length,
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
    const report = await this.reportRepo.findOne({ where: { id } });
    if (!report) {
      throw new NotFoundException('Diagnostic report not found');
    }

    this.assertOwnerOrAdmin(report.ownerId, actor);

    await this.reportRepo.remove(report);

    await this.auditService.record({
      actorId: actor.id,
      actorEmail: actor.email,
      actorRole: actor.role,
      action: 'REPORT_DELETED',
      entityType: 'diagnostic_report',
      entityId: id,
      metadata: { summary: report.summary },
      ipAddress: ipAddress ?? null,
    });

    return { deleted: true, id };
  }

  private assertOwnerOrAdmin(ownerId: string, actor: RequestUser): void {
    if (actor.role === UserRole.Admin) {
      return;
    }
    if (ownerId !== actor.id) {
      throw new ForbiddenException(
        'You do not have permission to access this report',
      );
    }
  }
}
