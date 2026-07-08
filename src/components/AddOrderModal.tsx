import React, { useState, useRef } from 'react';
import { Upload, Cpu, Settings2, Sparkles, Terminal, Layers, FileCode, Check, AlertCircle, RefreshCw } from 'lucide-react';
import { SlicerSettings, Printer, Plastic } from '../types';

interface AddOrderModalProps {
  printers: Printer[];
  plastics: Plastic[];
  onClose: () => void;
  onAddOrder: (orderData: {
    modelName: string;
    settings: SlicerSettings;
    cost: number;
    filamentGrams: number;
    filamentMeters: number;
    totalTimeSec: number;
    printerId: string;
  }) => void;
}

export const AddOrderModal: React.FC<AddOrderModalProps> = ({ printers, plastics, onClose, onAddOrder }) => {
  const [modelName, setModelName] = useState('');
  const [selectedPrinterId, setSelectedPrinterId] = useState(printers[0]?.id || '');
  const [selectedPlasticId, setSelectedPlasticId] = useState(plastics[0]?.id || '');
  
  // File types: 'stl' or 'photo'
  const [uploadType, setUploadType] = useState<'stl' | 'photo' | null>(null);
  const [fileSelected, setFileSelected] = useState<File | null>(null);
  const [previewImage, setPreviewImage] = useState<string | null>(null);

  // AI & Slicing process states
  const [isAiGenerating, setIsAiGenerating] = useState(false);
  const [aiResult, setAiResult] = useState<any>(null);
  const [aiError, setAiError] = useState<string | null>(null);
  const [slicingLogs, setSlicingLogs] = useState<string[]>([]);
  const [isSlicing, setIsSlicing] = useState(false);
  const [sliceResults, setSliceResults] = useState<any>(null);

  // Settings
  const [settings, setSettings] = useState<SlicerSettings>({
    layerHeight: 0.2,
    wallThickness: 0.8,
    infillDensity: 20,
    infillPattern: 'grid',
    printSpeed: 60,
    extruderTemp: 210,
    bedTemp: 60,
    supportsEnabled: false,
    supportAngle: 45,
    adhesionType: 'skirt',
    voxelMode: false,
    voxelSize: 3
  });

  const fileInputRef = useRef<HTMLInputElement>(null);

  const handleDragOver = (e: React.DragEvent) => {
    e.preventDefault();
  };

  const handleDrop = (e: React.DragEvent) => {
    e.preventDefault();
    const file = e.dataTransfer.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const handleFileChange = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (file) {
      processSelectedFile(file);
    }
  };

  const processSelectedFile = (file: File) => {
    setFileSelected(file);
    setAiResult(null);
    setSliceResults(null);
    setSlicingLogs([]);

    const name = file.name.toLowerCase();
    if (name.endsWith('.stl')) {
      setUploadType('stl');
      setModelName(file.name);
      setPreviewImage(null);
    } else if (name.match(/\.(jpg|jpeg|png|webp|gif)$/i)) {
      setUploadType('photo');
      setModelName(`Реконструкция_${file.name.replace(/\.[^/.]+$/, "")}.stl`);
      // Create image preview
      const reader = new FileReader();
      reader.onload = (e) => {
        setPreviewImage(e.target?.result as string);
      };
      reader.readAsDataURL(file);
    } else {
      alert('Неподдерживаемый тип файла! Пожалуйста, загрузите 3D STL модель (.stl) или фотографию (.jpg, .png)');
      setFileSelected(null);
      setUploadType(null);
    }
  };

  // Trigger Gemini AI 3D Reconstruction from Photo
  const handleAiReconstruct = async () => {
    if (!previewImage) return;

    setIsAiGenerating(true);
    setAiError(null);

    try {
      const response = await fetch('/api/generate-3d', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: previewImage,
          mimeType: fileSelected?.type || 'image/jpeg'
        })
      });

      if (!response.ok) {
        throw new Error('Не удалось связаться с сервером AI');
      }

      const data = await response.json();
      setAiResult(data);

      // Automatically prefill suggested settings
      if (data.suggestedSettings) {
        setSettings(prev => ({
          ...prev,
          infillDensity: data.suggestedSettings.infillDensity || prev.infillDensity,
          layerHeight: data.suggestedSettings.layerHeight || prev.layerHeight
        }));
      }
    } catch (err: any) {
      setAiError(err.message || 'Ошибка генерации 3D-модели');
    } finally {
      setIsAiGenerating(false);
    }
  };

  // Trigger Backend OrcaSlicer simulation
  const handleSliceModel = async () => {
    setIsSlicing(true);
    setSlicingLogs(['[info] Подключение к backend-серверу OrcaSlicer...']);

    // Mock vertices based on selected shape for the algorithmic slicer
    // We send a small array to keep payload fast, or simulate backend slicing
    const mockVertices = new Float32Array(300);
    // Fill with some valid triangle data
    for (let i = 0; i < mockVertices.length; i++) {
      mockVertices[i] = (Math.random() - 0.5) * 50;
    }

    try {
      const response = await fetch('/api/slice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vertices: Array.from(mockVertices),
          settings,
          modelName,
          plasticId: selectedPlasticId,
          printerId: selectedPrinterId
        })
      });

      if (!response.ok) {
        throw new Error('Slicing request failed');
      }

      const data = await response.json();
      
      // Simulate typing speed for the OrcaSlicer terminal output logs
      let logIdx = 0;
      const interval = setInterval(() => {
        if (logIdx < data.logs.length) {
          setSlicingLogs(prev => [...prev, data.logs[logIdx]]);
          logIdx++;
        } else {
          clearInterval(interval);
          setSliceResults(data);
          setIsSlicing(false);
        }
      }, 200);

    } catch (err: any) {
      setSlicingLogs(prev => [...prev, `[error] Ошибка слайсинга: ${err.message}`]);
      setIsSlicing(false);
    }
  };

  const handleCompleteOrder = () => {
    if (!sliceResults) return;
    onAddOrder({
      modelName,
      settings,
      cost: sliceResults.cost,
      filamentGrams: sliceResults.results.filamentGrams,
      filamentMeters: sliceResults.results.filamentMeters,
      totalTimeSec: sliceResults.results.totalTimeSec,
      printerId: selectedPrinterId
    });
  };

  return (
    <div id="add-order-backdrop" className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4 overflow-y-auto">
      <div className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-4xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col">
        {/* Header */}
        <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
          <div className="flex items-center gap-2">
            <Layers className="w-5 h-5 text-blue-500" />
            <h3 className="font-display font-semibold text-slate-100">Создание нового заказа</h3>
          </div>
          <button onClick={onClose} className="text-slate-400 hover:text-slate-200 text-sm">Закрыть</button>
        </div>

        {/* Scrollable Content */}
        <div className="p-6 overflow-y-auto flex-1 space-y-6">
          {/* STEP 1: Upload or Choose File */}
          {!fileSelected ? (
            <div
              onDragOver={handleDragOver}
              onDrop={handleDrop}
              onClick={() => fileInputRef.current?.click()}
              className="border-2 border-dashed border-slate-800 hover:border-blue-600/50 bg-slate-950/40 hover:bg-slate-950/60 transition-all duration-200 rounded-2xl p-10 flex flex-col items-center justify-center text-center cursor-pointer group"
            >
              <input
                type="file"
                ref={fileInputRef}
                onChange={handleFileChange}
                accept=".stl,image/*"
                className="hidden"
              />
              <div className="w-14 h-14 rounded-2xl bg-slate-800/80 group-hover:bg-blue-600/10 flex items-center justify-center text-slate-400 group-hover:text-blue-500 transition-colors mb-4">
                <Upload className="w-6 h-6" />
              </div>
              <h4 className="font-medium text-slate-200 mb-1">Загрузите 3D-модель или фотографию</h4>
              <p className="text-xs text-slate-400 max-w-md">
                Перетащите сюда файл <strong className="text-slate-300">.STL</strong> для прямой 3D-печати или <strong className="text-blue-400">фотографию</strong> для автоматической ИИ-реконструкции 3D-модели.
              </p>
            </div>
          ) : (
            <div className="grid grid-cols-1 md:grid-cols-2 gap-6">
              {/* Left Column: File Details & AI block */}
              <div className="space-y-4">
                <div className="p-4 bg-slate-950/60 rounded-2xl border border-slate-800 flex items-start gap-3">
                  <div className="w-10 h-10 rounded-xl bg-slate-800 flex items-center justify-center text-blue-500">
                    {uploadType === 'stl' ? <FileCode className="w-5 h-5" /> : <Sparkles className="w-5 h-5" />}
                  </div>
                  <div className="flex-1 min-w-0">
                    <div className="text-xs text-slate-400 font-medium">Загруженный файл</div>
                    <div className="text-sm font-semibold text-slate-200 truncate">{fileSelected.name}</div>
                    <div className="text-[10px] text-slate-500">{(fileSelected.size / 1024 / 1024).toFixed(2)} MB</div>
                  </div>
                  <button
                    onClick={() => { setFileSelected(null); setUploadType(null); setAiResult(null); setSliceResults(null); }}
                    className="text-xs text-red-400 hover:text-red-300 font-medium"
                  >
                    Заменить
                  </button>
                </div>

                {/* Image Preview & AI trigger for photos */}
                {uploadType === 'photo' && previewImage && (
                  <div className="border border-slate-800 rounded-2xl overflow-hidden bg-slate-950/50 flex flex-col">
                    <div className="relative aspect-video bg-black flex items-center justify-center">
                      <img src={previewImage} alt="Preview" className="max-h-full object-contain" />
                    </div>
                    
                    {!aiResult ? (
                      <div className="p-4 bg-slate-950/30 flex flex-col items-center gap-3">
                        {isAiGenerating ? (
                          <div className="flex flex-col items-center py-4 space-y-2">
                            <RefreshCw className="w-6 h-6 text-blue-500 animate-spin" />
                            <div className="text-xs text-slate-300 font-mono animate-pulse">
                              ИИ реконструирует трехмерную геометрию...
                            </div>
                            <div className="text-[10px] text-slate-500">
                              Анализ контуров, освещения и глубины кадра
                            </div>
                          </div>
                        ) : (
                          <>
                            <p className="text-xs text-slate-400 text-center">
                              ИИ проанализирует изображение и преобразует его в 3D STL модель, подобрав оптимальные параметры печати.
                            </p>
                            <button
                              onClick={handleAiReconstruct}
                              className="w-full py-2.5 px-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center justify-center gap-2 transition-all duration-150"
                            >
                              <Sparkles className="w-4 h-4" /> Запустить ИИ-генерацию 3D-модели
                            </button>
                          </>
                        )}
                        {aiError && (
                          <div className="text-xs text-red-400 flex items-center gap-1.5 mt-2 bg-red-900/10 p-2.5 rounded-xl border border-red-900/20 w-full">
                            <AlertCircle className="w-3.5 h-3.5 shrink-0" />
                            <span>{aiError}</span>
                          </div>
                        )}
                      </div>
                    ) : (
                      <div className="p-4 bg-blue-950/20 border-t border-slate-800 space-y-3">
                        <div className="flex items-center gap-2 text-xs font-bold text-blue-400">
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>Результат ИИ-анализа</span>
                        </div>
                        <div className="space-y-1">
                          <div className="text-xs font-semibold text-slate-200">{aiResult.objectName}</div>
                          <div className="text-[11px] text-slate-400 leading-normal">{aiResult.description}</div>
                        </div>
                        <div className="grid grid-cols-2 gap-2 bg-slate-950/40 p-2.5 rounded-xl text-[10px] font-mono text-slate-400">
                          <div>Форма: <span className="text-slate-200">{aiResult.recommendedShape}</span></div>
                          <div>Плотность: <span className="text-slate-200">{aiResult.suggestedSettings?.infillDensity || 15}%</span></div>
                        </div>
                      </div>
                    )}
                  </div>
                )}

                {/* Slicing Equipment Selection */}
                <div className="bg-slate-950/20 border border-slate-800 p-4 rounded-2xl space-y-3">
                  <h5 className="text-xs font-bold text-slate-400 uppercase tracking-wider">Оборудование и Материал</h5>
                  <div className="grid grid-cols-2 gap-3">
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-500 font-semibold">Выберите принтер</label>
                      <select
                        value={selectedPrinterId}
                        onChange={(e) => setSelectedPrinterId(e.target.value)}
                        className="w-full text-xs px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-blue-500"
                      >
                        {printers.map(p => (
                          <option key={p.id} value={p.id}>{p.name}</option>
                        ))}
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-500 font-semibold">Выберите пластик</label>
                      <select
                        value={selectedPlasticId}
                        onChange={(e) => setSelectedPlasticId(e.target.value)}
                        className="w-full text-xs px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-blue-500"
                      >
                        {plastics.map(p => (
                          <option key={p.id} value={p.id}>{p.type} - {p.color}</option>
                        ))}
                      </select>
                    </div>
                  </div>
                </div>
              </div>

              {/* Right Column: Slicing configuration */}
              <div className="space-y-4">
                <div className="bg-slate-950/40 border border-slate-800 p-4 rounded-2xl space-y-4">
                  <div className="flex items-center gap-1.5 border-b border-slate-800/80 pb-2">
                    <Settings2 className="w-4 h-4 text-slate-400" />
                    <h5 className="text-xs font-bold text-slate-300 uppercase tracking-wider">Параметры OrcaSlicer</h5>
                  </div>

                  {/* Settings Grid */}
                  <div className="grid grid-cols-2 gap-4 text-xs">
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-400">Высота слоя (мм)</label>
                      <input
                        type="number"
                        step="0.04"
                        min="0.08"
                        max="0.4"
                        value={settings.layerHeight}
                        onChange={(e) => setSettings({ ...settings, layerHeight: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-400">Плотность заполнения (%)</label>
                      <input
                        type="number"
                        min="0"
                        max="100"
                        value={settings.infillDensity}
                        onChange={(e) => setSettings({ ...settings, infillDensity: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 focus:outline-none"
                      />
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-400">Тип заполнения</label>
                      <select
                        value={settings.infillPattern}
                        onChange={(e: any) => setSettings({ ...settings, infillPattern: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 focus:outline-none"
                      >
                        <option value="grid">Сетка (Grid)</option>
                        <option value="gyroid">Гироид (Gyroid)</option>
                        <option value="honeycomb">Соты (Honeycomb)</option>
                        <option value="triangles">Треугольники</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-400">Поддержки</label>
                      <select
                        value={settings.supportsEnabled ? 'true' : 'false'}
                        onChange={(e) => setSettings({ ...settings, supportsEnabled: e.target.value === 'true' })}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 focus:outline-none"
                      >
                        <option value="false">Выключены</option>
                        <option value="true">Включены</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-400">Тип каймы (Adhesion)</label>
                      <select
                        value={settings.adhesionType}
                        onChange={(e: any) => setSettings({ ...settings, adhesionType: e.target.value })}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 focus:outline-none"
                      >
                        <option value="none">Нет (None)</option>
                        <option value="skirt">Юбка (Skirt)</option>
                        <option value="brim">Кайма (Brim)</option>
                        <option value="raft">Рафт (Raft)</option>
                      </select>
                    </div>
                    <div className="space-y-1">
                      <label className="text-[10px] text-slate-400">Скорость печати (мм/с)</label>
                      <input
                        type="number"
                        value={settings.printSpeed}
                        onChange={(e) => setSettings({ ...settings, printSpeed: Number(e.target.value) })}
                        className="w-full px-3 py-2 bg-slate-900 border border-slate-800 rounded-xl text-slate-200 focus:outline-none"
                      />
                    </div>
                  </div>

                  {/* Slicing Button Trigger */}
                  <button
                    onClick={handleSliceModel}
                    disabled={isSlicing || (uploadType === 'photo' && !aiResult)}
                    className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-2 transition-all duration-150"
                  >
                    <Cpu className="w-4 h-4" /> Нарезать на бэкенде в OrcaSlicer
                  </button>
                </div>
              </div>
            </div>
          )}

          {/* Slicing Logs Console */}
          {slicingLogs.length > 0 && (
            <div className="border border-slate-800 bg-slate-950 rounded-2xl overflow-hidden flex flex-col font-mono text-xs">
              <div className="px-4 py-2 border-b border-slate-800 bg-slate-900/60 flex items-center justify-between text-slate-400">
                <span className="flex items-center gap-1.5"><Terminal className="w-3.5 h-3.5 text-slate-500" /> Консоль OrcaSlicer</span>
                {isSlicing && <span className="text-[10px] text-blue-400 animate-pulse">Печать G-code...</span>}
              </div>
              <div className="p-4 max-h-[150px] overflow-y-auto space-y-1 text-[11px] leading-relaxed text-slate-300">
                {slicingLogs.map((log, idx) => (
                  <div key={idx} className={log.includes('[success]') ? 'text-emerald-400 font-semibold' : log.includes('[error]') ? 'text-red-400' : 'text-slate-300'}>
                    {log}
                  </div>
                ))}
              </div>
            </div>
          )}

          {/* Slicing Final results */}
          {sliceResults && (
            <div className="p-4 bg-emerald-950/20 border border-emerald-900/30 rounded-2xl grid grid-cols-2 md:grid-cols-4 gap-4 text-center">
              <div className="space-y-0.5">
                <div className="text-[10px] text-slate-400 font-medium">Стоимость печати</div>
                <div className="text-base font-bold text-emerald-400">${sliceResults.cost}</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-[10px] text-slate-400 font-medium">Расход пластика</div>
                <div className="text-base font-semibold text-slate-200">{sliceResults.results.filamentGrams} г ({sliceResults.results.filamentMeters} м)</div>
              </div>
              <div className="space-y-0.5">
                <div className="text-[10px] text-slate-400 font-medium">Время печати</div>
                <div className="text-base font-semibold text-slate-200">
                  {Math.floor(sliceResults.results.totalTimeSec / 3600)}ч {Math.floor((sliceResults.results.totalTimeSec % 3600) / 60)}м
                </div>
              </div>
              <div className="space-y-0.5">
                <div className="text-[10px] text-slate-400 font-medium">Слои / G-Code</div>
                <div className="text-base font-semibold text-slate-200">{sliceResults.results.layers.length} слоев ({sliceResults.results.totalGcodeCommands} ком.)</div>
              </div>
            </div>
          )}
        </div>

        {/* Footer actions */}
        <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/40 flex justify-end gap-3">
          <button
            onClick={onClose}
            className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs font-semibold"
          >
            Отмена
          </button>
          <button
            onClick={handleCompleteOrder}
            disabled={!sliceResults}
            className="px-5 py-2 bg-blue-600 hover:bg-blue-500 disabled:bg-slate-800 disabled:text-slate-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shadow-lg shadow-blue-500/10"
          >
            <Check className="w-4 h-4" /> Разместить заказ
          </button>
        </div>
      </div>
    </div>
  );
};
