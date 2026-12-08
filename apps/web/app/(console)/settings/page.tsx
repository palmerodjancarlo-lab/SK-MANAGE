import type { Metadata } from 'next';
import { WorkspaceSettings } from './workspace-settings';

export const metadata: Metadata = { title: 'Settings' };

export default function Page() {
  return <WorkspaceSettings />;
}
