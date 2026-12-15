import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { Link, useLocation, useNavigate } from "react-router-dom";
import type { AuthUser } from "@cmp3/shared";
import { ApiError, getCsrfToken, login } from "../api/auth";
import { Button } from "../components/ui/button";

export function LoginPage({ onLogin }: { onLogin: (user: AuthUser) => void }) {
  const navigate = useNavigate();
  const location = useLocation();
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const csrfToken = await getCsrfToken();
      const user = await login(email, password, csrfToken);
      onLogin(user);
      const from = (location.state as { from?: unknown } | null)?.from;
      const destination =
        typeof from === "string" &&
        from.startsWith("/") &&
        !from.startsWith("//")
          ? from
          : "/dashboard";
      navigate(destination, { replace: true });
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "We couldn’t sign you in. Try again in a moment.",
      );
    } finally {
      setIsSubmitting(false);
    }
  }

  return (
    <div className="login-page">
      <nav className="landing-nav">
        <Link to="/" className="brand">
          <span className="brand-mark">C</span>
          <b>CampusCare</b>
        </Link>
        <Link to="/" className="quiet-link">
          <ArrowLeft size={14} /> Back home
        </Link>
      </nav>
      <main className="login-card">
        <section className="login-side">
          <span className="login-lock">
            <LockKeyhole size={20} />
          </span>
          <span className="eyebrow">WELCOME TO CAMPUSCARE</span>
          <h1>A clear path from concern to resolution.</h1>
          <p>
            Sign in to submit a complaint, follow its progress, and hear from
            the team handling it.
          </p>
          <div className="login-note">
            <ShieldCheck size={15} /> Your information is handled with care.
          </div>
        </section>
        <section className="login-form">
          <span className="eyebrow">
            <i className="eyebrow-dot" />
            SECURE ACCESS
          </span>
          <h2>Log in to your account</h2>
          <form onSubmit={handleSubmit}>
            <label htmlFor="email">University email</label>
            <input
              id="email"
              name="email"
              type="email"
              placeholder="c123456@ugrad.iiuc.ac.bd"
              autoComplete="email"
              value={email}
              onChange={(event) => {
                setEmail(event.currentTarget.value);
                setError(null);
              }}
              required
            />
            <label htmlFor="password">Password</label>
            <input
              id="password"
              name="password"
              type="password"
              placeholder="Enter your password"
              autoComplete="current-password"
              value={password}
              onChange={(event) => {
                setPassword(event.currentTarget.value);
                setError(null);
              }}
              required
            />
            {error && (
              <div className="login-error" role="alert">
                <CircleAlert size={15} />
                <span>{error}</span>
              </div>
            )}
            <Button
              type="submit"
              className="login-submit"
              disabled={isSubmitting}
            >
              {isSubmitting ? (
                "Signing in…"
              ) : (
                <>
                  Continue <ArrowRight size={15} />
                </>
              )}
            </Button>
          </form>
          <div className="login-foot">
            <ShieldCheck size={13} /> Secure sign-in for students and university
            staff
          </div>
          <div className="login-signup-link">
            New student? <Link to="/signup">Create an account</Link>
          </div>
        </section>
      </main>
    </div>
  );
}
