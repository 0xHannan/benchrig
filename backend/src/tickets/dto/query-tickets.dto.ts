import { IsEnum, IsOptional, IsString } from 'class-validator';
import { TicketStatus } from '../../database/entities/support-ticket.entity';

export class QueryTicketsDto {
  @IsOptional()
  @IsEnum(TicketStatus)
  status?: TicketStatus;

  @IsOptional()
  @IsString()
  search?: string;
}
