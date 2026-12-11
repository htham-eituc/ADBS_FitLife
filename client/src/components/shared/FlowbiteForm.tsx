// Adapted from Flowbite React Admin Dashboard (MIT). See client/FLOWBITE-TEMPLATE.md.
import { Dialog } from '@base-ui/react/dialog';
import type { ComponentProps, FormEvent, ReactNode } from 'react';
import { cn } from '@/utils';
import { XIcon } from '@/icons/x';
import './flowbite-form.css';

export function FlowbiteForm({ title, description, busy, error, disabled = false, actionLabel, closeLabel = 'Hủy', onClose, onSubmit, children }: {
  title: string;
  description?: string;
  busy: boolean;
  error: string;
  disabled?: boolean;
  actionLabel: string;
  closeLabel?: string;
  onClose: () => void;
  onSubmit: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
}) {
  return (
    <Dialog.Root open onOpenChange={open => { if (!open && !busy) onClose(); }}>
      <Dialog.Portal>
        <Dialog.Backdrop className="fixed inset-0 z-100 bg-gray-900/50" />
        <Dialog.Popup data-form-template="flowbite"
          className="fixed left-1/2 top-1/2 z-101 flex max-h-[calc(100dvh-2rem)] w-[calc(100%-2rem)] max-w-2xl -translate-x-1/2 -translate-y-1/2 flex-col rounded-lg bg-white text-gray-900 shadow-xl outline-none">
          <div className="flex shrink-0 items-start justify-between rounded-t-lg border-b border-gray-200 p-6">
            <div className="space-y-1">
              <Dialog.Title className="text-xl font-semibold text-gray-900">{title}</Dialog.Title>
              {description && <Dialog.Description className="text-sm text-gray-500">{description}</Dialog.Description>}
            </div>
            <Dialog.Close disabled={busy} aria-label="Đóng"
              className="ml-auto inline-flex items-center rounded-lg bg-transparent p-1.5 text-sm text-gray-400 hover:bg-gray-200 hover:text-gray-900 disabled:opacity-50">
              <XIcon className="size-5" />
            </Dialog.Close>
          </div>
          <form onSubmit={onSubmit} className="flex min-h-0 flex-col">
            <div className="overflow-y-auto p-6">
              <fieldset disabled={busy} className="grid grid-cols-1 gap-6 lg:grid-cols-2">{children}</fieldset>
              {error && <p role="alert" className="mt-4 text-sm text-red-600">{error}</p>}
            </div>
            <div className="flex shrink-0 flex-wrap items-center gap-2 rounded-b-lg border-t border-gray-200 p-6">
              <FlowbiteButton type="submit" disabled={busy || disabled}>{busy ? 'Đang lưu…' : actionLabel}</FlowbiteButton>
              <FlowbiteButton variant="secondary" disabled={busy} onClick={onClose}>{closeLabel}</FlowbiteButton>
            </div>
          </form>
        </Dialog.Popup>
      </Dialog.Portal>
    </Dialog.Root>
  );
}

export function FlowbiteField({ id, label, className, children }: {
  id: string;
  label: string;
  className?: string;
  children: ReactNode;
}) {
  return <div className={className}><label htmlFor={id} className="mb-2 block text-sm font-medium text-gray-900">{label}</label>{children}</div>;
}

export function FlowbiteInput({ className, ...props }: ComponentProps<'input'>) {
  return <input {...props} className={cn('block w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 text-sm text-gray-900 placeholder:text-gray-400 focus:border-blue-500 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50', className)} />;
}

export function FlowbiteSelect({ className, children, ...props }: ComponentProps<'select'>) {
  return <select {...props} className={cn('block w-full rounded-lg border border-gray-300 bg-gray-50 p-2.5 pr-10 text-sm text-gray-900 focus:border-blue-500 focus:ring-blue-500 disabled:cursor-not-allowed disabled:opacity-50', className)}>{children}</select>;
}

export function FlowbiteButton({ variant = 'primary', className, type = 'button', ...props }: ComponentProps<'button'> & {
  variant?: 'primary' | 'secondary' | 'danger';
}) {
  const colors = {
    primary: 'bg-black text-white hover:bg-black/90 focus:ring-gray-300',
    secondary: 'border border-gray-200 bg-white text-gray-900 hover:bg-gray-100 focus:ring-gray-200',
    danger: 'bg-red-600 text-white hover:bg-red-700 focus:ring-red-300',
  };
  return <button type={type} {...props} className={cn('inline-flex items-center justify-center rounded-lg px-5 py-2.5 text-center text-sm font-medium focus:outline-none focus:ring-4 disabled:cursor-not-allowed disabled:opacity-50', colors[variant], className)} />;
}
