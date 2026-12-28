import 'dotenv/config';
import 'reflect-metadata';
import { DataSource } from 'typeorm';
import { ALL_ENTITIES } from './database.module';
import { join } from 'path';

const databaseUrl = process.env.DATABASE_URL;
const isProd = process.env.NODE_ENV === 'production';

export const AppDataSource = new DataSource(
  databaseUrl
    ? {
        type: 'postgres',
        url: databaseUrl,
        entities: ALL_ENTITIES,
        migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
        synchronize: false,
        ssl:
          process.env.DB_SSL === 'true'
            ? { rejectUnauthorized: false }
            : false,
      }
    : {
        type: 'postgres',
        host: process.env.DB_HOST || 'localhost',
        port: parseInt(process.env.DB_PORT || '5432', 10),
        username: process.env.DB_USERNAME || 'postgres',
        password: process.env.DB_PASSWORD || 'postgres',
        database: process.env.DB_NAME || 'benchrig',
        entities: ALL_ENTITIES,
        migrations: [join(__dirname, 'migrations', '*{.ts,.js}')],
        synchronize: false,
        ssl:
          isProd && process.env.DB_SSL === 'true'
            ? { rejectUnauthorized: false }
            : false,
      },
);
