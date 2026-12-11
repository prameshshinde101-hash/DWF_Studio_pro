import React, { useState } from 'react';
import { 
  Box, Sparkles, Upload, ArrowRight, Layers, 
  Brain, ShieldCheck, IndianRupee, FileText, CheckCircle2, Cpu,
  Linkedin, Mail, Send, Check, ExternalLink, MapPin, MessageSquare 
} from 'lucide-react';

interface LandingPageProps {
  onOpenDemo: () => void;
  onOpenUpload: () => void;
  onNavigateDashboard: () => void;
}

export const LandingPage: React.FC<LandingPageProps> = ({
  onOpenDemo,
  onOpenUpload,
  onNavigateDashboard
}) => {
  const [formData, setFormData] = useState({
    name: '',
    email: '',
    topic: '🚀 Project Collaboration',
    message: ''
  });
  const [submittedMessage, setSubmittedMessage] = useState(false);
  const [copiedEmail, setCopiedEmail] = useState(false);

  const teamEmail = 'pramesh.shinde.cad@gmail.com';
  const handleCopyEmail = async () => {
    try {
      await navigator.clipboard.writeText(teamEmail);
      setCopiedEmail(true);
      setTimeout(() => setCopiedEmail(false), 2500);
    } catch {
      window.location.href = 'mailto:' + teamEmail;
    }
  };

  const handleFormSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const body = formData.message + '\n\n' + formData.name + '\n' + formData.email;
    window.location.href = 'mailto:' + teamEmail + '?subject=' + encodeURIComponent(formData.topic) + '&body=' + encodeURIComponent(body);
    setSubmittedMessage(true);
  };

  return (
    <div className="space-y-20 pb-16">
      {/* Hero Section */}
      <section className="relative overflow-hidden pt-12 pb-16 px-4 sm:px-6 lg:px-8">
        <div className="absolute inset-0 cad-grid-pattern opacity-40 pointer-events-none" />
        <div className="max-w-5xl mx-auto text-center space-y-8 relative z-10">
          
          {/* Badge */}
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-semibold shadow-sm">
            <Sparkles className="w-3.5 h-3.5 animate-pulse" />
            <span>AI-POWERED DWF CAD & COST ENGINE</span>
          </div>

          {/* Title */}
          <h1 className="text-4xl sm:text-6xl font-extrabold tracking-tight leading-tight">
            Turn Engineering Drawings into{' '}
            <span className="bg-gradient-to-r from-sky-400 via-cyan-300 to-emerald-400 bg-clip-text text-transparent">
              Intelligent 3D Insights.
            </span>
          </h1>

          {/* Subtitle */}
          <p className="max-w-3xl mx-auto text-base sm:text-lg text-slate-300 leading-relaxed">
            View the geometry in your CAD drawing, adjust layer heights, and export a 3D model. Open the villa demo to explore sample construction schedules and costs.
          </p>

          {/* CTA Buttons */}
          <div className="flex flex-col sm:flex-row items-center justify-center gap-4 pt-4">
            <button
              onClick={onOpenUpload}
              className="w-full sm:w-auto px-8 py-4 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:brightness-110 text-white font-bold text-base shadow-xl shadow-sky-500/30 transition-all flex items-center justify-center gap-3 group"
            >
              <Upload className="w-5 h-5" />
              <span>Upload DWF Drawing</span>
              <ArrowRight className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
            </button>

            <button
              onClick={onOpenDemo}
              className="w-full sm:w-auto px-8 py-4 rounded-xl bg-slate-900 border border-slate-700 text-sky-300 hover:bg-slate-800 hover:border-sky-500/50 font-bold text-base shadow-lg transition-all flex items-center justify-center gap-3"
            >
              <Sparkles className="w-5 h-5 text-sky-400 animate-pulse" />
              <span>Try Demo Project</span>
            </button>
          </div>

          {/* Teaser 3D Preview Card */}
          <div 
            onClick={onOpenDemo}
            className="mt-12 max-w-4xl mx-auto bg-slate-900/90 rounded-3xl border border-slate-800 p-4 shadow-2xl cad-grid-pattern relative group cursor-pointer overflow-hidden"
          >
            <div className="h-72 w-full rounded-2xl bg-slate-950 flex flex-col items-center justify-center relative overflow-hidden">
              <div className="absolute inset-0 bg-gradient-to-tr from-sky-500/10 via-transparent to-cyan-500/10" />
              <Box className="w-16 h-16 text-sky-400 animate-bounce group-hover:scale-110 transition-transform" />
              <span className="text-sm font-bold text-slate-200 mt-3">Interactive 3D CAD Viewer Teaser</span>
              <span className="text-xs text-sky-400 font-mono mt-1">Click to launch 2-Storey Villa Demo Model →</span>
            </div>
          </div>
        </div>
      </section>

      {/* Features Grid */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100">Engineered for Modern Construction</h2>
          <p className="text-xs sm:text-sm text-slate-400">Complete automated workflow from binary drawing file to quantities and AI feedback</p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 space-y-3 hover:border-sky-500/40 transition-all">
            <div className="w-12 h-12 rounded-xl bg-sky-500/10 border border-sky-500/20 flex items-center justify-center text-sky-400">
              <Box className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-100 text-lg">Interactive 3D Viewer</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Parametric Three.js CAD viewer supporting orbit controls, top/side view angles, wireframe modes, glowing selection highlights, and category layer filters.
            </p>
          </div>

          <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 space-y-3 hover:border-cyan-500/40 transition-all">
            <div className="w-12 h-12 rounded-xl bg-cyan-500/10 border border-cyan-500/20 flex items-center justify-center text-cyan-400">
              <Brain className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-100 text-lg">AI Design Analysis</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              OpenAI-powered design scoring system evaluating space utilization, material efficiency, structural alignment, and optimization recommendations.
            </p>
          </div>

          <div className="bg-slate-900/80 p-6 rounded-2xl border border-slate-800 space-y-3 hover:border-emerald-500/40 transition-all">
            <div className="w-12 h-12 rounded-xl bg-emerald-500/10 border border-emerald-500/20 flex items-center justify-center text-emerald-400">
              <IndianRupee className="w-6 h-6" />
            </div>
            <h3 className="font-bold text-slate-100 text-lg">Cost & BOQ Takeoff</h3>
            <p className="text-xs text-slate-400 leading-relaxed">
              Automated quantity calculation for concrete, steel reinforcement, masonry blocks, paint, flooring, and total construction costs in ₹.
            </p>
          </div>
        </div>
      </section>

      {/* How It Works Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 bg-slate-900/40 rounded-3xl p-8 border border-slate-800 space-y-8">
        <div className="text-center space-y-2">
          <h2 className="text-2xl sm:text-3xl font-extrabold text-slate-100">Seamless Workflow Pipeline</h2>
          <p className="text-xs sm:text-sm text-slate-400">From raw file upload to downloadable PDF reports</p>
        </div>

        <div className="grid grid-cols-2 md:grid-cols-6 gap-3 text-center text-xs font-mono">
          {[
            '1. DWF Upload',
            '2. Data Extraction',
            '3. 3D Model',
            '4. AI Analysis',
            '5. BOQ & Cost ₹',
            '6. PDF Report'
          ].map((step, idx) => (
            <div key={idx} className="p-3 bg-slate-950 rounded-xl border border-slate-800 text-sky-400 font-semibold">
              {step}
            </div>
          ))}
        </div>
      </section>

      {/* Technology Section */}
      <section className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 text-center space-y-4">
        <span className="text-xs font-mono text-slate-400 uppercase tracking-wider block">POWERED BY ROBUST ENGINEERING STACK</span>
        <div className="flex flex-wrap items-center justify-center gap-6 text-xs text-slate-300 font-medium">
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">React + TypeScript</span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">Three.js / React Three Fiber</span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">Python FastAPI</span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">SQLAlchemy</span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">OpenAI API</span>
          <span className="px-3 py-1.5 rounded-lg bg-slate-900 border border-slate-800">Recharts & jsPDF</span>
        </div>
      </section>

      {/* ─────────────────────────────────────────── */}
      {/* Contact Us & Creator Spotlight Section */}
      {/* ─────────────────────────────────────────── */}
      <section id="contact-us" className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-8 pt-4">
        <div className="text-center space-y-2">
          <div className="inline-flex items-center gap-2 px-3.5 py-1.5 rounded-full bg-sky-500/10 border border-sky-500/20 text-sky-400 text-xs font-semibold">
            <span className="w-2 h-2 rounded-full bg-emerald-400 animate-ping" />
            <span>LET'S CONNECT & COLLABORATE</span>
          </div>
          <h2 className="text-3xl sm:text-4xl font-extrabold text-slate-100">
            Let's Build the Future of Construction AI
          </h2>
          <p className="max-w-2xl mx-auto text-xs sm:text-sm text-slate-400 leading-relaxed">
            Have questions about our DWF CAD analysis pipeline, custom BIM workflows, or partnership opportunities? Reach out directly or connect with our team.
          </p>
        </div>

        <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
          {/* Creator Profile Card */}
          <div className="lg:col-span-5 bg-slate-900/90 rounded-3xl border border-slate-800 p-8 shadow-2xl relative overflow-hidden flex flex-col justify-between group hover:border-sky-500/40 transition-all">
            <div className="absolute top-0 right-0 w-64 h-64 bg-gradient-to-bl from-sky-500/15 via-indigo-500/10 to-transparent rounded-full blur-2xl pointer-events-none" />

            <div className="relative z-10 space-y-6">
              {/* Avatar Showcase */}
              <div className="flex flex-col items-center text-center space-y-4">
                <div className="relative group/avatar">
                  <div className="absolute -inset-1.5 rounded-full bg-gradient-to-r from-sky-400 via-indigo-500 to-emerald-400 opacity-75 blur-sm group-hover/avatar:opacity-100 transition-opacity animate-pulse" />
                  <div className="relative w-32 h-32 rounded-full overflow-hidden border-2 border-slate-700 bg-slate-950 shadow-2xl">
                    <img 
                      src="/pramesh-avatar.png" 
                      alt="Pramesh Shinde"
                      onError={(e) => {
                        const target = e.currentTarget;
                        if (!target.src.endsWith('pramesh%20avatra%202.png')) {
                          target.src = '/pramesh avatra 2.png';
                        }
                      }}
                      className="w-full h-full object-cover object-top hover:scale-105 transition-transform duration-300"
                    />
                  </div>
                  <div className="absolute -bottom-2 left-1/2 -translate-x-1/2 whitespace-nowrap px-3 py-1 rounded-full bg-slate-950/90 border border-emerald-500/40 text-[10px] font-semibold text-emerald-400 shadow-lg flex items-center gap-1.5">
                    <span className="w-1.5 h-1.5 rounded-full bg-emerald-400 animate-pulse" />
                    <span>Open to Opportunities</span>
                  </div>
                </div>

                <div className="pt-2">
                  <h3 className="text-2xl font-black text-white tracking-tight">Pramesh Shinde</h3>
                  <div className="inline-block mt-1 px-3 py-0.5 rounded-full bg-sky-500/10 border border-sky-500/30 text-sky-400 text-xs font-semibold">
                    Lead Creator & CAD AI Architect
                  </div>
                  <p className="text-xs text-slate-300 mt-3 leading-relaxed max-w-sm mx-auto">
                    Building next-generation intelligent tools for civil engineers and architects. Automating 3D parametric CAD modeling, Autodesk DWF extraction, and AI-driven quantity & cost estimation.
                  </p>
                </div>

                {/* Location & Tags */}
                <div className="flex flex-wrap justify-center gap-2 pt-1 text-[11px] text-slate-300">
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800 flex items-center gap-1">
                    <MapPin className="w-3 h-3 text-sky-400" /> Pune, India
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800">
                    Autodesk DWF / CAD
                  </span>
                  <span className="px-2.5 py-1 rounded-lg bg-slate-950 border border-slate-800">
                    Full-Stack AI
                  </span>
                </div>
              </div>

              {/* Action Buttons */}
              <div className="space-y-3 pt-2">
                <a
                  href="https://www.linkedin.com/in/pramesh-shinde-b495292a7?utm_source=share_via&utm_content=profile&utm_medium=member_ios"
                  target="_blank"
                  rel="noopener noreferrer"
                  className="w-full py-3 px-4 rounded-xl bg-gradient-to-r from-sky-600 to-blue-700 hover:from-sky-500 hover:to-blue-600 text-white font-bold text-sm shadow-lg shadow-sky-600/30 transition-all flex items-center justify-center gap-2.5 group"
                >
                  <Linkedin className="w-4 h-4 fill-white" />
                  <span>Connect on LinkedIn</span>
                  <ExternalLink className="w-3.5 h-3.5 opacity-80 group-hover:translate-x-0.5 group-hover:-translate-y-0.5 transition-transform" />
                </a>

                <div className="flex gap-2">
                  <button
                    onClick={handleCopyEmail}
                    type="button"
                    className="flex-1 py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-300 transition-all flex items-center justify-center gap-2"
                  >
                    {copiedEmail ? (
                      <>
                        <Check className="w-3.5 h-3.5 text-emerald-400" />
                        <span className="text-emerald-400">Email Copied!</span>
                      </>
                    ) : (
                      <>
                        <Mail className="w-3.5 h-3.5 text-sky-400" />
                        <span>Copy Email</span>
                      </>
                    )}
                  </button>

                  <a
                    href="https://www.linkedin.com/in/pramesh-shinde-b495292a7?utm_source=share_via&utm_content=profile&utm_medium=member_ios"
                    target="_blank"
                    rel="noopener noreferrer"
                    className="flex-1 py-2.5 px-3 rounded-xl bg-slate-950 hover:bg-slate-800 border border-slate-800 hover:border-slate-700 text-xs font-semibold text-slate-300 transition-all flex items-center justify-center gap-2"
                  >
                    <MessageSquare className="w-3.5 h-3.5 text-indigo-400" />
                    <span>Send Message</span>
                  </a>
                </div>
              </div>

              {/* Team Showcase */}
              <div className="pt-4 border-t border-slate-800/80 space-y-2">
                <span className="text-[10px] font-mono text-slate-400 uppercase tracking-wider block text-center">
                  Core Engineering Team & Contributors
                </span>
                <div className="flex flex-wrap items-center justify-center gap-2">
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-[11px] text-slate-300">
                    <img src="/pramesh-avatar.png" alt="Pramesh" className="w-5 h-5 rounded-full object-cover" />
                    <span>Pramesh S.</span>
                  </div>
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-[11px] text-slate-300">
                    <img src="/Abhinav avatra .png" alt="Abhinav" className="w-5 h-5 rounded-full object-cover" />
                    <span>Abhinav</span>
                  </div>
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-[11px] text-slate-300">
                    <img src="/ruturaj avatra.png" alt="Ruturaj" className="w-5 h-5 rounded-full object-cover" />
                    <span>Ruturaj</span>
                  </div>
                  <div className="inline-flex items-center gap-2 px-2.5 py-1 rounded-full bg-slate-950 border border-slate-800 text-[11px] text-slate-300">
                    <img src="/ahmed.png" alt="Ahmed" className="w-5 h-5 rounded-full object-cover" />
                    <span>Ahmed</span>
                  </div>
                </div>
              </div>
            </div>
          </div>

          {/* Interactive Message Form */}
          <div className="lg:col-span-7 bg-slate-900/90 rounded-3xl border border-slate-800 p-8 shadow-2xl flex flex-col justify-between">
            <div className="space-y-6">
              <div>
                <h3 className="text-xl font-bold text-slate-100">Email the team</h3>
                <p className="text-xs text-slate-400 mt-1">
                  Have questions regarding our DWF CAD parsing, cost algorithms, or architecture? We reply fast.
                </p>
              </div>

              {submittedMessage ? (
                <div className="p-6 rounded-2xl bg-emerald-500/10 border border-emerald-500/30 text-center space-y-3">
                  <div className="w-12 h-12 rounded-full bg-emerald-500/20 text-emerald-400 flex items-center justify-center mx-auto">
                    <CheckCircle2 className="w-6 h-6" />
                  </div>
                  <h4 className="text-base font-bold text-emerald-300">Finish your email draft</h4>
                  <p className="text-xs text-slate-300 max-w-md mx-auto">
                    Review and send the draft in your email app. If it did not open, email {teamEmail}.
                  </p>
                  <button
                    onClick={() => setSubmittedMessage(false)}
                    className="text-xs text-sky-400 hover:underline pt-2 inline-block"
                  >
                    Edit your draft →
                  </button>
                </div>
              ) : (
                <form onSubmit={handleFormSubmit} className="space-y-4">
                  <div className="grid grid-cols-1 sm:grid-cols-2 gap-4">
                    <div className="space-y-1.5 text-left">
                      <label htmlFor="contact-name" className="text-xs font-semibold text-slate-300">Your Name *</label>
                      <input 
                        type="text" 
                        required
                        id="contact-name" value={formData.name}
                        onChange={(e) => setFormData({ ...formData, name: e.target.value })}
                        placeholder="e.g. Rahul Sharma"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-colors"
                      />
                    </div>

                    <div className="space-y-1.5 text-left">
                      <label htmlFor="contact-email" className="text-xs font-semibold text-slate-300">Email Address *</label>
                      <input 
                        type="email" 
                        required
                        id="contact-email" value={formData.email}
                        onChange={(e) => setFormData({ ...formData, email: e.target.value })}
                        placeholder="rahul@example.com"
                        className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-colors"
                      />
                    </div>
                  </div>

                  {/* Topic Select */}
                  <div className="space-y-1.5 text-left">
                    <label className="text-xs font-semibold text-slate-300">What is this regarding?</label>
                    <div className="flex flex-wrap gap-2">
                      {[
                        '🚀 Project Collaboration',
                        '💡 Product Feedback',
                        '🏗️ Custom DWF Pipeline',
                        '☕ General Query'
                      ].map((topic) => (
                        <button
                          key={topic}
                          aria-pressed={formData.topic === topic}
                          type="button"
                          onClick={() => setFormData({ ...formData, topic })}
                          className={`text-xs px-3 py-1.5 rounded-lg border transition-all ${
                            formData.topic === topic
                              ? 'bg-sky-500/15 border-sky-500 text-sky-300 font-semibold'
                              : 'bg-slate-950 border-slate-800 text-slate-400 hover:text-slate-200'
                          }`}
                        >
                          {topic}
                        </button>
                      ))}
                    </div>
                  </div>

                  <div className="space-y-1.5 text-left">
                    <label htmlFor="contact-message" className="text-xs font-semibold text-slate-300">Message *</label>
                    <textarea 
                      required
                      rows={3}
                      id="contact-message" value={formData.message}
                      onChange={(e) => setFormData({ ...formData, message: e.target.value })}
                      placeholder="Tell us about your project, query, or feedback..."
                      className="w-full bg-slate-950 border border-slate-800 rounded-xl px-3.5 py-2.5 text-xs text-slate-100 placeholder-slate-500 focus:outline-none focus:border-sky-500 transition-colors resize-none"
                    />
                  </div>

                  <button
                    type="submit"
                    className="w-full py-3.5 rounded-xl bg-gradient-to-r from-sky-500 to-cyan-500 hover:brightness-110 text-white font-bold text-sm shadow-xl shadow-sky-500/20 transition-all flex items-center justify-center gap-2 group"
                  >
                    <Send className="w-4 h-4 group-hover:translate-x-1 transition-transform" />
                    <span>Open email draft</span>
                  </button>
                </form>
              )}
            </div>

            <div className="flex items-center justify-between text-[11px] text-slate-400 pt-6 border-t border-slate-800/80 mt-6">
              <span>⚡ Average response time: under 24 hours</span>
              <span>🔒 100% Private & Confidential</span>
            </div>
          </div>
        </div>
      </section>
    </div>
  );
};
