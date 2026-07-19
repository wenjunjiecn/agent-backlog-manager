import React from 'react';
import { Story, storyApi } from './api/client';
import Dashboard from './components/Dashboard';
import StoryList from './components/StoryList';
import StoryDetail from './components/StoryDetail';
import CreateStoryModal from './components/CreateStoryModal';
import { NotificationBell } from './components/NotificationBell';
import { useSSE } from './hooks/useSSE';
import { Toaster } from 'react-hot-toast';
import {
  LayoutGrid,
  ClipboardList,
  ShieldAlert,
  Terminal,
  Globe,
  Plus,
  RefreshCw,
  AlertTriangle,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import './i18n';
import { useTranslation } from 'react-i18next';
import { LoadingState } from './components/ui';

const App: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [stories, setStories] = React.useState<Story[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [pageSize] = React.useState(50);
  const [selectedStoryId, setSelectedStoryId] = React.useState<number | null>(null);
  const [activeTab, setActiveTab] = React.useState<'dashboard' | 'board'>('dashboard');
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  // Role simulator (Epic 7.1: role-based default view)
  const [role, setRole] = React.useState<'human' | 'agent'>('human');
  const [user, setUser] = React.useState('admin-developer');
  const [lang, setLang] = React.useState<'zh' | 'en'>(localStorage.getItem('abm_lang') as 'zh' | 'en' || 'zh');

  React.useEffect(() => {
    const storedRole = localStorage.getItem('abm_role') as 'human' | 'agent' | null;
    const storedUser = localStorage.getItem('abm_user');
    if (storedRole && storedUser) { setRole(storedRole); setUser(storedUser); }
    else { localStorage.setItem('abm_role', 'human'); localStorage.setItem('abm_user', 'admin-developer'); }
  }, []);

  const fetchStories = React.useCallback(async () => {
    setLoading(true); setError('');
    try {
      const data = await storyApi.list({ page, pageSize });
      setStories(data.stories);
      setTotal(data.total);
    } catch (err: any) {
      setError('连接后端 API 服务失败,请确保服务器(Port 3001)已正常运行。');
    } finally { setLoading(false); }
  }, [page, pageSize]);

  React.useEffect(() => { fetchStories(); }, [fetchStories, role]);

  // Epic 4.1: SSE real-time updates
  useSSE((event) => {
    fetchStories();
    if (event.type === 'story.created') toast('新需求已提议', { icon: '📋' });
    if (event.type === 'story.reviewed') toast.success('需求审核已更新');
    if (event.type === 'execution.logged') toast('执行日志已登记', { icon: '⚡' });
  }, !selectedStoryId);

  const handleRoleToggle = (newRole: 'human' | 'agent') => {
    const newUser = newRole === 'human' ? 'admin-developer' : 'coder-agent-1';
    localStorage.setItem('abm_role', newRole);
    localStorage.setItem('abm_user', newUser);
    setRole(newRole); setUser(newUser);
    if (newRole === 'agent') { setActiveTab('board'); setSelectedStoryId(null); }
    fetchStories();
  };

  const handleLangToggle = () => {
    const newLang = lang === 'zh' ? 'en' : 'zh';
    setLang(newLang);
    localStorage.setItem('abm_lang', newLang);
    i18n.changeLanguage(newLang);
  };

  // 键盘快捷键:Cmd/Ctrl+K 创建需求, Esc 关闭
  React.useEffect(() => {
    const handler = (e: KeyboardEvent) => {
      if ((e.metaKey || e.ctrlKey) && e.key === 'k') {
        e.preventDefault();
        if (!isCreateOpen && !selectedStoryId) setIsCreateOpen(true);
      }
      if (e.key === 'Escape') {
        if (selectedStoryId) setSelectedStoryId(null);
      }
    };
    window.addEventListener('keydown', handler);
    return () => window.removeEventListener('keydown', handler);
  }, [isCreateOpen, selectedStoryId]);

  return (
    <div className="min-h-screen flex flex-col pb-12">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: 'rgba(18, 20, 32, 0.95)',
            backdropFilter: 'blur(12px)',
            color: '#fff',
            border: '1px solid rgba(255,255,255,0.08)',
            borderRadius: '12px',
            fontSize: '13px',
            padding: '10px 14px',
            boxShadow: '0 8px 30px rgba(0,0,0,0.4)',
          },
          success: { iconTheme: { primary: '#10b981', secondary: '#0a0b10' } },
          error: { iconTheme: { primary: '#ef4444', secondary: '#0a0b10' } },
        }}
      />

      {/* Role simulator banner - 精致化 */}
      <div className={`w-full border-b transition-all duration-300 ${
        role === 'human'
          ? 'bg-gradient-to-r from-purple-950/40 via-purple-900/20 to-transparent border-purple-500/15'
          : 'bg-gradient-to-r from-indigo-950/40 via-indigo-900/20 to-transparent border-indigo-500/15'
      }`}>
        <div className="max-w-7xl mx-auto px-6 py-2 flex items-center justify-between text-xs select-none">
          <div className="flex items-center gap-2.5">
            <div className={`flex items-center gap-2 font-semibold ${
              role === 'human' ? 'text-purple-300' : 'text-indigo-300'
            }`}>
              {role === 'human'
                ? <ShieldAlert size={13} className="text-purple-400 animate-pulse-subtle" />
                : <Terminal size={13} className="text-indigo-400" />
              }
              <span>
                {role === 'human'
                  ? '模拟运行中:人类管理开发者(拥有完整写入与审批权限)'
                  : '模拟运行中:AI 开发 Agent(受限的开发执行边界)'
                }
              </span>
            </div>
          </div>
          <div className="flex items-center gap-3">
            <button
              onClick={handleLangToggle}
              className="flex items-center gap-1 text-slate-400 hover:text-white transition px-2 py-1 rounded-md hover:bg-white/5"
              title="切换语言"
            >
              <Globe size={12} />
              <span className="font-mono font-bold text-2xs">{lang === 'zh' ? 'EN' : '中文'}</span>
            </button>
            <span className="text-slate-500 hidden sm:inline">切换角色</span>
            <div className="bg-slate-950/60 p-0.5 rounded-lg border border-slate-800 flex">
              <button
                onClick={() => handleRoleToggle('human')}
                className={`px-2.5 py-1 rounded-md transition-all duration-200 flex items-center gap-1 text-2xs font-bold ${
                  role === 'human'
                    ? 'bg-purple-600 text-white shadow-md shadow-purple-600/30'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <ShieldAlert size={10} />
                <span>{t('app.roleHuman')}</span>
              </button>
              <button
                onClick={() => handleRoleToggle('agent')}
                className={`px-2.5 py-1 rounded-md transition-all duration-200 flex items-center gap-1 text-2xs font-bold ${
                  role === 'agent'
                    ? 'bg-indigo-600 text-white shadow-md shadow-indigo-600/30'
                    : 'text-slate-500 hover:text-slate-300'
                }`}
              >
                <Terminal size={10} />
                <span>{t('app.roleAgent')}</span>
              </button>
            </div>
          </div>
        </div>
      </div>

      {/* Navbar */}
      <header className="glass-panel sticky top-0 z-40 border-b border-white/5">
        <div className="max-w-7xl mx-auto px-6 py-3.5 flex items-center justify-between">
          {/* Logo */}
          <div
            className="flex items-center gap-3 cursor-pointer group"
            onClick={() => { setSelectedStoryId(null); setActiveTab('dashboard'); }}
          >
            <div className="relative">
              <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center font-extrabold text-white shadow-lg shadow-indigo-500/30 group-hover:shadow-indigo-500/50 transition-shadow">
                AB
              </div>
              <div className="absolute -inset-0.5 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 opacity-0 group-hover:opacity-20 blur transition-opacity" />
            </div>
            <div className="flex flex-col">
              <h1 className="text-base font-extrabold text-white tracking-wide leading-tight">{t('app.title')}</h1>
              <span className="text-2xs text-slate-400 font-mono leading-tight">{t('app.subtitle')}</span>
            </div>
          </div>

          {/* Nav tabs */}
          <nav className="flex items-center gap-1 bg-slate-900/40 border border-slate-800/60 rounded-xl p-1">
            <button
              onClick={() => { setSelectedStoryId(null); setActiveTab('dashboard'); }}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                activeTab === 'dashboard' && !selectedStoryId
                  ? 'bg-indigo-600/15 text-indigo-300 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <LayoutGrid size={15} />
              <span>{t('app.tabDashboard')}</span>
            </button>
            <button
              onClick={() => { setSelectedStoryId(null); setActiveTab('board'); }}
              className={`flex items-center gap-1.5 px-3.5 py-1.5 rounded-lg text-sm font-semibold transition-all duration-200 ${
                activeTab === 'board' && !selectedStoryId
                  ? 'bg-indigo-600/15 text-indigo-300 shadow-sm'
                  : 'text-slate-400 hover:text-white'
              }`}
            >
              <ClipboardList size={15} />
              <span>{t('app.tabBoard')}</span>
            </button>
          </nav>

          {/* Right actions */}
          <div className="flex items-center gap-2">
            <button
              onClick={() => setIsCreateOpen(true)}
              className="hidden md:flex items-center gap-1.5 px-3 py-1.5 bg-indigo-600 hover:bg-indigo-500 text-white rounded-lg text-xs font-semibold shadow-lg shadow-indigo-600/20 hover:shadow-indigo-600/40 active:scale-95 transition-all"
              title="提议需求 (Cmd/Ctrl + K)"
            >
              <Plus size={14} />
              <span>{t('app.propose')}</span>
              <kbd className="ml-1 hidden lg:inline-block px-1.5 py-0.5 text-2xs font-mono font-bold bg-slate-950/60 border border-slate-700/50 rounded text-slate-400">⌘K</kbd>
            </button>
            <NotificationBell />
            <div className="flex items-center gap-2.5 bg-slate-900/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs">
              <div className={`w-2 h-2 rounded-full ${role === 'human' ? 'bg-purple-400' : 'bg-indigo-400'} animate-pulse`} />
              <div className="text-left font-mono leading-tight">
                <span className="block text-slate-500 text-2xs uppercase font-bold tracking-wider">
                  {role === 'human' ? '人类' : '智能体'}
                </span>
                <span className="text-white font-semibold">{user}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto px-6 w-full pt-6">
        {error && (
          <div className="mb-6 p-4 rounded-xl border border-rose-500/20 bg-rose-500/5 text-rose-300 text-sm flex items-center justify-between animate-fade-in-up">
            <div className="flex items-center gap-2.5">
              <div className="p-1.5 rounded-lg bg-rose-500/10">
                <AlertTriangle size={16} />
              </div>
              <span>{error}</span>
            </div>
            <button
              onClick={fetchStories}
              className="flex items-center gap-1.5 px-3 py-1.5 bg-rose-500/10 hover:bg-rose-500/20 rounded-lg text-xs font-bold uppercase transition"
            >
              <RefreshCw size={12} />
              {t('app.retry')}
            </button>
          </div>
        )}

        {selectedStoryId ? (
          <StoryDetail
            storyId={selectedStoryId}
            onClose={() => setSelectedStoryId(null)}
            onRefreshList={fetchStories}
            currentRole={role}
            currentUser={user}
          />
        ) : loading && stories.length === 0 ? (
          <LoadingState text="正在从 Backlog 服务端载入..." />
        ) : activeTab === 'dashboard' ? (
          <Dashboard stories={stories} onSelectStory={setSelectedStoryId} />
        ) : (
          <StoryList
            stories={stories}
            total={total}
            page={page}
            pageSize={pageSize}
            onPageChange={setPage}
            onSelectStory={setSelectedStoryId}
            onCreateStoryClick={() => setIsCreateOpen(true)}
            currentRole={role}
            onRefresh={fetchStories}
          />
        )}
      </main>

      {isCreateOpen && (
        <CreateStoryModal
          onClose={() => setIsCreateOpen(false)}
          onSuccess={() => { setIsCreateOpen(false); fetchStories(); }}
        />
      )}

      {/* 移动端浮动创建按钮 */}
      <button
        onClick={() => setIsCreateOpen(true)}
        className="md:hidden fixed bottom-6 right-6 w-12 h-12 rounded-full bg-indigo-600 hover:bg-indigo-500 text-white shadow-xl shadow-indigo-600/40 flex items-center justify-center active:scale-90 transition-all z-30"
        title={t('app.propose')}
      >
        <Plus size={22} />
      </button>
    </div>
  );
};

export default App;
