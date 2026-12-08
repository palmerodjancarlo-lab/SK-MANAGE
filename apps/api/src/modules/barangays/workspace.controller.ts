import {
  Body,
  Controller,
  Delete,
  Get,
  HttpCode,
  HttpStatus,
  NotFoundException,
  Param,
  Patch,
  Post,
  Put,
  UploadedFile,
  UseInterceptors,
} from '@nestjs/common';
import { FileInterceptor } from '@nestjs/platform-express';
import { ApiConsumes, ApiOperation, ApiTags } from '@nestjs/swagger';
import { type ListKey, listKeyFromSlug, SEAL_KINDS, type SealKind } from '@esk/types';
import {
  budgetSettingsSchema,
  type BudgetSettingsInput,
  createListItemSchema,
  MESSAGES,
  reorderListSchema,
  updateListItemSchema,
  workspaceSettingsSchema,
  type WorkspaceSettingsInput,
} from '@esk/validation';
import type { z } from 'zod';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { CurrentUser, Permission } from '../../common/auth/decorators.js';
import {
  checkUpload,
  MULTER_LIMITS,
  SEAL_UPLOAD,
  safeFileName,
} from '../../common/files/upload-rules.js';
import { ZodValidationPipe } from '../../common/pipes/zod-validation.pipe.js';
import { WorkspaceId } from '../../common/workspace/workspace-id.decorator.js';
import { ListsService } from './lists.service.js';
import { SealsService } from './seals.service.js';
import { SettingsService } from './settings.service.js';
import { SetupService } from './setup.service.js';

function listKey(slug: string): ListKey {
  const key = listKeyFromSlug(slug);
  if (!key) throw new NotFoundException(MESSAGES.lists.unknownList);
  return key;
}

function sealKind(value: string): SealKind {
  const kind = value.toUpperCase();
  if (!(SEAL_KINDS as readonly string[]).includes(kind))
    throw new NotFoundException(MESSAGES.common.notFound);
  return kind as SealKind;
}

@ApiTags('Workspace')
@Controller('workspace')
export class WorkspaceController {
  constructor(
    private readonly settings: SettingsService,
    private readonly seals: SealsService,
    private readonly lists: ListsService,
    private readonly setup: SetupService,
  ) {}

  // ── Settings ──────────────────────────────────────────────────────

  @Permission('workspace.read')
  @Get('settings')
  @ApiOperation({
    summary:
      'The workspace, its settings and its seals. Money settings are left out for the workspace administrator.',
  })
  async getSettings(@CurrentUser() actor: AuthUser, @WorkspaceId() barangayId: string) {
    return { data: await this.settings.get(barangayId, actor.role) };
  }

  @Permission('workspace.settings.update')
  @Patch('settings')
  @ApiOperation({ summary: 'Area label, number formats and public contact details.' })
  async updateSettings(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Body(new ZodValidationPipe(workspaceSettingsSchema)) body: WorkspaceSettingsInput,
  ) {
    return { data: await this.settings.update(actor, barangayId, body, 'settings.updated') };
  }

  @Permission('budget.settings.update')
  @Patch('settings/budget')
  @ApiOperation({
    summary: 'Fiscal year, SK fund and budget limits (to verify with DBM/DILG guidelines).',
  })
  async updateBudgetSettings(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Body(new ZodValidationPipe(budgetSettingsSchema)) body: BudgetSettingsInput,
  ) {
    return { data: await this.settings.update(actor, barangayId, body, 'settings.budget_updated') };
  }

  // ── Seals ─────────────────────────────────────────────────────────

  @Permission('seal.update')
  @Put('seals/:kind')
  @ApiConsumes('multipart/form-data')
  @ApiOperation({
    summary:
      'Upload or replace a seal (barangay, sk, municipality): PNG, JPEG or WebP, up to 512 KB.',
  })
  @UseInterceptors(FileInterceptor('file', { limits: MULTER_LIMITS }))
  async putSeal(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('kind') kind: string,
    @UploadedFile() file: Express.Multer.File | undefined,
  ) {
    const sealKindValue = sealKind(kind);
    const mimeType = checkUpload(file, SEAL_UPLOAD);
    const upload = {
      bytes: file!.buffer,
      mimeType,
      fileName: safeFileName(file!.originalname, `${kind}-seal`),
    };
    return { data: await this.seals.replace(actor, barangayId, sealKindValue, upload) };
  }

  // ── Lists ─────────────────────────────────────────────────────────

  @Permission('workspace.read')
  @Get('lists')
  @ApiOperation({ summary: 'Every list of the workspace, hidden items included and flagged.' })
  async allLists(@WorkspaceId() barangayId: string) {
    return { data: await this.lists.all(barangayId) };
  }

  @Permission('workspace.read')
  @Get('lists/:key')
  @ApiOperation({ summary: 'One list, e.g. /lists/sitio or /lists/program-category.' })
  async list(@WorkspaceId() barangayId: string, @Param('key') key: string) {
    return { data: await this.lists.list(barangayId, listKey(key)) };
  }

  @Permission('list.manage')
  @Post('lists/:key')
  async addItem(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(createListItemSchema)) body: z.output<typeof createListItemSchema>,
  ) {
    return { data: await this.lists.add(actor, barangayId, listKey(key), body.label) };
  }

  @Permission('list.manage')
  @Put('lists/:key/order')
  @ApiOperation({ summary: 'Set the order: every item id of the list, in the new order.' })
  async reorder(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('key') key: string,
    @Body(new ZodValidationPipe(reorderListSchema)) body: z.output<typeof reorderListSchema>,
  ) {
    return { data: await this.lists.reorder(actor, barangayId, listKey(key), body.ids) };
  }

  @Permission('list.manage')
  @Patch('list-items/:id')
  @ApiOperation({ summary: 'Rename (shows on every record) or hide/show an item.' })
  async updateItem(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
    @Body(new ZodValidationPipe(updateListItemSchema)) body: z.output<typeof updateListItemSchema>,
  ) {
    return { data: await this.lists.update(actor, barangayId, id, body) };
  }

  @Permission('list.manage')
  @Delete('list-items/:id')
  @HttpCode(HttpStatus.NO_CONTENT)
  @ApiOperation({ summary: 'Remove an unused item. Built-in items cannot be removed.' })
  async removeItem(
    @CurrentUser() actor: AuthUser,
    @WorkspaceId() barangayId: string,
    @Param('id') id: string,
  ): Promise<void> {
    await this.lists.remove(actor, barangayId, id);
  }

  // ── Setup wizard ──────────────────────────────────────────────────

  @Permission('workspace.read')
  @Get('setup')
  @ApiOperation({ summary: 'The setup checklist.' })
  async setupStatus(@WorkspaceId() barangayId: string) {
    return { data: await this.setup.status(barangayId) };
  }

  @Permission('setup.complete')
  @Post('setup/complete')
  @HttpCode(HttpStatus.OK)
  async completeSetup(@CurrentUser() actor: AuthUser, @WorkspaceId() barangayId: string) {
    return { data: await this.setup.complete(actor, barangayId) };
  }
}
