import type { Metadata } from 'next';
import Link from 'next/link';
import { Button } from '@/components/ui/button';
import { Stamp } from '@/components/ui/stamp';
import { formatPeso } from '@/lib/format';

export const metadata: Metadata = {
  title: 'Design tokens',
  robots: { index: false, follow: false },
};

const COLORS = [
  { token: 'paper', hex: '#F7F5F0', use: 'App background', swatch: 'bg-paper' },
  { token: 'surface', hex: '#FFFFFF', use: 'Panels, tables', swatch: 'bg-surface' },
  { token: 'ink', hex: '#1B2330', use: 'Primary text', swatch: 'bg-ink' },
  { token: 'ink-muted', hex: '#5B6472', use: 'Secondary text', swatch: 'bg-ink-muted' },
  { token: 'rule', hex: '#E2DED5', use: 'Borders, table lines', swatch: 'bg-rule' },
  {
    token: 'rule-strong',
    hex: '#C9C3B6',
    use: 'Input borders, subtotal rules',
    swatch: 'bg-rule-strong',
  },
  {
    token: 'accent',
    hex: '#0038A8',
    use: 'Primary buttons, active nav, links, focus',
    swatch: 'bg-accent',
  },
  { token: 'sun', hex: '#FCD116', use: 'Rare highlight; a fill with ink text', swatch: 'bg-sun' },
  { token: 'ok', hex: '#2E6B3A', use: 'Approved, verified, confirmed', swatch: 'bg-ok' },
  { token: 'warn', hex: '#8A5A00', use: 'For review, due soon, near a limit', swatch: 'bg-warn' },
  {
    token: 'danger',
    hex: '#CE1126',
    use: 'Only danger, returned, rejected, voided',
    swatch: 'bg-danger',
  },
] as const;

const TYPE = [
  { cls: 'text-2xl', size: '32', sample: 'Annual Budget, FY 2027' },
  { cls: 'text-xl', size: '24', sample: 'Programs, Projects and Activities' },
  { cls: 'text-lg', size: '20', sample: 'KK Assembly, first semester' },
  { cls: 'text-base', size: '16', sample: 'Body text and form inputs on phones.' },
  { cls: 'text-sm', size: '14', sample: 'Table cells, labels and dense desktop text.' },
  { cls: 'text-xs', size: '12', sample: 'Meta lines, stamps and footnotes.' },
] as const;

// Sample mono-figures for checking the ledger layout; not real records.
const LEDGER = [
  {
    code: 'ABYIP-2027-01',
    item: 'Health: mental health awareness sessions',
    cls: 'MOOE',
    allocated: 45000,
    spent: 18750.5,
  },
  {
    code: 'ABYIP-2027-02',
    item: 'Education: school supplies for out-of-school youth',
    cls: 'MOOE',
    allocated: 60000,
    spent: 59240,
  },
  {
    code: 'ABYIP-2027-03',
    item: 'Sports: inter-sitio basketball league',
    cls: 'MOOE',
    allocated: 80000,
    spent: 12600,
  },
  {
    code: 'ABYIP-2027-04',
    item: 'Environment: coastal clean-up and mangrove planting',
    cls: 'MOOE',
    allocated: 25000,
    spent: 0,
  },
] as const;

function Section({ title, children }: { title: string; children: React.ReactNode }) {
  return (
    <section className="space-y-3">
      <h2 className="text-lg">{title}</h2>
      {children}
    </section>
  );
}

export default function TokensPage() {
  const totals = LEDGER.reduce(
    (sum, row) => ({ allocated: sum.allocated + row.allocated, spent: sum.spent + row.spent }),
    { allocated: 0, spent: 0 },
  );

  return (
    <div className="mx-auto max-w-5xl space-y-10 px-4 py-6 sm:px-6 sm:py-10">
      <header className="border-rule flex flex-wrap items-end justify-between gap-4 border-b pb-4">
        <div className="space-y-1">
          <p className="text-sm">
            <Link href="/">e-SK Manage</Link>
          </p>
          <h1 className="text-xl">Design tokens</h1>
          <p className="text-ink-muted max-w-prose text-sm">
            The tokens from DESIGN_BRIEF.md as the app renders them. Tailwind&apos;s default
            colours, radii and shadows are switched off, so screens can only use these.
          </p>
        </div>
      </header>

      <Section title="Colour">
        <div className="rounded-panel border-rule bg-surface overflow-x-auto border">
          <table className="w-full text-left text-sm">
            <thead className="border-rule text-ink-muted border-b">
              <tr>
                <th scope="col" className="px-4 py-2 font-medium">
                  Token
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Value
                </th>
                <th scope="col" className="px-4 py-2 font-medium">
                  Use
                </th>
              </tr>
            </thead>
            <tbody>
              {COLORS.map((c) => (
                <tr key={c.token} className="border-rule border-t first:border-t-0">
                  <td className="px-4 py-2">
                    <span className="flex items-center gap-3">
                      <span
                        aria-hidden
                        className={`rounded-stamp border-rule size-6 shrink-0 border ${c.swatch}`}
                      />
                      <code className="mono-figures">{c.token}</code>
                    </span>
                  </td>
                  <td className="mono-figures text-ink-muted px-4 py-2">{c.hex}</td>
                  <td className="px-4 py-2">{c.use}</td>
                </tr>
              ))}
            </tbody>
          </table>
        </div>
      </Section>

      <Section title="Type">
        <div className="divide-rule rounded-panel border-rule bg-surface divide-y border">
          {TYPE.map((t) => (
            <div key={t.cls} className="flex items-baseline gap-4 px-4 py-3">
              <span className="mono-figures text-ink-muted w-10 shrink-0 text-xs">{t.size}</span>
              <span className={t.cls}>{t.sample}</span>
            </div>
          ))}
          <div className="flex items-baseline gap-4 px-4 py-3">
            <span className="mono-figures text-ink-muted w-10 shrink-0 text-xs">mono</span>
            <span className="mono-figures">
              {formatPeso(152400)} · SK-RES-2026-014 · PRJ-2026-031
            </span>
          </div>
          <div className="flex items-baseline gap-4 px-4 py-3">
            <span className="mono-figures text-ink-muted w-10 shrink-0 text-xs">serif</span>
            <span className="font-serif text-lg">Annual Barangay Youth Investment Program</span>
          </div>
        </div>
      </Section>

      <Section title="Status stamps">
        <div className="rounded-panel border-rule bg-surface flex flex-wrap gap-3 border p-4">
          <Stamp>Draft</Stamp>
          <Stamp tone="info">Submitted</Stamp>
          <Stamp tone="warn">For review</Stamp>
          <Stamp tone="ok">Approved</Stamp>
          <Stamp tone="danger">Returned</Stamp>
          <Stamp tone="danger">Voided</Stamp>
          <Stamp tone="ok">Liquidated</Stamp>
        </div>
      </Section>

      <Section title="Buttons">
        <div className="rounded-panel border-rule bg-surface flex flex-wrap items-center gap-3 border p-4">
          <Button>Save</Button>
          <Button variant="secondary">Print</Button>
          <Button variant="ghost">Cancel</Button>
          <Button variant="danger">Return</Button>
          <Button size="sm" variant="secondary">
            Dense (36px)
          </Button>
          <Button disabled>Disabled</Button>
        </div>
      </Section>

      <Section title="Ledger table">
        <div className="rounded-panel border-rule bg-surface overflow-x-auto border">
          <table className="w-full min-w-[640px] text-sm">
            <caption className="text-ink-muted px-4 pt-3 text-left text-xs">
              Sample figures, for checking the layout only.
            </caption>
            <thead className="border-rule bg-surface text-ink-muted sticky top-0 border-b">
              <tr>
                <th scope="col" className="px-4 py-2 text-left font-medium">
                  Reference
                </th>
                <th scope="col" className="px-4 py-2 text-left font-medium">
                  ABYIP item
                </th>
                <th scope="col" className="px-4 py-2 text-left font-medium">
                  Class
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Allocated
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Spent
                </th>
                <th scope="col" className="px-4 py-2 text-right font-medium">
                  Remaining
                </th>
              </tr>
            </thead>
            <tbody>
              {LEDGER.map((row) => {
                const remaining = row.allocated - row.spent;
                const nearLimit = remaining / row.allocated < 0.05;
                return (
                  <tr key={row.code} className="border-rule border-t">
                    <td className="mono-figures text-ink-muted px-4 py-2">{row.code}</td>
                    <td className="px-4 py-2">{row.item}</td>
                    <td className="mono-figures px-4 py-2">{row.cls}</td>
                    <td className="mono-figures px-4 py-2 text-right">
                      {formatPeso(row.allocated)}
                    </td>
                    <td className="mono-figures px-4 py-2 text-right">{formatPeso(row.spent)}</td>
                    <td
                      className={`mono-figures px-4 py-2 text-right ${nearLimit ? 'text-warn' : ''}`}
                    >
                      {formatPeso(remaining)}
                    </td>
                  </tr>
                );
              })}
            </tbody>
            <tfoot>
              <tr className="border-rule-strong border-t-2 font-semibold">
                <th scope="row" colSpan={3} className="px-4 py-2 text-left">
                  Total
                </th>
                <td className="mono-figures px-4 py-2 text-right">
                  {formatPeso(totals.allocated)}
                </td>
                <td className="mono-figures px-4 py-2 text-right">{formatPeso(totals.spent)}</td>
                <td className="mono-figures px-4 py-2 text-right">
                  {formatPeso(totals.allocated - totals.spent)}
                </td>
              </tr>
            </tfoot>
          </table>
        </div>
      </Section>
    </div>
  );
}
