import {
  Body,
  Controller,
  Delete,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Put,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  RequestUser,
} from '../common/decorators/current-user.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { OptionalJwtAuthGuard } from '../common/guards/optional-jwt-auth.guard';
import { CreateCommentDto } from './dto/create-comment.dto';
import { CreatePostDto } from './dto/create-post.dto';
import { QueryPostsDto } from './dto/query-posts.dto';
import { RatePostDto } from './dto/rate-post.dto';
import { UpdatePostDto } from './dto/update-post.dto';
import { ForumService } from './forum.service';

@Controller('forum')
export class ForumController {
  constructor(private readonly forumService: ForumService) {}

  @Get('posts')
  findAll(@Query() query: QueryPostsDto) {
    return this.forumService.findAll(query);
  }

  @Get('posts/:id')
  @UseGuards(OptionalJwtAuthGuard)
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user?: RequestUser,
  ) {
    return this.forumService.findOne(id, user);
  }

  @Post('posts')
  @UseGuards(JwtAuthGuard)
  createPost(
    @Body() dto: CreatePostDto,
    @CurrentUser() user: RequestUser,
    @Ip() ip: string,
  ) {
    return this.forumService.createPost(dto, user, ip);
  }

  @Patch('posts/:id')
  @UseGuards(JwtAuthGuard)
  updatePost(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdatePostDto,
    @CurrentUser() user: RequestUser,
    @Ip() ip: string,
  ) {
    return this.forumService.updatePost(id, dto, user, ip);
  }

  @Delete('posts/:id')
  @UseGuards(JwtAuthGuard)
  deletePost(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
    @Ip() ip: string,
  ) {
    return this.forumService.deletePost(id, user, ip);
  }

  @Post('posts/:id/comments')
  @UseGuards(JwtAuthGuard)
  addComment(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateCommentDto,
    @CurrentUser() user: RequestUser,
    @Ip() ip: string,
  ) {
    return this.forumService.addComment(id, dto, user, ip);
  }

  @Delete('posts/:id/comments/:commentId')
  @UseGuards(JwtAuthGuard)
  deleteComment(
    @Param('id', ParseUUIDPipe) id: string,
    @Param('commentId', ParseUUIDPipe) commentId: string,
    @CurrentUser() user: RequestUser,
    @Ip() ip: string,
  ) {
    return this.forumService.deleteComment(id, commentId, user, ip);
  }

  @Put('posts/:id/rating')
  @UseGuards(JwtAuthGuard)
  ratePost(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: RatePostDto,
    @CurrentUser() user: RequestUser,
    @Ip() ip: string,
  ) {
    return this.forumService.ratePost(id, dto, user, ip);
  }
}
