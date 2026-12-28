import { Module } from '@nestjs/common';
import { ConfigModule, ConfigService } from '@nestjs/config';
import { TypeOrmModule } from '@nestjs/typeorm';
import {
  AuditLog,
  ForumComment,
  ForumPost,
  PostRating,
  SolutionArticle,
  SupportTicket,
  TicketResponse,
  User,
} from './entities';

export const ALL_ENTITIES = [
  User,
  ForumPost,
  ForumComment,
  PostRating,
  SupportTicket,
  TicketResponse,
  SolutionArticle,
  AuditLog,
];

@Module({
  imports: [
    TypeOrmModule.forRootAsync({
      imports: [ConfigModule],
      inject: [ConfigService],
      useFactory: (config: ConfigService) => {
        const databaseUrl = config.get<string>('DATABASE_URL');
        const isProd = config.get<string>('NODE_ENV') === 'production';
        const syncEnv = config.get<string>('DB_SYNCHRONIZE');
        const synchronize =
          syncEnv !== undefined ? syncEnv === 'true' : !isProd;

        if (databaseUrl) {
          return {
            type: 'postgres' as const,
            url: databaseUrl,
            entities: ALL_ENTITIES,
            synchronize,
            ssl:
              config.get<string>('DB_SSL') === 'true'
                ? { rejectUnauthorized: false }
                : false,
          };
        }

        return {
          type: 'postgres' as const,
          host: config.get<string>('DB_HOST', 'localhost'),
          port: parseInt(config.get<string>('DB_PORT', '5432'), 10),
          username: config.get<string>('DB_USERNAME', 'postgres'),
          password: config.get<string>('DB_PASSWORD', 'postgres'),
          database: config.get<string>('DB_NAME', 'benchrig'),
          entities: ALL_ENTITIES,
          synchronize,
        };
      },
    }),
  ],
  exports: [TypeOrmModule],
})
export class DatabaseModule {}
