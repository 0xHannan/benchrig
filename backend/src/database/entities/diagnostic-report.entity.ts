import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
} from 'typeorm';
import { User } from './user.entity';

@Entity('diagnostic_reports')
export class DiagnosticReport {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Index()
  @Column({ type: 'uuid' })
  ownerId: string;

  @ManyToOne(() => User, (user) => user.diagnosticReports, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'ownerId' })
  owner: User;

  @Column({ type: 'text', default: '' })
  summary: string;

  @Column({ type: 'jsonb', nullable: true })
  speed: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true })
  stability: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true })
  click: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true })
  mousePolling: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true })
  typing: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true })
  refreshRate: Record<string, any> | null;

  @Column({ type: 'jsonb', nullable: true })
  benchmarks: Record<string, any> | null;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  sections: Array<Record<string, any>>;

  @CreateDateColumn({ type: 'timestamptz' })
  generatedAt: Date;
}
