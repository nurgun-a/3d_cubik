import { useState, useEffect, useCallback } from 'react';
import { 
  Layers, Settings, Users, Folder, Printer as PrinterIcon, Layers3, Activity, ChevronDown, 
  PlusCircle, RefreshCw, FileText, ShieldAlert
} from 'lucide-react';
import { Order, Printer, Plastic, User as UserType, CompanySettings, ProfileSettings, OrderStatus } from './types';
import { ActiveOrdersView } from './components/ActiveOrdersView';
import { PrintersView } from './components/PrintersView';
import { PlasticsView } from './components/PlasticsView';
import { UsersView } from './components/UsersView';
import { SettingsView } from './components/SettingsView';
import { RegistrationView } from './components/RegistrationView';
import { AddOrderModal } from './components/AddOrderModal';
import { GcodePreviewModal } from './components/GcodePreviewModal';
import { LandingView } from './components/LandingView';
import { CustomerPortal } from './components/CustomerPortal';

type AppTab = 'active-orders' | 'order-history' | 'printers' | 'plastics' | 'users' | 'settings' | 'registration';

export default function App() {
  const [mode, setMode] = useState<'landing' | 'client' | 'provider'>('landing');
  const [activeTab, setActiveTab] = useState<AppTab>('active-orders');
  const [db, setDb] = useState<{
    orders: Order[];
    printers: Printer[];
    plastics: Plastic[];
    users: UserType[];
    companySettings: CompanySettings;
    profileSettings: ProfileSettings;
  } | null>(null);

  // Active authenticated user state for permission simulation
  const [currentUserId, setCurrentUserId] = useState<string>('user-1'); // Default to Admin
  const [isUserDropdownOpen, setIsUserDropdownOpen] = useState(false);

  // Modals state
  const [isAddModalOpen, setIsAddModalOpen] = useState(false);
  const [activeGcodeOrder, setActiveGcodeOrder] = useState<Order | null>(null);

  // Fetch full DB state from Express API
  const fetchDB = useCallback(async () => {
    try {
      const res = await fetch('/api/db');
      if (res.ok) {
        const data = await res.json();
        setDb(data);
      }
    } catch (err) {
      console.error('Error fetching database:', err);
    }
  }, []);

  useEffect(() => {
    fetchDB();
  }, [fetchDB]);

  // Sync profile settings with db when currentUser changes
  const activeUser = db?.users.find(u => u.id === currentUserId) || db?.users[0];

  // Map user permissions for current section
  const getTabPermissions = (tab: AppTab) => {
    if (!activeUser) return { forbidden: false, readOnly: false, fullAccess: true };
    
    let rightName = '';
    if (tab === 'active-orders') rightName = 'Активные заказы';
    else if (tab === 'order-history') rightName = 'История заказов';
    else if (tab === 'printers') rightName = 'Принтеры';
    else if (tab === 'plastics') rightName = 'Пластики';
    else if (tab === 'users') rightName = 'Пользователи';
    else if (tab === 'settings') rightName = 'Настройки компании';

    const p = activeUser.permissions.find(perm => perm.right === rightName);
    if (!p) return { forbidden: false, readOnly: false, fullAccess: true }; // Admin default
    return {
      forbidden: p.forbidden,
      readOnly: p.readOnly,
      fullAccess: p.fullAccess
    };
  };

  // API wrappers
  const handleUpdateOrderStatus = async (orderId: string, status: OrderStatus, eventName?: string) => {
    try {
      const res = await fetch(`/api/orders/${orderId}/status`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({ status, eventName })
      });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddOrder = async (orderData: any) => {
    try {
      const res = await fetch('/api/orders', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(orderData)
      });
      if (res.ok) {
        fetchDB();
        setIsAddModalOpen(false);
      }
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddPrinter = async (printerData: any) => {
    try {
      const res = await fetch('/api/printers', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(printerData)
      });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdatePrinter = async (id: string, printerData: any) => {
    try {
      const res = await fetch(`/api/printers/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(printerData)
      });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePrinter = async (id: string) => {
    if (!confirm('Вы действительно хотите удалить этот принтер?')) return;
    try {
      const res = await fetch(`/api/printers/${id}`, { method: 'DELETE' });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddPlastic = async (plasticData: any) => {
    try {
      const res = await fetch('/api/plastics', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(plasticData)
      });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdatePlastic = async (id: string, plasticData: any) => {
    try {
      const res = await fetch(`/api/plastics/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(plasticData)
      });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeletePlastic = async (id: string) => {
    if (!confirm('Вы действительно хотите удалить этот пластик?')) return;
    try {
      const res = await fetch(`/api/plastics/${id}`, { method: 'DELETE' });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleAddUser = async (userData: any) => {
    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateUser = async (id: string, userData: any) => {
    try {
      const res = await fetch(`/api/users/${id}`, {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(userData)
      });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleDeleteUser = async (id: string) => {
    if (!confirm('Вы действительно хотите удалить этого пользователя?')) return;
    try {
      const res = await fetch(`/api/users/${id}`, { method: 'DELETE' });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateCompanySettings = async (settingsData: any) => {
    try {
      const res = await fetch('/api/settings/company', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settingsData)
      });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleUpdateProfileSettings = async (settingsData: any) => {
    try {
      const res = await fetch('/api/settings/profile', {
        method: 'PUT',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify(settingsData)
      });
      if (res.ok) fetchDB();
    } catch (err) {
      console.error(err);
    }
  };

  const handleRegisterSuccess = async (regData: any) => {
    // Generate new user with provider or customer permissions
    const permissions = regData.role === 'provider' 
      ? [
          { "right": "Активные заказы", "forbidden": false, "readOnly": false, "fullAccess": true },
          { "right": "История заказов", "forbidden": false, "readOnly": false, "fullAccess": true },
          { "right": "Принтеры", "forbidden": false, "readOnly": false, "fullAccess": true },
          { "right": "Пластики", "forbidden": false, "readOnly": false, "fullAccess": true },
          { "right": "Пользователи", "forbidden": true, "readOnly": false, "fullAccess": false },
          { "right": "Настройки компании", "forbidden": false, "readOnly": false, "fullAccess": true }
        ]
      : [
          { "right": "Активные заказы", "forbidden": false, "readOnly": true, "fullAccess": false },
          { "right": "История заказов", "forbidden": false, "readOnly": true, "fullAccess": false },
          { "right": "Принтеры", "forbidden": true, "readOnly": false, "fullAccess": false },
          { "right": "Пластики", "forbidden": true, "readOnly": false, "fullAccess": false },
          { "right": "Пользователи", "forbidden": true, "readOnly": false, "fullAccess": false },
          { "right": "Настройки компании", "forbidden": true, "readOnly": false, "fullAccess": false }
        ];

    try {
      const res = await fetch('/api/users', {
        method: 'POST',
        headers: { 'Content-Type': 'application/json' },
        body: JSON.stringify({
          name: regData.name,
          email: `${regData.name.toLowerCase().replace(/\s+/g, '')}@gmail.com`,
          login: regData.name.toLowerCase().replace(/\s+/g, ''),
          permissions
        })
      });
      if (res.ok) {
        const newUser = await res.json();
        await fetchDB();
        setCurrentUserId(newUser.id);
        setActiveTab('active-orders');
        setMode(regData.role === 'provider' ? 'provider' : 'client');
      }
    } catch (err) {
      console.error(err);
    }
  };

  if (!db || !activeUser) {
    return (
      <div className="w-screen h-screen bg-slate-950 flex flex-col items-center justify-center space-y-4">
        <RefreshCw className="w-8 h-8 text-blue-500 animate-spin" />
        <span className="text-xs text-slate-400 font-mono animate-pulse">Загрузка системы 3D Cubik Print...</span>
      </div>
    );
  }

  // 1. LANDING PAGE ROUTE
  if (mode === 'landing') {
    return (
      <LandingView
        plastics={db.plastics}
        onEnterClient={() => {
          const clientUser = db.users.find(u => u.login === 'ivanov') || db.users[0];
          setCurrentUserId(clientUser.id);
          setMode('client');
        }}
        onEnterProvider={() => {
          const providerUser = db.users.find(u => u.login === 'admin') || db.users[0];
          setCurrentUserId(providerUser.id);
          setMode('provider');
        }}
      />
    );
  }

  // 2. CLIENT PORTAL ROUTE
  if (mode === 'client') {
    return (
      <CustomerPortal
        activeUser={activeUser}
        plastics={db.plastics}
        printers={db.printers}
        orders={db.orders}
        onAddOrder={async (orderData) => {
          await handleAddOrder(orderData);
        }}
        onLogout={() => {
          setMode('landing');
        }}
        onGoToOperator={() => {
          const providerUser = db.users.find(u => u.login === 'admin') || db.users[0];
          setCurrentUserId(providerUser.id);
          setMode('provider');
        }}
      />
    );
  }

  // Handle registration screen override
  if (activeTab === 'registration') {
    return (
      <RegistrationView
        onRegisterSuccess={handleRegisterSuccess}
        onBackToLogin={() => setActiveTab('active-orders')}
      />
    );
  }

  const currentPerms = getTabPermissions(activeTab);

  return (
    <div id="full-app-root" className="w-screen h-screen flex bg-slate-950 text-slate-100 font-sans antialiased overflow-hidden">
      {/* 1. SIDEBAR NAVIGATION */}
      <aside className="w-64 border-r border-slate-800 bg-slate-900/60 backdrop-blur flex flex-col justify-between shrink-0 h-full z-20">
        <div>
          {/* Logo & App title */}
          <div className="h-16 border-b border-slate-800/80 px-6 flex items-center gap-3">
            <div className="w-8 h-8 rounded-xl bg-gradient-to-tr from-blue-600 to-indigo-600 flex items-center justify-center shadow-lg shadow-blue-500/20">
              <Layers3 className="w-4.5 h-4.5 text-white" />
            </div>
            <div>
              <h1 className="font-display font-bold text-sm tracking-wider bg-gradient-to-r from-white to-slate-400 bg-clip-text text-transparent uppercase">
                3D Cubik Slicer
              </h1>
              <div className="text-[9px] text-slate-500 font-mono flex items-center gap-1 mt-0.5 uppercase">
                <Activity className="w-2.5 h-2.5 text-blue-500" /> Slicing Terminal
              </div>
            </div>
          </div>

          {/* Navigation links */}
          <nav className="p-4 space-y-1.5">
            <button
              onClick={() => setActiveTab('active-orders')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'active-orders'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/10'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Folder className="w-4 h-4" />
              <span>Активные заказы</span>
            </button>

            <button
              onClick={() => setActiveTab('order-history')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'order-history'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/10'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <FileText className="w-4 h-4" />
              <span>История заказов</span>
            </button>

            <button
              onClick={() => setActiveTab('printers')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'printers'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/10'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <PrinterIcon className="w-4 h-4" />
              <span>Принтеры</span>
            </button>

            <button
              onClick={() => setActiveTab('plastics')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'plastics'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/10'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Layers className="w-4 h-4" />
              <span>Пластики</span>
            </button>

            <button
              onClick={() => setActiveTab('users')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'users'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/10'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Users className="w-4 h-4" />
              <span>Пользователи</span>
            </button>

            <button
              onClick={() => setActiveTab('settings')}
              className={`w-full flex items-center gap-3 px-4 py-2.5 rounded-xl text-xs font-semibold tracking-wide transition-all ${
                activeTab === 'settings'
                  ? 'bg-blue-600 text-white shadow-md shadow-blue-500/10'
                  : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
              }`}
            >
              <Settings className="w-4 h-4" />
              <span>Настройки</span>
            </button>
          </nav>
        </div>

        {/* Bottom Profile / User switcher block */}
        <div className="p-4 border-t border-slate-800/80 bg-slate-950/20 relative">
          <div 
            onClick={() => setIsUserDropdownOpen(!isUserDropdownOpen)}
            className="flex items-center justify-between p-2 hover:bg-slate-800/40 rounded-xl cursor-pointer transition-colors"
          >
            <div className="flex items-center gap-2.5 min-w-0">
              <div className="w-8 h-8 rounded-lg bg-blue-600/10 border border-blue-500/20 flex items-center justify-center text-blue-400 font-semibold text-xs uppercase">
                {activeUser.name[0]}
              </div>
              <div className="min-w-0">
                <div className="text-[11px] font-bold text-slate-200 truncate">{activeUser.name}</div>
                <div className="text-[9px] text-slate-500 font-mono truncate">{activeUser.login}</div>
              </div>
            </div>
            <ChevronDown className="w-3.5 h-3.5 text-slate-500 shrink-0" />
          </div>

          {/* Switch User dropdown popup */}
          {isUserDropdownOpen && (
            <div className="absolute bottom-16 left-4 right-4 bg-slate-900 border border-slate-800 rounded-2xl shadow-2xl p-2.5 z-30 space-y-1">
              <div className="text-[8px] font-bold text-slate-500 uppercase px-2.5 mb-1 tracking-wider">Сменить профиль</div>
              {db.users.map(u => (
                <button
                  key={u.id}
                  onClick={() => {
                    setCurrentUserId(u.id);
                    setIsUserDropdownOpen(false);
                    fetchDB();
                  }}
                  className={`w-full text-left px-2.5 py-1.5 rounded-lg text-[10px] font-semibold flex items-center justify-between ${
                    u.id === currentUserId ? 'bg-blue-600/10 text-blue-400' : 'text-slate-400 hover:bg-slate-800/50 hover:text-slate-200'
                  }`}
                >
                  <span>{u.name}</span>
                  <span className="text-[8px] opacity-60 font-mono">({u.login})</span>
                </button>
              ))}
              <div className="border-t border-slate-800 my-1 pt-1 space-y-0.5">
                <button
                  onClick={() => {
                    setMode('landing');
                    setIsUserDropdownOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 hover:bg-slate-800/50 rounded-lg text-[10px] font-semibold text-blue-400 flex items-center gap-1"
                >
                  Вернуться на лендинг
                </button>
                <button
                  onClick={() => {
                    setMode('client');
                    const clientUser = db.users.find(u => u.login === 'ivanov') || db.users[0];
                    setCurrentUserId(clientUser.id);
                    setIsUserDropdownOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 hover:bg-slate-800/50 rounded-lg text-[10px] font-semibold text-indigo-400 flex items-center gap-1"
                >
                  Личный кабинет заказчика
                </button>
                <button
                  onClick={() => {
                    setActiveTab('registration');
                    setIsUserDropdownOpen(false);
                  }}
                  className="w-full text-left px-2.5 py-1.5 hover:bg-slate-800/50 rounded-lg text-[10px] font-semibold text-slate-400 hover:text-slate-200 flex items-center gap-1"
                >
                  <PlusCircle className="w-3.5 h-3.5" /> Зарегистрироваться
                </button>
              </div>
            </div>
          )}
        </div>
      </aside>

      {/* 2. MAIN CORE STAGE VIEW */}
      <main className="flex-1 flex flex-col overflow-hidden">
        {/* Header toolbar */}
        <header className="h-16 border-b border-slate-800 px-8 flex items-center justify-between shrink-0 bg-slate-900/10 z-10">
          <div className="flex items-center gap-2">
            <span className="text-xs font-semibold text-slate-400">Панель управления</span>
            <span className="text-slate-600">/</span>
            <span className="text-xs font-bold text-slate-200">
              {activeTab === 'active-orders' && 'Активные заказы'}
              {activeTab === 'order-history' && 'История заказов'}
              {activeTab === 'printers' && 'Принтеры'}
              {activeTab === 'plastics' && 'Пластики'}
              {activeTab === 'users' && 'Пользователи'}
              {activeTab === 'settings' && 'Настройки'}
            </span>
          </div>

          {/* Quick Stats banner */}
          <div className="flex gap-6 text-[10px] font-mono text-slate-400">
            <div>Организация: <span className="text-slate-200 font-bold">{db.companySettings?.name || '3D Cubik Print'}</span></div>
            <div>Статус: <span className="text-emerald-400 font-semibold flex items-center gap-1 inline-flex">● Слайсер активен</span></div>
          </div>
        </header>

        {/* Tab switcher content renderer */}
        <div className="flex-1 p-8 overflow-hidden">
          {currentPerms.forbidden ? (
            <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 bg-slate-900/20 border border-slate-800 rounded-3xl p-8">
              <ShieldAlert className="w-12 h-12 text-slate-700 mb-3" />
              <h3 className="text-sm font-semibold text-slate-300">Доступ ограничен</h3>
              <p className="text-[10px] text-slate-600 max-w-sm mt-1 leading-normal">
                У вашей роли ({activeUser.login}) нет прав на просмотр этого раздела. Обратитесь к администратору для изменения привилегий.
              </p>
            </div>
          ) : (
            <>
              {activeTab === 'active-orders' && (
                <ActiveOrdersView
                  orders={db.orders.filter(o => o.status !== 'Модель отправлена заказчику' && o.status !== 'Отменен')}
                  onUpdateStatus={handleUpdateOrderStatus}
                  onViewGcode={setActiveGcodeOrder}
                  onOpenAddModal={() => setIsAddModalOpen(true)}
                  currentPermissions={currentPerms}
                />
              )}

              {activeTab === 'order-history' && (
                <ActiveOrdersView
                  orders={db.orders.filter(o => o.status === 'Модель отправлена заказчику' || o.status === 'Отменен')}
                  onUpdateStatus={handleUpdateOrderStatus}
                  onViewGcode={setActiveGcodeOrder}
                  onOpenAddModal={() => setIsAddModalOpen(true)}
                  currentPermissions={currentPerms}
                />
              )}

              {activeTab === 'printers' && (
                <PrintersView
                  printers={db.printers}
                  plastics={db.plastics}
                  onAddPrinter={handleAddPrinter}
                  onUpdatePrinter={handleUpdatePrinter}
                  onDeletePrinter={handleDeletePrinter}
                  currentPermissions={currentPerms}
                />
              )}

              {activeTab === 'plastics' && (
                <PlasticsView
                  plastics={db.plastics}
                  onAddPlastic={handleAddPlastic}
                  onUpdatePlastic={handleUpdatePlastic}
                  onDeletePlastic={handleDeletePlastic}
                  currentPermissions={currentPerms}
                />
              )}

              {activeTab === 'users' && (
                <UsersView
                  users={db.users}
                  onAddUser={handleAddUser}
                  onUpdateUser={handleUpdateUser}
                  onDeleteUser={handleDeleteUser}
                  currentPermissions={currentPerms}
                />
              )}

              {activeTab === 'settings' && (
                <SettingsView
                  companySettings={db.companySettings}
                  profileSettings={db.profileSettings}
                  onUpdateCompanySettings={handleUpdateCompanySettings}
                  onUpdateProfileSettings={handleUpdateProfileSettings}
                  currentPermissions={currentPerms}
                />
              )}
            </>
          )}
        </div>
      </main>

      {/* 3. FLOATING MODALS & OVERLAYS */}
      {isAddModalOpen && (
        <AddOrderModal
          printers={db.printers}
          plastics={db.plastics}
          onClose={() => setIsAddModalOpen(false)}
          onAddOrder={handleAddOrder}
        />
      )}

      {activeGcodeOrder && (
        <GcodePreviewModal
          order={activeGcodeOrder}
          onClose={() => setActiveGcodeOrder(null)}
        />
      )}
    </div>
  );
}
