import type { Metadata } from 'next';
import Link from 'next/link';
import { RequestForm } from './request-form';

export const metadata: Metadata = { title: 'Request a workspace' };

export default function RequestWorkspacePage() {
  return (
    <div className="grid gap-10 lg:grid-cols-[minmax(0,40rem)_1fr]">
      <section className="border-rule bg-surface rounded-panel border p-5 sm:p-6">
        <h1 className="text-xl">Request a workspace</h1>
        <p className="text-ink-muted mt-1 mb-6 text-sm">
          For an SK whose barangay does not have a workspace yet. An administrator checks the proof
          before the workspace opens.
        </p>
        <RequestForm />
      </section>
      <aside className="text-ink-muted max-w-sm space-y-4 text-sm lg:pt-2">
        <div className="space-y-1">
          <h2 className="text-ink text-base">Already have an account?</h2>
          <p>
            <Link href="/login">Sign in</Link> instead. Officials of a barangay that already has a
            workspace get an invite from their SK Chairperson.
          </p>
        </div>
        <div className="space-y-1">
          <h2 className="text-ink text-base">Who sees your details</h2>
          <p>
            Only the reviewers see your name, contact and proof: the e-SK Manage administrators and
            your municipality&apos;s admin. None of it is shown on a public page.
          </p>
        </div>
      </aside>
    </div>
  );
}
