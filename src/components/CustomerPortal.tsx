import React, { useState, useEffect } from 'react';
import { 
  Folder, Sparkles, UploadCloud, RefreshCw, Layers3, Activity, 
  HelpCircle, CheckCircle2, ChevronRight, ChevronDown, ChevronUp, AlertCircle
} from 'lucide-react';
import { Order, Plastic, Printer, LayerData, OrderStatus, ModelId } from '../types';
import { PRESET_MODELS } from '../utils/presetModels';
import { normalizeGeometry } from '../utils/stlParser';
import { SliceViewer } from './SliceViewer';

interface CustomerPortalProps {
  activeUser: { id: string; name: string; email: string; login: string };
  plastics: Plastic[];
  printers: Printer[];
  orders: Order[];
  onAddOrder: (orderData: any) => Promise<void>;
  onLogout: () => void;
  onGoToOperator: () => void;
}

export const CustomerPortal: React.FC<CustomerPortalProps> = ({
  activeUser,
  plastics,
  printers,
  orders,
  onAddOrder,
  onLogout,
  onGoToOperator
}) => {
  // Navigation tabs: 'my-orders' or 'new-order-slicer'
  const [activeSubTab, setActiveSubTab] = useState<'my-orders' | 'new-order-slicer'>('my-orders');

  // Filter orders created by this customer
  const customerOrders = orders.filter(o => o.customer === activeUser.name);

  // Expanded order details for tracking
  const [expandedOrderId, setExpandedOrderId] = useState<string | null>(null);

  // New Order Wizard State
  const [wizardStep, setWizardStep] = useState<1 | 2 | 3 | 4>(1);

  // Wizard Step 1: Model source
  const [modelSource, setModelSource] = useState<'preset' | 'ai-photo'>('preset');
  const [selectedShapeId, setSelectedShapeId] = useState<'cube' | 'calibration-cube' | 'benchy' | 'bunny' | 'sphere'>('cube');
  const [uploadedImage, setUploadedImage] = useState<string | null>(null);
  const [isAiAnalyzing, setIsAiAnalyzing] = useState<boolean>(false);
  const [aiAnalysisResults, setAiAnalysisResults] = useState<{
    recommendedShape: string;
    objectName: string;
    description: string;
    warning?: string;
  } | null>(null);

  // Wizard Step 2: Settings
  const [selectedPlasticId, setSelectedPlasticId] = useState<string>(plastics[0]?.id || '');
  const [selectedPrinterId, setSelectedPrinterId] = useState<string>(printers[0]?.id || '');
  const [layerHeight, setLayerHeight] = useState<number>(0.2);
  const [infillDensity, setInfillDensity] = useState<number>(20);
  const [infillPattern, setInfillPattern] = useState<'grid' | 'gyroid' | 'honeycomb' | 'triangles'>('grid');
  const [supportsEnabled, setSupportsEnabled] = useState<boolean>(false);
  const supportAngle = 45;
  const [adhesionType, setAdhesionType] = useState<'none' | 'skirt' | 'brim' | 'raft'>('skirt');
  const [voxelMode, setVoxelMode] = useState<boolean>(false);

  // Wizard Step 3: Slicing Output
  const [isSlicing, setIsSlicing] = useState<boolean>(false);
  const [terminalLogs, setTerminalLogs] = useState<string[]>([]);
  const [slicingStats, setSlicingStats] = useState<{
    timeSec: number;
    grams: number;
    meters: number;
    gcodeCommands: number;
    cost: number;
    layers: LayerData[];
  } | null>(null);

  // Layer inspect tool inside step 3
  const [inspectLayerIndex, setInspectLayerIndex] = useState<number>(0);
  const [inspectPointIndex, setInspectPointIndex] = useState<number>(-1);

  // Handle local mock image file upload for Gemini analysis
  const handleImageUpload = (e: React.ChangeEvent<HTMLInputElement>) => {
    const file = e.target.files?.[0];
    if (!file) return;

    const reader = new FileReader();
    reader.onloadend = () => {
      setUploadedImage(reader.result as string);
      setAiAnalysisResults(null);
    };
    reader.readAsDataURL(file);
  };

  // Select Preset Photo instead of uploading
  const selectMockPhoto = (type: 'bunny_photo' | 'gear_photo' | 'cup_photo') => {
    let base64 = '';
    // Small transparent or colorful placeholder data URIs to send to server
    if (type === 'bunny_photo') {
      base64 = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; // bunny mock
    } else if (type === 'gear_photo') {
      base64 = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; // gear mock
    } else {
      base64 = 'data:image/gif;base64,R0lGODlhAQABAIAAAAAAAP///yH5BAEAAAAALAAAAAABAAEAAAIBRAA7'; // cup mock
    }
    setUploadedImage(base64);
    setAiAnalysisResults(null);
  };

  // Trigger Gemini photo analysis
  const runAiModelAnalysis = async () => {
    if (!uploadedImage) return;
    setIsAiAnalyzing(true);
    try {
      const res = await fetch('/api/generate-3d', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          imageBase64: uploadedImage,
          mimeType: 'image/jpeg'
        })
      });

      if (res.ok) {
        const data = await res.json();
        setAiAnalysisResults(data);
        
        // Auto-configure the wizard with Gemini recommended shape & slicer parameters
        if (data.recommendedShape && PRESET_MODELS[data.recommendedShape as ModelId]) {
          setSelectedShapeId(data.recommendedShape as 'cube' | 'calibration-cube' | 'benchy' | 'bunny' | 'sphere');
        }
        if (data.suggestedSettings) {
          if (data.suggestedSettings.layerHeight) setLayerHeight(data.suggestedSettings.layerHeight);
          if (data.suggestedSettings.infillDensity) setInfillDensity(data.suggestedSettings.infillDensity);
        }
      } else {
        alert('Не удалось связаться с сервером ИИ. Проверьте подключение.');
      }
    } catch (err) {
      console.error(err);
      alert('Ошибка при анализе изображения.');
    } finally {
      setIsAiAnalyzing(false);
    }
  };

  // Perform 3D Slicing inside Wizard Step 3
  const startSlicingFlow = async () => {
    setIsSlicing(true);
    setTerminalLogs([
      `[${new Date().toLocaleTimeString()}] Запуск облачной службы слайсинга...`,
      `[${new Date().toLocaleTimeString()}] Получение 3D сетки для: "${PRESET_MODELS[selectedShapeId]?.name}"`
    ]);

    // Send data to backend slice API to get simulated logs & calculated cost
    try {
      const preset = PRESET_MODELS[selectedShapeId];
      const originalVerts = preset.generator();
      const normalizedVerts = Array.from(normalizeGeometry(originalVerts, 100));

      const res = await fetch('/api/slice', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          vertices: normalizedVerts,
          modelName: aiAnalysisResults?.objectName ? `${aiAnalysisResults.objectName}.stl` : `${preset.name}.stl`,
          plasticId: selectedPlasticId,
          printerId: selectedPrinterId,
          settings: {
            layerHeight,
            wallThickness: 0.8,
            infillDensity,
            infillPattern,
            printSpeed: 60,
            extruderTemp: 200,
            bedTemp: 60,
            supportsEnabled,
            supportAngle,
            adhesionType,
            voxelMode,
            voxelSize: 3
          }
        })
      });

      if (res.ok) {
        const data = await res.json();
        setTerminalLogs(data.logs || []);
        
        // Store stats & calculated toolpaths
        setSlicingStats({
          timeSec: data.results.totalTimeSec,
          grams: data.results.filamentGrams,
          meters: Number(data.results.filamentMeters.toFixed(2)),
          gcodeCommands: data.results.totalGcodeCommands,
          cost: data.cost,
          layers: data.results.layers || []
        });

        // Select the middle layer for inspection by default
        if (data.results.layers && data.results.layers.length > 0) {
          setInspectLayerIndex(Math.floor(data.results.layers.length / 2));
        }
      } else {
        throw new Error('Сбой компиляции G-кода на сервере');
      }
    } catch (err: any) {
      console.error(err);
      setTerminalLogs(prev => [...prev, `[Ошибка] Ошибка компиляции: ${err.message}`]);
    } finally {
      setIsSlicing(false);
    }
  };

  // Trigger Slicing automatically when step 3 starts
  useEffect(() => {
    if (wizardStep === 3) {
      startSlicingFlow();
    }
  }, [wizardStep]);

  // Submit Order inside Wizard Step 4
  const handlePlaceOrder = async () => {
    if (!slicingStats) return;

    const preset = PRESET_MODELS[selectedShapeId];
    const orderName = aiAnalysisResults?.objectName 
      ? `${aiAnalysisResults.objectName}.stl` 
      : `${preset.name}.stl`;

    const orderData = {
      modelName: orderName,
      cost: slicingStats.cost,
      filamentGrams: slicingStats.grams,
      filamentMeters: slicingStats.meters,
      totalTimeSec: slicingStats.timeSec,
      printerId: selectedPrinterId || null,
      settings: {
        layerHeight,
        wallThickness: 0.8,
        infillDensity,
        infillPattern,
        printSpeed: 60,
        extruderTemp: 200,
        bedTemp: 60,
        supportsEnabled,
        supportAngle,
        adhesionType,
        voxelMode,
        voxelSize: 3
      }
    };

    try {
      await onAddOrder(orderData);
      setWizardStep(4);
    } catch (err) {
      alert('Ошибка при создании заказа');
    }
  };

  // Reset Slicing wizard
  const resetWizard = () => {
    setWizardStep(1);
    setModelSource('preset');
    setSelectedShapeId('cube');
    setUploadedImage(null);
    setAiAnalysisResults(null);
    setSlicingStats(null);
  };

  // Map Order statuses to simple workflow indicators
  const getStatusStep = (status: OrderStatus): number => {
    switch (status) {
      case 'Новый': return 1;
      case 'Печатается': return 2;
      case 'Напечатан, ждет обработки':
      case 'Модель снята со стола': return 3;
      case 'Модель обработана': return 4;
      case 'Модель отправлена заказчику': return 5;
      case 'Приостановлен': return 2;
      case 'Отменен': return 0;
      default: return 1;
    }
  };

  const getStatusColor = (status: OrderStatus) => {
    switch (status) {
      case 'Новый': return 'bg-blue-500/10 text-blue-400 border-blue-500/20';
      case 'Печатается': return 'bg-amber-500/10 text-amber-400 border-amber-500/20 animate-pulse';
      case 'Напечатан, ждет обработки': return 'bg-teal-500/10 text-teal-400 border-teal-500/20';
      case 'Модель снята со стола': return 'bg-indigo-500/10 text-indigo-400 border-indigo-500/20';
      case 'Модель обработана': return 'bg-emerald-500/10 text-emerald-400 border-emerald-500/20';
      case 'Модель отправлена заказчику': return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
      case 'Отменен': return 'bg-red-500/10 text-red-400 border-red-500/20';
      default: return 'bg-slate-500/10 text-slate-400 border-slate-500/20';
    }
  };

  return (
    <div id="customer-portal-root" className="w-full h-full flex flex-col bg-slate-950 text-slate-100 font-sans overflow-hidden">
      {/* 1. CUSTOM HEADER */}
      <header className="h-16 border-b border-slate-900 bg-slate-900/40 px-6 flex items-center justify-between shrink-0">
        <div className="flex items-center gap-3">
          <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/10">
            <Layers3 className="w-4.5 h-4.5 text-white" />
          </div>
          <div>
            <h1 className="font-display font-bold text-sm tracking-wider bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent uppercase">
              Личный кабинет заказчика
            </h1>
            <div className="text-[9px] text-slate-500 font-mono uppercase tracking-wider flex items-center gap-1 mt-0.5">
              <span className="w-1.5 h-1.5 rounded-full bg-emerald-500 animate-pulse" />
              <span>Пользователь: {activeUser.name}</span>
            </div>
          </div>
        </div>

        {/* Header navigation controls */}
        <div className="flex items-center gap-2">
          <button
            onClick={() => setActiveSubTab('my-orders')}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
              activeSubTab === 'my-orders'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200'
            }`}
          >
            Мои заказы ({customerOrders.length})
          </button>
          <button
            onClick={() => {
              setActiveSubTab('new-order-slicer');
              resetWizard();
            }}
            className={`px-4 py-1.5 rounded-xl text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5 ${
              activeSubTab === 'new-order-slicer'
                ? 'bg-blue-600 text-white'
                : 'text-slate-400 hover:text-slate-200 bg-slate-900/60 border border-slate-800'
            }`}
          >
            <Sparkles className="w-3.5 h-3.5 text-blue-400" />
            <span>ИИ Слайсер и Заказ</span>
          </button>

          <div className="w-px h-6 bg-slate-800 mx-2" />

          {/* Quick toggle to operator mode for testing */}
          <button
            onClick={onGoToOperator}
            className="px-3 py-1.5 bg-indigo-950/40 text-indigo-400 hover:text-indigo-300 border border-indigo-900/40 rounded-xl text-[10px] font-semibold transition"
            title="Переключиться в интерфейс оператора для симуляции печати"
          >
            Терминал оператора
          </button>

          <button
            onClick={onLogout}
            className="px-3 py-1.5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 rounded-xl text-[10px] font-semibold transition"
          >
            Выйти
          </button>
        </div>
      </header>

      {/* 2. MAIN WORKSPACE */}
      <main className="flex-1 overflow-hidden relative">
        {/* TAB A: MY ORDERS */}
        {activeSubTab === 'my-orders' && (
          <div className="w-full h-full p-6 overflow-y-auto space-y-6">
            <div className="flex items-center justify-between">
              <div>
                <h2 className="text-base font-bold text-slate-200">Отслеживание и производство моделей</h2>
                <p className="text-xs text-slate-500 mt-0.5">Здесь вы можете видеть статус печати, логи оператора и загрузить готовый G-код.</p>
              </div>

              {customerOrders.length === 0 && (
                <button
                  onClick={() => {
                    setActiveSubTab('new-order-slicer');
                    resetWizard();
                  }}
                  className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition shadow-lg shadow-blue-500/15"
                >
                  Разместить первый заказ
                </button>
              )}
            </div>

            {customerOrders.length === 0 ? (
              <div className="border border-slate-900 bg-slate-900/20 rounded-3xl p-12 text-center max-w-lg mx-auto space-y-4 pt-16">
                <div className="w-12 h-12 bg-slate-900 rounded-2xl flex items-center justify-center mx-auto text-slate-500">
                  <Folder className="w-6 h-6" />
                </div>
                <div className="space-y-1">
                  <h3 className="text-sm font-bold text-slate-300">Нет активных заказов</h3>
                  <p className="text-xs text-slate-500">Вы еще не отправляли 3D-модели на печать.</p>
                </div>
                <button
                  onClick={() => {
                    setActiveSubTab('new-order-slicer');
                    resetWizard();
                  }}
                  className="py-2.5 px-5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition shadow-md shadow-blue-500/10 inline-flex items-center gap-1.5"
                >
                  <Sparkles className="w-3.5 h-3.5" /> Начать онлайн-слайсинг
                </button>
              </div>
            ) : (
              <div className="space-y-4 max-w-5xl mx-auto">
                {customerOrders.map((order) => {
                  const isExpanded = expandedOrderId === order.id;
                  const step = getStatusStep(order.status);

                  return (
                    <div 
                      key={order.id}
                      className="bg-slate-900/40 border border-slate-900 hover:border-slate-800/80 rounded-2xl overflow-hidden transition-all duration-200"
                    >
                      {/* Order main row */}
                      <div 
                        onClick={() => setExpandedOrderId(isExpanded ? null : order.id)}
                        className="p-5 flex flex-col md:flex-row items-start md:items-center justify-between gap-4 cursor-pointer select-none"
                      >
                        <div className="flex items-center gap-4">
                          <div className="w-10 h-10 rounded-xl bg-slate-950/60 flex flex-col items-center justify-center text-slate-400 font-mono text-xs border border-slate-800/50 shrink-0">
                            <span className="text-[8px] text-slate-500">ЗАКАЗ</span>
                            <span className="font-bold -mt-0.5">#{order.number}</span>
                          </div>
                          <div>
                            <h4 className="text-xs font-bold text-slate-200 flex items-center gap-1.5 font-mono">
                              {order.modelName}
                            </h4>
                            <div className="text-[10px] text-slate-500 flex items-center gap-3 mt-1">
                              <span>Создан: {order.createdDate.split(',')[0]}</span>
                              <span>Вес: {order.filamentGrams}г</span>
                              <span>Время: {order.printTime}</span>
                            </div>
                          </div>
                        </div>

                        {/* Status badge & expand toggle */}
                        <div className="flex items-center gap-4 self-stretch md:self-auto justify-between border-t border-slate-800/20 md:border-t-0 pt-3 md:pt-0">
                          <div className="flex flex-col items-end">
                            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1 font-mono">Статус</span>
                            <span className={`px-2.5 py-1 rounded-full text-[10px] font-bold border ${getStatusColor(order.status)}`}>
                              {order.status}
                            </span>
                          </div>

                          <div className="text-right">
                            <span className="text-[10px] text-slate-500 font-bold uppercase tracking-wider mb-1 font-mono block">Стоимость</span>
                            <span className="text-xs font-bold text-emerald-400 font-mono">${order.cost.toFixed(2)}</span>
                          </div>

                          <div className="text-slate-500 hover:text-slate-300">
                            {isExpanded ? <ChevronUp className="w-4 h-4" /> : <ChevronDown className="w-4 h-4" />}
                          </div>
                        </div>
                      </div>

                      {/* Expanded Order Details & Progress Timeline */}
                      {isExpanded && (
                        <div className="px-5 pb-6 border-t border-slate-950 bg-slate-950/20 space-y-6 pt-5">
                          {/* Progress bar steps */}
                          {order.status !== 'Отменен' ? (
                            <div className="space-y-3">
                              <span className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block font-mono">Этап производства</span>
                              <div className="grid grid-cols-5 gap-2 relative">
                                {/* Connecting line */}
                                <div className="absolute top-2.5 left-2 right-2 h-[2px] bg-slate-800 z-0" />
                                <div 
                                  className="absolute top-2.5 left-2 h-[2px] bg-blue-500 z-0 transition-all duration-300" 
                                  style={{ width: `${Math.max(0, (step - 1) * 25)}%` }}
                                />

                                {/* Step markers */}
                                {[
                                  { label: 'Оформлен', desc: 'Заказ создан' },
                                  { label: 'Печать', desc: 'На принтере' },
                                  { label: 'Снят со стола', desc: 'Охлаждение' },
                                  { label: 'Постобработка', desc: 'Удаление поддержек' },
                                  { label: 'Передан', desc: 'Отправлен вам' }
                                ].map((item, i) => {
                                  const isActive = step >= i + 1;
                                  const isCurrent = step === i + 1;

                                  return (
                                    <div key={i} className="text-center z-10 flex flex-col items-center">
                                      <div className={`w-5 h-5 rounded-full flex items-center justify-center border text-[9px] font-bold ${
                                        isActive 
                                          ? 'bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-500/20' 
                                          : 'bg-slate-900 border-slate-800 text-slate-500'
                                      }`}>
                                        {isActive ? '✓' : i + 1}
                                      </div>
                                      <span className={`text-[9px] font-bold mt-2 ${isCurrent ? 'text-blue-400' : 'text-slate-400'}`}>
                                        {item.label}
                                      </span>
                                      <span className="text-[7px] text-slate-500 hidden sm:block mt-0.5 leading-none">
                                        {item.desc}
                                      </span>
                                    </div>
                                  );
                                })}
                              </div>
                            </div>
                          ) : (
                            <div className="p-3.5 bg-red-950/20 border border-red-900/30 rounded-xl flex items-center gap-3">
                              <AlertCircle className="w-4.5 h-4.5 text-red-400 shrink-0" />
                              <span className="text-xs text-slate-400">Этот заказ был отменен оператором или заказчиком. Средства не списаны.</span>
                            </div>
                          )}

                          {/* Event Timeline Logs & Technical specs */}
                          <div className="grid grid-cols-1 md:grid-cols-2 gap-6 pt-2">
                            {/* Technical specifications */}
                            <div className="bg-slate-900/30 p-4 border border-slate-900 rounded-xl space-y-3">
                              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">Характеристики слайсинга</h5>
                              <div className="grid grid-cols-2 gap-x-4 gap-y-2 text-[10px] font-mono text-slate-300">
                                <div className="flex justify-between border-b border-slate-800 pb-1">
                                  <span className="text-slate-500">Высота слоя:</span>
                                  <span>{order.settings?.layerHeight || 0.2} мм</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-800 pb-1">
                                  <span className="text-slate-500">Заполнение:</span>
                                  <span>{order.settings?.infillDensity || 20}% ({order.settings?.infillPattern || 'grid'})</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-800 pb-1">
                                  <span className="text-slate-500">Поддержки:</span>
                                  <span>{order.settings?.supportsEnabled ? 'Да' : 'Нет'}</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-800 pb-1">
                                  <span className="text-slate-500">Прилипание:</span>
                                  <span>{order.settings?.adhesionType || 'skirt'}</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-800 pb-1">
                                  <span className="text-slate-500">Расход пластика:</span>
                                  <span>{order.filamentGrams} г ({order.filamentMeters} м)</span>
                                </div>
                                <div className="flex justify-between border-b border-slate-800 pb-1">
                                  <span className="text-slate-500">Оборудование:</span>
                                  <span>{order.printerName || 'Автовыбор'}</span>
                                </div>
                              </div>
                            </div>

                            {/* Timeline of events logs */}
                            <div className="bg-slate-900/30 p-4 border border-slate-900 rounded-xl space-y-3">
                              <h5 className="text-[10px] font-bold text-slate-400 uppercase tracking-wider font-mono">История изменений заказа</h5>
                              <div className="space-y-3 max-h-[140px] overflow-y-auto">
                                {order.history?.map((log) => (
                                  <div key={log.id} className="flex gap-3 text-[10px] leading-relaxed">
                                    <div className="w-1.5 h-1.5 rounded-full bg-blue-500 shrink-0 mt-1.5" />
                                    <div>
                                      <div className="font-semibold text-slate-300">{log.event}</div>
                                      <div className="text-[8px] text-slate-500 flex gap-2 mt-0.5">
                                        <span>Автор: {log.doneBy}</span>
                                        <span>•</span>
                                        <span>{log.when}</span>
                                      </div>
                                    </div>
                                  </div>
                                ))}
                              </div>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>
                  );
                })}
              </div>
            )}
          </div>
        )}

        {/* TAB B: NEW ORDER / AI SLICER WIZARD */}
        {activeSubTab === 'new-order-slicer' && (
          <div className="w-full h-full flex flex-col overflow-hidden">
            {/* Wizard Steps Header Indicator */}
            <div className="bg-slate-900/20 border-b border-slate-900 px-6 py-4 flex items-center justify-center gap-4 shrink-0">
              {[
                { step: 1, label: '3D Геометрия' },
                { step: 2, label: 'Параметры слайсера' },
                { step: 3, label: 'G-code и Инспекция' },
                { step: 4, label: 'Готово' }
              ].map((item) => (
                <div key={item.step} className="flex items-center gap-2">
                  <div className={`w-6 h-6 rounded-full flex items-center justify-center text-[10px] font-bold border transition ${
                    wizardStep === item.step
                      ? 'bg-blue-600 border-blue-500 text-white shadow-md shadow-blue-500/20'
                      : wizardStep > item.step
                      ? 'bg-emerald-950 border-emerald-800 text-emerald-400'
                      : 'bg-slate-900 border-slate-800 text-slate-500'
                  }`}>
                    {wizardStep > item.step ? '✓' : item.step}
                  </div>
                  <span className={`text-[10px] font-semibold ${wizardStep === item.step ? 'text-white font-bold' : 'text-slate-500'}`}>
                    {item.label}
                  </span>
                  {item.step < 4 && <ChevronRight className="w-3.5 h-3.5 text-slate-800 mx-1" />}
                </div>
              ))}
            </div>

            {/* Wizard Main Panel */}
            <div className="flex-1 overflow-y-auto p-6">
              {/* STEP 1: LOAD MODEL & AI ANALYSIS */}
              {wizardStep === 1 && (
                <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-stretch pt-4">
                  {/* Left Column: Input selection */}
                  <div className="bg-slate-900/30 border border-slate-900 rounded-2xl p-6 flex flex-col justify-between">
                    <div className="space-y-6">
                      <div className="space-y-1.5">
                        <h3 className="text-sm font-bold text-slate-200">Выберите источник геометрии</h3>
                        <p className="text-[10px] text-slate-500">Загрузите фотографию для анализа искусственным интеллектом, либо укажите форму вручную.</p>
                      </div>

                      {/* Toggle Source selector */}
                      <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950/60 rounded-xl">
                        <button
                          type="button"
                          onClick={() => setModelSource('preset')}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold tracking-wide transition-all ${
                            modelSource === 'preset'
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                          }`}
                        >
                          Предустановленные формы
                        </button>
                        <button
                          type="button"
                          onClick={() => setModelSource('ai-photo')}
                          className={`py-2 px-3 rounded-lg text-xs font-semibold tracking-wide transition-all flex items-center justify-center gap-1.5 ${
                            modelSource === 'ai-photo'
                              ? 'bg-blue-600 text-white'
                              : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/30'
                          }`}
                        >
                          <Sparkles className="w-3.5 h-3.5" />
                          <span>ИИ подбор по фото</span>
                        </button>
                      </div>

                      {/* Source A: Presets list */}
                      {modelSource === 'preset' && (
                        <div className="space-y-3 pt-2">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Доступные геометрические заготовки</label>
                          <div className="grid grid-cols-1 gap-2.5">
                            {(Object.keys(PRESET_MODELS) as Array<keyof typeof PRESET_MODELS>)
                              .filter(id => id !== 'custom')
                              .map((id) => {
                                const preset = PRESET_MODELS[id];
                                return (
                                  <button
                                    key={id}
                                    onClick={() => setSelectedShapeId(id as any)}
                                    className={`p-3 rounded-xl border text-left transition-all ${
                                      selectedShapeId === id
                                        ? 'bg-blue-600/10 border-blue-500 text-blue-400'
                                        : 'bg-slate-950/40 border-slate-900 hover:border-slate-800 text-slate-400'
                                    }`}
                                  >
                                    <div className="text-xs font-bold capitalize text-slate-200">{preset.name}</div>
                                    <p className="text-[9px] text-slate-500 mt-1 leading-relaxed">{preset.description}</p>
                                  </button>
                                );
                            })}
                          </div>
                        </div>
                      )}

                      {/* Source B: Photo uploader */}
                      {modelSource === 'ai-photo' && (
                        <div className="space-y-4 pt-2">
                          <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Загрузите или выберите фото изделия</label>
                          
                          {/* File dropzone */}
                          <div className="border border-dashed border-slate-800 bg-slate-950/30 rounded-2xl p-6 text-center space-y-3 hover:border-blue-500/50 transition">
                            <input
                              type="file"
                              accept="image/*"
                              onChange={handleImageUpload}
                              className="hidden"
                              id="ai-photo-input"
                            />
                            <label htmlFor="ai-photo-input" className="cursor-pointer block space-y-2">
                              <div className="w-10 h-10 bg-slate-900 rounded-full flex items-center justify-center mx-auto text-slate-400">
                                <UploadCloud className="w-5 h-5" />
                              </div>
                              <div className="text-xs font-bold text-slate-300">Перетащите сюда фото или кликните</div>
                              <p className="text-[9px] text-slate-500">Поддерживаются JPEG, PNG. Фото будет отправлено на анализ Gemini-3.5-flash.</p>
                            </label>
                          </div>

                          {/* Quick Preset Mock Photos */}
                          <div className="space-y-1.5">
                            <span className="text-[9px] text-slate-500 font-bold uppercase tracking-wider block">Быстрые демо-снимки:</span>
                            <div className="grid grid-cols-3 gap-2">
                              <button
                                onClick={() => selectMockPhoto('bunny_photo')}
                                className={`p-1.5 rounded-lg border text-center text-[9px] font-semibold transition ${
                                  uploadedImage && modelSource === 'ai-photo' ? 'border-slate-800 text-slate-400 hover:text-slate-200' : 'bg-slate-900 border-slate-800'
                                }`}
                              >
                                🐇 Статуэтка Кролик
                              </button>
                              <button
                                onClick={() => selectMockPhoto('gear_photo')}
                                className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 text-[9px] font-semibold transition"
                              >
                                ⚙️ Шестеренка / Куб
                              </button>
                              <button
                                onClick={() => selectMockPhoto('cup_photo')}
                                className="p-1.5 rounded-lg border border-slate-800 text-slate-400 hover:text-slate-200 text-[9px] font-semibold transition"
                              >
                                🏺 Чаша / Сфера
                              </button>
                            </div>
                          </div>
                        </div>
                      )}
                    </div>

                    <div className="pt-6 border-t border-slate-900 mt-6 flex justify-end">
                      <button
                        onClick={() => setWizardStep(2)}
                        disabled={modelSource === 'ai-photo' && !aiAnalysisResults}
                        className="py-2.5 px-6 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800/30 text-white rounded-xl text-xs font-bold tracking-wider uppercase transition flex items-center gap-1"
                      >
                        <span>Продолжить</span> <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>

                  {/* Right Column: Interactive Gemini output preview */}
                  <div className="bg-slate-900/30 border border-slate-900 rounded-2xl p-6 flex flex-col justify-between">
                    <div className="space-y-5">
                      <div className="flex items-center gap-1.5 text-[10px] font-bold text-blue-400 uppercase tracking-wider font-mono">
                        <Sparkles className="w-4.5 h-4.5" />
                        <span>Результат распознавания ИИ</span>
                      </div>

                      {modelSource === 'preset' ? (
                        <div className="text-center py-12 text-slate-500 space-y-2">
                          <Activity className="w-10 h-10 mx-auto opacity-30 text-slate-400" />
                          <p className="text-xs">Выбран ручной выбор заготовки. ИИ-анализатор отключен.</p>
                        </div>
                      ) : !uploadedImage ? (
                        <div className="text-center py-12 text-slate-500 space-y-2">
                          <UploadCloud className="w-10 h-10 mx-auto opacity-30 text-slate-400" />
                          <p className="text-xs">Пожалуйста, загрузите фото или выберите демо-снимок слева.</p>
                        </div>
                      ) : (
                        <div className="space-y-4">
                          {/* Image preview */}
                          <div className="relative h-28 bg-slate-950/80 rounded-xl overflow-hidden border border-slate-800 flex items-center justify-center">
                            <span className="text-[10px] text-slate-500 font-mono">Изображение готово к анализу</span>
                          </div>

                          {!aiAnalysisResults && (
                            <button
                              onClick={runAiModelAnalysis}
                              disabled={isAiAnalyzing}
                              className="w-full py-2.5 bg-indigo-600 hover:bg-indigo-500 disabled:bg-indigo-800/20 text-white rounded-xl text-xs font-bold transition flex items-center justify-center gap-2"
                            >
                              {isAiAnalyzing ? (
                                <>
                                  <RefreshCw className="w-4 h-4 animate-spin" />
                                  <span>ИИ анализирует снимок...</span>
                                </>
                              ) : (
                                <>
                                  <Sparkles className="w-4 h-4" />
                                  <span>Проанализировать снимок с помощью ИИ</span>
                                </>
                              )}
                            </button>
                          )}

                          {aiAnalysisResults && (
                            <div className="p-4 bg-slate-950 border border-slate-800 rounded-xl space-y-3">
                              <div>
                                <span className="text-[8px] text-slate-500 font-bold uppercase tracking-wider block font-mono">Реконструированный объект:</span>
                                <h4 className="text-xs font-bold text-blue-400 mt-0.5">{aiAnalysisResults.objectName}</h4>
                              </div>
                              <div>
                                <span className="text-[8px] text-slate-500 font-bold uppercase tracking-wider block font-mono">Описание ИИ:</span>
                                <p className="text-[10px] text-slate-400 leading-relaxed mt-0.5">{aiAnalysisResults.description}</p>
                              </div>
                              <div className="grid grid-cols-2 gap-3 pt-1 border-t border-slate-900 text-[9px] font-mono">
                                <div>
                                  <span className="text-slate-500">Подобрана модель:</span>
                                  <span className="text-slate-300 block capitalize font-bold mt-0.5">{aiAnalysisResults.recommendedShape}</span>
                                </div>
                                <div>
                                  <span className="text-slate-500">Рекомендуемое заполнение:</span>
                                  <span className="text-slate-300 block font-bold mt-0.5">{(aiAnalysisResults as any).suggestedSettings?.infillDensity || 15}%</span>
                                </div>
                              </div>
                            </div>
                          )}
                        </div>
                      )}
                    </div>

                    <div className="bg-slate-950/40 p-4 border border-slate-900 rounded-xl flex items-start gap-3">
                      <HelpCircle className="w-4 h-4 text-blue-500 shrink-0 mt-0.5" />
                      <p className="text-[9px] text-slate-500 leading-relaxed">
                        ИИ автоматически подбирает наиболее похожий математический меш в нашей библиотеке и устанавливает идеальные параметры экструзии и заполнения.
                      </p>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 2: PROFILE SETTINGS */}
              {wizardStep === 2 && (
                <div className="max-w-4xl mx-auto grid grid-cols-1 md:grid-cols-2 gap-8 items-start pt-4">
                  {/* Left Column: Sliders */}
                  <div className="bg-slate-900/30 border border-slate-900 rounded-2xl p-6 space-y-6">
                    <h3 className="text-sm font-bold text-slate-200">Параметры облачного компилятора</h3>

                    {/* Plastic selector */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Выбор материала (пластик)</label>
                      <select
                        value={selectedPlasticId}
                        onChange={(e) => setSelectedPlasticId(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-850 rounded-xl text-xs text-slate-300 focus:outline-none focus:border-blue-500"
                      >
                        {plastics.map((p) => (
                          <option key={p.id} value={p.id}>
                            {p.type} - {p.color} (${p.costPerGram}/г, ост. {p.remaining}м)
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Printer selector */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Выбор 3D-принтера (очередь)</label>
                      <select
                        value={selectedPrinterId}
                        onChange={(e) => setSelectedPrinterId(e.target.value)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-850 rounded-xl text-xs text-slate-300 focus:outline-none focus:border-blue-500"
                      >
                        {printers.map((pr) => (
                          <option key={pr.id} value={pr.id}>
                            {pr.name} ({pr.status}) - {pr.param2}
                          </option>
                        ))}
                      </select>
                    </div>

                    {/* Height Slider */}
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-slate-400">Высота слоя (Layer Height)</span>
                        <span className="text-blue-400 font-bold">{layerHeight} мм</span>
                      </div>
                      <input
                        type="range"
                        min="0.12"
                        max="0.28"
                        step="0.04"
                        value={layerHeight}
                        onChange={(e) => setLayerHeight(Number(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-slate-950 rounded-lg cursor-pointer"
                      />
                      <div className="flex justify-between text-[8px] text-slate-500">
                        <span>0.12 мм (Высокое разрешение)</span>
                        <span>0.28 мм (Быстрое черновое)</span>
                      </div>
                    </div>

                    {/* Density Slider */}
                    <div className="space-y-2">
                      <div className="flex justify-between text-xs font-mono">
                        <span className="text-slate-400">Плотность заполнения (Infill)</span>
                        <span className="text-blue-400 font-bold">{infillDensity}%</span>
                      </div>
                      <input
                        type="range"
                        min="10"
                        max="80"
                        step="5"
                        value={infillDensity}
                        onChange={(e) => setInfillDensity(Number(e.target.value))}
                        className="w-full accent-blue-500 h-1 bg-slate-950 rounded-lg cursor-pointer"
                      />
                      <div className="flex justify-between text-[8px] text-slate-500">
                        <span>10% (Декоративные фигурки)</span>
                        <span>80% (Инженерные детали)</span>
                      </div>
                    </div>
                  </div>

                  {/* Right Column: Advanced settings */}
                  <div className="bg-slate-900/30 border border-slate-900 rounded-2xl p-6 space-y-6">
                    <h3 className="text-sm font-bold text-slate-200">Дополнительные опции OrcaSlicer</h3>

                    {/* Infill pattern */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Паттерн заполнения</label>
                      <div className="grid grid-cols-2 gap-2">
                        {['grid', 'gyroid', 'honeycomb', 'triangles'].map((pat) => (
                          <button
                            key={pat}
                            onClick={() => setInfillPattern(pat as any)}
                            className={`p-2.5 rounded-xl border text-[10px] font-semibold text-center transition capitalize ${
                              infillPattern === pat
                                ? 'bg-blue-600/15 border-blue-500 text-blue-400'
                                : 'bg-slate-950 border-slate-900 text-slate-400 hover:text-slate-200'
                            }`}
                          >
                            {pat === 'grid' ? 'Сетка' : pat === 'gyroid' ? 'Гироид' : pat === 'honeycomb' ? 'Соты' : 'Треугольники'}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Supports toggle */}
                    <div className="p-3 bg-slate-950 border border-slate-850 rounded-xl flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-slate-200">Генерировать поддержки</div>
                        <p className="text-[8px] text-slate-500 leading-tight">Необходимо для нависающих углов &gt; 45°</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={supportsEnabled}
                        onChange={(e) => setSupportsEnabled(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-800 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-500"
                      />
                    </div>

                    {/* Bed Adhesion dropdown */}
                    <div className="space-y-1.5">
                      <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block">Тип прилипания к столу (Adhesion)</label>
                      <select
                        value={adhesionType}
                        onChange={(e) => setAdhesionType(e.target.value as any)}
                        className="w-full px-3 py-2 bg-slate-950 border border-slate-850 rounded-xl text-xs text-slate-300 focus:outline-none"
                      >
                        <option value="none">Без прилипания (None)</option>
                        <option value="skirt">Юбка по контуру (Skirt)</option>
                        <option value="brim">Кайма у основания (Brim)</option>
                        <option value="raft">Плот-подложка (Raft)</option>
                      </select>
                    </div>

                    {/* Voxelize Toggle */}
                    <div className="p-3 bg-slate-950 border border-slate-850 rounded-xl flex items-center justify-between">
                      <div>
                        <div className="text-xs font-semibold text-slate-200">Воксельный режим (Voxelize)</div>
                        <p className="text-[8px] text-slate-500 leading-tight">Стилизовать 3D-модель под кубический "Minecraft" стиль</p>
                      </div>
                      <input
                        type="checkbox"
                        checked={voxelMode}
                        onChange={(e) => setVoxelMode(e.target.checked)}
                        className="w-4 h-4 rounded border-slate-800 text-blue-600 focus:ring-blue-500 cursor-pointer accent-blue-500"
                      />
                    </div>

                    {/* Wizard actions */}
                    <div className="pt-4 border-t border-slate-900 flex justify-between gap-3">
                      <button
                        onClick={() => setWizardStep(1)}
                        className="py-2.5 px-5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 rounded-xl text-xs font-bold transition"
                      >
                        Назад
                      </button>
                      <button
                        onClick={() => setWizardStep(3)}
                        className="py-2.5 px-6 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-bold tracking-wider uppercase transition flex items-center gap-1"
                      >
                        <span>Начать слайсинг</span> <ChevronRight className="w-4 h-4" />
                      </button>
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 3: COMPILING & DETAILED PREVIEW */}
              {wizardStep === 3 && (
                <div className="max-w-6xl mx-auto space-y-6 pt-2">
                  <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 items-stretch">
                    {/* Left: Terminal output / Loading / Specs stats */}
                    <div className="lg:col-span-5 flex flex-col gap-4">
                      {/* Virtual terminal screen */}
                      <div className="flex-1 bg-slate-950 border border-slate-900 rounded-2xl p-5 font-mono text-[9px] leading-relaxed flex flex-col justify-between min-h-[180px]">
                        <div>
                          <div className="flex items-center gap-2 text-slate-500 border-b border-slate-900 pb-2 mb-2 uppercase tracking-wider text-[8px] font-bold">
                            <div className="w-2 h-2 rounded-full bg-blue-500 animate-pulse" />
                            <span>Терминал облачного компилятора OrcaSlicer</span>
                          </div>
                          <div className="space-y-1 max-h-[140px] overflow-y-auto text-slate-400">
                            {terminalLogs.map((log, index) => (
                              <div key={index} className="whitespace-pre-wrap">
                                {log.startsWith('[Ошибка]') ? (
                                  <span className="text-red-400">{log}</span>
                                ) : log.includes('УСПЕХ') ? (
                                  <span className="text-emerald-400 font-semibold">{log}</span>
                                ) : (
                                  <span>{log}</span>
                                )}
                              </div>
                            ))}
                          </div>
                        </div>
                        {isSlicing && (
                          <div className="text-blue-400 animate-pulse text-[8px] font-bold uppercase">
                            ● Компиляция траекторий...
                          </div>
                        )}
                      </div>

                      {/* Print calculations card */}
                      <div className="bg-slate-900/30 border border-slate-900 p-5 rounded-2xl space-y-4">
                        <h4 className="text-xs font-bold text-slate-200 font-mono">Производственная смета</h4>

                        <div className="grid grid-cols-2 gap-4 text-xs font-mono">
                          <div className="p-3 bg-slate-950/40 rounded-xl">
                            <div className="text-[9px] text-slate-500 uppercase">Время печати</div>
                            <div className="text-sm font-bold text-slate-200 mt-1">
                              {slicingStats ? `${Math.floor(slicingStats.timeSec / 3600).toString().padStart(2, '0')}:${Math.floor((slicingStats.timeSec % 3600) / 60).toString().padStart(2, '0')}` : '--:--'}
                            </div>
                          </div>

                          <div className="p-3 bg-slate-950/40 rounded-xl">
                            <div className="text-[9px] text-slate-500 uppercase">Вес пластика</div>
                            <div className="text-sm font-bold text-slate-200 mt-1">
                              {slicingStats ? `${slicingStats.grams} г` : '-- г'}
                            </div>
                          </div>

                          <div className="p-3 bg-slate-950/40 rounded-xl">
                            <div className="text-[9px] text-slate-500 uppercase">G-code Команд</div>
                            <div className="text-sm font-bold text-slate-200 mt-1">
                              {slicingStats ? slicingStats.gcodeCommands.toLocaleString('ru-RU') : '0'}
                            </div>
                          </div>

                          <div className="p-3 bg-emerald-950/10 border border-emerald-900/20 rounded-xl">
                            <div className="text-[9px] text-emerald-500 uppercase">Стоимость (USD)</div>
                            <div className="text-sm font-bold text-emerald-400 mt-1">
                              {slicingStats ? `$${slicingStats.cost.toFixed(2)}` : '$0.00'}
                            </div>
                          </div>
                        </div>

                        {/* Step actions */}
                        <div className="pt-4 border-t border-slate-950 flex gap-2">
                          <button
                            onClick={() => setWizardStep(2)}
                            disabled={isSlicing}
                            className="w-1/3 py-2.5 bg-slate-900 hover:bg-slate-800 disabled:opacity-50 text-slate-400 hover:text-slate-200 rounded-xl text-xs font-bold transition"
                          >
                            Назад
                          </button>
                          <button
                            onClick={handlePlaceOrder}
                            disabled={isSlicing || !slicingStats}
                            className="flex-1 py-2.5 bg-emerald-600 hover:bg-emerald-500 disabled:bg-emerald-800/30 text-white rounded-xl text-xs font-bold uppercase transition flex items-center justify-center gap-1"
                          >
                            <span>Оплатить и напечатать</span> <CheckCircle2 className="w-4 h-4" />
                          </button>
                        </div>
                      </div>
                    </div>

                    {/* Right: Actual layer visualizer block */}
                    <div className="lg:col-span-7 flex flex-col gap-4 min-h-[400px]">
                      {slicingStats && slicingStats.layers.length > 0 ? (
                        <div className="flex-1 flex flex-col gap-2">
                          <div className="flex items-center justify-between text-xs">
                            <span className="text-slate-400 font-semibold">Инспектор слоев (по высоте)</span>
                            <span className="text-blue-400 font-mono font-bold">
                              Слой {inspectLayerIndex + 1} из {slicingStats.layers.length} (Z = {slicingStats.layers[inspectLayerIndex]?.z.toFixed(2)}мм)
                            </span>
                          </div>

                          {/* Layer Slider selector */}
                          <div className="flex items-center gap-3">
                            <input
                              type="range"
                              min="0"
                              max={slicingStats.layers.length - 1}
                              value={inspectLayerIndex}
                              onChange={(e) => {
                                setInspectLayerIndex(Number(e.target.value));
                                setInspectPointIndex(-1); // reset point index on layer change
                              }}
                              className="flex-1 h-1 bg-slate-900 rounded-lg cursor-pointer accent-blue-500"
                            />
                          </div>

                          <div className="flex-1 min-h-[300px]">
                            <SliceViewer
                              layer={slicingStats.layers[inspectLayerIndex]}
                              activePointIndex={inspectPointIndex}
                              setActivePointIndex={setInspectPointIndex}
                              printSpeed={60}
                            />
                          </div>
                        </div>
                      ) : (
                        <div className="flex-1 border border-slate-900 rounded-2xl flex flex-col items-center justify-center text-slate-500 p-8 space-y-3">
                          <RefreshCw className="w-8 h-8 animate-spin text-blue-500" />
                          <p className="text-xs">Выполняется расчет траекторий сопла на бэкенде...</p>
                        </div>
                      )}
                    </div>
                  </div>
                </div>
              )}

              {/* STEP 4: SUCCESS CONFIRMATION SCREEN */}
              {wizardStep === 4 && (
                <div className="max-w-md mx-auto text-center py-12 space-y-6 pt-16">
                  <div className="w-16 h-16 rounded-full bg-emerald-500/10 border border-emerald-500/30 flex items-center justify-center mx-auto text-emerald-400">
                    <CheckCircle2 className="w-8 h-8" />
                  </div>

                  <div className="space-y-2">
                    <h2 className="text-lg font-bold text-slate-100">Заказ успешно оформлен!</h2>
                    <p className="text-xs text-slate-500">
                      Заказ поставлен в IoT очередь фермы под номером <span className="text-white font-bold">#{orders[0]?.number || 5}</span>.
                    </p>
                  </div>

                  <div className="p-4 bg-slate-900/40 border border-slate-900 rounded-xl space-y-2 text-left text-[11px] leading-relaxed">
                    <div className="flex justify-between border-b border-slate-800 pb-1.5 text-slate-400">
                      <span>Название модели:</span>
                      <span className="text-slate-200 font-mono font-bold">{orders[0]?.modelName || 'Модель.stl'}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-1.5 text-slate-400">
                      <span>Назначенный 3D-принтер:</span>
                      <span className="text-slate-200 font-bold">{orders[0]?.printerName || 'Автовыбор Bambu Lab'}</span>
                    </div>
                    <div className="flex justify-between border-b border-slate-800 pb-1.5 text-slate-400">
                      <span>Высота слоя:</span>
                      <span className="text-slate-200 font-mono">{layerHeight} мм</span>
                    </div>
                    <div className="flex justify-between text-slate-400">
                      <span>Плотность заполнения:</span>
                      <span className="text-slate-200 font-mono">{infillDensity}%</span>
                    </div>
                  </div>

                  <p className="text-[10px] text-slate-500 leading-relaxed px-4">
                    Мы начали автоматический прогрев экструдера на принтере. Вы можете следить за статусом печати в реальном времени во вкладке "Мои заказы".
                  </p>

                  <div className="pt-4 flex justify-center gap-3">
                    <button
                      onClick={() => {
                        setActiveSubTab('my-orders');
                        setExpandedOrderId(orders[0]?.id || null);
                      }}
                      className="py-2.5 px-5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition shadow-lg shadow-blue-500/15"
                    >
                      Отслеживать печать
                    </button>
                    <button
                      onClick={resetWizard}
                      className="py-2.5 px-5 bg-slate-900 hover:bg-slate-800 text-slate-400 hover:text-slate-200 border border-slate-800 rounded-xl text-xs font-semibold"
                    >
                      Напечатать еще модель
                    </button>
                  </div>
                </div>
              )}
            </div>
          </div>
        )}
      </main>
    </div>
  );
};
