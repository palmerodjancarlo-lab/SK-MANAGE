import type { Metadata } from 'next';
import { SystemAccounts } from './system-accounts';

export const metadata: Metadata = { title: 'System accounts' };

export default function Page() {
  return <SystemAccounts />;
}
