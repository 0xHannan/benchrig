import { IsArray, IsObject, IsOptional, IsString } from 'class-validator';

export class CreateReportDto {
  @IsOptional()
  @IsString()
  summary?: string;

  @IsOptional()
  @IsObject()
  speed?: Record<string, any> | null;

  @IsOptional()
  @IsObject()
  stability?: Record<string, any> | null;

  @IsOptional()
  @IsObject()
  click?: Record<string, any> | null;

  @IsOptional()
  @IsObject()
  mousePolling?: Record<string, any> | null;

  @IsOptional()
  @IsObject()
  typing?: Record<string, any> | null;

  @IsOptional()
  @IsObject()
  refreshRate?: Record<string, any> | null;

  @IsOptional()
  @IsObject()
  benchmarks?: Record<string, any> | null;

  @IsOptional()
  @IsArray()
  sections?: Array<Record<string, any>>;
}
