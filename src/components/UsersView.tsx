import React, { useState } from 'react';
import { User, UserPermission } from '../types';
import { Users, Plus, Trash2, Key, Shield, ShieldAlert } from 'lucide-react';

interface UsersViewProps {
  users: User[];
  onAddUser: (user: Partial<User>) => void;
  onUpdateUser: (id: string, user: Partial<User>) => void;
  onDeleteUser: (id: string) => void;
  currentPermissions: { forbidden: boolean; readOnly: boolean; fullAccess: boolean };
}

export const UsersView: React.FC<UsersViewProps> = ({
  users,
  onAddUser,
  onUpdateUser,
  onDeleteUser,
  currentPermissions
}) => {
  const [isModalOpen, setIsModalOpen] = useState(false);
  const [editingUser, setEditingUser] = useState<User | null>(null);

  // Form states
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [login, setLogin] = useState('');
  const [permissions, setPermissions] = useState<UserPermission[]>([
    { right: 'Активные заказы', forbidden: false, readOnly: true, fullAccess: false },
    { right: 'История заказов', forbidden: false, readOnly: true, fullAccess: false },
    { right: 'Принтеры', forbidden: true, readOnly: false, fullAccess: false },
    { right: 'Пластики', forbidden: true, readOnly: false, fullAccess: false },
    { right: 'Пользователи', forbidden: true, readOnly: false, fullAccess: false },
    { right: 'Настройки компании', forbidden: true, readOnly: false, fullAccess: false }
  ]);

  const openAddModal = () => {
    setEditingUser(null);
    setName('');
    setEmail('');
    setLogin('');
    setPermissions([
      { right: 'Активные заказы', forbidden: false, readOnly: true, fullAccess: false },
      { right: 'История заказов', forbidden: false, readOnly: true, fullAccess: false },
      { right: 'Принтеры', forbidden: true, readOnly: false, fullAccess: false },
      { right: 'Пластики', forbidden: true, readOnly: false, fullAccess: false },
      { right: 'Пользователи', forbidden: true, readOnly: false, fullAccess: false },
      { right: 'Настройки компании', forbidden: true, readOnly: false, fullAccess: false }
    ]);
    setIsModalOpen(true);
  };

  const openEditModal = (user: User) => {
    setEditingUser(user);
    setName(user.name);
    setEmail(user.email);
    setLogin(user.login);
    setPermissions(JSON.parse(JSON.stringify(user.permissions))); // Deep copy
    setIsModalOpen(true);
  };

  const handlePermissionChange = (rightName: string, option: 'forbidden' | 'readOnly' | 'fullAccess') => {
    setPermissions(prev =>
      prev.map(p => {
        if (p.right === rightName) {
          return {
            ...p,
            forbidden: option === 'forbidden',
            readOnly: option === 'readOnly',
            fullAccess: option === 'fullAccess'
          };
        }
        return p;
      })
    );
  };

  const handleSubmit = (e: React.FormEvent) => {
    e.preventDefault();
    const data = {
      name,
      email,
      login,
      permissions
    };

    if (editingUser) {
      onUpdateUser(editingUser.id, data);
    } else {
      onAddUser(data);
    }
    setIsModalOpen(false);
  };

  return (
    <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-6 flex flex-col h-full overflow-hidden">
      {/* Header */}
      <div className="flex items-center justify-between border-b border-slate-800/80 pb-5 mb-5 shrink-0">
        <div className="flex items-center gap-3">
          <Users className="w-5 h-5 text-blue-500" />
          <div>
            <h2 className="text-sm font-semibold font-display text-slate-300 uppercase tracking-wider">Пользователи</h2>
            <p className="text-[10px] text-slate-500">Управление учетными записями, операторами системы и правами доступа</p>
          </div>
        </div>

        {!currentPermissions.readOnly && !currentPermissions.forbidden && (
          <button
            onClick={openAddModal}
            className="py-2 px-3.5 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all shadow-lg shadow-blue-500/10"
          >
            <Plus className="w-4 h-4" /> Добавить пользователя
          </button>
        )}
      </div>

      {/* Users Table */}
      <div className="flex-1 overflow-auto">
        {users.length === 0 ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 p-8">
            <ShieldAlert className="w-8 h-8 text-slate-600 mb-2" />
            <div className="text-xs font-semibold">Список пользователей пуст</div>
          </div>
        ) : (
          <div className="w-full border-collapse">
            <table className="w-full text-left border-spacing-0">
              <thead>
                <tr className="border-b border-slate-800/60 text-[10px] font-bold text-slate-500 uppercase tracking-wider bg-slate-950/20">
                  <th className="py-3 px-4">Имя</th>
                  <th className="py-3 px-4">Логин / Почта</th>
                  <th className="py-3 px-4">Зарегистрирован</th>
                  <th className="py-3 px-4">Был в сети</th>
                  <th className="py-3 px-4">Уровень доступа</th>
                  <th className="py-3 px-4 text-right">Действия</th>
                </tr>
              </thead>
              <tbody>
                {users.map((user) => (
                  <tr
                    key={user.id}
                    className="border-b border-slate-800/30 hover:bg-slate-800/10 text-xs transition-colors"
                  >
                    <td className="py-3.5 px-4 font-semibold text-slate-200">
                      {user.name}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="text-slate-300 font-mono text-[11px]">{user.login}</div>
                      <div className="text-[10px] text-slate-500 mt-0.5">{user.email}</div>
                    </td>
                    <td className="py-3.5 px-4 text-slate-400">
                      {user.createdDate.split(',')[0]}
                    </td>
                    <td className="py-3.5 px-4 text-slate-400 font-mono text-[11px]">
                      {user.lastOnline}
                    </td>
                    <td className="py-3.5 px-4">
                      <div className="flex flex-wrap gap-1">
                        {user.permissions.filter(p => p.fullAccess).map(p => (
                          <span key={p.right} className="px-1.5 py-0.5 bg-blue-950/30 text-[9px] text-blue-400 border border-blue-900/30 rounded-md">
                            {p.right}
                          </span>
                        ))}
                        {user.permissions.filter(p => p.readOnly).map(p => (
                          <span key={p.right} className="px-1.5 py-0.5 bg-slate-800/50 text-[9px] text-slate-400 border border-slate-700 rounded-md">
                            {p.right} (Пр)
                          </span>
                        ))}
                      </div>
                    </td>
                    <td className="py-3.5 px-4 text-right">
                      {!currentPermissions.readOnly && !currentPermissions.forbidden && user.login !== 'admin' ? (
                        <div className="flex gap-2 justify-end">
                          <button
                            onClick={() => openEditModal(user)}
                            className="p-1 text-slate-400 hover:text-blue-400"
                            title="Права доступа"
                          >
                            <Key className="w-3.5 h-3.5" />
                          </button>
                          <button
                            onClick={() => onDeleteUser(user.id)}
                            className="p-1 text-slate-400 hover:text-red-400"
                            title="Удалить"
                          >
                            <Trash2 className="w-3.5 h-3.5" />
                          </button>
                        </div>
                      ) : (
                        <span className="text-[10px] text-slate-600 font-mono">--</span>
                      )}
                    </td>
                  </tr>
                ))}
              </tbody>
            </table>
          </div>
        )}
      </div>

      {/* CRUD / Permissions Editor Modal */}
      {isModalOpen && (
        <div className="fixed inset-0 bg-slate-950/80 backdrop-blur-sm flex items-center justify-center z-50 p-4">
          <form
            onSubmit={handleSubmit}
            className="bg-slate-900 border border-slate-800 rounded-3xl w-full max-w-2xl shadow-2xl overflow-hidden max-h-[90vh] flex flex-col"
          >
            <div className="px-6 py-4 border-b border-slate-800 flex items-center justify-between shrink-0">
              <h3 className="font-display font-semibold text-slate-200 text-sm">
                {editingUser ? 'Редактировать права пользователя' : 'Создать нового пользователя'}
              </h3>
              <button
                type="button"
                onClick={() => setIsModalOpen(false)}
                className="text-slate-400 hover:text-slate-200 text-xs"
              >
                Закрыть
              </button>
            </div>

            <div className="p-6 space-y-5 overflow-y-auto flex-1">
              {/* Profile Details */}
              <div className="grid grid-cols-3 gap-3">
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">ФИО пользователя</label>
                  <input
                    type="text"
                    required
                    value={name}
                    onChange={(e) => setName(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500"
                    placeholder="Петров Петр Петрович"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">Логин</label>
                  <input
                    type="text"
                    required
                    value={login}
                    onChange={(e) => setLogin(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500"
                    placeholder="petrov"
                  />
                </div>
                <div className="space-y-1">
                  <label className="text-[10px] text-slate-400 font-medium">Электронная почта</label>
                  <input
                    type="email"
                    required
                    value={email}
                    onChange={(e) => setEmail(e.target.value)}
                    className="w-full px-3 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500"
                    placeholder="petrov@cubik.ru"
                  />
                </div>
              </div>

              {/* Permissions Matrix Table */}
              <div className="space-y-2">
                <div className="flex items-center gap-1">
                  <Shield className="w-4 h-4 text-blue-400" />
                  <h4 className="text-[10px] font-bold text-slate-300 uppercase tracking-wider">Матрица прав доступа</h4>
                </div>
                <div className="border border-slate-800 bg-slate-950/40 rounded-2xl overflow-hidden">
                  <table className="w-full text-left border-spacing-0">
                    <thead>
                      <tr className="border-b border-slate-800 text-[10px] font-bold text-slate-500 bg-slate-950">
                        <th className="py-2.5 px-4">Раздел системы</th>
                        <th className="py-2.5 px-4 text-center">Запрещено</th>
                        <th className="py-2.5 px-4 text-center">Только просмотр</th>
                        <th className="py-2.5 px-4 text-center">Полный доступ</th>
                      </tr>
                    </thead>
                    <tbody>
                      {permissions.map((p) => (
                        <tr key={p.right} className="border-b border-slate-800/40 hover:bg-slate-900/20 text-xs">
                          <td className="py-2.5 px-4 font-medium text-slate-300">{p.right}</td>
                          <td className="py-2.5 px-4 text-center">
                            <input
                              type="radio"
                              name={`perm-${p.right}`}
                              checked={p.forbidden}
                              onChange={() => handlePermissionChange(p.right, 'forbidden')}
                              className="w-4 h-4 text-blue-600 bg-slate-950 border-slate-800 focus:ring-blue-500"
                            />
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <input
                              type="radio"
                              name={`perm-${p.right}`}
                              checked={p.readOnly}
                              onChange={() => handlePermissionChange(p.right, 'readOnly')}
                              className="w-4 h-4 text-blue-600 bg-slate-950 border-slate-800 focus:ring-blue-500"
                            />
                          </td>
                          <td className="py-2.5 px-4 text-center">
                            <input
                              type="radio"
                              name={`perm-${p.right}`}
                              checked={p.fullAccess}
                              onChange={() => handlePermissionChange(p.right, 'fullAccess')}
                              className="w-4 h-4 text-blue-600 bg-slate-950 border-slate-800 focus:ring-blue-500"
                            />
                          </td>
                        </tr>
                      ))}
                    </tbody>
                  </table>
                </div>
              </div>
            </div>

            <div className="px-6 py-4 border-t border-slate-800 bg-slate-900/40 flex justify-end gap-2 shrink-0">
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
                Сохранить права
              </button>
            </div>
          </form>
        </div>
      )}
    </div>
  );
};
