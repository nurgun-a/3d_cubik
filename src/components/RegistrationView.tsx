import React, { useState } from 'react';

interface RegistrationViewProps {
  onRegisterSuccess: (user: { name: string; role: 'provider' | 'customer'; companyName: string }) => void;
  onBackToLogin: () => void;
}

export const RegistrationView: React.FC<RegistrationViewProps> = ({ onRegisterSuccess, onBackToLogin }) => {
  const [role, setRole] = useState<'provider' | 'customer'>('provider');
  const [companyName, setCompanyName] = useState('3D Cubik Print');
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [login, setLogin] = useState('');
  const [password, setPassword] = useState('');

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    if (!name || !email || !login || !password) {
      alert('Пожалуйста, заполните все поля');
      return;
    }
    onRegisterSuccess({
      name,
      role,
      companyName: role === 'provider' ? companyName : ''
    });
  };

  return (
    <div id="register-container" className="min-h-screen w-screen bg-slate-900 bg-[radial-gradient(ellipse_at_top,_var(--tw-gradient-stops))] from-blue-900/40 via-slate-950 to-slate-950 flex items-center justify-center p-4">
      {/* Background texture matching the design files */}
      <div className="absolute inset-0 bg-[url('data:image/svg+xml;base64,PHN2ZyB4bWxucz0iaHR0cDovL3d3dy53My5vcmcvMjAwMC9zdmciIHdpZHRoPSI0MCIgaGVpZ2h0PSI0MCIgdmlld0JveD0iMCAwIDQwIDQwIj4KPGc fillLXJ1bGU9ImV2ZW5vZGQiPgo8cGF0aCBkPSJNMCAwaDIwdjIwaC0yMFoiIGZpbGw9InJlZCIgZmlsbC1vcGFjaXR5PSIwLjA1Ii8+CjwvZz4KPC9zdmc+')] opacity-20 pointer-events-none"></div>

      <div className="relative w-full max-w-lg bg-slate-900/85 backdrop-blur-md border border-slate-800 rounded-3xl shadow-2xl p-8 z-10 transition-all duration-300">
        <h2 className="text-xl font-display font-semibold text-slate-100 mb-6 text-center">
          Зарегистрироваться как
        </h2>

        {/* Roles Toggle Selector */}
        <div className="grid grid-cols-2 gap-2 p-1 bg-slate-950/60 rounded-xl mb-6">
          <button
            type="button"
            onClick={() => setRole('provider')}
            className={`py-3 px-4 rounded-lg text-sm font-medium transition-all duration-200 ${
              role === 'provider'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <div className="font-semibold">Исполнитель</div>
            <div className="text-[10px] opacity-80 mt-0.5">Печатать 3D-модели</div>
          </button>
          <button
            type="button"
            onClick={() => setRole('customer')}
            className={`py-3 px-4 rounded-lg text-sm font-medium transition-all duration-200 ${
              role === 'customer'
                ? 'bg-blue-600 text-white shadow-md shadow-blue-500/20'
                : 'text-slate-400 hover:text-slate-200 hover:bg-slate-800/40'
            }`}
          >
            <div className="font-semibold">Заказчик</div>
            <div className="text-[10px] opacity-80 mt-0.5">Заказывать печать 3D-моделей</div>
          </button>
        </div>

        <form onSubmit={handleSubmit} className="space-y-4">
          {role === 'provider' && (
            <div className="space-y-1">
              <label className="text-xs text-slate-400 font-medium">Имя компании</label>
              <input
                type="text"
                value={companyName}
                onChange={(e) => setCompanyName(e.target.value)}
                className="w-full px-4 py-2.5 bg-slate-950/40 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-blue-500 text-sm"
                placeholder="Например, 3D Cubik Print"
              />
              <span className="text-[10px] text-slate-500 leading-tight block">
                Вы можете выполнять заказы как от своего лица, так и от лица компании
              </span>
            </div>
          )}

          <div className="space-y-1">
            <label className="text-xs text-slate-400 font-medium">Ваше имя</label>
            <input
              type="text"
              required
              value={name}
              onChange={(e) => setName(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950/40 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-blue-500 text-sm"
              placeholder="Иванов Иван Иванович"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-slate-400 font-medium">Почта</label>
            <input
              type="email"
              required
              value={email}
              onChange={(e) => setEmail(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950/40 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-blue-500 text-sm"
              placeholder="ivanov@example.com"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-slate-400 font-medium">Логин</label>
            <input
              type="text"
              required
              value={login}
              onChange={(e) => setLogin(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950/40 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-blue-500 text-sm"
              placeholder="ivanov"
            />
          </div>

          <div className="space-y-1">
            <label className="text-xs text-slate-400 font-medium">Пароль</label>
            <input
              type="password"
              required
              value={password}
              onChange={(e) => setPassword(e.target.value)}
              className="w-full px-4 py-2.5 bg-slate-950/40 border border-slate-800 rounded-xl text-slate-200 focus:outline-none focus:border-blue-500 text-sm"
              placeholder="••••••••"
            />
            {role === 'provider' && (
              <span className="text-[10px] text-slate-500 leading-tight block mt-1">
                В вашей компании вы будете администратором
              </span>
            )}
          </div>

          <div className="grid grid-cols-2 gap-4 pt-4">
            <button
              type="button"
              onClick={onBackToLogin}
              className="py-3 px-4 bg-slate-800/60 hover:bg-slate-800 text-slate-300 font-semibold rounded-xl text-sm transition-all duration-200 border border-slate-700/50"
            >
              Назад
            </button>
            <button
              type="submit"
              className="py-3 px-4 bg-blue-600 hover:bg-blue-500 text-white font-semibold rounded-xl text-sm transition-all duration-200 shadow-lg shadow-blue-500/20"
            >
              Дальше
            </button>
          </div>
        </form>
      </div>
    </div>
  );
};
