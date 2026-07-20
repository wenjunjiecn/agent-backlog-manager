// Epic S5: SettingsCenter - 设置中心
import React, { useState } from 'react';
import { toast } from 'react-hot-toast';
import { useTranslation } from 'react-i18next';
import { Settings, User, Globe, Moon, Sun, Monitor, Bell, Key, Shield, ToggleLeft, ToggleRight, Save, Copy } from 'lucide-react';
import { Card, Button } from './ui';

type SettingsTab = 'preferences' | 'notifications' | 'token' | 'featureFlags' | 'envVars';

interface NavItem { key: SettingsTab; label: string; icon: typeof User; adminOnly?: boolean; }

const NAV_ITEMS: NavItem[] = [
  { key: 'preferences', label: 'settings.preferences', icon: User },
  { key: 'notifications', label: 'settings.notifications', icon: Bell },
  { key: 'token', label: 'settings.apiToken', icon: Key },
  { key: 'featureFlags', label: 'settings.featureFlags', icon: ToggleRight, adminOnly: true },
  { key: 'envVars', label: 'settings.envVars', icon: Shield, adminOnly: true },
];

export const SettingsCenter: React.FC<{ currentRole: 'human' | 'agent'; currentUser?: string }> = ({ currentRole }) => {
  const { t, i18n } = useTranslation();
  const [activeTab, setActiveTab] = useState<SettingsTab>('preferences');
  const [lang, setLang] = useState(i18n.language === 'en' ? 'en' : 'zh');
  const [theme, setTheme] = useState<'light' | 'dark' | 'system'>(localStorage.getItem('abm_theme') as any || 'light');
  const [defaultView, setDefaultView] = useState(localStorage.getItem('abm_default_view') || 'dashboard');

  const items = NAV_ITEMS.filter(item => !item.adminOnly || currentRole === 'human');

  const handleSave = () => {
    localStorage.setItem('abm_lang', lang);
    localStorage.setItem('abm_theme', theme);
    localStorage.setItem('abm_default_view', defaultView);
    i18n.changeLanguage(lang);
    // P0: 深色模式实时生效 — 立即应用主题
    const applyTheme = (th: string) => {
      if (th === 'dark') {
        document.documentElement.classList.add('dark');
      } else if (th === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.classList.toggle('dark', prefersDark);
      } else {
        document.documentElement.classList.remove('dark');
      }
    };
    applyTheme(theme);
    toast.success(t('common.save'));
  };

  return (
    <div className="flex gap-6">
      {/* 左侧二级导航 */}
      <div className="w-48 shrink-0">
        <div className="flex items-center gap-2 mb-4 px-3">
          <Settings size={18} className="text-primary" />
          <h2 className="text-base font-semibold text-slate-900">{t('app.nav.settings')}</h2>
        </div>
        <nav className="space-y-1">
          {items.map(item => {
            const Icon = item.icon;
            const isActive = activeTab === item.key;
            return (
              <button
                key={item.key}
                onClick={() => setActiveTab(item.key)}
                className={`w-full flex items-center gap-2.5 px-3 py-2 rounded-md text-sm font-medium transition-all ${
                  isActive ? 'bg-primary/10 text-primary' : 'text-slate-600 hover:bg-slate-100'
                }`}
              >
                <Icon size={15} />
                <span>{t(item.label)}</span>
              </button>
            );
          })}
        </nav>
      </div>

      {/* 右侧内容区 */}
      <div className="flex-1 min-w-0">
        {activeTab === 'preferences' && (
          <Card className="p-6 space-y-5">
            <h3 className="text-sm font-semibold text-slate-900">{t('settings.preferences')}</h3>
            {/* 语言 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Globe size={16} className="text-slate-400" />
                <span className="text-sm text-slate-700">{t('settings.language')}</span>
              </div>
              <div className="flex gap-2">
                {(['zh', 'en'] as const).map(l => (
                  <button key={l} onClick={() => setLang(l)} className={`px-3 py-1.5 rounded-md text-xs font-medium border ${lang === l ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-300'}`}>
                    {l === 'zh' ? '中文' : 'English'}
                  </button>
                ))}
              </div>
            </div>
            {/* 主题 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                {theme === 'dark' ? <Moon size={16} className="text-slate-400" /> : <Sun size={16} className="text-slate-400" />}
                <span className="text-sm text-slate-700">{t('settings.theme')}</span>
              </div>
              <div className="flex gap-2">
                {(['light', 'dark', 'system'] as const).map(th => (
                  <button key={th} onClick={() => setTheme(th)} className={`px-3 py-1.5 rounded-md text-xs font-medium border ${theme === th ? 'bg-primary text-white border-primary' : 'bg-white text-slate-600 border-slate-300'}`}>
                    {t(`settings.theme_${th}`)}
                  </button>
                ))}
              </div>
            </div>
            {/* 默认视图 */}
            <div className="flex items-center justify-between">
              <div className="flex items-center gap-2">
                <Monitor size={16} className="text-slate-400" />
                <span className="text-sm text-slate-700">{t('settings.defaultView')}</span>
              </div>
              <select value={defaultView} onChange={e => setDefaultView(e.target.value)} className="text-xs px-3 py-1.5 rounded-md border border-slate-300 bg-white text-slate-700">
                <option value="dashboard">{t('app.nav.dashboard')}</option>
                <option value="board">{t('app.nav.board')}</option>
                <option value="approvals">{t('app.nav.approvals')}</option>
                <option value="execution">{t('app.nav.execution')}</option>
              </select>
            </div>
            <div className="flex justify-end pt-2">
              <Button icon={<Save size={14} />} onClick={handleSave}>{t('common.save')}</Button>
            </div>
          </Card>
        )}

        {activeTab === 'notifications' && (
          <Card className="p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">{t('settings.notifications')}</h3>
            <div className="space-y-3">
              {['pendingReview', 'executionFailed', 'slaOverdue', 'webhookFailed'].map(type => (
                <div key={type} className="flex items-center justify-between p-3 rounded-lg bg-slate-50">
                  <span className="text-sm text-slate-700">{t(`settings.notif_${type}`)}</span>
                  <NotificationToggle />
                </div>
              ))}
            </div>
          </Card>
        )}

        {activeTab === 'token' && (
          <Card className="p-6">
            <div className="flex items-center justify-between mb-4">
              <h3 className="text-sm font-semibold text-slate-900">{t('settings.apiToken')}</h3>
              <Button size="sm" icon={<Key size={14} />}>{t('settings.generateToken')}</Button>
            </div>
            <div className="space-y-2">
              <div className="flex items-center justify-between p-3 rounded-lg border border-slate-200">
                <div>
                  <div className="text-sm font-medium text-slate-900 font-mono">abm_••••••••••••4f2a</div>
                  <div className="text-xs text-slate-500 mt-0.5">{t('settings.tokenHint')}</div>
                </div>
                <div className="flex items-center gap-2">
                  <span className="px-2 py-0.5 rounded text-xs font-medium bg-emerald-50 text-emerald-700">{t('settings.tokenActive')}</span>
                  <Button size="xs" variant="ghost" icon={<Copy size={12} />}>{t('common.copy')}</Button>
                </div>
              </div>
            </div>
          </Card>
        )}

        {activeTab === 'featureFlags' && (
          <Card className="p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">{t('settings.featureFlags')}</h3>
            <div className="space-y-3">
              {[
                { key: 'AUTO_APPROVE_HUMAN_STORY', label: t('settings.flag_autoApprove'), desc: t('settings.flag_autoApproveDesc') },
                { key: 'SSE_ENABLED', label: t('settings.flag_sse'), desc: t('settings.flag_sseDesc') },
                { key: 'WEBHOOK_ENABLED', label: t('settings.flag_webhook'), desc: t('settings.flag_webhookDesc') },
                { key: 'BULK_OPERATION_ENABLED', label: t('settings.flag_bulk'), desc: t('settings.flag_bulkDesc') },
              ].map(flag => (
                <div key={flag.key} className="flex items-center justify-between p-3 rounded-lg border border-slate-200">
                  <div>
                    <div className="text-sm font-medium text-slate-900">{flag.label}</div>
                    <div className="text-xs text-slate-500 mt-0.5">{flag.desc}</div>
                  </div>
                  <FeatureToggle />
                </div>
              ))}
            </div>
          </Card>
        )}

        {activeTab === 'envVars' && (
          <Card className="p-6">
            <h3 className="text-sm font-semibold text-slate-900 mb-4">{t('settings.envVars')}</h3>
            <div className="space-y-2 font-mono text-xs">
              {[
                { k: 'PORT', v: '3001', sensitive: false },
                { k: 'ALLOWED_ORIGINS', v: 'http://localhost:3000', sensitive: false },
                { k: 'RATE_LIMIT_WRITE', v: '60/min', sensitive: false },
                { k: 'RATE_LIMIT_READ', v: '300/min', sensitive: false },
                { k: 'JWT_SECRET', v: '••••••••••••', sensitive: true },
                { k: 'ABM_AUTH_SECRET', v: '••••••••••••', sensitive: true },
              ].map(env => (
                <div key={env.k} className="flex items-center justify-between p-2 rounded bg-slate-50">
                  <span className="text-slate-900 font-semibold">{env.k}</span>
                  <span className={env.sensitive ? 'text-slate-400' : 'text-slate-600'}>{env.v}</span>
                </div>
              ))}
            </div>
          </Card>
        )}
      </div>
    </div>
  );
};

// 通知开关
const NotificationToggle: React.FC = () => {
  const [on, setOn] = useState(true);
  return (
    <button onClick={() => setOn(!on)} className="flex items-center">
      {on ? <ToggleRight size={28} className="text-primary" /> : <ToggleLeft size={28} className="text-slate-300" />}
    </button>
  );
};

// 功能开关
const FeatureToggle: React.FC = () => {
  const [on, setOn] = useState(false);
  return (
    <button onClick={() => setOn(!on)} className="flex items-center">
      {on ? <ToggleRight size={28} className="text-primary" /> : <ToggleLeft size={28} className="text-slate-300" />}
    </button>
  );
};

export default SettingsCenter;
