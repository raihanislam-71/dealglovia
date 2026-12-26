import { useEffect, useState, type FormEvent, type InputHTMLAttributes, type ReactNode } from "react";
import { Link, Navigate, useNavigate, useSearchParams } from "react-router-dom";
import { Icon } from "../components/Icon";
import { GoogleMark, PageMeta, SITE, Spinner } from "../components/ui";
import { useAuth } from "../context/Auth";
import { useToast } from "../context/Toast";
import { googleEnabled, rememberSession, requireSupabase } from "../lib/supabase";

const NEXT = "dealglovia-next";

/** Only paths inside this website are allowed, never another domain. */
function safePath(value: string | null): string | null {
  return value && /^\/(?![/\\])/.test(value) ? value : null;
}

export async function signInWithGoogle(next: string | null) {
  if (!(await googleEnabled())) throw new Error("Google sign-in is not available yet. Please use your email and password.");
  if (next) sessionStorage.setItem(NEXT, next);
  else sessionStorage.removeItem(NEXT);
  const { error } = await requireSupabase().auth.signInWithOAuth({
    provider: "google",
    options: { redirectTo: `${window.location.origin}/auth/callback`, queryParams: { prompt: "select_account" } },
  });
  if (error) throw error;
}

function friendly(error: unknown): string {
  const message = error instanceof Error ? error.message : "";
  const code = (error as { code?: string })?.code;
  if (code === "invalid_credentials") return "The email or password is not correct.";
  if (code === "email_not_confirmed") return "Please confirm your email first. Check your inbox for the link.";
  if (code === "user_already_exists" || code === "email_exists") return "This email already has an account. Please log in.";
  if (code === "over_email_send_rate_limit" || code === "over_request_rate_limit") return "Too many attempts. Please wait a few minutes and try again.";
  return message || "Something went wrong. Please try again.";
}

function useSubmit() {
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState("");
  const run = async (action: () => Promise<void>) => {
    setBusy(true);
    setError("");
    try {
      await action();
    } catch (e) {
      setError(friendly(e));
    } finally {
      setBusy(false);
    }
  };
  return { busy, error, run };
}

function Card({ title, text, children }: { title: string; text: string; children: ReactNode }) {
  return (
    <div className="page !py-10 sm:!py-14 flex justify-center">
      <PageMeta title={title} />
      <div className="card w-full max-w-md p-6 sm:p-8 flex flex-col gap-5">
        <Link to="/" className="inline-flex items-center gap-1.5 text-light-on-surface-variant hover:text-light-on-surface font-label text-label-md w-fit"><Icon name="arrow_back" className="text-[18px]" /> Back to Home</Link>
        <div>
          <h1 className="font-headline text-headline-lg">{title}</h1>
          <p className="text-body-md text-light-on-surface-variant mt-1">{text}</p>
        </div>
        {children}
      </div>
    </div>
  );
}

function Field({ label, ...input }: { label: string } & InputHTMLAttributes<HTMLInputElement>) {
  return <label className="flex flex-col gap-1.5 font-label text-label-md">{label}<input required {...input} className="field font-body" /></label>;
}
const ErrorText = ({ children }: { children: string }) => (children ? <p role="alert" className="rounded-DEFAULT bg-red-50 border border-red-200 text-error px-3 py-2 text-body-md">{children}</p> : null);

function GoogleButton({ next, run, busy }: { next: string | null; busy: boolean; run: (a: () => Promise<void>) => Promise<void> }) {
  return (
    <>
      <div className="flex items-center gap-3 text-light-on-surface-variant font-label text-label-sm"><div className="flex-1 h-px bg-light-outline-variant" />or<div className="flex-1 h-px bg-light-outline-variant" /></div>
      <button type="button" disabled={busy} onClick={() => run(() => signInWithGoogle(next))} className="btn-outline !py-2.5 !text-label-lg"><GoogleMark /> Continue with Google</button>
    </>
  );
}

/** Where to go after sign-in: the admin panel for the admin, otherwise back to where they were. */
function AfterSignIn() {
  const { isAdmin } = useAuth();
  const [params] = useSearchParams();
  const [stored] = useState(() => safePath(sessionStorage.getItem(NEXT)));
  useEffect(() => sessionStorage.removeItem(NEXT), []);
  return <Navigate to={isAdmin ? "/admin" : (safePath(params.get("next")) ?? stored ?? "/wishlist")} replace />;
}

export function Login() {
  const { ready, user } = useAuth();
  const [params] = useSearchParams();
  const { busy, error, run } = useSubmit();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [remember, setRemember] = useState(true);
  const next = safePath(params.get("next"));
  if (!ready) return <Spinner label="Signing you in…" />;
  if (user) return <AfterSignIn />;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      rememberSession(remember);
      const { error } = await requireSupabase().auth.signInWithPassword({ email, password });
      if (error) throw error;
    });
  };
  return (
    <Card title={`Sign in to ${SITE}`} text="Browsing and comparing is always free for guests. Sign in only to use your wishlist.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
        <Field label="Password" type="password" autoComplete="current-password" value={password} onChange={(e) => setPassword(e.target.value)} />
        <div className="flex items-center justify-between font-label text-label-md">
          <label className="flex items-center gap-2 cursor-pointer"><input type="checkbox" checked={remember} onChange={(e) => setRemember(e.target.checked)} className="w-4 h-4 rounded-[4px] text-teal-green focus:ring-teal-green" />Remember me</label>
          <Link to="/forgot-password" className="text-light-primary hover:underline">Forgot password?</Link>
        </div>
        <ErrorText>{error}</ErrorText>
        <button type="submit" disabled={busy} className="btn-primary !py-3">{busy ? "Signing in…" : "Log in"}</button>
      </form>
      <GoogleButton next={next} busy={busy} run={run} />
      <p className="text-body-md text-center text-light-on-surface-variant">New to {SITE}? <Link to={`/signup${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-light-primary font-semibold hover:underline">Sign up</Link></p>
    </Card>
  );
}

export function Signup() {
  const { ready, user } = useAuth();
  const [params] = useSearchParams();
  const { busy, error, run } = useSubmit();
  const [form, setForm] = useState({ name: "", email: "", password: "" });
  const [sent, setSent] = useState(false);
  const next = safePath(params.get("next"));
  if (!ready) return <Spinner label="Loading…" />;
  if (user) return <AfterSignIn />;
  if (sent) return <Card title="Check your email" text={`If ${form.email} can be registered, we sent a link to confirm it. Open the link in this browser to finish.`}><Link to="/login" className="btn-primary">Back to login</Link></Card>;

  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      rememberSession(true);
      const { data, error } = await requireSupabase().auth.signUp({
        email: form.email,
        password: form.password,
        options: { data: { full_name: form.name }, emailRedirectTo: `${window.location.origin}/auth/callback` },
      });
      if (error) throw error;
      if (!data.session) setSent(true);
    });
  };
  const bind = (key: keyof typeof form) => ({ value: form[key], onChange: (e: { target: { value: string } }) => setForm({ ...form, [key]: e.target.value }) });
  return (
    <Card title="Create account" text="Save your favorite products and open your wishlist from any device. Guest browsing is always free.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="Full name" autoComplete="name" maxLength={120} {...bind("name")} />
        <Field label="Email" type="email" autoComplete="email" {...bind("email")} />
        <Field label="Password (at least 8 characters)" type="password" autoComplete="new-password" minLength={8} {...bind("password")} />
        <label className="flex items-start gap-2 text-body-md cursor-pointer"><input type="checkbox" required className="mt-0.5 w-4 h-4 rounded-[4px] text-teal-green focus:ring-teal-green" /><span>I agree to the <Link to="/terms" className="text-light-primary underline">Terms</Link> & <Link to="/privacy" className="text-light-primary underline">Privacy Policy</Link></span></label>
        <ErrorText>{error}</ErrorText>
        <button type="submit" disabled={busy} className="btn-primary !py-3">{busy ? "Creating account…" : "Sign up"}</button>
      </form>
      <GoogleButton next={next} busy={busy} run={run} />
      <p className="text-body-md text-center text-light-on-surface-variant">Already have an account? <Link to={`/login${next ? `?next=${encodeURIComponent(next)}` : ""}`} className="text-light-primary font-semibold hover:underline">Log in</Link></p>
    </Card>
  );
}

export function ForgotPassword() {
  const { busy, error, run } = useSubmit();
  const [email, setEmail] = useState("");
  const [sent, setSent] = useState(false);
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      const { error } = await requireSupabase().auth.resetPasswordForEmail(email, { redirectTo: `${window.location.origin}/reset-password` });
      if (error) throw error;
      setSent(true);
    });
  };
  return (
    <Card title="Forgot your password?" text={`Enter your email address and we'll send a reset link for your ${SITE} account.`}>
      {sent ? (
        <p role="status" className="rounded-DEFAULT bg-light-primary-container px-4 py-3 text-body-md">If an account exists for {email}, a reset link is on its way. Open it in this browser.</p>
      ) : (
        <form onSubmit={submit} className="flex flex-col gap-4">
          <Field label="Email" type="email" autoComplete="email" value={email} onChange={(e) => setEmail(e.target.value)} />
          <ErrorText>{error}</ErrorText>
          <button type="submit" disabled={busy} className="btn-primary !py-3">Send reset link</button>
        </form>
      )}
      <Link to="/login" className="text-center font-label text-label-md text-light-primary hover:underline">← Back to login</Link>
    </Card>
  );
}

export function ResetPassword() {
  const { ready, user } = useAuth();
  const { busy, error, run } = useSubmit();
  const [password, setPassword] = useState("");
  const [confirm, setConfirm] = useState("");
  const toast = useToast();
  const navigate = useNavigate();
  if (!ready) return <Spinner label="Checking your link…" />;
  if (!user) return <Card title="This link has expired" text="Reset links work once and only for a short time. Open the link in the same browser where you asked for it."><Link to="/forgot-password" className="btn-primary">Send a new link</Link></Card>;
  const submit = (e: FormEvent) => {
    e.preventDefault();
    void run(async () => {
      if (password !== confirm) throw new Error("The two passwords are not the same.");
      const { error } = await requireSupabase().auth.updateUser({ password });
      if (error) throw error;
      toast("Password updated");
      navigate("/wishlist", { replace: true });
    });
  };
  return (
    <Card title="Set a new password" text="Use at least 8 characters. A longer password is a stronger one.">
      <form onSubmit={submit} className="flex flex-col gap-4">
        <Field label="New password" type="password" autoComplete="new-password" minLength={8} value={password} onChange={(e) => setPassword(e.target.value)} />
        <Field label="Confirm new password" type="password" autoComplete="new-password" minLength={8} value={confirm} onChange={(e) => setConfirm(e.target.value)} />
        <ErrorText>{error}</ErrorText>
        <button type="submit" disabled={busy} className="btn-primary !py-3">Reset password</button>
      </form>
    </Card>
  );
}

/** Google and email links return here. */
export function AuthCallback() {
  const { ready, user } = useAuth();
  if (!ready) return <Spinner label="Signing you in…" />;
  if (user) return <AfterSignIn />;
  return <Card title="Sign-in was not completed" text="The sign-in was cancelled or the link has expired. If you just confirmed your email, you can log in now."><Link to="/login" className="btn-primary">Go to login</Link></Card>;
}
