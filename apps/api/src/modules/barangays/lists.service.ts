import {
  BadRequestException,
  ConflictException,
  Injectable,
  NotFoundException,
} from '@nestjs/common';
import type { ListKey, Prisma } from '@esk/db';
import { MESSAGES } from '@esk/validation';
import type { AuthUser } from '../../common/auth/auth-user.js';
import { AuditService } from '../../common/audit/audit.service.js';
import { PrismaService } from '../../prisma/prisma.service.js';

const itemSelect = {
  id: true,
  listKey: true,
  label: true,
  sortOrder: true,
  isHidden: true,
  isLocked: true,
} satisfies Prisma.ListItemSelect;

type Db = Prisma.TransactionClient;

/**
 * Records that keep a list item's label as text. A rename updates them; a removal
 * is refused while any use it. Later phases that point to items by id add nothing here.
 */
const TEXT_USES: Partial<
  Record<
    ListKey,
    (
      db: Db,
      barangayId: string,
      label: string,
    ) => { count: () => Promise<number>; rename: (to: string) => Promise<unknown> }
  >
> = {
  SITIO: (db, barangayId, label) => ({
    count: () => db.youthProfile.count({ where: { barangayId, sitioPurok: label } }),
    rename: (to) =>
      db.youthProfile.updateMany({
        where: { barangayId, sitioPurok: label },
        data: { sitioPurok: to },
      }),
  }),
  YOUTH_CLASSIFICATION: (db, barangayId, label) => ({
    count: () => db.youthProfile.count({ where: { barangayId, youthClassification: label } }),
    rename: (to) =>
      db.youthProfile.updateMany({
        where: { barangayId, youthClassification: label },
        data: { youthClassification: to },
      }),
  }),
};

/** The workspace lists (PROJECT_PLAN.md §5.2): add, rename everywhere, hide, reorder, remove if unused. */
@Injectable()
export class ListsService {
  constructor(
    private readonly prisma: PrismaService,
    private readonly audit: AuditService,
  ) {}

  /** Every list, items in order. Hidden items are included and flagged. */
  async all(barangayId: string) {
    const items = await this.prisma.listItem.findMany({
      where: { barangayId },
      select: itemSelect,
      orderBy: [{ listKey: 'asc' }, { sortOrder: 'asc' }, { label: 'asc' }],
    });
    return items;
  }

  list(barangayId: string, listKey: ListKey) {
    return this.prisma.listItem.findMany({
      where: { barangayId, listKey },
      select: itemSelect,
      orderBy: [{ sortOrder: 'asc' }, { label: 'asc' }],
    });
  }

  async add(actor: AuthUser, barangayId: string, listKey: ListKey, label: string) {
    const items = await this.list(barangayId, listKey);
    this.assertUnique(items, label);
    return this.prisma.$transaction(async (tx) => {
      const item = await tx.listItem.create({
        data: {
          barangayId,
          listKey,
          label,
          sortOrder: Math.max(-1, ...items.map((i) => i.sortOrder)) + 1,
          createdById: actor.id,
        },
        select: itemSelect,
      });
      await this.audit.record(
        {
          action: 'list.item_added',
          entity: 'ListItem',
          entityId: item.id,
          barangayId,
          actor,
          after: item,
        },
        tx,
      );
      return item;
    });
  }

  async update(
    actor: AuthUser,
    barangayId: string,
    id: string,
    input: { label?: string; isHidden?: boolean },
  ) {
    const item = await this.find(barangayId, id);
    const renaming = input.label !== undefined && input.label !== item.label;
    if (renaming) this.assertUnique(await this.list(barangayId, item.listKey), input.label!, id);

    return this.prisma.$transaction(async (tx) => {
      const after = await tx.listItem.update({
        where: { id },
        data: { label: input.label, isHidden: input.isHidden, updatedById: actor.id },
        select: itemSelect,
      });
      let renamedRecords = 0;
      if (renaming) {
        const uses = TEXT_USES[item.listKey]?.(tx, barangayId, item.label);
        if (uses) renamedRecords = ((await uses.rename(input.label!)) as { count: number }).count;
      }
      await this.audit.record(
        {
          action: renaming ? 'list.item_renamed' : 'list.item_updated',
          entity: 'ListItem',
          entityId: id,
          barangayId,
          actor,
          before: { label: item.label, isHidden: item.isHidden },
          after: { label: after.label, isHidden: after.isHidden, renamedRecords },
        },
        tx,
      );
      return after;
    });
  }

  async reorder(actor: AuthUser, barangayId: string, listKey: ListKey, ids: string[]) {
    const items = await this.list(barangayId, listKey);
    const known = new Set(items.map((i) => i.id));
    if (
      ids.length !== items.length ||
      new Set(ids).size !== ids.length ||
      !ids.every((i) => known.has(i))
    ) {
      throw new BadRequestException(MESSAGES.lists.reorderMismatch);
    }
    await this.prisma.$transaction(async (tx) => {
      for (const [sortOrder, id] of ids.entries()) {
        await tx.listItem.update({ where: { id }, data: { sortOrder, updatedById: actor.id } });
      }
      await this.audit.record(
        {
          action: 'list.reordered',
          entity: 'ListItem',
          entityId: listKey,
          barangayId,
          actor,
          after: { ids },
        },
        tx,
      );
    });
    return this.list(barangayId, listKey);
  }

  async remove(actor: AuthUser, barangayId: string, id: string): Promise<void> {
    const item = await this.find(barangayId, id);
    if (item.isLocked) throw new ConflictException(MESSAGES.lists.locked);
    await this.prisma.$transaction(async (tx) => {
      const used = (await TEXT_USES[item.listKey]?.(tx, barangayId, item.label).count()) ?? 0;
      if (used > 0) throw new ConflictException(MESSAGES.lists.inUse(used));
      await tx.listItem.deleteMany({ where: { id, barangayId } });
      await this.audit.record(
        {
          action: 'list.item_removed',
          entity: 'ListItem',
          entityId: id,
          barangayId,
          actor,
          before: item,
        },
        tx,
      );
    });
  }

  private async find(barangayId: string, id: string) {
    const item = await this.prisma.listItem.findFirst({
      where: { id, barangayId },
      select: itemSelect,
    });
    if (!item) throw new NotFoundException(MESSAGES.common.notFound);
    return item;
  }

  private assertUnique(
    items: Array<{ id: string; label: string }>,
    label: string,
    exceptId?: string,
  ) {
    const wanted = label.trim().toLowerCase();
    if (items.some((i) => i.id !== exceptId && i.label.trim().toLowerCase() === wanted)) {
      throw new ConflictException(MESSAGES.lists.duplicate);
    }
  }
}
