import { createParamDecorator, type ExecutionContext, ForbiddenException } from '@nestjs/common';
import { MESSAGES } from '@esk/validation';
import type { Request } from 'express';

/**
 * The signed-in person's barangay (workspace) id. Every /workspace route reads its
 * records through this, so a user can only ever reach their own barangay's rows.
 * System accounts (super/municipal admins) have no workspace and are refused here.
 */
export const WorkspaceId = createParamDecorator((_: unknown, ctx: ExecutionContext): string => {
  const barangayId = ctx.switchToHttp().getRequest<Request>().user?.barangayId;
  if (!barangayId) throw new ForbiddenException(MESSAGES.workspace.noWorkspace);
  return barangayId;
});
