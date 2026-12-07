import { randomUUID } from 'node:crypto';
import { Prisma } from '@esk/db';

/**
 * An in-memory stand-in for PrismaService, enough for the auth and workspace
 * flows: where (equality, null, gt/gte/lt/lte/in/not/startsWith), select/include
 * with relations, orderBy, unique constraints (P2002) and $transaction with
 * rollback. Tests never touch a real database (vitest.config.ts).
 */

type Row = Record<string, unknown>;
type Where = Record<string, unknown>;

interface Relation {
  model: string;
  /** Field on this row (belongs-to) or on the other row (has-many). */
  local: string;
  foreign: string;
  many?: boolean;
}

const RELATIONS: Record<string, Record<string, Relation>> = {
  user: {
    barangay: { model: 'barangay', local: 'barangayId', foreign: 'id' },
    municipality: { model: 'municipality', local: 'municipalityId', foreign: 'id' },
    refreshTokens: { model: 'refreshToken', local: 'id', foreign: 'userId', many: true },
  },
  barangay: {
    municipality: { model: 'municipality', local: 'municipalityId', foreign: 'id' },
    settings: { model: 'workspaceSettings', local: 'id', foreign: 'barangayId' },
  },
  municipality: {
    province: { model: 'province', local: 'provinceId', foreign: 'id' },
    region: { model: 'region', local: 'regionId', foreign: 'id' },
  },
  province: { region: { model: 'region', local: 'regionId', foreign: 'id' } },
  refreshToken: { user: { model: 'user', local: 'userId', foreign: 'id' } },
  authCode: { user: { model: 'user', local: 'userId', foreign: 'id' } },
  invite: { barangay: { model: 'barangay', local: 'barangayId', foreign: 'id' } },
  councilOfficial: { user: { model: 'user', local: 'userId', foreign: 'id' } },
};

const UNIQUE: Record<string, string[][]> = {
  user: [['email']],
  refreshToken: [['tokenHash']],
  invite: [['tokenHash']],
  barangay: [['psgcCode'], ['slug']],
  municipality: [['psgcCode']],
  province: [['psgcCode']],
  region: [['psgcCode']],
};

const DEFAULTS: Record<string, () => Row> = {
  user: () => ({
    middleName: null,
    suffix: null,
    contactNumber: null,
    barangayId: null,
    municipalityId: null,
    isActive: true,
    emailVerifiedAt: null,
    failedLogins: 0,
    lockedUntil: null,
    passwordChangedAt: null,
    createdById: null,
    updatedById: null,
    archivedAt: null,
    archivedById: null,
    archiveReason: null,
  }),
  refreshToken: () => ({ revokedAt: null, replacedAt: null, ip: null, userAgent: null }),
  authCode: () => ({ newEmail: null, attempts: 0, consumedAt: null }),
  invite: () => ({
    barangayId: null,
    municipalityId: null,
    firstName: null,
    lastName: null,
    officialId: null,
    acceptedAt: null,
    acceptedUserId: null,
    revokedAt: null,
    invitedById: null,
  }),
  barangay: () => ({ slug: null, workspaceStatus: null, setupCompletedAt: null }),
  municipality: () => ({ provinceId: null, kind: 'MUNICIPALITY' }),
  councilOfficial: () => ({ userId: null }),
};

function matches(row: Row, where: Where | undefined): boolean {
  if (!where) return true;
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'AND') return (cond as Where[]).every((w) => matches(row, w));
    if (key === 'OR') return (cond as Where[]).some((w) => matches(row, w));
    if (key === 'NOT') return !matches(row, cond as Where);
    const value = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const ops = cond as Record<string, unknown>;
      return Object.entries(ops).every(([op, operand]) => {
        if (operand === undefined) return true;
        switch (op) {
          case 'equals':
            return eq(value, operand);
          case 'not':
            return !eq(value, operand);
          case 'in':
            return (operand as unknown[]).some((o) => eq(value, o));
          case 'gt':
            return value != null && (value as number) > (operand as number);
          case 'gte':
            return value != null && (value as number) >= (operand as number);
          case 'lt':
            return value != null && (value as number) < (operand as number);
          case 'lte':
            return value != null && (value as number) <= (operand as number);
          case 'startsWith':
            return typeof value === 'string' && value.startsWith(operand as string);
          default:
            throw new Error(`fake-prisma: unsupported operator "${op}" on ${key}`);
        }
      });
    }
    return eq(value, cond);
  });
}

function eq(a: unknown, b: unknown): boolean {
  if (a instanceof Date && b instanceof Date) return a.getTime() === b.getTime();
  return (a ?? null) === (b ?? null);
}

export class FakePrisma {
  tables: Record<string, Row[]> = {};
  private models = new Map<string, ReturnType<FakePrisma['model']>>();

  constructor() {
    return new Proxy(this, {
      get: (target, prop, receiver) => {
        if (
          typeof prop === 'string' &&
          !(prop in target) &&
          !prop.startsWith('$') &&
          prop !== 'then'
        ) {
          if (!target.models.has(prop)) target.models.set(prop, target.model(prop));
          return target.models.get(prop);
        }
        return Reflect.get(target, prop, receiver);
      },
    });
  }

  table(name: string): Row[] {
    return (this.tables[name] ??= []);
  }

  /** Inserts rows directly, with defaults, for test setup. */
  seed(model: string, data: Row): Row {
    const row = this.build(model, data);
    this.table(model).push(row);
    return row;
  }

  async $transaction(arg: unknown): Promise<unknown> {
    if (Array.isArray(arg)) return Promise.all(arg);
    // Rows are restored in place, so references held by tests stay valid.
    const snapshot = Object.entries(this.tables).map(
      ([name, rows]) => [name, rows.map((row) => [row, { ...row }] as const)] as const,
    );
    try {
      return await (arg as (tx: this) => Promise<unknown>)(this);
    } catch (error) {
      this.tables = {};
      for (const [name, rows] of snapshot) {
        this.tables[name] = rows.map(([row, copy]) => {
          for (const key of Object.keys(row)) delete row[key];
          return Object.assign(row, copy);
        });
      }
      throw error;
    }
  }

  async $queryRaw(): Promise<unknown> {
    return [{ ok: 1 }];
  }
  async $disconnect(): Promise<void> {}
  async onModuleDestroy(): Promise<void> {}

  private build(model: string, data: Row): Row {
    const now = new Date();
    return {
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
      ...(DEFAULTS[model]?.() ?? {}),
      ...data,
    };
  }

  private checkUnique(model: string, row: Row, ignore?: Row): void {
    for (const fields of UNIQUE[model] ?? []) {
      if (fields.some((f) => row[f] == null)) continue;
      const clash = this.table(model).find(
        (other) => other !== ignore && fields.every((f) => eq(other[f], row[f])),
      );
      if (clash) {
        throw new Prisma.PrismaClientKnownRequestError(
          `Unique constraint failed on ${fields.join(', ')}`,
          {
            code: 'P2002',
            clientVersion: 'fake',
            meta: { target: fields },
          },
        );
      }
    }
  }

  private project(model: string, row: Row, args: { select?: Row; include?: Row }): Row {
    const relations = RELATIONS[model] ?? {};
    const pick = args.select;
    const out: Row = {};
    if (pick) {
      for (const [key, spec] of Object.entries(pick)) {
        if (!spec) continue;
        if (relations[key])
          out[key] = this.related(relations[key], row, spec === true ? {} : (spec as Row));
        else out[key] = row[key];
      }
      return out;
    }
    Object.assign(out, row);
    for (const [key, spec] of Object.entries(args.include ?? {})) {
      if (spec && relations[key])
        out[key] = this.related(relations[key], row, spec === true ? {} : (spec as Row));
    }
    return out;
  }

  private related(rel: Relation, row: Row, spec: Row): unknown {
    const candidates = this.table(rel.model).filter((other) =>
      eq(other[rel.foreign], row[rel.local]),
    );
    const args = spec as { select?: Row; include?: Row; where?: Where };
    if (rel.many)
      return candidates
        .filter((c) => matches(c, args.where))
        .map((c) => this.project(rel.model, c, args));
    const first = candidates[0];
    return first ? this.project(rel.model, first, args) : null;
  }

  private model(name: string) {
    const find = (args: { where?: Where; orderBy?: Row | Row[] } = {}) => {
      let rows = this.table(name).filter((r) => matches(r, args.where));
      const orders = args.orderBy
        ? Array.isArray(args.orderBy)
          ? args.orderBy
          : [args.orderBy]
        : [];
      for (const order of [...orders].reverse()) {
        const [[field, dir]] = Object.entries(order) as [[string, 'asc' | 'desc']];
        rows = [...rows].sort((a, b) => {
          const x = a[field] as number;
          const y = b[field] as number;
          const c = x < y ? -1 : x > y ? 1 : 0;
          return dir === 'desc' ? -c : c;
        });
      }
      return rows;
    };
    const notFound = () =>
      new Prisma.PrismaClientKnownRequestError('No record found', {
        code: 'P2025',
        clientVersion: 'fake',
      });
    const apply = (row: Row, data: Row) => {
      const next: Row = {};
      for (const [key, value] of Object.entries(data)) {
        if (value === undefined) continue;
        if (
          value !== null &&
          typeof value === 'object' &&
          !(value instanceof Date) &&
          'increment' in value
        ) {
          next[key] = (row[key] as number) + (value as { increment: number }).increment;
        } else next[key] = value;
      }
      next.updatedAt = new Date();
      return next;
    };
    const write = (row: Row, data: Row) => {
      const changes = apply(row, data);
      this.checkUnique(name, { ...row, ...changes }, row);
      return Object.assign(row, changes);
    };

    return {
      findUnique: async (args: { where: Where; select?: Row; include?: Row }) => {
        const row = find(args)[0];
        return row ? this.project(name, row, args) : null;
      },
      findUniqueOrThrow: async (args: { where: Where; select?: Row; include?: Row }) => {
        const row = find(args)[0];
        if (!row) throw notFound();
        return this.project(name, row, args);
      },
      findFirst: async (
        args: { where?: Where; orderBy?: Row; select?: Row; include?: Row } = {},
      ) => {
        const row = find(args)[0];
        return row ? this.project(name, row, args) : null;
      },
      findMany: async (
        args: {
          where?: Where;
          orderBy?: Row;
          select?: Row;
          include?: Row;
          skip?: number;
          take?: number;
        } = {},
      ) => {
        const rows = find(args).slice(
          args.skip ?? 0,
          args.take != null ? (args.skip ?? 0) + args.take : undefined,
        );
        return rows.map((r) => this.project(name, r, args));
      },
      count: async (args: { where?: Where } = {}) => find(args).length,
      create: async (args: { data: Row; select?: Row; include?: Row }) => {
        const row = this.build(name, args.data);
        this.checkUnique(name, row);
        this.table(name).push(row);
        return this.project(name, row, args);
      },
      createMany: async (args: { data: Row[] }) => {
        for (const data of args.data) {
          const row = this.build(name, data);
          this.checkUnique(name, row);
          this.table(name).push(row);
        }
        return { count: args.data.length };
      },
      update: async (args: { where: Where; data: Row; select?: Row; include?: Row }) => {
        const rows = this.table(name);
        const index = rows.findIndex((r) => matches(r, args.where));
        if (index < 0) throw notFound();
        return this.project(name, write(rows[index]!, args.data), args);
      },
      updateMany: async (args: { where?: Where; data: Row }) => {
        const rows = this.table(name);
        let count = 0;
        for (const row of rows) {
          if (matches(row, args.where)) {
            write(row, args.data);
            count++;
          }
        }
        return { count };
      },
    };
  }
}
