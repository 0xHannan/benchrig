import { IsIn, IsOptional, IsString } from 'class-validator';

export class QueryPostsDto {
  @IsOptional()
  @IsString()
  search?: string;

  @IsOptional()
  @IsString()
  tag?: string;

  @IsOptional()
  @IsIn(['newest', 'oldest', 'rating', 'comments'])
  sort?: 'newest' | 'oldest' | 'rating' | 'comments';
}
