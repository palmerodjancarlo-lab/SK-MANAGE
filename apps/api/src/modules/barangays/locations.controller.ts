import { Controller, Get, Query } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { locationQuerySchema } from '@esk/validation';
import type { z } from 'zod';
import { Public } from '../../common/auth/decorators.js';
import { contains } from '../../common/http/paginate.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { PrismaService } from '../../prisma/prisma.service.js';

type LocationQuery = z.output<typeof locationQuerySchema>;

/**
 * The PSGC lists for pickers (onboarding form, admin filters). Public. Each call
 * returns one parent's children in full (at most a few hundred rows), so these
 * reference lists are not paginated.
 */
@ApiTags('Locations')
@Public()
@Controller('locations')
export class LocationsController {
  constructor(private readonly prisma: PrismaService) {}

  @Get('regions')
  async regions() {
    return {
      data: await this.prisma.region.findMany({
        select: { id: true, psgcCode: true, name: true },
        orderBy: { psgcCode: 'asc' },
      }),
    };
  }

  @Get('provinces')
  @ApiOperation({ summary: 'Provinces of a region (?regionId=).' })
  async provinces(@Query(new ZodValidationPipe(locationQuerySchema)) query: LocationQuery) {
    return {
      data: await this.prisma.province.findMany({
        where: { regionId: query.regionId },
        select: { id: true, psgcCode: true, name: true, kind: true, regionId: true },
        orderBy: { name: 'asc' },
      }),
    };
  }

  @Get('municipalities')
  @ApiOperation({
    summary: 'Cities and municipalities of a province (?provinceId=) or of a region (?regionId=).',
  })
  async municipalities(@Query(new ZodValidationPipe(locationQuerySchema)) query: LocationQuery) {
    if (!query.provinceId && !query.regionId) return { data: [] };
    return {
      data: await this.prisma.municipality.findMany({
        where: { provinceId: query.provinceId, regionId: query.regionId },
        select: {
          id: true,
          psgcCode: true,
          name: true,
          kind: true,
          provinceId: true,
          regionId: true,
        },
        orderBy: { name: 'asc' },
      }),
    };
  }

  @Get('barangays')
  @ApiOperation({
    summary:
      'Barangays of a city or municipality (?municipalityId=), with whether each has a workspace.',
  })
  async barangays(@Query(new ZodValidationPipe(locationQuerySchema)) query: LocationQuery) {
    if (!query.municipalityId) return { data: [] };
    const rows = await this.prisma.barangay.findMany({
      where: {
        municipalityId: query.municipalityId,
        name: query.search ? contains(query.search) : undefined,
      },
      select: { id: true, psgcCode: true, name: true, slug: true, workspaceStatus: true },
      orderBy: { name: 'asc' },
    });
    return {
      data: rows.map(({ workspaceStatus, slug, ...b }) => ({
        ...b,
        // ACTIVE and SUSPENDED workspaces have a slug; PENDING means a request is under review.
        workspace: workspaceStatus
          ? { status: workspaceStatus, slug: workspaceStatus === 'ACTIVE' ? slug : null }
          : null,
      })),
    };
  }
}
