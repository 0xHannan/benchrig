import {
  Check,
  Column,
  CreateDateColumn,
  Entity,
  JoinColumn,
  ManyToOne,
  PrimaryGeneratedColumn,
  Unique,
} from 'typeorm';
import { ForumPost } from './forum-post.entity';
import { User } from './user.entity';

@Entity('post_ratings')
@Unique(['postId', 'userId'])
@Check(`"stars" >= 1 AND "stars" <= 5`)
export class PostRating {
  @PrimaryGeneratedColumn('uuid')
  id: string;

  @Column({ type: 'uuid' })
  postId: string;

  @ManyToOne(() => ForumPost, (post) => post.ratings, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'postId' })
  post: ForumPost;

  @Column({ type: 'uuid' })
  userId: string;

  @ManyToOne(() => User, (user) => user.postRatings, {
    onDelete: 'CASCADE',
  })
  @JoinColumn({ name: 'userId' })
  user: User;

  @Column({ type: 'int' })
  stars: number;

  @CreateDateColumn({ type: 'timestamptz' })
  createdAt: Date;
}
