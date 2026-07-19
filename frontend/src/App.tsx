import React from 'react';
import { Story, storyApi } from './api/client';
import Dashboard from './components/Dashboard';
import StoryList from './components/StoryList';
import StoryDetail from './components/StoryDetail';
import CreateStoryModal from './components/CreateStoryModal';
import { LayoutGrid, ClipboardList, ShieldAlert, Terminal } from 'lucide-react';

export const App: React.FC = () => {
  const [stories, setStories] = React.useState<Story[]>([]);
  const [selectedStoryId, setSelectedStoryId] = React.useState<number | null>(null);
  const [activeTab, setActiveTab] = React.useState<'dashboard' | 'board'>('dashboard');
  const [isCreateOpen, setIsCreateOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(true);
  const [error, setError] = React.useState('');

  // 角色仿真器状态
  const [role, setRole] = React.useState<'human' | 'agent'>('human');
  const [user, setUser] = React.useState('admin-developer');

  // 初始化角色配置
  React.useEffect(() => {
    const storedRole = localStorage.getItem('abm_role') as 'human' | 'agent' | null;
    const storedUser = localStorage.getItem('abm_user');
    
    if (storedRole && storedUser) {
      setRole(storedRole);
      setUser(storedUser);
    } else {
      localStorage.setItem('abm_role', 'human');
      localStorage.setItem('abm_user', 'admin-developer');
    }
  }, []);

  const fetchStories = React.useCallback(async () => {
    setLoading(true);
    setError('');
    try {
      const data = await storyApi.list();
      setStories(data);
    } catch (err: any) {
      setError('连接后端 API 服务失败，请确保本地服务器（Port 3001）已正常运行。');
      console.error(err);
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchStories();
    // 轮询：10秒获取一次数据，同步机器人可能提交的需求
    const interval = setInterval(fetchStories, 10000);
    return () => clearInterval(interval);
  }, [fetchStories, role]);

  const handleRoleToggle = (newRole: 'human' | 'agent') => {
    const newUser = newRole === 'human' ? 'admin-developer' : 'coder-agent-1';
    localStorage.setItem('abm_role', newRole);
    localStorage.setItem('abm_user', newUser);
    setRole(newRole);
    setUser(newUser);
    fetchStories();
  };

  return (
    <div className="min-h-screen flex flex-col pb-12">
      {/* 1. 顶部角色模拟器横幅 */}
      <div 
        className={`w-full py-2 px-4 flex items-center justify-between border-b text-xs font-semibold select-none transition-all duration-300 ${
          role === 'human' 
            ? 'bg-purple-950/40 border-purple-500/20 text-purple-300' 
            : 'bg-indigo-950/40 border-indigo-500/20 text-indigo-300'
        }`}
      >
        <div className="flex items-center gap-2">
          {role === 'human' ? <ShieldAlert size={14} className="text-purple-400 animate-pulse-subtle" /> : <Terminal size={14} className="text-indigo-400" />}
          <span>
            {role === 'human' 
              ? '模拟运行中：人类管理开发者 (拥有完整写入与审批权限)' 
              : '模拟运行中：AI 开发 Agent (受限的开发执行边界)'}
          </span>
        </div>
        <div className="flex items-center gap-3">
          <span className="text-slate-400">切换当前角色：</span>
          <div className="bg-slate-950 p-0.5 rounded-lg border border-slate-800 flex">
            <button
              onClick={() => handleRoleToggle('human')}
              className={`px-2.5 py-1 rounded-md transition ${role === 'human' ? 'bg-purple-600 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}
            >
              人类开发者
            </button>
            <button
              onClick={() => handleRoleToggle('agent')}
              className={`px-2.5 py-1 rounded-md transition ${role === 'agent' ? 'bg-indigo-600 text-white shadow' : 'text-slate-500 hover:text-slate-300'}`}
            >
              AI 代理
            </button>
          </div>
        </div>
      </div>

      {/* 2. 导航栏 */}
      <header className="glass-panel sticky top-0 z-40 border-b border-white/5 py-4 px-6 mb-6">
        <div className="max-w-7xl mx-auto flex items-center justify-between">
          <div className="flex items-center gap-3 cursor-pointer" onClick={() => { setSelectedStoryId(null); setActiveTab('dashboard'); }}>
            <div className="w-9 h-9 rounded-xl bg-gradient-to-tr from-indigo-500 to-purple-500 flex items-center justify-center font-bold text-white shadow-lg shadow-indigo-500/20">
              AB
            </div>
            <div>
              <h1 className="text-base font-extrabold text-white tracking-wide">ABM Platform</h1>
              <span className="text-[10px] text-slate-400 font-mono">Backlog 治理平台 v1.0</span>
            </div>
          </div>

          {/* Tab 控制 */}
          <nav className="flex items-center gap-1">
            <button
              onClick={() => { setSelectedStoryId(null); setActiveTab('dashboard'); }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === 'dashboard' && !selectedStoryId
                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' 
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <LayoutGrid size={16} />
              <span>治理大盘</span>
            </button>
            <button
              onClick={() => { setSelectedStoryId(null); setActiveTab('board'); }}
              className={`flex items-center gap-1.5 px-3.5 py-2 rounded-lg text-sm font-semibold transition ${
                activeTab === 'board' && !selectedStoryId
                  ? 'bg-indigo-600/10 text-indigo-400 border border-indigo-500/20' 
                  : 'text-slate-400 hover:text-white border border-transparent'
              }`}
            >
              <ClipboardList size={16} />
              <span>需求看板</span>
            </button>
          </nav>

          {/* 角色标识 */}
          <div className="flex items-center gap-2.5 bg-slate-900/80 border border-slate-800 rounded-xl px-3 py-1.5 text-xs">
            <div className={`w-2 h-2 rounded-full ${role === 'human' ? 'bg-purple-400' : 'bg-indigo-400'} animate-pulse`} />
            <div className="text-left font-mono">
              <span className="block text-slate-500 text-[9px] uppercase font-bold tracking-wider">{role === 'human' ? '人类' : '智能体'}</span>
              <span className="text-white font-semibold">{user}</span>
            </div>
          </div>
        </div>
      </header>

      {/* 3. 内容区 */}
      <main className="flex-1 max-w-7xl mx-auto px-6 w-full">
        {error && (
          <div className="mb-6 p-4 rounded-xl border border-danger/20 bg-danger/10 text-danger text-sm flex items-center justify-between animate-pulse-subtle">
            <div className="flex items-center gap-2">
              <ShieldAlert size={16} />
              <span>{error}</span>
            </div>
            <button onClick={fetchStories} className="underline font-bold text-xs uppercase hover:text-white transition">
              重试连接
            </button>
          </div>
        )}

        {selectedStoryId ? (
          /* 需求详情视图 */
          <StoryDetail
            storyId={selectedStoryId}
            onClose={() => setSelectedStoryId(null)}
            onRefreshList={fetchStories}
            currentRole={role}
            currentUser={user}
          />
        ) : loading && stories.length === 0 ? (
          /* 加载中 */
          <div className="py-24 text-center">
            <div className="w-10 h-10 border-4 border-indigo-500 border-t-transparent rounded-full animate-spin mx-auto mb-4" />
            <span className="text-slate-400 text-sm">正在从 Backlog 服务端载入...</span>
          </div>
        ) : activeTab === 'dashboard' ? (
          /* 治理大盘 */
          <Dashboard stories={stories} onSelectStory={setSelectedStoryId} />
        ) : (
          /* 需求列表看板 */
          <StoryList
            stories={stories}
            onSelectStory={setSelectedStoryId}
            onCreateStoryClick={() => setIsCreateOpen(true)}
          />
        )}
      </main>

      {/* 4. 新增弹窗 */}
      {isCreateOpen && (
        <CreateStoryModal
          onClose={() => setIsCreateOpen(false)}
          onSuccess={() => {
            setIsCreateOpen(false);
            fetchStories();
          }}
        />
      )}
    </div>
  );
};
export default App;
