import React, { useState, useRef } from 'react';
import { Canvas } from '@react-three/fiber';
import { OrbitControls, Grid, GizmoHelper, GizmoViewport, PerspectiveCamera } from '@react-three/drei';
import { BuildingMesh } from './BuildingMesh';
import { DesignElement, ThreeDData } from '../../types';
import { 
  Eye, EyeOff, Camera, Box, Layers, Maximize2, 
  RotateCcw, Sparkles, Filter, Info, CheckSquare, Square 
} from 'lucide-react';
import { formatArea, formatCurrencyINR } from '../../utils/formatters';

interface Viewer3DProps {
  data: ThreeDData;
  selectedElement: DesignElement | null;
  onSelectElement: (elem: DesignElement | null) => void;
}

export const Viewer3D: React.FC<Viewer3DProps> = ({ data, selectedElement, onSelectElement }) => {
  const controlsRef = useRef<any>();
  const [wireframe, setWireframe] = useState(false);
  const [showLayers, setShowLayers] = useState(false);
  const [selectedFloor, setSelectedFloor] = useState<string>('All');

  // Dynamically extract unique floors present in the model elements
  const availableFloors = React.useMemo(() => {
    const floorSet = new Set<string>();
    (data.elements || []).forEach(elem => {
      if (elem.floor_level) floorSet.add(elem.floor_level);
    });
    return Array.from(floorSet);
  }, [data.elements]);
  
  // Layer Visibility state
  const [layers, setLayers] = useState({
    wall: true,
    column: true,
    beam: true,
    floor: true,
    door: true,
    window: true
  });

  const toggleLayer = (type: keyof typeof layers) => {
    setLayers(prev => ({ ...prev, [type]: !prev[type] }));
  };

  // Camera preset view handles
  const setCameraView = (view: 'perspective' | 'top' | 'front' | 'side') => {
    if (!controlsRef.current) return;
    controlsRef.current.reset();
    
    if (view === 'top') {
      controlsRef.current.object.position.set(0, 25, 0.1);
      controlsRef.current.target.set(0, 2, 0);
    } else if (view === 'front') {
      controlsRef.current.object.position.set(0, 3, 22);
      controlsRef.current.target.set(0, 3, 0);
    } else if (view === 'side') {
      controlsRef.current.object.position.set(22, 3, 0);
      controlsRef.current.target.set(0, 3, 0);
    } else {
      // Perspective
      controlsRef.current.object.position.set(16, 14, 18);
      controlsRef.current.target.set(0, 2.5, 0);
    }
    controlsRef.current.update();
  };

  // Filter elements by layer & floor
  const filteredElements = data.elements.filter(elem => {
    if (!layers[elem.element_type as keyof typeof layers]) return false;
    if (selectedFloor !== 'All' && elem.floor_level !== selectedFloor) return false;
    return true;
  });

  return (
    <div className="relative w-full h-[min(78vh,620px)] min-h-[385px] bg-slate-950 rounded-2xl border border-slate-800 overflow-hidden shadow-2xl cad-grid-pattern group">
      {/* 3D Canvas */}
      <Canvas shadows frameloop="demand" dpr={[1, 1.5]}>
        <PerspectiveCamera makeDefault position={[16, 14, 18]} fov={45} />
        
        {/* Lights */}
        <ambientLight intensity={0.8} />
        <directionalLight 
          position={[20, 30, 15]} 
          intensity={1.5} 
          castShadow 
          shadow-mapSize-width={1024} 
          shadow-mapSize-height={1024} 
        />
        <pointLight position={[-10, 15, -10]} intensity={0.5} color="#38bdf8" />

        {/* CAD Floor Grid & Ground Shadow Plane */}
        <Grid 
          infiniteGrid 
          fadeDistance={40} 
          fadeStrength={1.5} 
          cellColor="#334155" 
          sectionColor="#0284c7" 
          sectionSize={5} 
          cellSize={1} 
        />
        
        {/* Building 3D Meshes */}
        <group position={[0, 0, 0]}>
          {filteredElements.map((elem) => (
            <BuildingMesh
              key={elem.id}
              element={elem}
              isSelected={selectedElement?.id === elem.id}
              onSelect={onSelectElement}
              wireframe={wireframe}
            />
          ))}
        </group>

        {/* Orbit Controls */}
        <OrbitControls 
          ref={controlsRef} 
          makeDefault 
          target={[0, 2.5, 0]}
          maxPolarAngle={Math.PI / 2 + 0.05}
          minDistance={3}
          maxDistance={50}
        />

        {/* Gizmo View Orientation Cube */}
        <GizmoHelper alignment="bottom-right" margin={[80, 80]}>
          <GizmoViewport axisColors={['#ef4444', '#22c55e', '#3b82f6']} labelColor="#ffffff" />
        </GizmoHelper>
      </Canvas>

      {/* Top Controls Bar */}
      <div className="absolute top-2 left-2 right-2 md:top-4 md:left-4 md:right-4 flex flex-wrap items-center justify-between gap-1 md:gap-3 pointer-events-none">
        {/* View Angle Presets */}
        <div className="flex items-center gap-1 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-xl border border-slate-800 pointer-events-auto shadow-lg">
          <span className="hidden md:inline text-[10px] font-mono text-slate-400 px-2 uppercase tracking-wider">Views:</span>
          <button 
            onClick={() => setCameraView('perspective')}
            className="px-2.5 py-1 text-xs rounded-lg font-medium text-slate-300 hover:bg-slate-800 hover:text-sky-400 transition-all"
          >
            3D Iso
          </button>
          <button 
            onClick={() => setCameraView('top')}
            className="px-2.5 py-1 text-xs rounded-lg font-medium text-slate-300 hover:bg-slate-800 hover:text-sky-400 transition-all"
          >
            Top (Plan)
          </button>
          <button 
            onClick={() => setCameraView('front')}
            className="px-2.5 py-1 text-xs rounded-lg font-medium text-slate-300 hover:bg-slate-800 hover:text-sky-400 transition-all"
          >
            Front
          </button>
          <button 
            onClick={() => setCameraView('side')}
            className="px-2.5 py-1 text-xs rounded-lg font-medium text-slate-300 hover:bg-slate-800 hover:text-sky-400 transition-all"
          >
            Side
          </button>
        </div>

        {/* Right Tools */}
        <div className="flex items-center gap-2 bg-slate-900/90 backdrop-blur-md p-1.5 rounded-xl border border-slate-800 pointer-events-auto shadow-lg">
          <button aria-label="Layer controls" aria-expanded={showLayers} aria-controls="building-layers" onClick={() => setShowLayers(!showLayers)}
            className="md:hidden p-1.5 text-slate-300" title="Layer controls"><Layers className="w-4 h-4" /></button>
          <button aria-pressed={wireframe}
            onClick={() => setWireframe(!wireframe)}
            className={`p-1.5 rounded-lg text-xs font-medium transition-all ${
              wireframe ? 'bg-sky-500 text-white shadow-md' : 'text-slate-400 hover:bg-slate-800 hover:text-slate-200'
            }`}
            title="Toggle Wireframe CAD Mode"
          >
            <Box className="w-4 h-4" />
          </button>
          <button
            onClick={() => setCameraView('perspective')}
            className="p-1.5 rounded-lg text-xs font-medium text-slate-400 hover:bg-slate-800 hover:text-slate-200 transition-all"
            title="Reset Camera Position"
          >
            <RotateCcw className="w-4 h-4" />
          </button>
        </div>
      </div>

      {/* Left Sidebar Overlay: Category & Level Layer Filter */}
      <div id="building-layers" className={`${showLayers ? 'block' : 'hidden'} md:block absolute top-24 md:top-20 left-2 md:left-4 bg-slate-900/90 backdrop-blur-md p-4 rounded-2xl border border-slate-800 w-52 max-h-[70%] overflow-y-auto text-xs space-y-4 shadow-xl`}>
        <div className="flex items-center justify-between border-b border-slate-800 pb-2">
          <span className="font-bold text-slate-200 flex items-center gap-2">
            <Layers className="w-3.5 h-3.5 text-sky-400" />
            Category Layers
          </span>
          <span className="text-[10px] text-slate-500">{filteredElements.length} active</span>
        </div>

        {/* Floor Filter */}
        <div className="space-y-1">
          <label htmlFor="building-level" className="text-[10px] font-mono text-slate-400 uppercase tracking-wider">Level filter</label>
          <select
            id="building-level" value={selectedFloor}
            onChange={(e) => setSelectedFloor(e.target.value)}
            className="w-full bg-slate-950 border border-slate-800 text-slate-200 rounded-lg px-2.5 py-1.5 text-xs focus:outline-none focus:border-sky-500"
          >
            <option value="All">All Floors ({availableFloors.length})</option>
            {availableFloors.map(fl => (
              <option key={fl} value={fl}>{fl}</option>
            ))}
          </select>
        </div>

        {/* Checkbox Layers */}
        <div className="space-y-2 pt-1">
          {(['wall', 'column', 'beam', 'floor', 'door', 'window'] as const).map((type) => (
            <label 
              key={type} 
              className="flex items-center justify-between cursor-pointer text-slate-300 hover:text-white group/item select-none"
            >
              <span className="capitalize text-xs font-medium flex items-center gap-2">
                <span 
                  className={`w-2.5 h-2.5 rounded-full ${
                    type === 'wall' ? 'bg-slate-400' :
                    type === 'column' ? 'bg-slate-700' :
                    type === 'beam' ? 'bg-slate-800' :
                    type === 'floor' ? 'bg-sky-200' :
                    type === 'door' ? 'bg-amber-600' : 'bg-sky-400'
                  }`} 
                />
                {type}s
              </span>
              <input
                type="checkbox"
                checked={layers[type]}
                onChange={() => toggleLayer(type)}
                className="rounded border-slate-700 bg-slate-950 text-sky-500 focus:ring-sky-500"
              />
            </label>
          ))}
        </div>
      </div>

      {/* Selected Element Property Inspector */}
      {selectedElement && (
        <div className="absolute bottom-4 left-4 bg-slate-900/95 backdrop-blur-md p-4 rounded-2xl border border-sky-500/40 w-80 max-w-[calc(100%_-_2rem)] text-xs shadow-2xl space-y-3 animate-in fade-in slide-in-from-bottom-2">
          <div className="flex items-center justify-between border-b border-slate-800 pb-2">
            <div>
              <span className="text-[10px] font-mono text-sky-400 uppercase tracking-wider font-semibold">
                {selectedElement.element_type} Properties
              </span>
              <h4 className="font-bold text-slate-100 text-sm truncate">{selectedElement.name}</h4>
            </div>
            <button 
              aria-label="Close element inspector" onClick={() => onSelectElement(null)}
              className="text-slate-500 hover:text-slate-300 text-base"
            >
              ×
            </button>
          </div>

          <div className="grid grid-cols-2 gap-2 text-[11px]">
            <div className="bg-slate-950/80 p-2 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Element ID</span>
              <span className="font-mono text-slate-200">{selectedElement.element_id}</span>
            </div>
            <div className="bg-slate-950/80 p-2 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Floor Level</span>
              <span className="text-slate-200 font-medium">{selectedElement.floor_level}</span>
            </div>
            <div className="bg-slate-950/80 p-2 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Dimensions (L×W×H)</span>
              <span className="font-mono text-slate-200">
                {selectedElement.length}m × {selectedElement.thickness || selectedElement.width}m × {selectedElement.height}m
              </span>
            </div>
            <div className="bg-slate-950/80 p-2 rounded-lg border border-slate-800">
              <span className="text-slate-400 block text-[10px]">Net Volume</span>
              <span className="font-mono text-sky-300 font-semibold">{selectedElement.volume.toFixed(2)} m³</span>
            </div>
            <div className="bg-slate-950/80 p-2 rounded-lg border border-slate-800 col-span-2">
              <span className="text-slate-400 block text-[10px]">Specified Material</span>
              <span className="text-slate-200 font-medium">{selectedElement.material}</span>
            </div>
          </div>
        </div>
      )}
    </div>
  );
};
