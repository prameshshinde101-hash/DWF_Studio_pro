import React from 'react';
import { Box, ShieldAlert, Linkedin } from 'lucide-react';

export const Footer: React.FC = () => {
  return (
    <footer className="bg-slate-950 border-t border-slate-800 text-slate-400 text-xs py-8 mt-auto">
      <div className="max-w-7xl mx-auto px-4 sm:px-6 lg:px-8 space-y-6">
        <div className="flex flex-col md:flex-row items-center justify-between gap-4">
          <div className="flex items-center gap-2">
            <Box className="w-5 h-5 text-sky-400" />
            <span className="font-bold text-slate-200">AI DWF 3D Reader & Construction Estimator</span>
          </div>
          <div className="flex items-center gap-4 sm:gap-6 text-slate-400 text-xs flex-wrap justify-center">
            <a 
              href="https://www.linkedin.com/in/pramesh-shinde-b495292a7?utm_source=share_via&utm_content=profile&utm_medium=member_ios"
              target="_blank"
              rel="noopener noreferrer"
              className="flex items-center gap-1.5 text-sky-400 hover:text-sky-300 font-medium transition-colors"
            >
              <Linkedin className="w-3.5 h-3.5" />
              <span>Pramesh Shinde (Lead Creator)</span>
            </a>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span>React Three Fiber</span>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span>Three.js CAD</span>
            <span className="text-slate-600 hidden sm:inline">•</span>
            <span>FastAPI</span>
          </div>
        </div>

        {/* Engineering Disclaimer */}
        <div className="p-3 rounded-lg bg-amber-500/5 border border-amber-500/20 flex items-start gap-2.5 text-amber-300/90 text-[11px] leading-relaxed">
          <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
          <p>
            <strong>Disclaimer:</strong> This platform provides automated 3D visualization, preliminary design observations, material quantity takeoffs, and approximate cost estimates for decision-support only. It is not a substitute for certified architectural, structural, or quantity surveying engineering review.
          </p>
        </div>

        <div className="flex flex-col sm:flex-row items-center justify-between text-[11px] text-slate-400 pt-2 border-t border-slate-900 gap-2">
          <span>© {new Date().getFullYear()} AI DWF Reader. Created & Developed by Pramesh Shinde & Team.</span>
          <div className="flex items-center gap-4 text-slate-400">
            <a 
              href="https://www.linkedin.com/in/pramesh-shinde-b495292a7?utm_source=share_via&utm_content=profile&utm_medium=member_ios"
              target="_blank"
              rel="noopener noreferrer"
              className="hover:text-sky-400 transition-colors"
            >
              LinkedIn Profile
            </a>
            <span>•</span>
            <a href="#contact-us" className="hover:text-sky-400 transition-colors">Contact Us</a>
          </div>
        </div>
      </div>
    </footer>
  );
};
