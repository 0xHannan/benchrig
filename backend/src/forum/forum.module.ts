import { Module } from '@nestjs/common';
import { TypeOrmModule } from '@nestjs/typeorm';
import { ForumComment } from '../database/entities/forum-comment.entity';
import { ForumPost } from '../database/entities/forum-post.entity';
import { PostRating } from '../database/entities/post-rating.entity';
import { ForumController } from './forum.controller';
import { ForumService } from './forum.service';

@Module({
  imports: [TypeOrmModule.forFeature([ForumPost, ForumComment, PostRating])],
  controllers: [ForumController],
  providers: [ForumService],
  exports: [ForumService],
})
export class ForumModule {}
