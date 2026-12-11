import React, { useState, useEffect } from 'react';
import { 
  Project, ThreeDData, AIAnalysis, CostEstimate, 
  QuantityEstimate, DesignElement 
} from '../types';
import { apiService } from '../services/api';
import { ProjectDrawing } from '../modeler/ModelWorkspace';
import { Viewer3D } from '../components/3d/Viewer3D';
import { ScoreCard } from '../components/analysis/ScoreCard';
import { RecommendationList } from '../components/analysis/RecommendationList';
import { AiChatModal } from '../components/analysis/AiChatModal';
import { CostBreakdown } from '../components/cost/CostBreakdown';
import { QuantityTable } from '../components/cost/QuantityTable';
import { CostCharts } from '../components/cost/CostCharts';
import { PDFReportModal } from '../components/report/PDFReportModal';
import { TimelineEstimator } from '../components/timeline/TimelineEstimator';
import { 
  Box, Sparkles, IndianRupee, Layers, FileText, 
  Bot, RefreshCw, ChevronLeft, Building, MapPin, CheckCircle2, Clock 
} from 'lucide-react';
import { formatCurrencyINR } from '../utils/formatters';

interface ProjectDetailPageProps {
  project: Project;
  onBack: () => void;
  theme: 'light' | 'dark';
}

export const ProjectDetailPage: React.FC<ProjectDetailPageProps> = props => {
  const { project, theme } = props;
  if (!project.is_demo) return <ProjectDrawing project={project} theme={theme}/>;
  return <HistoricalProject {...props} />;
};

const HistoricalProject: React.FC<ProjectDetailPageProps> = ({ project, onBack, theme }) => {
  const [activeTab, setActiveTab] = useState<'3d' | 'ai' | 'cost' | 'timeline' | 'info'>('3d');
  
  const [threeDData, setThreeDData] = useState<ThreeDData | null>(null);
  const [aiAnalysis, setAiAnalysis] = useState<AIAnalysis | null>(null);
  const [costEstimate, setCostEstimate] = useState<CostEstimate | null>(null);
  const [quantities, setQuantities] = useState<QuantityEstimate[]>([]);
  
  const [selectedElement, setSelectedElement] = useState<DesignElement | null>(null);
  const [isChatOpen, setIsChatOpen] = useState(false);
  const [isReportOpen, setIsReportOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState<string | null>(null);

  useEffect(() => {
    loadProjectData();
  }, [project.id]);

  const loadProjectData = async () => {
    setLoading(true);
    setError(null);
    try {
      const [t3d, ai, cost, q] = await Promise.all([
        apiService.get3DData(project),
        apiService.getAIAnalysis(project.id, project.is_demo === 1),
        apiService.getCostEstimate(project.id, project.is_demo === 1),
        apiService.getQuantities(project.id, project.is_demo === 1)
      ]);
      setThreeDData(t3d);
      setAiAnalysis(ai);
      setCostEstimate(cost);
      setQuantities(q);
    } catch (e: any) {
      console.error("Error loading project detail data", e);
      setError(e.message || "Could not load this project’s saved estimates.");
    } finally {
      setLoading(false);
    }
  };

  const handleRecalculateCost = async (location: string, type: string, quality: string) => {
    const updatedCost = await apiService.estimateCost(project.id, location, type, quality);
    setCostEstimate(updatedCost);
  };

  const needsLegacyData = project.is_demo === 1 || activeTab !== '3d';
  if (loading && needsLegacyData) {
    return (
      <div className="py-24 text-center space-y-4">
        <div className="w-12 h-12 rounded-full border-4 border-sky-500/30 border-t-sky-400 animate-spin mx-auto" />
        <p className="text-xs text-slate-400 font-mono">Loading 3D drawing meshes & AI cost calculations...</p>
      </div>
    );
  }

  if (!threeDData && needsLegacyData) {
    return (
      <div className="py-20 text-center space-y-5 max-w-md mx-auto">
        <div className="p-4 bg-rose-500/10 border border-rose-500/25 rounded-2xl text-rose-300 text-sm">
          {error || "Unable to display 3D model for this project."}
        </div>
        <div className="flex gap-3 justify-center">
          <button 
            onClick={loadProjectData} 
            className="px-4 py-2 bg-sky-500 hover:bg-sky-400 text-white font-bold rounded-xl text-xs transition-all shadow-md"
          >
            Retry Loading
          </button>
          <button 
            onClick={onBack} 
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs transition-all"
          >
            Back to Dashboard
          </button>
        </div>
      </div>
    );
  }

  return (
    <div className="space-y-6 pb-16">
      {/* Top Header Navigation Bar */}
      <div className="flex flex-col sm:flex-row items-start sm:items-center justify-between gap-4 border-b border-slate-800 pb-4">
        <div className="flex items-center gap-3">
          <button
            onClick={onBack}
            aria-label="Back to dashboard"
            className="p-2 rounded-xl bg-slate-900 border border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700 transition-all"
          >
            <ChevronLeft className="w-5 h-5" />
          </button>
          <div>
            <div className="flex items-center gap-2">
              <h1 className="text-xl font-bold text-slate-100">{project.name}</h1>
              {project.is_demo === 1 && (
                <span className="px-2 py-0.5 text-[10px] font-mono bg-sky-500/20 text-sky-300 border border-sky-500/30 rounded-full">
                  DEMO VILLA
                </span>
              )}
            </div>
            <p className="text-xs text-slate-400 font-mono flex items-center gap-3 mt-0.5">
              <span>{project.building_type}</span>
              <span>•</span>
              <span>{project.location}</span>
              <span>•</span>
              <span>{project.total_area} m² ({(project.total_area * 10.7639).toFixed(0)} sq.ft)</span>
            </p>
          </div>
        </div>

        {/* Action Header Buttons */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => setIsChatOpen(true)}
            className="flex items-center gap-2 px-3.5 py-2 rounded-xl text-xs font-semibold bg-slate-900 border border-slate-700 text-sky-300 hover:bg-slate-800 hover:border-sky-500/40 transition-all shadow-md"
          >
            <Bot className="w-4 h-4 text-sky-400" />
            <span>AI Assistant Q&A</span>
          </button>

          <button
            disabled={!threeDData || !costEstimate || !aiAnalysis}
            onClick={() => setIsReportOpen(true)}
            className="flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-semibold bg-gradient-to-r from-sky-500 to-cyan-500 text-white shadow-lg shadow-sky-500/25 hover:brightness-110 transition-all"
          >
            <FileText className="w-4 h-4" />
            <span>Generate Report</span>
          </button>
        </div>
      </div>

      <p className="rounded-xl border border-slate-800 bg-slate-900/80 p-3 text-xs text-slate-300">
        {project.is_demo === 1 ? 'Villa demo. Geometry, quantities and costs are illustrative.' :
          'The 3D viewer reads the saved drawing. Historical estimates use inferred dimensions.'}
      </p>

      {/* Main Tabs Selection */}
      <div className="flex items-center gap-2 overflow-x-auto whitespace-nowrap border-b border-slate-800 pb-2">
        <button
          onClick={() => setActiveTab('3d')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === '3d'
              ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Box className="w-4 h-4" />
          <span>Interactive 3D Viewer</span>
        </button>

        <button
          onClick={() => setActiveTab('ai')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'ai'
              ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Sparkles className="w-4 h-4" />
          <span>AI Analysis{aiAnalysis && ' (' + aiAnalysis.overall_score + '/100)'}</span>
        </button>

        <button
          onClick={() => setActiveTab('cost')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'cost'
              ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <IndianRupee className="w-4 h-4" />
          <span>BOQ & Cost{costEstimate && ' (' + formatCurrencyINR(costEstimate.total_cost) + ')'}</span>
        </button>

        <button
          onClick={() => setActiveTab('timeline')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'timeline'
              ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Clock className="w-4 h-4" />
          <span>Timeline</span>
        </button>

        <button
          onClick={() => setActiveTab('info')}
          className={`flex items-center gap-2 px-4 py-2 rounded-xl text-xs font-bold transition-all ${
            activeTab === 'info'
              ? 'bg-sky-500 text-white shadow-md shadow-sky-500/20'
              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-900'
          }`}
        >
          <Building className="w-4 h-4" />
          <span>Project Info</span>
        </button>
      </div>

      {/* Tab 1: 3D Viewer Workstation */}
      {activeTab === '3d' && (
        <div className="space-y-4">
          {project.is_demo === 1 && threeDData ? <Viewer3D
            data={threeDData}
            selectedElement={selectedElement}
            onSelectElement={setSelectedElement}
          /> : <ProjectDrawing project={project} theme={theme} />}
        </div>
      )}

      {/* Tab 2: AI Analysis & Recommendations */}
      {activeTab === 'ai' && (
        <div className="space-y-6">
          <ScoreCard analysis={aiAnalysis} />
          <RecommendationList recommendations={aiAnalysis.recommendations} />
        </div>
      )}

      {/* Tab 3: Material Takeoff & Construction Cost */}
      {activeTab === 'cost' && (
        <div className="space-y-6">
          <CostBreakdown cost={costEstimate} onRecalculate={handleRecalculateCost} />
          <CostCharts cost={costEstimate} quantities={quantities} />
          <QuantityTable quantities={quantities} />
        </div>
      )}

      {/* Tab 4: Construction Schedule & Timeline */}
      {activeTab === 'timeline' && (
        <TimelineEstimator
          totalArea={project.total_area}
          buildingType={project.building_type}
          numFloors={project.num_floors}
        />
      )}

      {/* Tab 5: Project Information Panel */}
      {activeTab === 'info' && (
        <div className="bg-slate-900/80 backdrop-blur-md rounded-2xl border border-slate-800 p-6 shadow-xl space-y-6">
          <h3 className="font-bold text-slate-100 text-lg flex items-center gap-2">
            <Building className="w-5 h-5 text-sky-400" />
            Extracted Project Information Panel
          </h3>

          <div className="grid grid-cols-2 sm:grid-cols-4 gap-4 text-xs font-mono">
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] block uppercase">Project Name</span>
              <span className="font-bold text-slate-100 text-sm">{project.name}</span>
            </div>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] block uppercase">Building Type</span>
              <span className="font-bold text-slate-100 text-sm">{project.building_type}</span>
            </div>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] block uppercase">Number of Floors</span>
              <span className="font-bold text-sky-400 text-sm">{project.num_floors} Levels</span>
            </div>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] block uppercase">Total Area</span>
              <span className="font-bold text-emerald-400 text-sm">{project.total_area} m²</span>
            </div>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] block uppercase">Number of Rooms</span>
              <span className="font-bold text-slate-100 text-sm">{threeDData.rooms.length} Rooms</span>
            </div>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] block uppercase">Number of Walls</span>
              <span className="font-bold text-slate-100 text-sm">
                {threeDData.elements.filter(e => e.element_type === 'wall').length} Walls
              </span>
            </div>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] block uppercase">Number of Columns</span>
              <span className="font-bold text-slate-100 text-sm">
                {threeDData.elements.filter(e => e.element_type === 'column').length} Columns
              </span>
            </div>
            <div className="bg-slate-950 p-4 rounded-xl border border-slate-800">
              <span className="text-slate-400 text-[10px] block uppercase">Number of Beams</span>
              <span className="font-bold text-slate-100 text-sm">
                {threeDData.elements.filter(e => e.element_type === 'beam').length} Beams
              </span>
            </div>
          </div>
        </div>
      )}

      {/* AI Chat Drawer */}
      <AiChatModal
        projectId={project.id}
        isOpen={isChatOpen}
        onClose={() => setIsChatOpen(false)}
      />

      {/* PDF Report Modal */}
      {threeDData && aiAnalysis && costEstimate && <PDFReportModal
        project={project}
        threeDData={threeDData}
        aiAnalysis={aiAnalysis}
        costEstimate={costEstimate}
        quantities={quantities}
        isOpen={isReportOpen}
        onClose={() => setIsReportOpen(false)}
      />}
    </div>
  );
};
