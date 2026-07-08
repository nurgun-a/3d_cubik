import React, { useState } from 'react';
import { Order, OrderStatus } from '../types';
import { 
  Search, User, Clock, Layers, 
  CheckCircle, FileText, Download, Eye, Send, ShieldAlert, Ban, RotateCcw
} from 'lucide-react';

interface ActiveOrdersViewProps {
  orders: Order[];
  onUpdateStatus: (orderId: string, status: OrderStatus, eventName?: string) => void;
  onViewGcode: (order: Order) => void;
  onOpenAddModal: () => void;
  currentPermissions: { forbidden: boolean; readOnly: boolean; fullAccess: boolean };
}

export const ActiveOrdersView: React.FC<ActiveOrdersViewProps> = ({
  orders,
  onUpdateStatus,
  onViewGcode,
  onOpenAddModal,
  currentPermissions
}) => {
  const [searchQuery, setSearchQuery] = useState('');
  const [statusFilter, setStatusFilter] = useState<string>('all');
  const [selectedOrderId, setSelectedOrderId] = useState<string | null>(orders[0]?.id || null);

  const activeOrder = orders.find(o => o.id === selectedOrderId) || orders[0];

  const getStatusBadgeClass = (status: OrderStatus) => {
    switch (status) {
      case 'Новый':
        return 'bg-blue-950/40 text-blue-400 border-blue-900/30';
      case 'Печатается':
        return 'bg-amber-950/40 text-amber-400 border-amber-900/30 animate-pulse';
      case 'Напечатан, ждет обработки':
        return 'bg-violet-950/40 text-violet-400 border-violet-900/30';
      case 'Модель снята со стола':
        return 'bg-cyan-950/40 text-cyan-400 border-cyan-900/30';
      case 'Модель обработана':
        return 'bg-emerald-950/40 text-emerald-400 border-emerald-900/30';
      case 'Модель отправлена заказчику':
        return 'bg-slate-900/80 text-slate-400 border-slate-800';
      case 'Приостановлен':
        return 'bg-rose-950/40 text-rose-400 border-rose-900/30';
      case 'Отменен':
        return 'bg-red-950/40 text-red-400 border-red-900/30';
      default:
        return 'bg-slate-950/40 text-slate-400 border-slate-800';
    }
  };

  const filteredOrders = orders.filter(o => {
    const matchesSearch = o.modelName.toLowerCase().includes(searchQuery.toLowerCase()) || 
                          o.customer.toLowerCase().includes(searchQuery.toLowerCase()) ||
                          String(o.number).includes(searchQuery);
    
    const matchesStatus = statusFilter === 'all' || o.status === statusFilter;
    
    return matchesSearch && matchesStatus;
  });

  const handleDownloadGcode = (order: Order) => {
    // Basic text download mockup
    const header = [
      `; Generated G-code for ${order.modelName}`,
      `; Filament: ${order.filamentGrams}g, Print time: ${order.printTime}`,
      `; Sliced in OrcaSlicer backend for 3D Cubik Slicer`,
      `M104 S${order.settings.extruderTemp}`,
      `M140 S${order.settings.bedTemp}`,
      `G28 ; Home`,
      `; Print start`
    ].join('\n');
    const blob = new Blob([header], { type: 'text/plain' });
    const url = URL.createObjectURL(blob);
    const a = document.createElement('a');
    a.href = url;
    a.download = `${order.modelName.replace('.stl', '')}.gcode`;
    document.body.appendChild(a);
    a.click();
    document.body.removeChild(a);
    URL.revokeObjectURL(url);
  };

  return (
    <div className="grid grid-cols-1 lg:grid-cols-12 gap-6 h-full overflow-hidden">
      {/* LEFT: Orders List Table/Panel (7 cols) */}
      <div className="lg:col-span-8 flex flex-col bg-slate-900/40 border border-slate-800 rounded-3xl overflow-hidden h-full">
        {/* Filters and Header */}
        <div className="p-5 border-b border-slate-800/80 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-3">
            <h2 className="text-sm font-semibold font-display text-slate-300 uppercase tracking-wider">
              Активные заказы
            </h2>
            <span className="text-[10px] bg-slate-950/80 text-slate-400 border border-slate-800 px-2 py-0.5 rounded-full font-mono">
              {filteredOrders.length}
            </span>
          </div>

          <div className="flex items-center gap-2 flex-1 max-w-md justify-end">
            {/* Search */}
            <div className="relative flex-1">
              <Search className="absolute left-3 top-2.5 w-4 h-4 text-slate-500" />
              <input
                type="text"
                placeholder="Поиск по модели, заказчику..."
                value={searchQuery}
                onChange={e => setSearchQuery(e.target.value)}
                className="w-full text-xs pl-9 pr-4 py-2 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-blue-500"
              />
            </div>
            {/* Status Filter */}
            <select
              value={statusFilter}
              onChange={e => setStatusFilter(e.target.value)}
              className="text-xs px-3 py-2 bg-slate-950/60 border border-slate-800 rounded-xl text-slate-400 focus:outline-none"
            >
              <option value="all">Все статусы</option>
              <option value="Новый">Новый</option>
              <option value="Печатается">Печатается</option>
              <option value="Напечатан, ждет обработки">Ждет обработки</option>
              <option value="Модель снята со стола">Снят со стола</option>
              <option value="Модель обработана">Обработан</option>
              <option value="Модель отправлена заказчику">Отправлен</option>
              <option value="Приостановлен">Приостановлен</option>
              <option value="Отменен">Отменен</option>
            </select>

            {/* Add order button */}
            {!currentPermissions.readOnly && !currentPermissions.forbidden && (
              <button
                onClick={onOpenAddModal}
                className="px-3.5 py-2 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs flex items-center gap-1 shadow-lg shadow-blue-500/15"
              >
                Добавить
              </button>
            )}
          </div>
        </div>

        {/* Table list */}
        <div className="flex-1 overflow-auto">
          {filteredOrders.length === 0 ? (
            <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-500">
              <ShieldAlert className="w-8 h-8 text-slate-600 mb-2" />
              <div className="text-xs font-semibold">Заказы не найдены</div>
              <div className="text-[10px] text-slate-600 mt-1">Попробуйте изменить параметры поиска или добавить новый заказ</div>
            </div>
          ) : (
            <div className="w-full border-collapse">
              <table className="w-full text-left border-spacing-0">
                <thead>
                  <tr className="border-b border-slate-800/60 text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-slate-950/20">
                    <th className="py-3 px-4">Номер</th>
                    <th className="py-3 px-4">Статус</th>
                    <th className="py-3 px-4">Заказчик / Модель</th>
                    <th className="py-3 px-4">Оборудование</th>
                    <th className="py-3 px-4">Время</th>
                    <th className="py-3 px-4 text-right">Стоимость</th>
                  </tr>
                </thead>
                <tbody>
                  {filteredOrders.map((order) => (
                    <tr
                      key={order.id}
                      onClick={() => setSelectedOrderId(order.id)}
                      className={`border-b border-slate-800/30 hover:bg-slate-800/20 cursor-pointer text-xs transition-colors ${
                        selectedOrderId === order.id ? 'bg-slate-800/30' : ''
                      }`}
                    >
                      <td className="py-3.5 px-4 font-semibold text-slate-400">
                        №{order.number}
                      </td>
                      <td className="py-3.5 px-4">
                        <span className={`px-2.5 py-1 text-[10px] rounded-lg border font-medium ${getStatusBadgeClass(order.status)}`}>
                          {order.status}
                        </span>
                      </td>
                      <td className="py-3.5 px-4 min-w-[150px]">
                        <div className="font-semibold text-slate-200 truncate max-w-[200px]">
                          {order.modelName}
                        </div>
                        <div className="text-[10px] text-slate-500 flex items-center gap-1 mt-0.5">
                          <User className="w-2.5 h-2.5" /> {order.customer}
                        </div>
                      </td>
                      <td className="py-3.5 px-4">
                        <div className="text-slate-300 font-medium">{order.printerName || '--'}</div>
                        <div className="text-[10px] text-slate-500 mt-0.5 flex items-center gap-1">
                          <Clock className="w-2.5 h-2.5" /> {order.createdDate.split(',')[0]}
                        </div>
                      </td>
                      <td className="py-3.5 px-4 font-mono text-slate-400">
                        {order.printTime}
                      </td>
                      <td className="py-3.5 px-4 text-right font-bold text-emerald-400">
                        ${order.cost.toFixed(2)}
                      </td>
                    </tr>
                  ))}
                </tbody>
              </table>
            </div>
          )}
        </div>
      </div>

      {/* RIGHT: Selected Order Detailed view (4 cols) */}
      <div className="lg:col-span-4 flex flex-col bg-slate-900/40 border border-slate-800 rounded-3xl overflow-hidden h-full">
        {activeOrder ? (
          <div className="flex flex-col h-full overflow-hidden">
            {/* Header panel */}
            <div className="p-5 border-b border-slate-800/80 space-y-3 shrink-0">
              <div className="flex items-center justify-between">
                <div>
                  <h3 className="font-display font-bold text-slate-100 text-sm">Заказ №{activeOrder.number}</h3>
                  <span className="text-[10px] text-slate-500 font-mono">{activeOrder.createdDate}</span>
                </div>
                <span className={`px-2 py-0.5 text-[10px] rounded-lg border font-semibold ${getStatusBadgeClass(activeOrder.status)}`}>
                  {activeOrder.status}
                </span>
              </div>

              {/* View/Download Gcode buttons */}
              <div className="flex gap-2">
                <button
                  onClick={() => onViewGcode(activeOrder)}
                  className="flex-1 py-2 px-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1 transition-all"
                >
                  <Eye className="w-3.5 h-3.5" /> Посмотреть модель
                </button>
                <button
                  onClick={() => handleDownloadGcode(activeOrder)}
                  className="py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 rounded-xl text-xs flex items-center justify-center"
                  title="Скачать G-Code"
                >
                  <Download className="w-4 h-4" />
                </button>
              </div>
            </div>

            {/* Scrollable specs & operations */}
            <div className="flex-1 overflow-auto p-5 space-y-5">
              {/* Stats parameters */}
              <div className="grid grid-cols-2 gap-3 bg-slate-950/40 p-4 rounded-2xl">
                <div className="space-y-0.5">
                  <div className="text-[10px] text-slate-500 font-medium">Время печати</div>
                  <div className="text-xs font-semibold text-slate-200 flex items-center gap-1">
                    <Clock className="w-3 h-3 text-slate-500" /> {activeOrder.printTime}
                  </div>
                </div>
                <div className="space-y-0.5">
                  <div className="text-[10px] text-slate-500 font-medium">Пластик</div>
                  <div className="text-xs font-semibold text-slate-200">
                    {activeOrder.filamentGrams}г ({activeOrder.filamentMeters}м)
                  </div>
                </div>
                <div className="space-y-0.5 pt-2 border-t border-slate-800/40">
                  <div className="text-[10px] text-slate-500 font-medium">Ответственный</div>
                  <div className="text-xs font-semibold text-slate-300">
                    {activeOrder.responsible}
                  </div>
                </div>
                <div className="space-y-0.5 pt-2 border-t border-slate-800/40">
                  <div className="text-[10px] text-slate-500 font-medium">Стоимость</div>
                  <div className="text-xs font-bold text-emerald-400">
                    ${activeOrder.cost.toFixed(2)}
                  </div>
                </div>
              </div>

              {/* Slicer Settings Overview */}
              <div className="space-y-2">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Параметры слайсинга</h4>
                <div className="grid grid-cols-2 gap-2 text-[11px] font-mono bg-slate-950/20 p-3 rounded-xl border border-slate-800/50">
                  <div>Высота слоя: <span className="text-slate-300">{activeOrder.settings.layerHeight}мм</span></div>
                  <div>Сетка: <span className="text-slate-300">{activeOrder.settings.infillPattern}</span></div>
                  <div>Заполнение: <span className="text-slate-300">{activeOrder.settings.infillDensity}%</span></div>
                  <div>Поддержки: <span className="text-slate-300">{activeOrder.settings.supportsEnabled ? 'Да' : 'Нет'}</span></div>
                  <div>Кайма: <span className="text-slate-300">{activeOrder.settings.adhesionType}</span></div>
                  <div>Скорость: <span className="text-slate-300">{activeOrder.settings.printSpeed}мм/с</span></div>
                </div>
              </div>

              {/* Workflow Status buttons - only available if not read-only */}
              {!currentPermissions.readOnly && !currentPermissions.forbidden && (
                <div className="space-y-2 border-t border-slate-800/50 pt-4">
                  <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">Управление заказом</h4>
                  
                  <div className="flex flex-col gap-2">
                    {activeOrder.status === 'Новый' && (
                      <button
                        onClick={() => onUpdateStatus(activeOrder.id, 'Печатается', 'Отправлено на печать')}
                        className="w-full py-2 px-3 bg-emerald-600 hover:bg-emerald-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" /> Отправить на печать
                      </button>
                    )}

                    {activeOrder.status === 'Печатается' && (
                      <>
                        <button
                          onClick={() => onUpdateStatus(activeOrder.id, 'Напечатан, ждет обработки', 'Печать окончена')}
                          className="w-full py-2 px-3 bg-violet-600 hover:bg-violet-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5"
                        >
                          <CheckCircle className="w-3.5 h-3.5" /> Печать завершена
                        </button>
                        <button
                          onClick={() => onUpdateStatus(activeOrder.id, 'Отменен', 'Печать прервана')}
                          className="w-full py-2 px-3 bg-rose-950 hover:bg-rose-900 text-rose-300 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 border border-rose-900/30"
                        >
                          <Ban className="w-3.5 h-3.5" /> Прервать печать
                        </button>
                      </>
                    )}

                    {activeOrder.status === 'Напечатан, ждет обработки' && (
                      <button
                        onClick={() => onUpdateStatus(activeOrder.id, 'Модель снята со стола', 'Модель снята со стола')}
                        className="w-full py-2 px-3 bg-cyan-600 hover:bg-cyan-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5"
                      >
                        <Layers className="w-3.5 h-3.5" /> Снять модель со стола
                      </button>
                    )}

                    {activeOrder.status === 'Модель снята со стола' && (
                      <button
                        onClick={() => onUpdateStatus(activeOrder.id, 'Модель обработана', 'Постобработка завершена')}
                        className="w-full py-2 px-3 bg-teal-600 hover:bg-teal-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5"
                      >
                        <FileText className="w-3.5 h-3.5" /> Модель обработана
                      </button>
                    )}

                    {activeOrder.status === 'Модель обработана' && (
                      <button
                        onClick={() => onUpdateStatus(activeOrder.id, 'Модель отправлена заказчику', 'Отправлено заказчику')}
                        className="w-full py-2 px-3 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5"
                      >
                        <Send className="w-3.5 h-3.5" /> Отправить заказчику
                      </button>
                    )}

                    {(activeOrder.status === 'Модель отправлена заказчику' || activeOrder.status === 'Отменен') && (
                      <button
                        onClick={() => onUpdateStatus(activeOrder.id, 'Печатается', 'Печать запущена повторно')}
                        className="w-full py-2 px-3 bg-slate-800 hover:bg-slate-700 text-slate-300 font-semibold rounded-xl text-xs flex items-center justify-center gap-1.5 border border-slate-700"
                      >
                        <RotateCcw className="w-3.5 h-3.5" /> Напечатать повторно
                      </button>
                    )}
                  </div>
                </div>
              )}

              {/* Order Event History logs */}
              <div className="space-y-2 border-t border-slate-800/50 pt-4">
                <h4 className="text-[10px] font-bold text-slate-500 uppercase tracking-wider">История заказа</h4>
                <div className="space-y-2">
                  {activeOrder.history.map((log) => (
                    <div key={log.id} className="text-[11px] leading-normal flex flex-col p-2 bg-slate-950/20 border border-slate-800/50 rounded-xl">
                      <div className="flex justify-between font-mono text-slate-500 text-[10px]">
                        <span>{log.when}</span>
                        <span>{log.doneBy}</span>
                      </div>
                      <span className="text-slate-300 font-medium mt-0.5">{log.event}</span>
                    </div>
                  ))}
                </div>
              </div>
            </div>
          </div>
        ) : (
          <div className="h-full flex flex-col items-center justify-center p-8 text-center text-slate-500">
            <User className="w-8 h-8 text-slate-600 mb-2" />
            <div className="text-xs font-semibold">Выберите заказ</div>
          </div>
        )}
      </div>
    </div>
  );
};
