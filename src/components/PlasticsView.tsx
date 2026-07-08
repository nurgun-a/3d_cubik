import React, { useState } from 'react';
import { Plastic } from '../types';
import { Layers, Plus, Edit2, Trash2, ShieldAlert, Thermometer } from 'lucide-react';

interface PlasticsViewProps {
  plastics: Plastic[];
  onAddPlastic: (plastic: Partial<Plastic>) => void;
  onUpdatePlastic: (id: string, plastic: Partial<Plastic>) => void;
  onDeletePlastic: (id: string) => void;
  currentPermissions: { forbidden: boolean; readOnly: boolean; fullAccess: boolean };
}

export const PlasticsView: React.FC<PlasticsViewProps> = ({
  plastics,
  onAddPlastic,
  onUpdatePlastic,
  onDeletePlastic,
  currentPermissions
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPlastic, setEditingPlastic] = useState<Plastic | null>(null);

  // Form states
  const [type, setType] = useState('PLA');
  const [color, setColor] = useState('Белый');
  const [remaining, setRemaining] = useState('100');
  const [param1, setParam1] = useState('eSUN');
  const [param2, setParam2] = useState('1.75 мм');
  const [param3, setParam3] = useState('210 °C');
  const [costPerGram, setCostPerGram] = useState('0.05');

  const openAddModal = () => {
    setEditingPlastic(null);
    setType('PLA');
    setColor('Белый');
    setRemaining('100');
    setParam1('eSUN');
    setParam2('1.75 мм');
    setParam3('210 °C');
    setCostPerGram('0.05');
    setIsModalOpen(true);
  };

  const openEditModal = (plastic: Plastic) => {
    setEditingPlastic(plastic);
    setType(plastic.type);
    setColor(plastic.color);
    setRemaining(String(plastic.remaining));
    setParam1(plastic.param1);
    setParam2(plastic.param2);
    setParam3(plastic.param3);
    setCostPerGram(String(plastic.costPerGram));
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      type,
      color,
      remaining: Number(remaining),
      param1,
      param2,
      param3,
      costPerGram: Number(costPerGram)
    };

    if (editingPlastic) {
      onUpdatePlastic(editingPlastic.id, data);
    } else {
      onAddPlastic(data);
    }
    setIsModalOpen(false);
  };

  // Helper to map color text to tailwind background classes
  const getColorTagClass = (colorText: string) => {
    const col = colorText.toLowerCase();
    if (col.includes('синий') || col.includes('blue')) return 'bg-blue-600';
    if (col.includes('красный') || col.includes('red')) return 'bg-red-600';
    if (col.includes('зеленый') || col.includes('green')) return 'bg-emerald-600';
    if (col.includes('черный') || col.includes('black')) return 'bg-slate-950 border border-slate-800';
    if (col.includes('белый') || col.includes('white')) return 'bg-white border border-slate-300';
    if (col.includes('желтый') || col.includes('yellow')) return 'bg-yellow-400';
    return 'bg-gradient-to-r from-indigo-500 via-purple-500 to-pink-500';
  };

  return (
    <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-6 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-5 mb-5 shrink-0">
        <div className="flex items-center gap-3">
          <Layers className="w-5 h-5 text-blue-500" />
          <div>
            <h2 className="text-sm font-semibold font-display text-slate-300 uppercase tracking-wider">Пластики</h2>
            <p className="text-[10px] text-slate-500">Мониторинг расхода материалов, остатков филамента и цен</p>
          </div>
        </div>

        {!currentPermissions.readOnly && !currentPermissions.forbidden && (
          <button
            onClick={openAddModal}
            className="py-2 px-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all shadow-lg shadow-blue-500/10"
          >
            <Plus className="w-4 h-4" /> Добавить пластик
          </button>
        )}
      </div>

      {/* Grid List */}
      <div className="flex-1 overflow-auto">
        {plastics.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 p-8">
            <ShieldAlert className="w-8 h-8 text-slate-600 mb-2" />
            <div className="text-xs font-semibold">Список пластиков пуст</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {plastics.map((plastic) => (
              <div
                key={plastic.id}
                className="bg-slate-950/40 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 flex flex-col justify-between transition-all"
              >
                <div className="space-y-3">
                  <div className="flex items-center justify-between">
                    <div className="flex items-center gap-2">
                      {/* Color indicator bubble */}
                      <span className={`w-3.5 h-3.5 rounded-full ${getColorTagClass(plastic.color)}`} />
                      <div>
                        <h4 className="text-xs font-bold text-slate-200">
                          {plastic.type} - {plastic.color}
                        </h4>
                        <span className="text-[9px] text-slate-500 font-mono">Спецификация: {plastic.param2}</span>
                      </div>
                    </div>
                    <span className="text-xs font-mono font-bold text-emerald-400">
                      ${plastic.costPerGram}/г
                    </span>
                  </div>

                  {/* Specs */}
                  <div className="bg-slate-950/40 p-3 rounded-xl space-y-1.5 text-[10px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Доступный остаток:</span>
                      <span className="font-semibold text-slate-200">{plastic.remaining.toFixed(2)} м</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Производитель:</span>
                      <span className="font-medium text-slate-300">{plastic.param1}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Реком. температура сопла:</span>
                      <span className="font-medium text-slate-300 flex items-center gap-0.5">
                        <Thermometer className="w-3 h-3 text-red-500" /> {plastic.param3}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Дата добавления:</span>
                      <span className="font-medium text-slate-400">{plastic.createdDate.split(',')[0]}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                {!currentPermissions.readOnly && !currentPermissions.forbidden && (
                  <div className="flex gap-2 mt-4 pt-3 border-t border-slate-800/60 justify-end">
                    <button
                      onClick={() => openEditModal(plastic)}
                      className="p-1.5 text-slate-400 hover:text-blue-400 hover:bg-slate-800/40 rounded-lg transition-colors"
                      title="Редактировать"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeletePlastic(plastic.id)}
                      className="p-1.5 text-slate-400 hover:text-red-400 hover:bg-slate-800/40 rounded-lg transition-colors"
                      title="Удалить"
                    >
                      <Trash2 className="w-3.5 h-3.5" />
                    </button>
                  </div>
                )}
              </div>
            ))}
          </div>
        )}
      </div>

      {/* CRUD Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-md shadow-2xl overflow-hidden"
          >
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between">
              <h3 className="font-display font-semibold text-slate-200 text-sm">
                {editingPlastic ? 'Редактировать пластик' : 'Добавить пластик'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 text-xs"
              >
                Закрыть
              </button>
            </div>

            <div className="p-6 space-y-4">
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">Тип пластика</label>
                  <select
                    value={type}
                    onChange={(e) => setType(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none"
                  >
                    <option value="PLA">PLA</option>
                    <option value="ABS">ABS</option>
                    <option value="PETG">PETG</option>
                    <option value="ASA">ASA</option>
                    <option value="TPU">TPU</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">Цвет пластика</label>
                  <input
                    type="text"
                    required
                    value={color}
                    onChange={(e) => setColor(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none"
                    placeholder="Например, Синий"
                  />
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">Остаток на катушке (м)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.01"
                    value={remaining}
                    onChange={(e) => setRemaining(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">Цена за грамм ($)</label>
                  <input
                    type="number"
                    required
                    min="0"
                    step="0.001"
                    value={costPerGram}
                    onChange={(e) => setCostPerGram(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none"
                  />
                </div>
              </div>

              <div className="grid grid-cols-3 gap-2">
                <div className="space-y-1 col-span-1">
                  <label className="text-[10px] text-slate-400 font-medium">Диаметр</label>
                  <select
                    value={param2}
                    onChange={(e) => setParam2(e.target.value)}
                    className="w-full px-2 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-[11px] focus:outline-none"
                  >
                    <option value="1.75 мм">1.75 мм</option>
                    <option value="2.85 мм">2.85 мм</option>
                  </select>
                </div>
                <div className="space-y-1 col-span-1">
                  <label className="text-[10px] text-slate-400 font-medium">Производитель</label>
                  <input
                    type="text"
                    required
                    value={param1}
                    onChange={(e) => setParam1(e.target.value)}
                    className="w-full px-2 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-[11px] focus:outline-none"
                    placeholder="eSUN"
                  />
                </div>
                <div className="space-y-1 col-span-1">
                  <label className="text-[10px] text-slate-400 font-medium">Темп. печати</label>
                  <input
                    type="text"
                    required
                    value={param3}
                    onChange={(e) => setParam3(e.target.value)}
                    className="w-full px-2 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-[11px] focus:outline-none"
                    placeholder="210 °C"
                  />
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/40 flex justify-end gap-2">
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="px-4 py-2 bg-slate-800 hover:bg-slate-700 text-slate-300 text-xs font-semibold rounded-xl"
              >
                Отмена
              </button>
              <button
                type="submit"
                className="px-4 py-2 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl shadow-lg shadow-blue-500/15"
              >
                Сохранить
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
