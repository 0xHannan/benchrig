import {
  Column,
  CreateDateColumn,
  Entity,
  OneToMany,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { ForumPost } from './forum-post.entity';
import { ForumComment } from './forum-comment.entity';
import { PostRating } from './post-rating.entity';
import { SupportTicket } from './support-ticket.entity';
import { TicketResponse } from './ticket-response.entity';
import { SolutionArticle } from './solution-article.entity';
import { DiagnosticReport } from './diagnostic-report.entity';
import { AuditLog } from './audit-log.entity';

export enum UserRole {
  User = 'user',
  Admin = 'admin',
}

@Entity('users')
export class User {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 255, unique: true })
  email: string;

  @Column({ type: 'varchar', length: 255, select: false })
  passwordHash: string;

  @Column({ type: 'varchar', length: 100 })
  displayName: string;

  @Column({ type: 'varchar', length: 500, nullable: true })
  photoUrl: string | null;

  @Column({ type: 'enum', enum: UserRole, default: UserRole.User })
  role: UserRole;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @Column({ type: 'timestamptz', nullable: true })
  lastLoginAt: Date | null;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;

  @OneToMany(() => ForumPost, (post) => post.author)
  forumPosts: ForumPost[];

  @OneToMany(() => ForumComment, (comment) => comment.author)
  forumComments: ForumComment[];

  @OneToMany(() => PostRating, (rating) => rating.user)
  postRatings: PostRating[];

  @OneToMany(() => SupportTicket, (ticket) => ticket.author)
  supportTickets: SupportTicket[];

  @OneToMany(() => TicketResponse, (response) => response.author)
  ticketResponses: TicketResponse[];

  @OneToMany(() => SolutionArticle, (article) => article.author)
  solutionArticles: SolutionArticle[];

  @OneToMany(() => DiagnosticReport, (report) => report.owner)
  diagnosticReports: DiagnosticReport[];

  @OneToMany(() => AuditLog, (log) => log.actor)
  auditLogs: AuditLog[];
}
