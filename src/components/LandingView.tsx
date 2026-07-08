import React, { useState } from 'react';
import { 
  Layers3, Activity, ArrowRight, Sparkles, Cpu, Layers, Printer, Clock, 
  DollarSign, Play, ChevronRight
} from 'lucide-react';
import { PRESET_MODELS } from '../utils/presetModels';
import { sliceModel } from '../utils/slicer';
import { normalizeGeometry } from '../utils/stlParser';
import { Plastic } from '../types';

interface LandingViewProps {
  plastics: Plastic[];
  onEnterClient: (presetModelId?: string, presetSettings?: any) => void;
  onEnterProvider: () => void;
}

export const LandingView: React.FC<LandingViewProps> = ({ plastics, onEnterClient, onEnterProvider }) => {
  // Playground state
  const [selectedShapeId, setSelectedShapeId] = useState<'cube' | 'calibration-cube' | 'benchy' | 'bunny' | 'sphere'>('cube');
  const [selectedPlasticId, setSelectedPlasticId] = useState<string>(plastics[0]?.id || 'plastic-1');
  const [layerHeight, setLayerHeight] = useState<number>(0.2);
  const [infillDensity, setInfillDensity] = useState<number>(20);
  const [isSlicing, setIsSlicing] = useState<boolean>(false);
  const [sliceStats, setSliceStats] = useState<{
    time: string;
    grams: number;
    meters: number;
    gcodeCommands: number;
    cost: number;
  } | null>(null);

  const [terminalLogs, setTerminalLogs] = useState<string[]>([
    'Готов к онлайн-тестированию слайсинга. Выберите параметры выше.'
  ]);

  // Run Slicing inside landing page simulator
  const handlePlaygroundSlice = () => {
    setIsSlicing(true);
    setTerminalLogs(prev => [...prev, `[${new Date().toLocaleTimeString()}] Инициализация движка OrcaSlicer v2.0.0...`]);

    setTimeout(() => {
      try {
        const preset = PRESET_MODELS[selectedShapeId];
        if (!preset) throw new Error('Предустановка модели не найдена');

        const originalVerts = preset.generator();
        const normalizedVerts = normalizeGeometry(originalVerts, 100);

        const activePlastic = plastics.find(p => p.id === selectedPlasticId) || plastics[0];
        const costPerGram = activePlastic ? activePlastic.costPerGram : 0.05;

        // Settings
        const mockSettings = {
          layerHeight,
          wallThickness: 0.8,
          infillDensity,
          infillPattern: 'grid' as const,
          printSpeed: 60,
          extruderTemp: 200,
          bedTemp: 60,
          supportsEnabled: false,
          supportAngle: 45,
          adhesionType: 'skirt' as const,
          voxelMode: false,
          voxelSize: 3
        };

        const results = sliceModel(normalizedVerts, mockSettings);

        const filamentCost = results.filamentGrams * costPerGram;
        const printTimeHours = results.totalTimeSec / 3600;
        const machineCost = printTimeHours * 1.5; // hourly machine rate
        const totalCost = Number((filamentCost + machineCost).toFixed(2));

        const formattedTime = `${Math.floor(printTimeHours).toString().padStart(2, '0')}:${Math.floor((printTimeHours % 1) * 60).toString().padStart(2, '0')}`;

        setSliceStats({
          time: formattedTime,
          grams: results.filamentGrams,
          meters: Number(results.filamentMeters.toFixed(2)),
          gcodeCommands: results.totalGcodeCommands,
          cost: totalCost
        });

        setTerminalLogs([
          `[${new Date().toLocaleTimeString()}] Загрузка геометрии: "${preset.name}" с ${Math.floor(normalizedVerts.length / 9)} полигонами...`,
          `[${new Date().toLocaleTimeString()}] Высота слоя: ${layerHeight}мм, плотность заполнения: ${infillDensity}%`,
          `[${new Date().toLocaleTimeString()}] Расчет 2D профилей слоев и траекторий...`,
          `[${new Date().toLocaleTimeString()}] Генерирование G-кода: создано ${results.totalGcodeCommands} инструкций.`,
          `[${new Date().toLocaleTimeString()}] УСПЕХ: Слайсинг завершен! Время печати: ${formattedTime}, вес: ${results.filamentGrams}г.`,
          `[${new Date().toLocaleTimeString()}] Стоимость производства: $${totalCost} (${activePlastic?.type || 'PLA'} ${activePlastic?.color || ''})`
        ]);
      } catch (err: any) {
        setTerminalLogs(prev => [...prev, `[Ошибка] Ошибка слайсинга: ${err.message}`]);
      } finally {
        setIsSlicing(false);
      }
    }, 800);
  };

  const handleOrderRedirect = () => {
    onEnterClient(selectedShapeId, {
      layerHeight,
      infillDensity,
      plasticId: selectedPlasticId
    });
  };

  return (
    <div className="min-h-screen w-screen bg-slate-950 text-slate-100 overflow-y-auto font-sans relative selection:bg-blue-600 selection:text-white">
      {/* Decorative background gradients */}
      <div className="absolute top-0 left-1/4 w-96 h-96 bg-blue-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute top-1/3 right-1/4 w-96 h-96 bg-indigo-600/10 rounded-full blur-[120px] pointer-events-none" />
      <div className="absolute bottom-10 left-1/3 w-80 h-80 bg-emerald-600/5 rounded-full blur-[100px] pointer-events-none" />

      {/* 1. STUNNING FIXED/STICKY HEADER */}
      <header className="sticky top-0 bg-slate-950/80 backdrop-blur-md border-b border-slate-900 z-50 px-6 lg:px-16 h-20 flex items-center justify-between">
        <div className="flex items-center gap-3">
          <div className="w-10 h-10 rounded-2xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
            <Layers3 className="w-5 h-5 text-white animate-pulse" />
          </div>
          <div>
            <span className="font-display font-bold text-base tracking-wider bg-gradient-to-r from-white to-slate-300 bg-clip-text text-transparent uppercase">
              3D Cubik Print
            </span>
            <div className="text-[9px] text-slate-500 font-mono tracking-wider uppercase flex items-center gap-1">
              <Activity className="w-2.5 h-2.5 text-blue-500" /> Web Slicer v2.0
            </div>
          </div>
        </div>

        {/* Demo Navigation shortcuts */}
        <div className="hidden md:flex items-center gap-6 text-xs font-semibold text-slate-400">
          <a href="#features" className="hover:text-white transition-colors">Возможности</a>
          <a href="#playground" className="hover:text-white transition-colors">Онлайн Слайсер</a>
          <a href="#workflow" className="hover:text-white transition-colors">Как это работает</a>
        </div>

        {/* Login actions - Instant simulation roles */}
        <div className="flex items-center gap-3">
          <button
            onClick={() => onEnterClient()}
            className="px-4 py-2 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 rounded-xl text-xs font-semibold tracking-wide transition-all flex items-center gap-1.5"
          >
            Войти как Заказчик
          </button>
          <button
            onClick={onEnterProvider}
            className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold tracking-wide transition-all shadow-lg shadow-blue-500/20 flex items-center gap-1"
          >
            Панель Исполнителя <ArrowRight className="w-3.5 h-3.5" />
          </button>
        </div>
      </header>

      {/* 2. MAJESTIC HERO SECTION */}
      <section className="relative px-6 lg:px-16 pt-16 pb-20 text-center max-w-4xl mx-auto space-y-8">
        <div className="inline-flex items-center gap-2 px-3 py-1 bg-blue-950/40 border border-blue-900/30 rounded-full text-blue-400 text-[10px] font-mono uppercase tracking-wider">
          <Sparkles className="w-3.5 h-3.5" />
          <span>Умная экосистема для 3D-печати и слайсинга</span>
        </div>

        <h1 className="text-4xl lg:text-5xl font-display font-extrabold text-white tracking-tight leading-[1.15]">
          Загружайте ваши 3D-модели. <br />
          <span className="bg-gradient-to-r from-blue-400 via-indigo-400 to-purple-400 bg-clip-text text-transparent">
            Получайте готовый G-код за секунды.
          </span>
        </h1>

        <p className="text-sm text-slate-400 max-w-2xl mx-auto leading-relaxed">
          Первый профессиональный облачный слайсер с поддержкой ИИ-аналитики и визуализации траекторий. 
          Загружайте STL-файлы или просто фотографии изделий, чтобы рассчитать точную стоимость, настроить параметры печати 
          и мгновенно оправить заказ на печатную ферму Bambu Lab.
        </p>

        <div className="flex flex-wrap items-center justify-center gap-4 pt-4">
          <a
            href="#playground"
            className="px-6 py-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl transition-all shadow-xl shadow-blue-500/25 flex items-center gap-2"
          >
            Попробовать слайсер онлайн <ChevronRight className="w-4 h-4" />
          </a>
          <button
            onClick={() => onEnterClient()}
            className="px-6 py-3.5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 rounded-xl text-xs font-semibold tracking-wide transition-all"
          >
            Открыть кабинет заказчика
          </button>
        </div>
      </section>

      {/* 3. DYNAMIC DUAL-COLUMN SLICING PLAYGROUND & ESTIMATOR */}
      <section id="playground" className="px-6 lg:px-16 py-16 bg-slate-900/20 border-y border-slate-900/80">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center space-y-2">
            <h2 className="text-xl lg:text-2xl font-display font-bold text-white tracking-wide">
              Онлайн слайсинг и интерактивный калькулятор
            </h2>
            <p className="text-xs text-slate-500 max-w-lg mx-auto">
              Поиграйте с параметрами ниже, чтобы в реальном времени запустить слайсер на наших серверах и получить детальную смету производства.
            </p>
          </div>

          <div className="grid grid-cols-1 lg:grid-cols-12 gap-8 items-stretch">
            {/* Left: Input parameters */}
            <div className="lg:col-span-5 bg-slate-900/40 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between">
              <div className="space-y-6">
                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2.5">
                    1. Выберите заготовку (3D модель)
                  </label>
                  <div className="grid grid-cols-5 gap-2">
                    {(Object.keys(PRESET_MODELS) as Array<keyof typeof PRESET_MODELS>)
                      .filter(id => id !== 'custom')
                      .map((id) => (
                        <button
                          key={id}
                          onClick={() => {
                            setSelectedShapeId(id as any);
                            setSliceStats(null);
                          }}
                          className={`p-2 rounded-xl border text-center transition-all ${
                            selectedShapeId === id
                              ? 'bg-blue-600/15 border-blue-500 text-blue-400'
                              : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:text-slate-200 hover:border-slate-700'
                          }`}
                        >
                          <div className="text-[10px] font-bold capitalize truncate">
                            {id === 'cube' ? 'Куб' : id === 'calibration-cube' ? 'Тест' : id === 'benchy' ? 'Кролик' : id === 'bunny' ? 'Кубик' : 'Сфера'}
                          </div>
                        </button>
                    ))}
                  </div>
                </div>

                <div>
                  <label className="text-[10px] font-bold text-slate-400 uppercase tracking-wider block mb-2.5">
                    2. Выберите тип пластика
                  </label>
                  <div className="grid grid-cols-3 gap-2">
                    {plastics.map((p) => (
                      <button
                        key={p.id}
                        onClick={() => {
                          setSelectedPlasticId(p.id);
                          setSliceStats(null);
                        }}
                        className={`p-2.5 rounded-xl border text-left transition-all ${
                          selectedPlasticId === p.id
                            ? 'bg-blue-600/15 border-blue-500 text-blue-400'
                            : 'bg-slate-950/40 border-slate-800 text-slate-400 hover:text-slate-200'
                        }`}
                      >
                        <div className="text-[10px] font-bold">{p.type}</div>
                        <div className="text-[8px] text-slate-500 mt-0.5">{p.color}</div>
                      </button>
                    ))}
                  </div>
                </div>

                {/* Sliders */}
                <div className="space-y-4 pt-2">
                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-slate-400">Высота слоя (качество)</span>
                      <span className="text-blue-400 font-bold">{layerHeight} мм</span>
                    </div>
                    <input
                      type="range"
                      min="0.12"
                      max="0.28"
                      step="0.04"
                      value={layerHeight}
                      onChange={(e) => {
                        setLayerHeight(Number(e.target.value));
                        setSliceStats(null);
                      }}
                      className="w-full accent-blue-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
                    />
                    <div className="flex justify-between text-[8px] text-slate-500">
                      <span>0.12мм (Высокое)</span>
                      <span>0.28мм (Черновое)</span>
                    </div>
                  </div>

                  <div className="space-y-1.5">
                    <div className="flex justify-between text-xs font-mono">
                      <span className="text-slate-400">Плотность заполнения</span>
                      <span className="text-blue-400 font-bold">{infillDensity}%</span>
                    </div>
                    <input
                      type="range"
                      min="10"
                      max="80"
                      step="5"
                      value={infillDensity}
                      onChange={(e) => {
                        setInfillDensity(Number(e.target.value));
                        setSliceStats(null);
                      }}
                      className="w-full accent-blue-500 h-1 bg-slate-800 rounded-lg cursor-pointer"
                    />
                    <div className="flex justify-between text-[8px] text-slate-500">
                      <span>10% (Легкое)</span>
                      <span>80% (Прочное)</span>
                    </div>
                  </div>
                </div>
              </div>

              <div className="pt-6 border-t border-slate-800/60 mt-6">
                <button
                  onClick={handlePlaygroundSlice}
                  disabled={isSlicing}
                  className="w-full py-3 bg-blue-600 hover:bg-blue-500 disabled:bg-blue-800/30 text-white rounded-xl text-xs font-bold tracking-wider uppercase transition-all shadow-lg shadow-blue-500/10 flex items-center justify-center gap-2"
                >
                  {isSlicing ? (
                    <>
                      <div className="w-4 h-4 rounded-full border border-t-transparent border-white animate-spin" />
                      <span>Идет слайсинг...</span>
                    </>
                  ) : (
                    <>
                      <Play className="w-4 h-4 fill-current" />
                      <span>Запустить онлайн-слайсинг</span>
                    </>
                  )}
                </button>
              </div>
            </div>

            {/* Right: Results / Virtual Terminal */}
            <div className="lg:col-span-7 flex flex-col gap-4">
              {/* Virtual terminal screen */}
              <div className="flex-1 bg-slate-950 border border-slate-800 rounded-3xl p-5 font-mono text-[10px] leading-relaxed flex flex-col justify-between min-h-[220px]">
                <div>
                  <div className="flex items-center gap-2 text-slate-500 border-b border-slate-900 pb-2.5 mb-2.5 shrink-0 uppercase tracking-wider text-[9px] font-bold">
                    <div className="w-2.5 h-2.5 rounded-full bg-blue-500" />
                    <span>Терминал бэкенд слайсера OrcaSlicer</span>
                  </div>
                  <div className="space-y-1.5 text-slate-400 max-h-[160px] overflow-y-auto">
                    {terminalLogs.map((log, index) => (
                      <div key={index} className="whitespace-pre-wrap">
                        {log.startsWith('[Ошибка]') ? (
                          <span className="text-red-400">{log}</span>
                        ) : log.includes('УСПЕХ') ? (
                          <span className="text-emerald-400 font-semibold">{log}</span>
                        ) : log.startsWith('[') ? (
                          <span className="text-slate-400">{log}</span>
                        ) : (
                          <span className="text-slate-500">{log}</span>
                        )}
                      </div>
                    ))}
                  </div>
                </div>
                {isSlicing && (
                  <div className="text-blue-400 animate-pulse text-[9px] font-bold uppercase mt-2">
                    ● Идет компиляция G-кода...
                  </div>
                )}
              </div>

              {/* Slicing metrics block */}
              <div className="grid grid-cols-2 sm:grid-cols-4 gap-3">
                <div className="bg-slate-900/30 border border-slate-800/80 p-4 rounded-2xl">
                  <div className="flex items-center gap-1.5 text-slate-500 text-[9px] uppercase tracking-wider font-bold mb-1">
                    <Clock className="w-3.5 h-3.5 text-blue-500" />
                    <span>Время печати</span>
                  </div>
                  <div className="text-sm font-bold text-slate-200 font-mono">
                    {sliceStats ? sliceStats.time : '--:--'}
                  </div>
                </div>

                <div className="bg-slate-900/30 border border-slate-800/80 p-4 rounded-2xl">
                  <div className="flex items-center gap-1.5 text-slate-500 text-[9px] uppercase tracking-wider font-bold mb-1">
                    <Layers className="w-3.5 h-3.5 text-blue-500" />
                    <span>Вес филамента</span>
                  </div>
                  <div className="text-sm font-bold text-slate-200 font-mono">
                    {sliceStats ? `${sliceStats.grams} г` : '-- г'}
                  </div>
                </div>

                <div className="bg-slate-900/30 border border-slate-800/80 p-4 rounded-2xl">
                  <div className="flex items-center gap-1.5 text-slate-500 text-[9px] uppercase tracking-wider font-bold mb-1">
                    <Cpu className="w-3.5 h-3.5 text-blue-500" />
                    <span>Инструкций G-code</span>
                  </div>
                  <div className="text-sm font-bold text-slate-200 font-mono">
                    {sliceStats ? sliceStats.gcodeCommands.toLocaleString('ru-RU') : '0'}
                  </div>
                </div>

                <div className="bg-slate-900/30 border border-slate-800/80 p-4 rounded-2xl bg-gradient-to-br from-blue-950/10 to-indigo-950/10">
                  <div className="flex items-center gap-1.5 text-slate-500 text-[9px] uppercase tracking-wider font-bold mb-1">
                    <DollarSign className="w-3.5 h-3.5 text-emerald-500" />
                    <span>Общая стоимость</span>
                  </div>
                  <div className="text-sm font-bold text-emerald-400 font-mono">
                    {sliceStats ? `$${sliceStats.cost.toFixed(2)}` : '$0.00'}
                  </div>
                </div>
              </div>

              {/* Action buttons if sliced */}
              {sliceStats && (
                <div className="p-4 bg-blue-950/20 border border-blue-900/30 rounded-2xl flex flex-col sm:flex-row items-center justify-between gap-4">
                  <div className="text-left">
                    <div className="text-[10px] font-bold text-blue-400 uppercase tracking-wider">Слайсинг готов!</div>
                    <p className="text-[9px] text-slate-400 mt-0.5">Перейдите в кабинет заказчика, чтобы отправить файл в очередь на 3D-принтер.</p>
                  </div>
                  <button
                    onClick={handleOrderRedirect}
                    className="py-2 px-4 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold flex items-center gap-1.5 shrink-0 transition-all shadow-md shadow-blue-500/10"
                  >
                    <span>Создать заказ на печать</span> <ArrowRight className="w-3.5 h-3.5" />
                  </button>
                </div>
              )}
            </div>
          </div>
        </div>
      </section>

      {/* 4. PREMIUM BENTO-GRID FEATURES SECTION */}
      <section id="features" className="px-6 lg:px-16 py-20 max-w-6xl mx-auto space-y-12">
        <div className="text-center space-y-2">
          <h2 className="text-xl lg:text-2xl font-display font-bold text-white tracking-wide">
            Передовые возможности облачного слайсера
          </h2>
          <p className="text-xs text-slate-500 max-w-lg mx-auto">
            Наша платформа объединяет искусственный интеллект, промышленный слайсер и IoT-мониторинг фермы принтеров.
          </p>
        </div>

        <div className="grid grid-cols-1 md:grid-cols-3 gap-6">
          {/* Card 1: AI Reconstruction */}
          <div className="bg-slate-900/30 border border-slate-800 rounded-3xl p-6 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <Sparkles className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="text-xs font-bold font-display text-slate-200 uppercase tracking-wider">
                ИИ-анализатор по фото
              </h3>
              <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                Достаточно загрузить фотографию физического объекта. Нейросеть Gemini проанализирует его форму, определит размеры и порекомендует лучшую базовую геометрию и плотность заполнения для идеального результата.
              </p>
            </div>
          </div>

          {/* Card 2: Interactive Slicer */}
          <div className="bg-slate-900/30 border border-slate-800 rounded-3xl p-6 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <Layers className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="text-xs font-bold font-display text-slate-200 uppercase tracking-wider">
                3D / 2D Инспектор Слоев
              </h3>
              <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                Исследуйте послойную траекторию сопла в интерактивном 3D-просмотрщике. Визуализируйте внешние стенки, внутреннее заполнение (Infill), кайму и генерируемые поддержки прямо в браузере перед отправкой файла.
              </p>
            </div>
          </div>

          {/* Card 3: Printer Queues */}
          <div className="bg-slate-900/30 border border-slate-800 rounded-3xl p-6 space-y-4">
            <div className="w-10 h-10 rounded-xl bg-blue-500/10 border border-blue-500/20 flex items-center justify-center">
              <Printer className="w-5 h-5 text-blue-400" />
            </div>
            <div>
              <h3 className="text-xs font-bold font-display text-slate-200 uppercase tracking-wider">
                IoT-Управление Фермой Принтеров
              </h3>
              <p className="text-[10px] text-slate-500 mt-1 leading-relaxed">
                Система автоматически анализирует загрузку подключенных 3D-принтеров Bambu Lab. Новый заказ автоматически ставится в очередь на наиболее свободный принтер с нужным типом установленного пластика.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 5. WORKFLOW GUIDE (КАК ЭТО РАБОТАЕТ) */}
      <section id="workflow" className="px-6 lg:px-16 py-16 bg-slate-900/10 border-t border-slate-900">
        <div className="max-w-6xl mx-auto space-y-12">
          <div className="text-center space-y-2">
            <h2 className="text-xl lg:text-2xl font-display font-bold text-white tracking-wide">
              Четыре простых шага к готовой детали
            </h2>
            <p className="text-xs text-slate-500 max-w-lg mx-auto">
              Весь цикл производства полностью автоматизирован — от проектирования до постобработки.
            </p>
          </div>

          <div className="grid grid-cols-1 md:grid-cols-4 gap-8">
            <div className="space-y-2 text-center md:text-left">
              <div className="text-sm font-bold font-mono text-blue-500">Шаг 01</div>
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Загрузка макета</h4>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                Загрузите STL файл или воспользуйтесь фото-анализом ИИ для подбора геометрии.
              </p>
            </div>

            <div className="space-y-2 text-center md:text-left">
              <div className="text-sm font-bold font-mono text-blue-500">Шаг 02</div>
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Настройка и слайсинг</h4>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                Выберите пластик (PLA/ABS), настройте высоту слоев и плотность заполнения.
              </p>
            </div>

            <div className="space-y-2 text-center md:text-left">
              <div className="text-sm font-bold font-mono text-blue-500">Шаг 03</div>
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Запуск производства</h4>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                Заказ ставится в очередь IoT-принтера, где автоматически начинается прогрев стола и экструзия.
              </p>
            </div>

            <div className="space-y-2 text-center md:text-left">
              <div className="text-sm font-bold font-mono text-blue-500">Шаг 04</div>
              <h4 className="text-xs font-bold text-slate-200 uppercase tracking-wider">Контроль и доставка</h4>
              <p className="text-[10px] text-slate-500 leading-relaxed">
                Оператор снимает деталь со стола, проводит шлифовку и упаковывает ее для отправки заказчику.
              </p>
            </div>
          </div>
        </div>
      </section>

      {/* 6. CALL TO ACTION & FOOTER */}
      <footer className="px-6 lg:px-16 py-12 bg-slate-950 border-t border-slate-900/80">
        <div className="max-w-6xl mx-auto flex flex-col md:flex-row items-center justify-between gap-6 border-b border-slate-900 pb-10">
          <div className="text-center md:text-left space-y-2">
            <h3 className="text-base font-bold font-display text-white">Готовы напечатать вашу первую деталь?</h3>
            <p className="text-xs text-slate-500">Зарегистрируйтесь как заказчик или начните слайсинг в интерактивном режиме.</p>
          </div>
          <div className="flex gap-3">
            <button
              onClick={() => onEnterClient()}
              className="py-2.5 px-5 bg-blue-600 hover:bg-blue-500 text-white rounded-xl text-xs font-semibold shadow-lg shadow-blue-500/10"
            >
              Начать работу
            </button>
            <button
              onClick={onEnterProvider}
              className="py-2.5 px-5 bg-slate-900 hover:bg-slate-800 text-slate-300 hover:text-white border border-slate-800 rounded-xl text-xs font-semibold"
            >
              Панель оператора
            </button>
          </div>
        </div>

        <div className="max-w-6xl mx-auto pt-8 flex flex-col sm:flex-row items-center justify-between text-[10px] text-slate-600 font-mono gap-4">
          <div>
            &copy; 2026 3D Cubik Print. Все права защищены.
          </div>
          <div className="flex gap-4">
            <span>React 18</span>
            <span>Vite</span>
            <span>OrcaSlicer backend</span>
            <span>Gemini AI</span>
          </div>
        </div>
      </footer>
    </div>
  );
};
