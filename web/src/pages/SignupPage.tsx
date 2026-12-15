import { useState, type FormEvent } from "react";
import {
  ArrowLeft,
  ArrowRight,
  CircleAlert,
  LockKeyhole,
  ShieldCheck,
} from "lucide-react";
import { Link } from "react-router-dom";
import { ApiError, getCsrfToken, registerStudent } from "../api/auth";
import { Button } from "../components/ui/button";

export function SignupPage() {
  const [name, setName] = useState("");
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [error, setError] = useState<string | null>(null);
  const [isSubmitting, setIsSubmitting] = useState(false);
  const [isComplete, setIsComplete] = useState(false);

  async function handleSubmit(event: FormEvent<HTMLFormElement>) {
    event.preventDefault();
    setError(null);
    setIsSubmitting(true);
    try {
      const csrfToken = await getCsrfToken();
      await registerStudent(name, email, password, csrfToken);
      setIsComplete(true);
      setPassword("");
    } catch (cause) {
      setError(
        cause instanceof ApiError
          ? cause.message
          : "We couldn’t create your account. Check your details and try again.",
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
        <Link to="/login" className="quiet-link">
          <ArrowLeft size={14} /> Back to log in
        </Link>
      </nav>
      <main className="login-card signup-card">
        <section className="login-side">
          <span className="login-lock">
            <LockKeyhole size={20} />
          </span>
          <span className="eyebrow">STUDENT ACCESS</span>
          <h1>Make your concern easier to follow.</h1>
          <p>
            Create a student account to submit a complaint and follow its
            progress in CampusCare.
          </p>
          <div className="login-note">
            <ShieldCheck size={15} /> Student accounts use your university
            email.
          </div>
        </section>
        <section className="login-form">
          <span className="eyebrow">
            <i className="eyebrow-dot" />
            CREATE AN ACCOUNT
          </span>
          <h2>Student sign up</h2>
          <p>
            Use your student email address to get started. An Admin must
            activate your account before you can log in.
          </p>
          {isComplete ? (
            <div className="signup-success" role="status">
              <strong>Sign-up request received.</strong>
              <span>
                If this email was available, your account has been created.
                Please wait for an Admin to activate it before logging in. If
                you already have an active account, you can log in.
              </span>
              <Link to="/login" className="signup-success-link">
                Go to log in <ArrowRight size={14} />
              </Link>
            </div>
          ) : (
            <form onSubmit={handleSubmit}>
              <label htmlFor="signup-name">Full name</label>
              <input
                id="signup-name"
                name="name"
                type="text"
                autoComplete="name"
                maxLength={160}
                value={name}
                onChange={(event) => {
                  setName(event.currentTarget.value);
                  setError(null);
                }}
                required
              />
              <label htmlFor="signup-email">Student email</label>
              <input
                id="signup-email"
                name="email"
                type="email"
                inputMode="email"
                autoComplete="email"
                autoCapitalize="none"
                spellCheck={false}
                placeholder="c231222@ugrad.iiuc.ac.bd"
                pattern="c[0-9]{6}@ugrad\.iiuc\.ac\.bd"
                title="Use your institutional email"
                aria-describedby="signup-email-hint"
                maxLength={255}
                value={email}
                onChange={(event) => {
                  setEmail(event.currentTarget.value);
                  setError(null);
                }}
                required
              />
              <span id="signup-email-hint" className="signup-hint">
                Use your institutional email
              </span>
              <label htmlFor="signup-password">Password</label>
              <input
                id="signup-password"
                name="password"
                type="password"
                autoComplete="new-password"
                minLength={12}
                maxLength={256}
                aria-describedby="signup-password-hint"
                value={password}
                onChange={(event) => {
                  setPassword(event.currentTarget.value);
                  setError(null);
                }}
                required
              />
              <span id="signup-password-hint" className="signup-hint">
                Use at least 12 characters.
              </span>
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
                  "Creating account…"
                ) : (
                  <>
                    Create account <ArrowRight size={15} />
                  </>
                )}
              </Button>
            </form>
          )}
          <div className="login-foot">
            <span>Already have an account?</span>{" "}
            <Link to="/login">Log in</Link>
          </div>
        </section>
      </main>
    </div>
  );
}
