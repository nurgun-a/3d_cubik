import React, { useState, useEffect } from 'react';
import { Order, SliceResults } from '../types';
import { ThreeWorkspace } from './ThreeWorkspace';
import { SliceViewer } from './SliceViewer';
import { PRESET_MODELS } from '../utils/presetModels';
import { normalizeGeometry } from '../utils/stlParser';
import { sliceModel } from '../utils/slicer';
import { Eye, EyeOff, Layers, Download, X } from 'lucide-react';

interface GcodePreviewModalProps {
  order: Order;
  onClose: () => void;
}

export const GcodePreviewModal: React.FC<GcodePreviewModalProps> = ({ order, onClose }) => {
  const [currentLayerIndex, setCurrentLayerIndex] = useState(0);
  const [activePointIndex, setActivePointIndex] = useState(-1);
  const [showModel, setShowModel] = useState(true);
  const [showToolpaths, setShowToolpaths] = useState(true);
  const [activeTab, setActiveTab] = useState<'3d' | '2d'>('3d');

  // Compute or load vertices of the shape
  const [vertices, setVertices] = useState<Float32Array>(new Float32Array());
  const [sliceResults, setSliceResults] = useState<SliceResults | null>(null);
  const [isSlicing, setIsSlicing] = useState(false);

  // Load vertices & slice model
  useEffect(() => {
    // Determine preset model from filename
    let shapeId: 'cube' | 'calibration-cube' | 'benchy' | 'bunny' | 'sphere' = 'cube';
    const name = order.modelName.toLowerCase();
    
    if (name.includes('bunny') || name.includes('кролик')) {
      shapeId = 'bunny';
    } else if (name.includes('benchy') || name.includes('кораблик') || name.includes('ваза') || name.includes('декоративная')) {
      shapeId = 'benchy';
    } else if (name.includes('calibration') || name.includes('калибровочный')) {
      shapeId = 'calibration-cube';
    } else if (name.includes('sphere') || name.includes('круглый')) {
      shapeId = 'sphere';
    } else {
      shapeId = 'cube';
    }

    const preset = PRESET_MODELS[shapeId];
    if (preset) {
      setIsSlicing(true);
      setTimeout(() => {
        try {
          const originalVerts = preset.generator();
          const normalizedVerts = normalizeGeometry(originalVerts, 100);
          setVertices(normalizedVerts);

          // Slice using the order's specific settings
          const results = sliceModel(normalizedVerts, order.settings);
          setSliceResults(results);
          setCurrentLayerIndex(Math.floor(results.layers.length / 2));
        } catch (err) {
          console.error('Error slicing inside preview modal:', err);
        } finally {
          setIsSlicing(false);
        }
      }, 100);
    }
  }, [order]);

  const handleDownloadGcode = () => {
    if (!sliceResults) return;

    const header = [
      `; Generated G-code for ${order.modelName}`,
      `; Sliced in OrcaSlicer backend`,
      `; Extruder Temperature: ${order.settings.extruderTemp}°C`,
      `; Bed Temperature: ${order.settings.bedTemp}°C`,
      `M104 S${order.settings.extruderTemp}`,
      `M140 S${order.settings.bedTemp}`,
      `G28 ; Home`,
      `G90 ; Absolute positioning`,
      `; --- START PRINTING ---`
    ];

    const body = sliceResults.layers.flatMap(l => l.gcodeLines);
    const footer = [
      `; --- END PRINTING ---`,
      `M104 S0 ; turn off extruder`,
      `M140 S0 ; turn off bed`,
      `M84 ; disable motors`
    ];

    const fullGcode = [...header, ...body, ...footer].join('\n');
    const blob = new Blob([fullGcode], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${order.modelName.replace('.stl', '')}.gcode`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  const currentLayer = sliceResults?.layers[currentLayerIndex];

  return (
    <div id="gcode-modal-backdrop" className="fixed inset-0 bg-slate-950/90 backdrop-blur-md flex items-center justify-center z-50 p-4">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-6xl h-[85vh] shadow-2xl flex flex-col overflow-hidden">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 bg-slate-950/30 flex items-center justify-between">
          <div>
            <h3 className="font-display font-semibold text-slate-100 text-sm flex items-center gap-2">
              <Layers className="w-4 h-4 text-blue-500" />
              <span>Просмотр G-Code: {order.modelName}</span>
            </h3>
            <p className="text-[10px] text-slate-500 font-mono mt-0.5">
              Слайсер OrcaSlicer • {order.filamentGrams}г • {order.printTime}
            </p>
          </div>
          
          <div className="flex items-center gap-3">
            {/* View Mode Tabs */}
            <div className="p-0.5 bg-slate-950/80 border border-slate-800 rounded-lg flex">
              <button
                onClick={() => setActiveTab('3d')}
                className={`px-3 py-1 text-[10px] font-semibold rounded-md transition-all ${
                  activeTab === '3d' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                3D Инспекция
              </button>
              <button
                onClick={() => setActiveTab('2d')}
                className={`px-3 py-1 text-[10px] font-semibold rounded-md transition-all ${
                  activeTab === '2d' ? 'bg-blue-600 text-white' : 'text-slate-400 hover:text-slate-200'
                }`}
              >
                2D Слои
              </button>
            </div>

            <button
              onClick={onClose}
              className="p-1 text-slate-400 hover:text-slate-200"
            >
              <X className="w-5 h-5" />
            </button>
          </div>
        </div>

        {/* Workspace Panels */}
        <div className="flex-1 flex overflow-hidden">
          {/* Main Visualizer Area */}
          <div className="flex-1 relative bg-slate-950">
            {isSlicing ? (
              <div className="absolute inset-0 flex flex-col items-center justify-center space-y-3 bg-slate-950/70 z-10">
                <div className="w-8 h-8 rounded-full border-2 border-t-2 border-blue-500 border-t-transparent animate-spin" />
                <span className="text-xs text-slate-400 font-mono">Генерация траекторий...</span>
              </div>
            ) : (
              activeTab === '3d' ? (
                <ThreeWorkspace
                  vertices={vertices}
                  settings={order.settings}
                  currentLayerIndex={currentLayerIndex}
                  layers={sliceResults?.layers || []}
                  showModel={showModel}
                  showToolpaths={showToolpaths}
                  activePointIndex={activePointIndex}
                />
              ) : (
                <div className="w-full h-full flex items-center justify-center">
                  <SliceViewer
                    layer={currentLayer}
                    activePointIndex={activePointIndex}
                    setActivePointIndex={setActivePointIndex}
                    printSpeed={order.settings.printSpeed}
                  />
                </div>
              )
            )}

            {/* Float HUD overlays */}
            <div className="absolute bottom-4 left-4 p-3 bg-slate-900/80 border border-slate-800/80 rounded-xl space-y-2 backdrop-blur-sm">
              <div className="flex gap-4 text-[10px] font-mono text-slate-400">
                <div>Слои: <span className="text-slate-200">{sliceResults?.layers.length || 0}</span></div>
                <div>Высота: <span className="text-blue-400">{(sliceResults?.layers.length || 0) * order.settings.layerHeight}мм</span></div>
              </div>
              <div className="flex items-center gap-3">
                <button
                  onClick={() => setShowModel(!showModel)}
                  className={`p-1.5 rounded-lg border text-xs transition-all ${
                    showModel ? 'bg-blue-600/10 text-blue-400 border-blue-500/20' : 'bg-slate-950/40 text-slate-500 border-slate-800'
                  }`}
                  title="Показать / скрыть исходную 3D-модель"
                >
                  {showModel ? <Eye className="w-3.5 h-3.5" /> : <EyeOff className="w-3.5 h-3.5" />}
                </button>
                <button
                  onClick={() => setShowToolpaths(!showToolpaths)}
                  className={`p-1.5 rounded-lg border text-xs transition-all ${
                    showToolpaths ? 'bg-blue-600/10 text-blue-400 border-blue-500/20' : 'bg-slate-950/40 text-slate-500 border-slate-800'
                  }`}
                  title="Показать / скрыть траектории печати (G-code)"
                >
                  <Layers className="w-3.5 h-3.5" />
                </button>
              </div>
            </div>
          </div>

          {/* Right Controller Panel */}
          <div className="w-72 border-l border-slate-800 bg-slate-900/60 p-5 flex flex-col justify-between overflow-y-auto">
            <div className="space-y-5">
              <div>
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider mb-2">Навигатор по слоям</h4>
                <div className="space-y-2">
                  <div className="flex justify-between text-xs font-mono">
                    <span className="text-slate-400">Слой {currentLayerIndex + 1} / {sliceResults?.layers.length || 0}</span>
                    <span className="text-blue-400">Z = {((currentLayerIndex + 1) * order.settings.layerHeight).toFixed(2)}мм</span>
                  </div>
                  
                  <input
                    type="range"
                    min="0"
                    max={(sliceResults?.layers.length || 1) - 1}
                    value={currentLayerIndex}
                    onChange={(e) => {
                      setCurrentLayerIndex(Number(e.target.value));
                      setActivePointIndex(-1);
                    }}
                    className="w-full accent-blue-500 h-1 bg-slate-800 rounded-lg appearance-none cursor-pointer"
                  />
                </div>
              </div>

              {/* Legends */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Цветовая легенда G-Code</h4>
                <div className="grid grid-cols-2 gap-1.5 text-[9px] font-mono">
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-red-500" />
                    <span className="text-slate-400">Внешняя стенка</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-emerald-500" />
                    <span className="text-slate-400">Внутр. стенка</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-amber-500" />
                    <span className="text-slate-400">Заполнение (Infill)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-cyan-500" />
                    <span className="text-slate-400">Поддержки</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-purple-500" />
                    <span className="text-slate-400">Кайма (Adhesion)</span>
                  </div>
                  <div className="flex items-center gap-1.5">
                    <span className="w-2 h-2 rounded-full bg-slate-600" />
                    <span className="text-slate-400">Перемещение</span>
                  </div>
                </div>
              </div>

              {/* Slicer specs */}
              <div className="space-y-2 border-t border-slate-800/60 pt-4">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Спецификация слайсера</h4>
                <div className="space-y-1.5 text-[10px] font-mono text-slate-400">
                  <div className="flex justify-between">
                    <span>Высота слоя:</span>
                    <span className="text-slate-200">{order.settings.layerHeight}мм</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Толщина стенки:</span>
                    <span className="text-slate-200">{order.settings.wallThickness}мм</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Заполнение:</span>
                    <span className="text-slate-200">{order.settings.infillDensity}%</span>
                  </div>
                  <div className="flex justify-between">
                    <span>Темп. сопла / стола:</span>
                    <span className="text-slate-200">{order.settings.extruderTemp}°C / {order.settings.bedTemp}°C</span>
                  </div>
                </div>
              </div>
            </div>

            <button
              onClick={handleDownloadGcode}
              className="w-full py-2.5 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 border border-slate-700"
            >
              <Download className="w-3.5 h-3.5" /> Скачать G-Code (.gcode)
            </button>
          </div>
        </div>
      </div>
    </div>
  );
};
