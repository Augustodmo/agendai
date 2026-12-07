import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  Param,
  ParseUUIDPipe,
  Patch,
  Post,
} from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Auth, type AuthContext, Roles } from '../../common/auth.js';
import {
  CreateProfessionalDto,
  CreateServiceDto,
  CreateTimeOffDto,
  UpdateProfessionalDto,
  UpdateServiceDto,
} from './catalog.dto.js';
import { CatalogService } from './catalog.service.js';

const Id = (name = 'id') => Param(name, new ParseUUIDPipe({ version: '4' }));

@ApiTags('Services')
@ApiBearerAuth()
@Controller('services')
export class ServicesController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@Auth() auth: AuthContext) {
    return this.catalog.listServices(auth.organizationId);
  }

  @Post()
  @Roles('owner', 'admin')
  create(@Auth() auth: AuthContext, @Body() dto: CreateServiceDto) {
    return this.catalog.createService(auth.organizationId, dto);
  }

  @Patch(':id')
  @Roles('owner', 'admin')
  update(@Auth() auth: AuthContext, @Id() id: string, @Body() dto: UpdateServiceDto) {
    return this.catalog.updateService(auth.organizationId, id, dto);
  }

  @Delete(':id')
  @Roles('owner', 'admin')
  archive(@Auth() auth: AuthContext, @Id() id: string) {
    return this.catalog.archiveService(auth.organizationId, id);
  }
}

@ApiTags('Professionals')
@ApiBearerAuth()
@Controller('professionals')
export class ProfessionalsController {
  constructor(private readonly catalog: CatalogService) {}

  @Get()
  list(@Auth() auth: AuthContext) {
    return this.catalog.listProfessionals(auth.organizationId);
  }

  @Post()
  @Roles('owner', 'admin')
  create(@Auth() auth: AuthContext, @Body() dto: CreateProfessionalDto) {
    return this.catalog.createProfessional(auth.organizationId, dto);
  }

  @Patch(':id')
  @Roles('owner', 'admin')
  update(@Auth() auth: AuthContext, @Id() id: string, @Body() dto: UpdateProfessionalDto) {
    return this.catalog.updateProfessional(auth.organizationId, id, dto);
  }

  @Delete(':id')
  @Roles('owner', 'admin')
  archive(@Auth() auth: AuthContext, @Id() id: string) {
    return this.catalog.archiveProfessional(auth.organizationId, id);
  }

  @Get(':id/time-off')
  timeOff(@Auth() auth: AuthContext, @Id() id: string) {
    return this.catalog.listTimeOff(auth.organizationId, id);
  }

  @Post(':id/time-off')
  @Roles('owner', 'admin')
  addTimeOff(@Auth() auth: AuthContext, @Id() id: string, @Body() dto: CreateTimeOffDto) {
    return this.catalog.addTimeOff(auth.organizationId, id, dto);
  }

  @Delete(':id/time-off/:timeOffId')
  @HttpCode(204)
  @Roles('owner', 'admin')
  removeTimeOff(@Auth() auth: AuthContext, @Id() id: string, @Id('timeOffId') timeOffId: string) {
    return this.catalog.removeTimeOff(auth.organizationId, id, timeOffId);
  }
}
