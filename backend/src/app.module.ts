import { Logger, Module, OnModuleInit } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { APP_GUARD } from '@nestjs/core';
import { ThrottlerGuard, ThrottlerModule } from '@nestjs/throttler';
import { DataSource } from 'typeorm';
import { AuditModule } from './audit/audit.module';
import { AuthModule } from './auth/auth.module';
import { DatabaseModule } from './database/database.module';
import { seedDatabase } from './database/seed';
import { HealthModule } from './health/health.module';
import { NetworkModule } from './network/network.module';
import { ForumModule } from './forum/forum.module';
import { SolutionsModule } from './solutions/solutions.module';
import { TicketsModule } from './tickets/tickets.module';
import { UsersModule } from './users/users.module';

@Module({
  imports: [
    ConfigModule.forRoot({ isGlobal: true }),
    ThrottlerModule.forRoot([
      {
        ttl: 60_000,
        limit: 120,
      },
    ]),
    DatabaseModule,
    AuditModule,
    AuthModule,
    HealthModule,
    NetworkModule,
    UsersModule,
    ForumModule,
    TicketsModule,
    SolutionsModule,
  ],
  providers: [
    {
      provide: APP_GUARD,
      useClass: ThrottlerGuard,
    },
  ],
})
export class AppModule implements OnModuleInit {
  private readonly logger = new Logger(AppModule.name);

  constructor(
    private readonly configService: ConfigService,
    private readonly dataSource: DataSource,
  ) {}

  async onModuleInit() {
    if (this.configService.get<string>('AUTO_SEED') === 'true') {
      try {
        await seedDatabase(this.dataSource, this.logger);
      } catch (err) {
        this.logger.error('AUTO_SEED failed on startup', err);
      }
    }
  }
}
