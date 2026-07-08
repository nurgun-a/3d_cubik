import React, { useState } from 'react';
import { Printer, Plastic } from '../types';
import { Printer as PrinterIcon, Plus, Edit2, Trash2, ShieldAlert, Layers } from 'lucide-react';

interface PrintersViewProps {
  printers: Printer[];
  plastics: Plastic[];
  onAddPrinter: (printer: Partial<Printer>) => void;
  onUpdatePrinter: (id: string, printer: Partial<Printer>) => void;
  onDeletePrinter: (id: string) => void;
  currentPermissions: { forbidden: boolean; readOnly: boolean; fullAccess: boolean };
}

export const PrintersView: React.FC<PrintersViewProps> = ({
  printers,
  plastics,
  onAddPrinter,
  onUpdatePrinter,
  onDeletePrinter,
  currentPermissions
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingPrinter, setEditingPrinter] = useState<Printer | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [currentPlasticId, setCurrentPlasticId] = useState('');
  const [param1, setParam1] = useState('PEI текстурный');
  const [param2, setParam2] = useState('0.4 мм');
  const [param3, setParam3] = useState('Автокалибровка');
  const [param4, setParam4] = useState('Камера включена');

  const openAddModal = () => {
    setEditingPrinter(null);
    setName('');
    setCurrentPlasticId(plastics[0]?.id || '');
    setParam1('PEI текстурный');
    setParam2('0.4 мм');
    setParam3('Автокалибровка');
    setParam4('Камера включена');
    setIsModalOpen(true);
  };

  const openEditModal = (printer: Printer) => {
    setEditingPrinter(printer);
    setName(printer.name);
    setCurrentPlasticId(printer.currentPlasticId || '');
    setParam1(printer.param1);
    setParam2(printer.param2);
    setParam3(printer.param3);
    setParam4(printer.param4);
    setIsModalOpen(true);
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      name,
      currentPlasticId,
      param1,
      param2,
      param3,
      param4
    };

    if (editingPrinter) {
      onUpdatePrinter(editingPrinter.id, data);
    } else {
      onAddPrinter(data);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-6 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-5 mb-5 shrink-0">
        <div className="flex items-center gap-3">
          <PrinterIcon className="w-5 h-5 text-blue-500" />
          <div>
            <h2 className="text-sm font-semibold font-display text-slate-300 uppercase tracking-wider">Принтеры</h2>
            <p className="text-[10px] text-slate-500">Управление 3D-принтерами и мониторинг их статусов</p>
          </div>
        </div>

        {!currentPermissions.readOnly && !currentPermissions.forbidden && (
          <button
            onClick={openAddModal}
            className="py-2 px-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all shadow-lg shadow-blue-500/10"
          >
            <Plus className="w-4 h-4" /> Добавить принтер
          </button>
        )}
      </div>

      {/* Grid List */}
      <div className="flex-1 overflow-auto">
        {printers.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 p-8">
            <ShieldAlert className="w-8 h-8 text-slate-600 mb-2" />
            <div className="text-xs font-semibold">Список принтеров пуст</div>
          </div>
        ) : (
          <div className="grid grid-cols-1 md:grid-cols-2 lg:grid-cols-3 gap-5">
            {printers.map((printer) => (
              <div
                key={printer.id}
                className="bg-slate-950/40 border border-slate-800 hover:border-slate-700/80 rounded-2xl p-5 flex flex-col justify-between transition-all"
              >
                {/* Details */}
                <div className="space-y-3">
                  <div className="flex items-start justify-between">
                    <div className="flex items-center gap-2">
                      <div className="w-8 h-8 rounded-lg bg-slate-900 border border-slate-800 flex items-center justify-center text-slate-400">
                        <PrinterIcon className="w-4 h-4" />
                      </div>
                      <div>
                        <h4 className="text-xs font-bold text-slate-200">{printer.name}</h4>
                        <span className="text-[9px] text-slate-500 font-mono">Добавлен: {printer.createdDate.split(',')[0]}</span>
                      </div>
                    </div>

                    <span
                      className={`px-2 py-0.5 text-[9px] rounded-md font-semibold border ${
                        printer.status === 'Свободен'
                          ? 'bg-emerald-950/30 text-emerald-400 border-emerald-900/20'
                          : 'bg-amber-950/30 text-amber-400 border-amber-900/20'
                      }`}
                    >
                      {printer.status}
                    </span>
                  </div>

                  {/* Stats & plastic */}
                  <div className="bg-slate-950/40 p-3 rounded-xl space-y-1.5 text-[10px]">
                    <div className="flex justify-between">
                      <span className="text-slate-500">Установленный пластик:</span>
                      <span className="font-semibold text-slate-300 flex items-center gap-1">
                        <Layers className="w-2.5 h-2.5 text-blue-500" /> {printer.currentPlasticName || 'Нет'}
                      </span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Покрытие стола:</span>
                      <span className="font-medium text-slate-300">{printer.param1}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Сопло (nozzle):</span>
                      <span className="font-medium text-slate-300">{printer.param2}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Режим калибровки:</span>
                      <span className="font-medium text-slate-300">{printer.param3}</span>
                    </div>
                    <div className="flex justify-between">
                      <span className="text-slate-500">Мониторинг:</span>
                      <span className="font-medium text-slate-300">{printer.param4}</span>
                    </div>
                  </div>
                </div>

                {/* Actions */}
                {!currentPermissions.readOnly && !currentPermissions.forbidden && (
                  <div className="flex gap-2 mt-4 pt-3 border-t border-slate-800/60 justify-end">
                    <button
                      onClick={() => openEditModal(printer)}
                      className="p-1.5 text-slate-400 hover:text-blue-400 hover:bg-slate-800/40 rounded-lg transition-colors"
                      title="Редактировать"
                    >
                      <Edit2 className="w-3.5 h-3.5" />
                    </button>
                    <button
                      onClick={() => onDeletePrinter(printer.id)}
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
                {editingPrinter ? 'Редактировать принтер' : 'Добавить новый принтер'}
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
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-medium">Название принтера</label>
                <input
                  type="text"
                  required
                  value={name}
                  onChange={(e) => setName(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500"
                  placeholder="Например, Bambu Lab X1C"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-medium">Установленный пластик</label>
                <select
                  value={currentPlasticId}
                  onChange={(e) => setCurrentPlasticId(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500"
                >
                  <option value="">Нет пластика</option>
                  {plastics.map((p) => (
                    <option key={p.id} value={p.id}>
                      {p.type} - {p.color} ({p.remaining} м осталось)
                    </option>
                  ))}
                </select>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">Покрытие стола</label>
                  <select
                    value={param1}
                    onChange={(e) => setParam1(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none"
                  >
                    <option value="PEI текстурный">PEI текстурный</option>
                    <option value="PEI гладкий">PEI гладкий</option>
                    <option value="Стекло">Стекло</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">Диаметр сопла</label>
                  <select
                    value={param2}
                    onChange={(e) => setParam2(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none"
                  >
                    <option value="0.4 мм">0.4 мм</option>
                    <option value="0.2 мм">0.2 мм</option>
                    <option value="0.6 мм">0.6 мм</option>
                    <option value="0.8 мм">0.8 мм</option>
                  </select>
                </div>
              </div>

              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">Режим калибровки</label>
                  <select
                    value={param3}
                    onChange={(e) => setParam3(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none"
                  >
                    <option value="Автокалибровка">Автокалибровка</option>
                    <option value="Ручная калибровка">Ручная калибровка</option>
                  </select>
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">Веб-камера</label>
                  <select
                    value={param4}
                    onChange={(e) => setParam4(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none"
                  >
                    <option value="Камера включена">Камера включена</option>
                    <option value="Камера выключена">Камера выключена</option>
                  </select>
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
