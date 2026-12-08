import {
  BadRequestException,
  Body,
  Controller,
  Get,
  NotFoundException,
  Param,
  Patch,
  Post,
  UsePipes,
} from '@nestjs/common';
import { ApiTags } from '@nestjs/swagger';
import {
  createBranchSchema,
  updateBranchSchema,
  type CreateBranchDto,
  type SessionUser,
  type UpdateBranchDto,
} from '@nodedr-restaurant/types';
import { Auth } from '../../common/decorators/auth.decorator';
import { CurrentUser } from '../../common/decorators/current-user.decorator';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe';
import { PrismaService } from '../../prisma/prisma.service';

// Roles that run the whole restaurant see every branch of it; everyone else
// sees only the branches they were assigned to (UserBranch).
const ALL_BRANCH_ROLES = ['OWNER', 'ADMINISTRATOR'];

@ApiTags('branches')
@Controller('v1/branches')
export class BranchesController {
  constructor(private readonly prisma: PrismaService) {}

  @Auth()
  @Get()
  listBranches(@CurrentUser() user: SessionUser) {
    const sees = ALL_BRANCH_ROLES.includes(user.roleName)
      ? {}
      : { users: { some: { userId: user.id } } };
    return this.prisma.branch.findMany({
      where: { restaurantId: user.restaurantId, isActive: true, ...sees },
      orderBy: { name: 'asc' },
    });
  }

  @Auth('settings.manage')
  @Get('manage')
  listAllForManagement(@CurrentUser() user: SessionUser) {
    return this.prisma.branch.findMany({
      where: { restaurantId: user.restaurantId },
      select: {
        id: true,
        name: true,
        address: true,
        phone: true,
        gstNumber: true,
        isActive: true,
        country: true,
        createdAt: true,
      },
      orderBy: [{ isActive: 'desc' }, { name: 'asc' }],
    });
  }

  @Auth('settings.manage')
  @Patch(':id')
  async updateBranch(
    @CurrentUser() user: SessionUser,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateBranchSchema)) body: UpdateBranchDto,
  ) {
    const existing = await this.prisma.branch.findFirst({
      where: { id, restaurantId: user.restaurantId },
    });
    if (!existing) {
      throw new NotFoundException('Branch not found');
    }

    if (body.isActive === false && existing.isActive) {
      const activeCount = await this.prisma.branch.count({
        where: { restaurantId: user.restaurantId, isActive: true },
      });
      if (activeCount <= 1) {
        throw new BadRequestException(
          'At least one active branch is required',
        );
      }
    }

    return this.prisma.branch.update({
      where: { id },
      data: {
        ...(body.name !== undefined ? { name: body.name } : {}),
        ...(body.address !== undefined ? { address: body.address || null } : {}),
        ...(body.phone !== undefined ? { phone: body.phone || null } : {}),
        ...(body.gstNumber !== undefined ? { gstNumber: body.gstNumber || null } : {}),
        ...(body.isActive !== undefined ? { isActive: body.isActive } : {}),
      },
      select: {
        id: true,
        name: true,
        address: true,
        phone: true,
        gstNumber: true,
        isActive: true,
        country: true,
        createdAt: true,
      },
    });
  }

  @Auth('settings.manage')
  @Post()
  @UsePipes(new ZodValidationPipe(createBranchSchema))
  async createBranch(
    @CurrentUser() user: SessionUser,
    @Body() body: CreateBranchDto,
  ) {
    const branch = await this.prisma.branch.create({
      data: {
        restaurantId: user.restaurantId,
        name: body.name,
        address: body.address || null,
        phone: body.phone || null,
        gstNumber: body.gstNumber || null,
        users: {
          create: {
            userId: user.id,
          },
        },
      },
    });
    return branch;
  }
}
