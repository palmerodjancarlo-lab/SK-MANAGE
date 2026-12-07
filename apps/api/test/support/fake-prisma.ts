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
    seals: { model: 'seal', local: 'id', foreign: 'barangayId', many: true },
  },
  municipality: {
    province: { model: 'province', local: 'provinceId', foreign: 'id' },
    region: { model: 'region', local: 'regionId', foreign: 'id' },
  },
  province: { region: { model: 'region', local: 'regionId', foreign: 'id' } },
  refreshToken: { user: { model: 'user', local: 'userId', foreign: 'id' } },
  authCode: { user: { model: 'user', local: 'userId', foreign: 'id' } },
  invite: { barangay: { model: 'barangay', local: 'barangayId', foreign: 'id' } },
  councilOfficial: {
    user: { model: 'user', local: 'userId', foreign: 'id' },
    term: { model: 'councilTerm', local: 'termId', foreign: 'id' },
  },
  councilTerm: {
    officials: { model: 'councilOfficial', local: 'id', foreign: 'termId', many: true },
  },
  committee: { head: { model: 'user', local: 'headUserId', foreign: 'id' } },
  onboardingRequest: { barangay: { model: 'barangay', local: 'barangayId', foreign: 'id' } },
  seal: { file: { model: 'storedFile', local: 'fileId', foreign: 'id' } },
};

const UNIQUE: Record<string, string[][]> = {
  user: [['email']],
  refreshToken: [['tokenHash']],
  invite: [['tokenHash']],
  barangay: [['psgcCode'], ['slug']],
  municipality: [['psgcCode']],
  province: [['psgcCode']],
  region: [['psgcCode']],
  listItem: [['barangayId', 'listKey', 'label']],
  seal: [['barangayId', 'kind']],
  committee: [['barangayId', 'name']],
  workspaceSettings: [['barangayId']],
};

/** Decimal(14,2) columns: stored as Prisma.Decimal, as the real client returns them. */
const DECIMALS: Record<string, string[]> = {
  workspaceSettings: ['skFundAmount'],
};

function toDecimals(model: string, row: Row): Row {
  for (const key of DECIMALS[model] ?? []) {
    const value = row[key];
    if (value != null && !Prisma.Decimal.isDecimal(value))
      row[key] = new Prisma.Decimal(value as string | number);
  }
  return row;
}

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
  councilOfficial: () => ({
    userId: null,
    middleName: null,
    suffix: null,
    email: null,
    sortOrder: 0,
    startedOn: null,
    endedOn: null,
    endReason: null,
  }),
  councilTerm: () => ({ startedAt: null, endedAt: null }),
  onboardingRequest: () => ({
    requesterPhone: null,
    position: 'CHAIRPERSON',
    proofFileId: null,
    message: null,
    status: 'PENDING',
    reviewedById: null,
    reviewedAt: null,
    reviewNote: null,
  }),
  workspaceSettings: () => ({
    skFundAmount: null,
    areaLabel: 'Sitio',
    resolutionNumberFormat: 'SK-RES-{YYYY}-{NNN}',
    minutesNumberFormat: 'SK-MIN-{YYYY}-{NNN}',
    programNumberFormat: 'PRJ-{YYYY}-{NNN}',
    documentNumberFormat: 'DOC-{YYYY}-{NNN}',
    psLimitPercent: '25.00',
    trainingLimitPercent: '15.00',
    capitalOutlayMinimum: '50000.00',
    contactEmail: null,
    contactPhone: null,
    officeAddress: null,
    facebookUrl: null,
  }),
  listItem: () => ({ sortOrder: 0, isHidden: false, isLocked: false, createdById: null }),
  committee: () => ({
    description: null,
    headUserId: null,
    sortOrder: 0,
    archivedAt: null,
    archivedById: null,
    archiveReason: null,
  }),
};

type Lookup = (model: string, rel: Relation, row: Row) => Row[];

function matches(model: string, row: Row, where: Where | undefined, lookup: Lookup): boolean {
  if (!where) return true;
  const relations = RELATIONS[model] ?? {};
  return Object.entries(where).every(([key, cond]) => {
    if (cond === undefined) return true;
    if (key === 'AND') return (cond as Where[]).every((w) => matches(model, row, w, lookup));
    if (key === 'OR') return (cond as Where[]).some((w) => matches(model, row, w, lookup));
    if (key === 'NOT') return !matches(model, row, cond as Where, lookup);
    // A relation filter, e.g. { term: { status: 'ACTIVE' } }.
    const rel = relations[key];
    if (rel && !rel.many) {
      const other = lookup(model, rel, row)[0];
      return cond === null ? !other : !!other && matches(rel.model, other, cond as Where, lookup);
    }
    // A compound unique key, e.g. { barangayId_kind: { barangayId, kind } }.
    if (key.includes('_') && !(key in row) && cond !== null && typeof cond === 'object') {
      return matches(model, row, cond as Where, lookup);
    }
    const value = row[key];
    if (cond !== null && typeof cond === 'object' && !(cond instanceof Date)) {
      const ops = cond as Record<string, unknown>;
      const insensitive = ops.mode === 'insensitive';
      const norm = (v: unknown) => (insensitive && typeof v === 'string' ? v.toLowerCase() : v);
      return Object.entries(ops).every(([op, operand]) => {
        if (operand === undefined || op === 'mode') return true;
        switch (op) {
          case 'equals':
            return eq(norm(value), norm(operand));
          case 'not':
            return operand !== null && typeof operand === 'object' && !(operand instanceof Date)
              ? !matches(model, row, { [key]: operand }, lookup)
              : !eq(value, operand);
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
          case 'contains':
            return (
              typeof value === 'string' && (norm(value) as string).includes(norm(operand) as string)
            );
          case 'startsWith':
            return (
              typeof value === 'string' &&
              (norm(value) as string).startsWith(norm(operand) as string)
            );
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
    return toDecimals(model, {
      id: randomUUID(),
      createdAt: now,
      updatedAt: now,
      ...(DEFAULTS[model]?.() ?? {}),
      ...data,
    });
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

  private lookup: Lookup = (_model, rel, row) =>
    this.table(rel.model).filter((other) => eq(other[rel.foreign], row[rel.local]));

  private related(rel: Relation, row: Row, spec: Row): unknown {
    const candidates = this.lookup('', rel, row);
    const args = spec as { select?: Row; include?: Row; where?: Where };
    if (rel.many)
      return candidates
        .filter((c) => matches(rel.model, c, args.where, this.lookup))
        .map((c) => this.project(rel.model, c, args));
    const first = candidates[0];
    return first ? this.project(rel.model, first, args) : null;
  }

  private model(name: string) {
    const find = (args: { where?: Where; orderBy?: Row | Row[] } = {}) => {
      let rows = this.table(name).filter((r) => matches(name, r, args.where, this.lookup));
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
      return toDecimals(name, next);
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
      createMany: async (args: { data: Row[]; skipDuplicates?: boolean }) => {
        let count = 0;
        for (const data of args.data) {
          const row = this.build(name, data);
          try {
            this.checkUnique(name, row);
          } catch (error) {
            if (args.skipDuplicates) continue;
            throw error;
          }
          this.table(name).push(row);
          count++;
        }
        return { count };
      },
      upsert: async (args: {
        where: Where;
        create: Row;
        update: Row;
        select?: Row;
        include?: Row;
      }) => {
        const existing = find(args)[0];
        if (existing) return this.project(name, write(existing, args.update), args);
        const row = this.build(name, args.create);
        this.checkUnique(name, row);
        this.table(name).push(row);
        return this.project(name, row, args);
      },
      deleteMany: async (args: { where?: Where } = {}) => {
        const rows = this.table(name);
        const keep = rows.filter((r) => !matches(name, r, args.where, this.lookup));
        const count = rows.length - keep.length;
        this.tables[name] = keep;
        return { count };
      },
      update: async (args: { where: Where; data: Row; select?: Row; include?: Row }) => {
        const rows = this.table(name);
        const index = rows.findIndex((r) => matches(name, r, args.where, this.lookup));
        if (index < 0) throw notFound();
        return this.project(name, write(rows[index]!, args.data), args);
      },
      updateMany: async (args: { where?: Where; data: Row }) => {
        const rows = this.table(name);
        let count = 0;
        for (const row of rows) {
          if (matches(name, row, args.where, this.lookup)) {
            write(row, args.data);
            count++;
          }
        }
        return { count };
      },
    };
  }
}
