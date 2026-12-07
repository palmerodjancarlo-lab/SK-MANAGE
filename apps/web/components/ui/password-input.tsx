'use client';

import { Eye, EyeOff } from 'lucide-react';
import { useState, type InputHTMLAttributes } from 'react';
import { cn } from '@/lib/utils';
import { Input } from './input';

/** A password field with a show/hide button: typing on a phone keyboard is error-prone. */
export function PasswordInput({ className, ...props }: InputHTMLAttributes<HTMLInputElement>) {
  const [shown, setShown] = useState(false);
  return (
    <div className="relative">
      <Input {...props} type={shown ? 'text' : 'password'} className={cn('pr-12', className)} />
      <button
        type="button"
        onClick={() => setShown((v) => !v)}
        aria-label={shown ? 'Hide password' : 'Show password'}
        aria-pressed={shown}
        className="rounded-control text-ink-muted hover:text-ink absolute inset-y-0 right-0 inline-flex w-11 items-center justify-center"
      >
        {shown ? (
          <EyeOff className="size-5" strokeWidth={1.5} />
        ) : (
          <Eye className="size-5" strokeWidth={1.5} />
        )}
      </button>
    </div>
  );
}
