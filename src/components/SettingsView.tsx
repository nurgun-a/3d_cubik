import React, { useState } from 'react';
import { CompanySettings, ProfileSettings } from '../types';
import { User, Building, Save, ShieldAlert } from 'lucide-react';

interface SettingsViewProps {
  companySettings: CompanySettings;
  profileSettings: ProfileSettings;
  onUpdateCompanySettings: (settings: CompanySettings) => void;
  onUpdateProfileSettings: (settings: ProfileSettings) => void;
  currentPermissions: { forbidden: boolean; readOnly: boolean; fullAccess: boolean };
}

export const SettingsView: React.FC<SettingsViewProps> = ({
  companySettings,
  profileSettings,
  onUpdateCompanySettings,
  onUpdateProfileSettings,
  currentPermissions
}) => {
  // Profile settings state
  const [profileName, setProfileName] = useState(profileSettings.name || '');
  const [profileEmail, setProfileEmail] = useState(profileSettings.email || '');
  const [profileLogin, setProfileLogin] = useState(profileSettings.login || '');

  // Company settings state
  const [companyName, setCompanyName] = useState(companySettings.name || '');
  const [companyParam1, setCompanyParam1] = useState(companySettings.param1 || '');
  const [companyParam2, setCompanyParam2] = useState(companySettings.param2 || '');

  const handleProfileSave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateProfileSettings({
      name: profileName,
      email: profileEmail,
      login: profileLogin
    });
    alert('Профиль успешно сохранен!');
  };

  const handleCompanySave = (e: React.FormEvent) => {
    e.preventDefault();
    onUpdateCompanySettings({
      name: companyName,
      param1: companyParam1,
      param2: companyParam2
    });
    alert('Настройки компании успешно сохранены!');
  };

  return (
    <div className="grid grid-cols-1 md:grid-cols-2 gap-6 h-full overflow-y-auto">
      {/* LEFT: Profile Settings */}
      <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between">
        <form onSubmit={handleProfileSave} className="space-y-5">
          <div className="flex items-center gap-3 border-b border-slate-800/80 pb-4">
            <User className="w-5 h-5 text-blue-500" />
            <div>
              <h2 className="text-sm font-semibold font-display text-slate-300 uppercase tracking-wider">Мой профиль</h2>
              <p className="text-[10px] text-slate-500">Редактирование ваших личных учетных данных</p>
            </div>
          </div>

          <div className="space-y-4">
            <div className="space-y-1">
              <label className="text-[10px] text-slate-400 font-medium">Ваше ФИО</label>
              <input
                type="text"
                required
                value={profileName}
                onChange={(e) => setProfileName(e.target.value)}
                className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-slate-400 font-medium">Электронная почта</label>
              <input
                type="email"
                required
                value={profileEmail}
                onChange={(e) => setProfileEmail(e.target.value)}
                className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>

            <div className="space-y-1">
              <label className="text-[10px] text-slate-400 font-medium">Логин в системе</label>
              <input
                type="text"
                required
                value={profileLogin}
                onChange={(e) => setProfileLogin(e.target.value)}
                className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500"
              />
            </div>
          </div>

          <div className="pt-3 border-t border-slate-800/50 flex justify-end">
            <button
              type="submit"
              className="py-2 px-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all shadow-lg shadow-blue-500/10"
            >
              <Save className="w-3.5 h-3.5" /> Сохранить профиль
            </button>
          </div>
        </form>
      </div>

      {/* RIGHT: Company Settings */}
      <div className="bg-slate-900/40 border border-slate-800 rounded-3xl p-6 flex flex-col justify-between">
        {currentPermissions.forbidden ? (
          <div className="h-full flex flex-col items-center justify-center text-center text-slate-500 p-8">
            <ShieldAlert className="w-8 h-8 text-slate-600 mb-2" />
            <div className="text-xs font-semibold">Доступ ограничен</div>
            <div className="text-[10px] text-slate-600 mt-1">У вас недостаточно прав для управления настройками компании</div>
          </div>
        ) : (
          <form onSubmit={handleCompanySave} className="space-y-5">
            <div className="flex items-center gap-3 border-b border-slate-800/80 pb-4">
              <Building className="w-5 h-5 text-blue-500" />
              <div>
                <h2 className="text-sm font-semibold font-display text-slate-300 uppercase tracking-wider">Настройки компании</h2>
                <p className="text-[10px] text-slate-500">Управление реквизитами вашей компании для расчетов</p>
              </div>
            </div>

            <div className="space-y-4">
              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-medium">Название организации</label>
                <input
                  type="text"
                  required
                  disabled={currentPermissions.readOnly}
                  value={companyName}
                  onChange={(e) => setCompanyName(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500 disabled:opacity-50"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-medium">Фактический адрес</label>
                <input
                  type="text"
                  required
                  disabled={currentPermissions.readOnly}
                  value={companyParam1}
                  onChange={(e) => setCompanyParam1(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500 disabled:opacity-50"
                />
              </div>

              <div className="space-y-1">
                <label className="text-[10px] text-slate-400 font-medium">Режим налогообложения / Налог</label>
                <input
                  type="text"
                  required
                  disabled={currentPermissions.readOnly}
                  value={companyParam2}
                  onChange={(e) => setCompanyParam2(e.target.value)}
                  className="w-full px-4 py-2 bg-slate-950 border border-slate-800 rounded-xl text-slate-200 text-xs focus:outline-none focus:border-blue-500 disabled:opacity-50"
                />
              </div>
            </div>

            <div className="pt-3 border-t border-slate-800/50 flex justify-end">
              {!currentPermissions.readOnly && (
                <button
                  type="submit"
                  className="py-2 px-4 bg-blue-600 hover:bg-blue-500 text-white text-xs font-semibold rounded-xl flex items-center gap-1.5 transition-all shadow-lg shadow-blue-500/10"
                >
                  <Save className="w-3.5 h-3.5" /> Сохранить настройки
                </button>
              )}
            </div>
          </form>
        )}
      </div>
    </div>
  );
};
