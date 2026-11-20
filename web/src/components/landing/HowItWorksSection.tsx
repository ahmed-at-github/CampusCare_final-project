import { ArrowRight, Check, ClipboardCheck, FileText, MessageCircleMore, ShieldCheck } from "lucide-react";
import { Link } from "react-router-dom";

const steps = [
  { number: "01", title: "Tell us what happened", description: "Choose the kind of concern and the team it relates to. You can include the details and evidence that will help explain it.", icon: FileText },
  { number: "02", title: "The right team reviews it", description: "Your report is routed to the appropriate university team. If you are unsure where it belongs, the CCM team helps direct it.", icon: ClipboardCheck },
  { number: "03", title: "Follow progress and outcome", description: "Check the case status, read updates, and see the resolution in one place as the team works through it.", icon: MessageCircleMore },
];

export function HowItWorksSection() {
  return <section id="how-it-works" className="how-it-works page-shell" aria-labelledby="how-it-works-title">
    <div className="how-heading"><span className="eyebrow"><i className="eyebrow-dot" />A CLEAR PROCESS</span><h2 id="how-it-works-title">See how CampusCare works</h2><p>From the first report to a clear outcome, know what happens next.</p></div>
    <div className="how-steps">{steps.map(({ number, title, description, icon: Icon }) => <article className="how-step" key={number}><div className="how-step-top"><span className="how-step-number">{number}</span><span className="how-step-icon"><Icon size={18} /></span></div><h3>{title}</h3><p>{description}</p></article>)}</div>
    <div className="how-privacy"><span className="how-privacy-icon"><ShieldCheck size={18} /></span><div><b>Your report stays in your hands</b><p>Complaints are shared with the people responsible for reviewing them. You can choose named or anonymous reporting when submitting.</p></div><Check size={17} className="how-privacy-check" /></div>
    <div className="how-cta"><p>Ready to raise a concern or check on a case?</p><Link to="/login" className="how-cta-link">Log in to submit or track a complaint <ArrowRight size={14} /></Link></div>
  </section>;
}
