import {
  Body,
  Controller,
  Get,
  Ip,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
  Query,
  UseGuards,
} from '@nestjs/common';
import {
  CurrentUser,
  RequestUser,
} from '../common/decorators/current-user.decorator';
import { Roles } from '../common/decorators/roles.decorator';
import { JwtAuthGuard } from '../common/guards/jwt-auth.guard';
import { RolesGuard } from '../common/guards/roles.guard';
import { UserRole } from '../database/entities/user.entity';
import { CreateResponseDto } from './dto/create-response.dto';
import { CreateTicketDto } from './dto/create-ticket.dto';
import { QueryTicketsDto } from './dto/query-tickets.dto';
import { UpdateTicketStatusDto } from './dto/update-ticket-status.dto';
import { TicketsService } from './tickets.service';

@Controller('tickets')
@UseGuards(JwtAuthGuard)
export class TicketsController {
  constructor(private readonly ticketsService: TicketsService) {}

  @Get()
  findAll(@Query() query: QueryTicketsDto, @CurrentUser() user: RequestUser) {
    return this.ticketsService.findAll(query, user);
  }

  @Get(':id')
  findOne(
    @Param('id', ParseUUIDPipe) id: string,
    @CurrentUser() user: RequestUser,
  ) {
    return this.ticketsService.findOne(id, user);
  }

  @Post()
  create(
    @Body() dto: CreateTicketDto,
    @CurrentUser() user: RequestUser,
    @Ip() ip: string,
  ) {
    return this.ticketsService.create(dto, user, ip);
  }

  @Patch(':id/status')
  @UseGuards(RolesGuard)
  @Roles(UserRole.Admin)
  updateStatus(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: UpdateTicketStatusDto,
    @CurrentUser() user: RequestUser,
    @Ip() ip: string,
  ) {
    return this.ticketsService.updateStatus(id, dto, user, ip);
  }

  @Post(':id/responses')
  addResponse(
    @Param('id', ParseUUIDPipe) id: string,
    @Body() dto: CreateResponseDto,
    @CurrentUser() user: RequestUser,
    @Ip() ip: string,
  ) {
    return this.ticketsService.addResponse(id, dto, user, ip);
  }
}
