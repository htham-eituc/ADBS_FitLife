import type { FormEvent, ReactNode } from 'react';
import { Button } from '@/components/ui/button';
import {
  Dialog,
  DialogContent,
  DialogDescription,
  DialogFooter,
  DialogHeader,
  DialogTitle,
} from '@/components/ui/dialog';

type Props = {
  open: boolean;
  onOpenChange: (open: boolean) => void;
  title: string;
  description?: string;
  actionLabel?: string;
  submitting?: boolean;
  submitDisabled?: boolean;
  onSubmit?: (event: FormEvent<HTMLFormElement>) => void;
  children: ReactNode;
};

export default function FormDialog({
  open,
  onOpenChange,
  title,
  description,
  actionLabel,
  submitting = false,
  submitDisabled = false,
  onSubmit,
  children,
}: Props) {
  const content = (
    <>
      <div className="space-y-4">{children}</div>
      <DialogFooter>
        <Button type="button" variant="outline" onClick={() => onOpenChange(false)}>
          Đóng
        </Button>
        {actionLabel && <Button type={onSubmit ? 'submit' : 'button'} disabled={submitting || submitDisabled}>
          {submitting ? 'Đang lưu…' : actionLabel}
        </Button>}
      </DialogFooter>
    </>
  );

  return (
    <Dialog open={open} onOpenChange={onOpenChange}>
      <DialogContent
        className="max-h-[calc(100dvh-2rem)] overflow-y-auto"
        style={{ width: 'min(24rem, calc(100vw - 2rem))', maxWidth: 'calc(100vw - 2rem)' }}
      >
        <DialogHeader>
          <DialogTitle>{title}</DialogTitle>
          {description && <DialogDescription>{description}</DialogDescription>}
        </DialogHeader>
        {onSubmit ? <form onSubmit={onSubmit}>{content}</form> : content}
      </DialogContent>
    </Dialog>
  );
}
