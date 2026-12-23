import { X } from 'lucide-react';
import {
  createContext,
  useCallback,
  useContext,
  useEffect,
  useId,
  useRef,
  useState,
  type ComponentProps,
  type ReactNode,
} from 'react';
import { ApiError } from '../lib/api';
import { LEVEL_BG, LEVEL_TEXT, statusLabel } from '../lib/format';
import type { Live } from '../lib/types';

export const ICON = { size: 16, strokeWidth: 1.5, 'aria-hidden': true } as const;

const cx = (...parts: (string | false | null | undefined)[]) => parts.filter(Boolean).join(' ');

const BUTTON = {
  primary: 'bg-fill text-on-fill hover:bg-fill-hover',
  secondary: 'border border-line-strong bg-panel text-text hover:bg-raised',
  ghost: 'text-muted hover:bg-raised hover:text-text',
  danger: 'bg-sos-fill text-white hover:brightness-110',
} as const;

export function buttonClass(variant: keyof typeof BUTTON = 'secondary', small = false) {
  return cx(
    'inline-flex shrink-0 items-center justify-center gap-2 rounded-lg font-medium whitespace-nowrap transition-colors duration-150 disabled:opacity-50',
    small ? 'h-8 px-3 text-[13px]' : 'h-10 px-4',
    BUTTON[variant]
  );
}

export function Button({
  variant = 'secondary',
  small,
  busy,
  className,
  children,
  ...props
}: ComponentProps<'button'> & { variant?: keyof typeof BUTTON; small?: boolean; busy?: boolean }) {
  return (
    <button
      type="button"
      {...props}
      disabled={props.disabled || busy}
      aria-busy={busy || undefined}
      className={cx(buttonClass(variant, small), className)}
    >
      {children}
    </button>
  );
}

/** Square icon button; `label` is what screen readers and the tooltip say. */
export function IconButton({
  label,
  className,
  ...props
}: ComponentProps<'button'> & { label: string }) {
  return (
    <button
      type="button"
      title={label}
      aria-label={label}
      {...props}
      className={cx(
        'inline-flex size-8 shrink-0 items-center justify-center rounded-lg text-muted transition-colors duration-150 hover:bg-raised hover:text-text disabled:opacity-35',
        className
      )}
    />
  );
}

export function Field({
  label,
  hint,
  error,
  children,
}: {
  label: string;
  hint?: ReactNode;
  error?: string | null;
  children: (props: { id: string; 'aria-invalid': boolean; 'aria-describedby': string }) => ReactNode;
}) {
  const id = useId();
  return (
    <div>
      <label htmlFor={id} className="mb-1.5 block font-medium">
        {label}
      </label>
      {children({ id, 'aria-invalid': Boolean(error), 'aria-describedby': `${id}-note` })}
      <p id={`${id}-note`} className={cx('mt-1.5 text-[13px]', error ? 'text-sos' : 'text-muted')}>
        {error ?? hint}
      </p>
    </div>
  );
}

export function Checkbox({ label, ...props }: ComponentProps<'input'> & { label: ReactNode }) {
  return (
    <label className="flex cursor-pointer items-center gap-2.5 py-1">
      <input type="checkbox" {...props} className="size-4 accent-fill" />
      <span>{label}</span>
    </label>
  );
}

export function PageHeader({
  title,
  detail,
  children,
}: {
  title: ReactNode;
  detail?: ReactNode;
  children?: ReactNode;
}) {
  return (
    <header className="mb-6 flex flex-wrap items-start justify-between gap-x-6 gap-y-3">
      <div className="min-w-0">
        <h1 className="text-xl leading-7 font-semibold tracking-[-0.01em]">{title}</h1>
        {detail && <div className="mt-1 text-muted">{detail}</div>}
      </div>
      {children && <div className="flex flex-wrap items-center gap-2">{children}</div>}
    </header>
  );
}

export function Panel({
  title,
  action,
  children,
  className,
}: {
  title?: ReactNode;
  action?: ReactNode;
  children: ReactNode;
  className?: string;
}) {
  return (
    <section className={cx('rounded-xl border bg-panel', className)}>
      {title && (
        <div className="flex min-h-12 items-center justify-between gap-3 border-b px-4 py-2">
          <h2 className="font-semibold">{title}</h2>
          {action}
        </div>
      )}
      {children}
    </section>
  );
}

export function StatusBadge({ live }: { live: Live | null }) {
  if (!live) return <span className="text-muted">No data yet</span>;
  return (
    <span className={cx('inline-flex items-center gap-2 font-medium', LEVEL_TEXT[live.level])}>
      <span className={cx('size-2 rounded-full', LEVEL_BG[live.level])} aria-hidden />
      {statusLabel(live)}
    </span>
  );
}

export function Tag({ children }: { children: ReactNode }) {
  return (
    <span className="inline-flex h-6 items-center rounded-md bg-raised px-2 text-[13px] text-muted">
      {children}
    </span>
  );
}

export function Tabs<T extends string>({
  value,
  onChange,
  options,
  label,
}: {
  value: T;
  onChange: (value: T) => void;
  options: readonly { id: T; label: string; count?: number }[];
  label: string;
}) {
  return (
    <div role="group" aria-label={label} className="flex flex-wrap gap-1">
      {options.map((o) => (
        <button
          key={o.id}
          type="button"
          aria-pressed={o.id === value}
          onClick={() => onChange(o.id)}
          className={cx(
            'h-8 rounded-lg px-3 text-[13px] font-medium transition-colors duration-150',
            o.id === value ? 'bg-raised text-text' : 'text-muted hover:text-text'
          )}
        >
          {o.label}
          {o.count !== undefined && <span className="ml-1.5 text-faint">{o.count}</span>}
        </button>
      ))}
    </div>
  );
}

export function Empty({ title, children }: { title: string; children?: ReactNode }) {
  return (
    <div className="px-4 py-12 text-center">
      <p className="font-medium">{title}</p>
      {children && <div className="mx-auto mt-1 max-w-[52ch] text-muted">{children}</div>}
    </div>
  );
}

export function LoadError({ error, retry }: { error: unknown; retry: () => void }) {
  return (
    <Empty title="This didn’t load">
      <p>{errorText(error)}</p>
      <Button small className="mt-4" onClick={retry}>
        Try again
      </Button>
    </Empty>
  );
}

export function LoadingRows({ rows = 5 }: { rows?: number }) {
  return (
    <div role="status" aria-label="Loading" className="divide-y">
      {Array.from({ length: rows }, (_, i) => (
        <div key={i} className="flex h-16 items-center gap-4 px-4">
          <div className="h-3 w-40 rounded bg-raised" />
          <div className="h-3 flex-1 rounded bg-raised" />
        </div>
      ))}
    </div>
  );
}

export function errorText(error: unknown): string {
  return error instanceof ApiError ? error.message : 'Something went wrong. Try again.';
}

/** The message for one form field, when the server named that field. */
export function fieldError(error: unknown, field: string): string | null {
  return error instanceof ApiError && error.field === field ? error.message : null;
}

/** The message for errors that no visible field shows. */
export function FormError({ error, fields = [] }: { error: unknown; fields?: readonly string[] }) {
  if (!error || (error instanceof ApiError && error.field && fields.includes(error.field))) return null;
  return (
    <p role="alert" className="text-sos">
      {errorText(error)}
    </p>
  );
}

// ── Dialogs ───────────────────────────────────────────────────────────────

export function Dialog({
  title,
  onClose,
  children,
}: {
  title: string;
  onClose: () => void;
  children: ReactNode;
}) {
  const ref = useRef<HTMLDialogElement>(null);
  const titleId = useId();
  useEffect(() => {
    const dialog = ref.current;
    if (dialog && !dialog.open) dialog.showModal();
  }, []);
  return (
    <dialog
      ref={ref}
      aria-labelledby={titleId}
      onClose={onClose}
      className="m-auto w-[min(480px,calc(100vw-32px))] rounded-2xl border bg-panel p-0 text-text"
    >
      <div className="flex items-center justify-between gap-4 px-6 pt-5">
        <h2 id={titleId} className="text-base font-semibold">
          {title}
        </h2>
        <IconButton label="Close" onClick={onClose} className="-mr-2">
          <X {...ICON} />
        </IconButton>
      </div>
      <div className="px-6 pt-4 pb-6">{children}</div>
    </dialog>
  );
}

/** Confirms something that can't be undone. The button says what will happen. */
export function ConfirmDialog({
  title,
  children,
  confirmLabel,
  onConfirm,
  onClose,
}: {
  title: string;
  children: ReactNode;
  confirmLabel: string;
  onConfirm: () => Promise<unknown>;
  onClose: () => void;
}) {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<unknown>(null);
  return (
    <Dialog title={title} onClose={onClose}>
      <div className="space-y-4">
        <div className="text-muted">{children}</div>
        <FormError error={error} />
        <div className="flex justify-end gap-2">
          <Button onClick={onClose}>Cancel</Button>
          <Button
            variant="danger"
            busy={busy}
            onClick={async () => {
              setBusy(true);
              setError(null);
              try {
                await onConfirm();
                onClose();
              } catch (e) {
                setError(e);
                setBusy(false);
              }
            }}
          >
            {confirmLabel}
          </Button>
        </div>
      </div>
    </Dialog>
  );
}

// ── Toasts ────────────────────────────────────────────────────────────────

const ToastContext = createContext<(message: string) => void>(() => {});
export const useToast = () => useContext(ToastContext);

export function ToastProvider({ children }: { children: ReactNode }) {
  const [toast, setToast] = useState<{ id: number; message: string } | null>(null);
  const show = useCallback((message: string) => setToast({ id: Date.now(), message }), []);
  useEffect(() => {
    if (!toast) return;
    const timer = setTimeout(() => setToast(null), 6000);
    return () => clearTimeout(timer);
  }, [toast]);
  return (
    <ToastContext value={show}>
      {children}
      <div role="status" className="pointer-events-none fixed inset-x-4 bottom-6 z-50 flex justify-center">
        {toast && (
          <div className="pointer-events-auto max-w-lg rounded-xl border border-line-strong bg-raised px-4 py-3 shadow-lg">
            {toast.message}
          </div>
        )}
      </div>
    </ToastContext>
  );
}
