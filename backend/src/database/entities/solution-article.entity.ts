import {
  Column,
  CreateDateColumn,
  Entity,
  Index,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  UpdateDateColumn,
} from 'typeorm';
import { User } from './user.entity';

export enum ArticleCategory {
  Network = 'network',
  Mouse = 'mouse',
  Keyboard = 'keyboard',
  Audio = 'audio',
  Monitor = 'monitor',
  Compute = 'compute',
  General = 'general',
}

@Entity('solution_articles')
export class SolutionArticle {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'varchar', length: 200 })
  title: string;

  @Column({ type: 'text' })
  body: string;

  @Index()
  @Column({
    type: 'enum',
    enum: ArticleCategory,
    default: ArticleCategory.General,
  })
  category: ArticleCategory;

  @Column({ type: 'jsonb', default: () => "'[]'" })
  tags: string[];

  @Column({ type: 'uuid', nullable: true })
  authorId: string | null;

  @ManyToOne(() => User, (user) => user.solutionArticles, {
    nullable: true,
    onDelete: 'SET NULL',
  })
  @JoinColumn({ name: 'authorId' })
  author: User | null;

  @Column({ type: 'varchar', length: 100 })
  authorName: string;

  @Index()
  @Column({ type: 'boolean', default: false })
  isPublished: boolean;

  @Index()
  @Column({ type: 'boolean', default: false })
  isPinned: boolean;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;

  @UpdateDateColumn({ type: 'timestamptz' })
  updatedAt: Date;
}
