import React, { useState } from 'react';
import { Project, ThreeDData, AIAnalysis, CostEstimate, QuantityEstimate } from '../../types';
import { X, Download, Printer, FileText, CheckCircle2, ShieldAlert, Sparkles } from 'lucide-react';
import { formatCurrencyINR, formatDate } from '../../utils/formatters';

interface PDFReportModalProps {
  project: Project;
  threeDData: ThreeDData;
  aiAnalysis: AIAnalysis;
  costEstimate: CostEstimate;
  quantities: QuantityEstimate[];
  isOpen: boolean;
  onClose: () => void;
}

export const PDFReportModal: React.FC<PDFReportModalProps> = ({
  project,
  threeDData,
  aiAnalysis,
  costEstimate,
  quantities,
  isOpen,
  onClose
}) => {
  const [downloading, setDownloading] = useState(false);

  if (!isOpen) return null;

  const handleDownloadPDF = async () => {
    setDownloading(true);
    try {
      const element = document.getElementById('pdf-report-content');
      if (!element) return;

      const [{ jsPDF }, { default: html2canvas }] = await Promise.all([import('jspdf'), import('html2canvas')]);
      const canvas = await html2canvas(element, {
        scale: 2,
        backgroundColor: '#0f172a',
        useCORS: true,
        onclone: cloned => {
          const panel = cloned.getElementById('pdf-report-content')?.parentElement;
          if (panel) {
            panel.style.maxHeight = 'none';
            panel.style.overflow = 'visible';
            panel.scrollTop = 0;
          }
        }
      });

      const imgData = canvas.toDataURL('image/png');
      const pdf = new jsPDF({
        orientation: 'portrait',
        unit: 'mm',
        format: 'a4'
      });

      const imgWidth = 210;
      const pageHeight = 297;
      const imgHeight = (canvas.height * imgWidth) / canvas.width;
      let heightLeft = imgHeight;
      let position = 0;

      pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
      heightLeft -= pageHeight;

      while (heightLeft >= 0) {
        position = heightLeft - imgHeight;
        pdf.addPage();
        pdf.addImage(imgData, 'PNG', 0, position, imgWidth, imgHeight);
        heightLeft -= pageHeight;
      }

      pdf.save(`${project.name.toLowerCase().replace(/\s+/g, '_')}_engineering_report.pdf`);
    } catch (e) {
      console.error("PDF Export error", e);
      window.print();
    } finally {
      setDownloading(false);
    }
  };

  return (
    <div role="dialog" aria-label="Project report" aria-modal="true" className="fixed inset-0 z-50 flex items-center justify-center p-4 bg-slate-950/85 backdrop-blur-md">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl max-h-[calc(100dvh_-_2rem)] shadow-2xl overflow-y-auto overscroll-contain">
        {/* Header Actions */}
        <div className="p-4 border-b border-slate-800 flex flex-wrap gap-2 items-center justify-between bg-slate-950 sticky top-0 z-10">
          <div className="flex items-center gap-2">
            <FileText className="w-5 h-5 text-sky-400" />
            <h3 className="font-bold text-slate-100 text-base">Project Engineering PDF Report</h3>
          </div>

          <div className="flex items-center gap-3">
            <button
              onClick={handleDownloadPDF}
              disabled={downloading}
              className="flex items-center gap-2 px-4 py-2 bg-gradient-to-r from-sky-500 to-cyan-500 hover:brightness-110 text-white font-semibold text-xs rounded-xl shadow-lg shadow-sky-500/25 transition-all"
            >
              <Download className="w-4 h-4" />
              <span>{downloading ? 'Generating PDF...' : 'Download PDF Report'}</span>
            </button>

            <button 
              aria-label="Close report"
              onClick={onClose}
              className="text-slate-500 hover:text-slate-300 p-2 rounded-lg hover:bg-slate-800 transition-colors"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Printable Report Canvas Area */}
        <div id="pdf-report-content" className="p-8 bg-slate-950 text-slate-100 space-y-8">
          {/* Document Header Banner */}
          <div className="flex items-center justify-between border-b border-slate-800 pb-6">
            <div>
              <div className="flex items-center gap-2">
                <div className="w-8 h-8 rounded-lg bg-sky-500 flex items-center justify-center text-white font-bold text-sm">
                  DWF
                </div>
                <span className="font-extrabold text-xl text-slate-100">AI ENGINEERING REPORT</span>
              </div>
              <p className="text-xs text-sky-400 font-mono mt-1">3D CAD Analysis & Construction Cost Estimation</p>
            </div>
            <div className="text-right text-xs text-slate-400 font-mono space-y-1">
              <p>Report Date: {formatDate(new Date().toISOString())}</p>
              <p>Project ID: {project.id}</p>
            </div>
          </div>

          {/* 1. Project Information */}
          <div className="bg-slate-900/90 p-5 rounded-2xl border border-slate-800 space-y-3">
            <h4 className="font-bold text-sky-400 text-sm uppercase tracking-wider font-mono">1. Project Overview</h4>
            <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs">
              <div>
                <span className="text-slate-400 block text-[10px]">Project Name</span>
                <span className="font-bold text-slate-100">{project.name}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Building Type</span>
                <span className="font-medium text-slate-200">{project.building_type}</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Location & Quality</span>
                <span className="font-medium text-slate-200">{project.location} ({project.quality_level})</span>
              </div>
              <div>
                <span className="text-slate-400 block text-[10px]">Total Floor Area</span>
                <span className="font-bold text-emerald-400 font-mono">
                  {project.total_area} m² ({(project.total_area * 10.7639).toFixed(0)} sq.ft)
                </span>
              </div>
            </div>
          </div>

          {/* 2. Extracted Elements Summary */}
          <div className="bg-slate-900/90 p-5 rounded-2xl border border-slate-800 space-y-3">
            <h4 className="font-bold text-sky-400 text-sm uppercase tracking-wider font-mono">2. Extracted Structural Elements</h4>
            <div className="grid grid-cols-3 sm:grid-cols-6 gap-3 text-center text-xs font-mono">
              <div className="p-2 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[10px] block">Walls</span>
                <span className="font-bold text-slate-100 text-sm">
                  {threeDData.elements.filter(e => e.element_type === 'wall').length}
                </span>
              </div>
              <div className="p-2 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[10px] block">Columns</span>
                <span className="font-bold text-slate-100 text-sm">
                  {threeDData.elements.filter(e => e.element_type === 'column').length}
                </span>
              </div>
              <div className="p-2 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[10px] block">Beams</span>
                <span className="font-bold text-slate-100 text-sm">
                  {threeDData.elements.filter(e => e.element_type === 'beam').length}
                </span>
              </div>
              <div className="p-2 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[10px] block">Slabs/Floors</span>
                <span className="font-bold text-slate-100 text-sm">
                  {threeDData.elements.filter(e => e.element_type === 'floor').length}
                </span>
              </div>
              <div className="p-2 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[10px] block">Doors</span>
                <span className="font-bold text-slate-100 text-sm">
                  {threeDData.elements.filter(e => e.element_type === 'door').length}
                </span>
              </div>
              <div className="p-2 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[10px] block">Windows</span>
                <span className="font-bold text-slate-100 text-sm">
                  {threeDData.elements.filter(e => e.element_type === 'window').length}
                </span>
              </div>
            </div>
          </div>

          {/* 3. Cost Estimate Summary */}
          <div className="bg-slate-900/90 p-5 rounded-2xl border border-slate-800 space-y-4">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-emerald-400 text-sm uppercase tracking-wider font-mono">3. Estimated Construction Cost</h4>
              <span className="font-extrabold text-2xl text-emerald-400">
                {formatCurrencyINR(costEstimate.total_cost)}
              </span>
            </div>

            <div className="grid grid-cols-2 sm:grid-cols-4 gap-3 text-xs font-mono">
              <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[10px] block">Material Cost</span>
                <span className="font-bold text-slate-200">{formatCurrencyINR(costEstimate.material_cost)}</span>
              </div>
              <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[10px] block">Labour Cost</span>
                <span className="font-bold text-sky-400">{formatCurrencyINR(costEstimate.labour_cost)}</span>
              </div>
              <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[10px] block">Equipment</span>
                <span className="font-bold text-cyan-400">{formatCurrencyINR(costEstimate.equipment_cost)}</span>
              </div>
              <div className="p-2.5 bg-slate-950 rounded-xl border border-slate-800">
                <span className="text-slate-400 text-[10px] block">Cost / sq.ft</span>
                <span className="font-bold text-emerald-400">₹{costEstimate.cost_per_sqft.toFixed(0)}</span>
              </div>
            </div>
          </div>

          {/* 4. Quantity Takeoff Table */}
          <div className="bg-slate-900/90 p-5 rounded-2xl border border-slate-800 space-y-3">
            <h4 className="font-bold text-sky-400 text-sm uppercase tracking-wider font-mono">4. Material Quantity Takeoffs</h4>
            <table className="w-full text-left text-xs text-slate-300">
              <thead className="bg-slate-950 text-slate-400 font-mono text-[9px] uppercase">
                <tr>
                  <th className="py-2 px-3">Material Item</th>
                  <th className="py-2 px-3">Quantity</th>
                  <th className="py-2 px-3">Unit</th>
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-800">
                {quantities.map(q => (
                  <tr key={q.id}>
                    <td className="py-2 px-3 font-medium text-slate-200">{q.material_name}</td>
                    <td className="py-2 px-3 font-mono font-bold text-sky-400">{q.quantity.toLocaleString('en-IN')}</td>
                    <td className="py-2 px-3 font-mono text-slate-400">{q.unit}</td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>

          {/* 5. AI Recommendations */}
          <div className="bg-slate-900/90 p-5 rounded-2xl border border-slate-800 space-y-3">
            <div className="flex items-center justify-between">
              <h4 className="font-bold text-amber-400 text-sm uppercase tracking-wider font-mono">5. AI Recommendations</h4>
              <span className="text-xs font-mono text-slate-400">Overall Rating: {aiAnalysis.overall_score}/100</span>
            </div>

            <div className="space-y-2 text-xs">
              {aiAnalysis.recommendations.map(rec => (
                <div key={rec.id} className="p-3 bg-slate-950 rounded-xl border border-slate-800 space-y-1">
                  <div className="flex items-center justify-between">
                    <span className="font-bold text-slate-100">{rec.title}</span>
                    <span className="text-[10px] font-mono text-sky-400">{rec.category} ({rec.severity})</span>
                  </div>
                  <p className="text-slate-300 text-[11px]">{rec.recommendation}</p>
                </div>
              ))}
            </div>
          </div>

          {/* 6. Legal Disclaimer */}
          <div className="p-4 rounded-xl bg-amber-500/10 border border-amber-500/20 text-amber-300 text-[11px] flex items-start gap-2">
            <ShieldAlert className="w-4 h-4 text-amber-400 shrink-0 mt-0.5" />
            <p>
              <strong>Professional Disclaimer:</strong> This engineering report provides automated visualization, preliminary design observations, and approximate cost estimates. It is not a substitute for certified architectural, structural, or quantity surveying engineering review.
            </p>
          </div>
        </div>
      </div>
    </div>
  );
};
