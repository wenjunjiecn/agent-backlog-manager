import React from 'react';
import { Story, storyApi } from './api/client';
import Dashboard from './components/Dashboard';
import StoryList from './components/StoryList';
import StoryDetail from './components/StoryDetail';
import CreateStoryModal from './components/CreateStoryModal';
import { NotificationBell } from './components/NotificationBell';
import { useSSE } from './hooks/useSSE';
import { Toaster } from 'react-hot-toast';
import { LayoutGrid, ClipboardList, ShieldAlert, Terminal, Globe } from 'lucide-react';
import { toast } from 'react-hot-toast';
import './i18n';
import { useTranslation } from 'react-i18next';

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
      setError('连接后端 API 服务失败，请确保服务器（Port 3001）已正常运行。');
    } finally { setLoading(false); }
  }, [page, pageSize]);

  React.useEffect(() => { fetchStories(); }, [fetchStories, role]);

  // Epic 4.1: SSE real-time updates
  useSSE((event) => {
    // Incrementally refresh on any story event
    fetchStories();
    if (event.type === 'story.created') toast('新需求已提议', { icon: '📋' });
    if (event.type === 'story.reviewed') toast.success('需求审核已更新');
    if (event.type === 'execution.logged') toast('执行日志已登记', { icon: '⚡' });
  }, !selectedStoryId); // Only when not viewing detail

  const handleRoleToggle = (newRole: 'human' | 'agent') => {
    const newUser = newRole === 'human' ? 'admin-developer' : 'coder-agent-1';
    localStorage.setItem('abm_role', newRole);
    localStorage.setItem('abm_user', newUser);
    setRole(newRole); setUser(newUser);
    // Epic 7.1: Agent defaults to board view
    if (newRole === 'agent') { setActiveTab('board'); setSelectedStoryId(null); }
    fetchStories();
  };

  const handleLangToggle = () => {
    const newLang = lang === 'zh' ? 'en' : 'zh';
    setLang(newLang);
    localStorage.setItem('abm_lang', newLang);
    i18n.changeLanguage(newLang);
  };

  return (
    <div className="min-h-screen flex flex-col pb-12">
      <Toaster position="top-right" toastOptions={{ style: { background: '#121420', color: '#fff', border: '1px solid rgba(255,255,255,0.1)', borderRadius: '8px', fontSize: '13px' } }} />

      {/* Role simulator banner */}
      <div className={`w-full py-2 px-4 flex items-center justify-between border-b text-xs font-semibold select-none transition-all duration-300 ${role === 'human' ? 'bg-purple-950/40 border-purple-500/20 text-purple-300' : 'bg-indigo-950/40 border-indigo-500/20 text-indigo-300'}`}>
        <div className="flex items-center gap-2">
          {role === 'human' ? <ShieldAlert size={14} className="text-purple-400 animate-pulse-subtle" /> : <Terminal size={14} className="text-indigo-400" />}
          <span>{role === 'human' ? '模拟运行中：人类管理开发者 (拥有完整写入与审批权限)' : '模拟运行中：AI 开发 Agent (受限的开发执行边界)'}</span>
        </div>
        <div className="flex items-center gap-3">
          <button onClick={handleLangToggle} className="flex items-center gap-1 text-slate-400 hover:text-white transition" title="切换语言">
            <Globe size={12} /><span>{lang === 'zh' ? 'EN' : '中文'}</span>
          </button>
          <span className="text-slate-400">切换角色：</span>
          <div className="bg-slate-950 p-0.5 rounded-lg border border-slate-800 flex">
            <button onClick={() => handleRoleToggle('human')} className={`px-2.5 py-1 rounded-md transition ${role === 'human' ? 'bg-purple-600 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}>{t('app.roleHuman')}</button>
            <button onClick={() => handleRoleToggle('agent')} className={`px-2.5 py-1 rounded-md transition ${role === 'agent' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}>{t('app.roleAgent')}</button>
          </div>
        </div>
      </div>

      {/* Navbar */}
      <header className="glass-panel sticky top-0 z-40 border-b border-white/5 py-4 px-6 mb-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => { setSelectedStoryId(null); setActiveTab('dashboard'); }}>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-500/20">AB</div>
            <div>
              <h1 className="text-base font-extrabold text-white tracking-wide">{t('app.title')}</h1>
              <span className="text-[10px] text-slate-400 font-mono">{t('app.subtitle')}</span>
            </div>
          </div>

          <nav className="flex items-center gap-1">
            <button onClick={() => { setSelectedStoryId(null); setActiveTab('dashboard'); }} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'dashboard' && !selectedStoryId ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-400 hover:text-white border border-transparent'}`}>
              <LayoutGrid size={16} /><span>{t('app.tabDashboard')}</span>
            </button>
            <button onClick={() => { setSelectedStoryId(null); setActiveTab('board'); }} className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${activeTab === 'board' && !selectedStoryId ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' : 'text-slate-400 hover:text-white border border-transparent'}`}>
              <ClipboardList size={16} /><span>{t('app.tabBoard')}</span>
            </button>
          </nav>

          <div className="flex items-center gap-2">
            <NotificationBell />
            <div className="flex items-center gap-2.5 bg-slate-900/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs">
              <div className={`w-2 h-2 rounded-full ${role === 'human' ? 'bg-purple-400' : 'bg-indigo-400'} animate-pulse`} />
              <div className="text-left font-mono">
                <span className="block text-slate-500 text-[9px] uppercase font-bold tracking-wider">{role === 'human' ? '人类' : '智能体'}</span>
                <span className="text-white font-semibold">{user}</span>
              </div>
            </div>
          </div>
        </div>
      </header>

      <main className="flex-1 max-w-7xl mx-auto px-6 w-full">
        {error && (
          <div className="mb-6 p-4 rounded-xl border border-danger/20 bg-danger/10 text-danger text-sm flex items-center justify-between animate-pulse-subtle">
            <div className="flex items-center gap-2"><ShieldAlert size={16} /><span>{error}</span></div>
            <button onClick={fetchStories} className="underline font-bold text-xs uppercase hover:text-white transition">{t('app.retry')}</button>
          </div>
        )}

        {selectedStoryId ? (
          <StoryDetail storyId={selectedStoryId} onClose={() => setSelectedStoryId(null)} onRefreshList={fetchStories} currentRole={role} currentUser={user} />
        ) : loading && stories.length === 0 ? (
          <div className="py-24 text-center">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <span className="text-slate-400 text-sm">正在从 Backlog 服务端载入...</span>
          </div>
        ) : activeTab === 'dashboard' ? (
          <Dashboard stories={stories} onSelectStory={setSelectedStoryId} />
        ) : (
          <StoryList stories={stories} total={total} page={page} pageSize={pageSize} onPageChange={setPage} onSelectStory={setSelectedStoryId} onCreateStoryClick={() => setIsCreateOpen(true)} currentRole={role} onRefresh={fetchStories} />
        )}
      </main>

      {isCreateOpen && (
        <CreateStoryModal onClose={() => setIsCreateOpen(false)} onSuccess={() => { setIsCreateOpen(false); fetchStories(); }} />
      )}
    </div>
  );
};
export default App;
