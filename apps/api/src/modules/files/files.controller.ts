import { Controller, Get, NotFoundException, Param, Res } from '@nestjs/common';
import { ApiOperation, ApiTags } from '@nestjs/swagger';
import { SkipThrottle } from '@nestjs/throttler';
import { MESSAGES } from '@esk/validation';
import type { Response } from 'express';
import { Public } from '../../common/auth/decorators.js';
import { FilesService } from '../../common/files/files.service.js';

/** Public files only (seals on letterheads and public pages). Private files have their own guarded routes. */
@ApiTags('Files')
@Public()
@SkipThrottle()
@Controller('files')
export class FilesController {
  constructor(private readonly files: FilesService) {}

  @Get(':id')
  @ApiOperation({ summary: 'A public file, e.g. a seal.' })
  async get(@Param('id') id: string, @Res() res: Response): Promise<void> {
    const file = await this.files.find(id);
    if (!file || file.visibility !== 'PUBLIC')
      throw new NotFoundException(MESSAGES.common.notFound);
    sendFile(res, file, 'public, max-age=31536000, immutable');
  }
}

/** Sends stored bytes with headers that stop browsers from guessing another type. */
export function sendFile(
  res: Response,
  file: { bytes: Uint8Array; mimeType: string; fileName: string; sha256: string },
  cacheControl: string,
  disposition: 'inline' | 'attachment' = 'inline',
): void {
  res.setHeader('Content-Type', file.mimeType);
  res.setHeader('Content-Length', String(file.bytes.length));
  res.setHeader('Cache-Control', cacheControl);
  res.setHeader('ETag', `"${file.sha256}"`);
  res.setHeader('Content-Disposition', `${disposition}; filename="${file.fileName}"`);
  res.setHeader('Cross-Origin-Resource-Policy', 'cross-origin');
  res.setHeader(
    'Content-Security-Policy',
    "default-src 'none'; style-src 'unsafe-inline'; sandbox",
  );
  res.end(Buffer.from(file.bytes));
}
