import { MigrationInterface, QueryRunner } from 'typeorm';

export class InitialSchema1735387200000 implements MigrationInterface {
  name = 'InitialSchema1735387200000';

  public async up(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`CREATE EXTENSION IF NOT EXISTS "uuid-ossp"`);

    await queryRunner.query(
      `CREATE TYPE "public"."users_role_enum" AS ENUM('user', 'admin')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."support_tickets_status_enum" AS ENUM('open', 'in_progress', 'resolved', 'closed')`,
    );
    await queryRunner.query(
      `CREATE TYPE "public"."solution_articles_category_enum" AS ENUM('network', 'mouse', 'keyboard', 'audio', 'monitor', 'compute', 'general')`,
    );

    await queryRunner.query(`
      CREATE TABLE "users" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "email" character varying(255) NOT NULL,
        "passwordHash" character varying(255) NOT NULL,
        "displayName" character varying(100) NOT NULL,
        "photoUrl" character varying(500),
        "role" "public"."users_role_enum" NOT NULL DEFAULT 'user',
        "tokenVersion" integer NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "lastLoginAt" TIMESTAMP WITH TIME ZONE,
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "UQ_users_email" UNIQUE ("email"),
        CONSTRAINT "PK_users_id" PRIMARY KEY ("id")
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "forum_posts" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "title" character varying(200) NOT NULL,
        "body" text NOT NULL,
        "authorId" uuid,
        "authorName" character varying(100) NOT NULL,
        "tags" jsonb NOT NULL DEFAULT '[]',
        "avgRating" double precision NOT NULL DEFAULT 0,
        "ratingCount" integer NOT NULL DEFAULT 0,
        "commentCount" integer NOT NULL DEFAULT 0,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_forum_posts_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_forum_posts_authorId" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_forum_posts_authorId" ON "forum_posts" ("authorId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "forum_comments" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "postId" uuid NOT NULL,
        "authorId" uuid,
        "authorName" character varying(100) NOT NULL,
        "parentCommentId" uuid,
        "depth" integer NOT NULL DEFAULT 0,
        "body" text NOT NULL,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_forum_comments_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_forum_comments_postId" FOREIGN KEY ("postId") REFERENCES "forum_posts"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_forum_comments_authorId" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION,
        CONSTRAINT "FK_forum_comments_parentCommentId" FOREIGN KEY ("parentCommentId") REFERENCES "forum_comments"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_forum_comments_postId" ON "forum_comments" ("postId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "post_ratings" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "postId" uuid NOT NULL,
        "userId" uuid NOT NULL,
        "stars" integer NOT NULL,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "CHK_post_ratings_stars" CHECK ("stars" >= 1 AND "stars" <= 5),
        CONSTRAINT "UQ_post_ratings_post_user" UNIQUE ("postId", "userId"),
        CONSTRAINT "PK_post_ratings_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_post_ratings_postId" FOREIGN KEY ("postId") REFERENCES "forum_posts"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_post_ratings_userId" FOREIGN KEY ("userId") REFERENCES "users"("id") ON DELETE CASCADE ON UPDATE NO ACTION
      )
    `);

    await queryRunner.query(`
      CREATE TABLE "support_tickets" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "subject" character varying(200) NOT NULL,
        "category" character varying(64),
        "body" text NOT NULL,
        "authorId" uuid,
        "authorName" character varying(100) NOT NULL,
        "status" "public"."support_tickets_status_enum" NOT NULL DEFAULT 'open',
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_support_tickets_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_support_tickets_authorId" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_support_tickets_authorId" ON "support_tickets" ("authorId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_support_tickets_status" ON "support_tickets" ("status")`,
    );

    await queryRunner.query(`
      CREATE TABLE "ticket_responses" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "ticketId" uuid NOT NULL,
        "authorId" uuid,
        "authorName" character varying(100) NOT NULL,
        "body" text NOT NULL,
        "isStaff" boolean NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_ticket_responses_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_ticket_responses_ticketId" FOREIGN KEY ("ticketId") REFERENCES "support_tickets"("id") ON DELETE CASCADE ON UPDATE NO ACTION,
        CONSTRAINT "FK_ticket_responses_authorId" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_ticket_responses_ticketId" ON "ticket_responses" ("ticketId")`,
    );

    await queryRunner.query(`
      CREATE TABLE "solution_articles" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "title" character varying(200) NOT NULL,
        "body" text NOT NULL,
        "category" "public"."solution_articles_category_enum" NOT NULL DEFAULT 'general',
        "tags" jsonb NOT NULL DEFAULT '[]',
        "authorId" uuid,
        "authorName" character varying(100) NOT NULL,
        "isPublished" boolean NOT NULL DEFAULT false,
        "isPinned" boolean NOT NULL DEFAULT false,
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        "updatedAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_solution_articles_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_solution_articles_authorId" FOREIGN KEY ("authorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_solution_articles_category" ON "solution_articles" ("category")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_solution_articles_isPublished" ON "solution_articles" ("isPublished")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_solution_articles_isPinned" ON "solution_articles" ("isPinned")`,
    );

    await queryRunner.query(`
      CREATE TABLE "audit_logs" (
        "id" uuid NOT NULL DEFAULT uuid_generate_v4(),
        "actorId" uuid,
        "actorEmail" character varying(255),
        "actorRole" character varying(50),
        "action" character varying(120) NOT NULL,
        "entityType" character varying(80),
        "entityId" character varying(120),
        "metadata" jsonb,
        "ipAddress" character varying(64),
        "createdAt" TIMESTAMP WITH TIME ZONE NOT NULL DEFAULT now(),
        CONSTRAINT "PK_audit_logs_id" PRIMARY KEY ("id"),
        CONSTRAINT "FK_audit_logs_actorId" FOREIGN KEY ("actorId") REFERENCES "users"("id") ON DELETE SET NULL ON UPDATE NO ACTION
      )
    `);
    await queryRunner.query(
      `CREATE INDEX "IDX_audit_logs_actorId" ON "audit_logs" ("actorId")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_audit_logs_action" ON "audit_logs" ("action")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_audit_logs_entityType" ON "audit_logs" ("entityType")`,
    );
    await queryRunner.query(
      `CREATE INDEX "IDX_audit_logs_createdAt" ON "audit_logs" ("createdAt")`,
    );
  }

  public async down(queryRunner: QueryRunner): Promise<void> {
    await queryRunner.query(`DROP TABLE IF EXISTS "audit_logs"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "solution_articles"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "ticket_responses"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "support_tickets"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "post_ratings"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "forum_comments"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "forum_posts"`);
    await queryRunner.query(`DROP TABLE IF EXISTS "users"`);
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."solution_articles_category_enum"`,
    );
    await queryRunner.query(
      `DROP TYPE IF EXISTS "public"."support_tickets_status_enum"`,
    );
    await queryRunner.query(`DROP TYPE IF EXISTS "public"."users_role_enum"`);
  }
}
