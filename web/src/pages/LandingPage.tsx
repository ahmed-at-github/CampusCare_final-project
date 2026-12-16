import {
  ArrowRight,
  Check,
  Clock3,
  LockKeyhole,
  ShieldCheck,
  Sparkles,
} from "lucide-react";
import { Link } from "react-router-dom";
import { Button } from "../components/ui/button";
import { HowItWorksSection } from "../components/landing/HowItWorksSection";

export function LandingPage() {
  return (
    <div className="landing-page">
      <nav className="landing-nav">
        <Link to="/" className="brand">
          <span className="brand-mark">C</span>
          <b>CampusCare</b>
        </Link>
        <div className="public-links">
          <Link to="/">Home</Link>
          <Link to="/login">Login</Link>
          <Link to="/signup">Student Sign Up</Link>
        </div>
        <details className="landing-mobile-menu">
          <summary aria-label="Navigation menu">
            <span className="landing-menu-bars" aria-hidden="true"><i /><i /><i /></span>
          </summary>
          <div className="landing-mobile-links">
            <Link to="/">Home</Link>
            <Link to="/login">Login</Link>
            <Link to="/signup">Student Sign Up</Link>
          </div>
        </details>
      </nav>
      <main className="landing-main">
        <div className="landing-copy">
          <span className="eyebrow">
            <i className="eyebrow-dot" />A CLEARER WAY FORWARD
          </span>
          <h1>
            Every concern deserves a <span>clear response.</span>
          </h1>
          <p>
            CampusCare gives students and university teams one trusted place to
            raise concerns, follow progress, and work toward resolution.
          </p>
          <div className="landing-actions">
            <Link to="/login">
              <Button className="primary-button-large">
                Log in to submit or track a complaint <ArrowRight size={15} />
              </Button>
            </Link>
            <a className="quiet-link" href="#how-it-works">
              See how it works <ArrowRight size={14} />
            </a>
          </div>
          <div className="trust-row">
            <span>
              <ShieldCheck size={14} /> Private by design
            </span>
            <span>
              <Clock3 size={14} /> Track every step
            </span>
            <span>
              <Check size={14} /> Clear outcomes
            </span>
          </div>
        </div>
        <div className="landing-art" aria-label="Complaint progress preview">
          <div className="art-glow" />
          <div className="art-orbit" />
          <div className="float-tag tag-one">
            <span className="tag-check">
              <Check size={11} />
            </span>
            Report received <small className="tag-time">Just now</small>
          </div>
          <div className="float-tag tag-two">
            <Sparkles size={14} className="tag-icon" />
            Secure & confidential
          </div>
          <article className="art-document">
            <div className="doc-top">
              <span className="doc-icon">
                <LockKeyhole size={15} />
              </span>
              <span>
                <b>CASE UPDATE</b>
                <small>CampusCare · Case CMP-1042</small>
              </span>
            </div>
            <h2>Classroom facilities</h2>
            <div className="doc-lines">
              <i />
              <i />
              <i className="short" />
            </div>
            <div className="doc-status">
              <i className="status-dot" />
              In progress <span className="doc-deadline">Updated today</span>
            </div>
            <div className="doc-timeline">
              <div className="timeline-line" />
              <div className="timeline-step active">
                <span />
                <div>
                  <b>Submitted</b>
                  <small>Report received</small>
                </div>
                <em>✓</em>
              </div>
              <div className="timeline-step active">
                <span />
                <div>
                  <b>Under review</b>
                  <small>Assigned to the right team</small>
                </div>
              </div>
              <div className="timeline-step">
                <span />
                <div>
                  <b>Resolution</b>
                  <small>We’ll keep you updated</small>
                </div>
              </div>
            </div>
          </article>
          <div className="float-tag tag-three">
            <span className="tag-check">
              <Check size={11} />
            </span>
            <span>
              <b>Your case is moving</b>
              <small>Updates at every step</small>
            </span>
          </div>
        </div>
      </main>
      <HowItWorksSection />
      <footer className="landing-footer">
        <span>© {new Date().getFullYear()} CampusCare. All rights reserved.</span>
        <a href="https://github.com/ahmed-at-github/CampusCare_final-project/issues" target="_blank" rel="noopener noreferrer" aria-label="Contact us on GitHub Issues (opens in a new tab)">Contact us</a>
      </footer>
    </div>
  );
}
