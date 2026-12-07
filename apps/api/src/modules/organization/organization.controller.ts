import { Body, Controller, Get, Patch, Post } from '@nestjs/common';
import { ApiBearerAuth, ApiTags } from '@nestjs/swagger';
import { Auth, type AuthContext, Roles } from '../../common/auth.js';
import { CreateMemberDto, UpdateOrganizationDto } from './organization.dto.js';
import { OrganizationService } from './organization.service.js';

@ApiTags('Organization')
@ApiBearerAuth()
@Controller('organization')
export class OrganizationController {
  constructor(private readonly organization: OrganizationService) {}

  @Get()
  get(@Auth() auth: AuthContext) {
    return this.organization.get(auth.organizationId);
  }

  @Patch()
  @Roles('owner', 'admin')
  update(@Auth() auth: AuthContext, @Body() dto: UpdateOrganizationDto) {
    return this.organization.update(auth.organizationId, dto);
  }

  @Get('members')
  @Roles('owner', 'admin')
  members(@Auth() auth: AuthContext) {
    return this.organization.listMembers(auth.organizationId);
  }

  @Post('members')
  @Roles('owner')
  addMember(@Auth() auth: AuthContext, @Body() dto: CreateMemberDto) {
    return this.organization.addMember(auth.organizationId, dto);
  }
}
