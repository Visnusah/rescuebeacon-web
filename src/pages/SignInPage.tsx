import { useState, type ReactNode } from 'react';
import { Button, Field } from '../components/ui';
import { AUTH_CONFIGURED, DEMO, useAuth } from '../lib/auth';
import { ROLE_LABEL } from '../lib/format';

export function SignInPage() {
  const { session } = useAuth();
  return (
    <main className="mx-auto flex min-h-dvh max-w-[400px] flex-col justify-center px-4 py-12">
      <div className="mb-8 flex items-center gap-3">
        <img src="/icon.svg" alt="" className="size-10 rounded-lg" />
        <div>
          <div className="text-base font-semibold">RescueBeacon</div>
          <div className="text-muted">Console for ward offices and rescue coordinators</div>
        </div>
      </div>
      {session.kind === 'loading' && <p role="status" className="text-muted">Signing you in…</p>}
      {session.kind === 'signed_out' &&
        (DEMO ? <DemoForm /> : AUTH_CONFIGURED ? <SignInForm /> : <NotConfigured />)}
      {session.kind === 'verify_email' && <VerifyEmail email={session.email} />}
      {session.kind === 'no_access' && (
        <Notice title="No access to the console" action="Check again">
          {session.email} is not on the staff list. Ask an admin to invite this address, then check
          again.
        </Notice>
      )}
      {session.kind === 'error' && (
        <Notice title="The console can’t start" action="Try again">
          {session.message}
        </Notice>
      )}
    </main>
  );
}

function Notice({
  title,
  action,
  children,
  extra,
}: {
  title: string;
  action: string;
  children: ReactNode;
  extra?: ReactNode;
}) {
  const { recheck, signOut } = useAuth();
  const [busy, setBusy] = useState(false);
  return (
    <div>
      <h1 className="text-xl font-semibold">{title}</h1>
      <p className="mt-2 text-muted">{children}</p>
      <div className="mt-6 flex flex-wrap gap-2">
        <Button
          variant="primary"
          busy={busy}
          onClick={async () => {
            setBusy(true);
            await recheck();
            setBusy(false);
          }}
        >
          {action}
        </Button>
        {extra}
        <Button variant="ghost" onClick={() => void signOut()}>
          Use another account
        </Button>
      </div>
    </div>
  );
}

function VerifyEmail({ email }: { email: string }) {
  const { resendVerification } = useAuth();
  const [note, setNote] = useState('');
  return (
    <>
      <Notice
        title="Confirm your email"
        action="I’ve confirmed it"
        extra={
          <Button onClick={async () => setNote((await resendVerification()) ?? 'Sent. Check spam too.')}>
            Send again
          </Button>
        }
      >
        Open the link we sent to {email}, then come back here.
      </Notice>
      <p role="status" className="mt-3 text-muted">
        {note}
      </p>
    </>
  );
}

function NotConfigured() {
  return (
    <div>
      <h1 className="text-xl font-semibold">Sign-in isn’t set up</h1>
      <p className="mt-2 text-muted">
        Add the Firebase web config to .env.local (see .env.example), then restart.
      </p>
    </div>
  );
}

function DemoForm() {
  const { demoSignIn } = useAuth();
  return (
    <div>
      <h1 className="text-xl font-semibold">Open the demo</h1>
      <p className="mt-2 mb-6 text-muted">Fictional people and treks. Pick who you want to be.</p>
      <div className="space-y-2">
        <Button variant="primary" className="w-full" onClick={() => demoSignIn('admin')}>
          {ROLE_LABEL.admin}
        </Button>
        <Button className="w-full" onClick={() => demoSignIn('coordinator')}>
          {ROLE_LABEL.coordinator}
        </Button>
        <Button className="w-full" onClick={() => demoSignIn('ward')}>
          {ROLE_LABEL.shop_viewer}, Lama Hotel
        </Button>
      </div>
    </div>
  );
}

function SignInForm() {
  const { signIn, createAccount, resetPassword } = useAuth();
  const [mode, setMode] = useState<'sign_in' | 'create' | 'reset'>('sign_in');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState<string | null>(null);
  const [done, setDone] = useState('');
  const copy = {
    sign_in: { title: 'Sign in', submit: 'Sign in' },
    create: { title: 'Set up your account', submit: 'Create account' },
    reset: { title: 'Reset your password', submit: 'Send reset link' },
  }[mode];
  const go = (next: typeof mode) => {
    setMode(next);
    setError(null);
    setDone('');
  };

  return (
    <form
      onSubmit={async (e) => {
        e.preventDefault();
        setBusy(true);
        setError(null);
        const address = email.trim();
        const message =
          mode === 'reset'
            ? await resetPassword(address)
            : mode === 'create'
              ? await createAccount(address, password)
              : await signIn(address, password);
        setBusy(false);
        setError(message);
        if (!message && mode === 'reset') setDone(`If ${address} has an account, a link is on its way.`);
      }}
    >
      <h1 className="text-xl font-semibold">{copy.title}</h1>
      {mode === 'create' && (
        <p className="mt-2 text-muted">Use the address your admin invited. We’ll email you a link to confirm it.</p>
      )}
      <div className="mt-6 space-y-4">
        <Field label="Email">
          {(p) => (
            <input
              {...p}
              className="field"
              type="email"
              autoComplete="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
            />
          )}
        </Field>
        {mode !== 'reset' && (
          <Field label="Password" hint={mode === 'create' ? 'At least 8 characters.' : undefined}>
            {(p) => (
              <input
                {...p}
                className="field"
                type="password"
                autoComplete={mode === 'create' ? 'new-password' : 'current-password'}
                minLength={mode === 'create' ? 8 : undefined}
                required
                value={password}
                onChange={(e) => setPassword(e.target.value)}
              />
            )}
          </Field>
        )}
        {error && (
          <p role="alert" className="text-sos">
            {error}
          </p>
        )}
        {done && <p role="status">{done}</p>}
        <Button type="submit" variant="primary" className="w-full" busy={busy}>
          {copy.submit}
        </Button>
      </div>
      <div className="mt-4 flex flex-wrap justify-between gap-2">
        {mode === 'sign_in' ? (
          <>
            <Button variant="ghost" small className="-ml-3" onClick={() => go('create')}>
              I was invited
            </Button>
            <Button variant="ghost" small className="-mr-3" onClick={() => go('reset')}>
              Forgot password
            </Button>
          </>
        ) : (
          <Button variant="ghost" small className="-ml-3" onClick={() => go('sign_in')}>
            Back to sign in
          </Button>
        )}
      </div>
    </form>
  );
}
