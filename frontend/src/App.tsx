import React, { useState, useCallback, Suspense } from 'react';
import { Story, storyApi, projectApi, Project } from './api/client';
import Dashboard from './components/Dashboard';
import StoryList from './components/StoryList';
import { NotificationBell } from './components/NotificationBell';
import { Sidebar, type NavKey } from './components/Sidebar';
import { Breadcrumb, type BreadcrumbItem } from './components/Breadcrumb';
// P0: 代码分割 — 懒加载次级页面,减少首屏体积
const StoryDetail = React.lazy(() => import('./components/StoryDetail').then(m => ({ default: m.StoryDetail })));
const CreateStoryModal = React.lazy(() => import('./components/CreateStoryModal').then(m => ({ default: m.CreateStoryModal })));
const ApprovalsCenter = React.lazy(() => import('./components/ApprovalsCenter').then(m => ({ default: m.ApprovalsCenter })));
const ExecutionCenter = React.lazy(() => import('./components/ExecutionCenter').then(m => ({ default: m.ExecutionCenter })));
const ReportsCenter = React.lazy(() => import('./components/ReportsCenter').then(m => ({ default: m.ReportsCenter })));
const IntegrationsCenter = React.lazy(() => import('./components/IntegrationsCenter').then(m => ({ default: m.IntegrationsCenter })));
const SettingsCenter = React.lazy(() => import('./components/SettingsCenter').then(m => ({ default: m.SettingsCenter })));
const ProjectsCenter = React.lazy(() => import('./components/ProjectsCenter').then(m => ({ default: m.ProjectsCenter })));
import { useSSE, type SSEConnectionStatus } from './hooks/useSSE';
import { Toaster } from 'react-hot-toast';
import {
  Plus,
  RefreshCw,
  AlertTriangle,
  ShieldAlert,
  Terminal,
  Globe,
  ChevronDown,
  LayoutGrid,
  ClipboardList,
  CheckSquare,
  FileCode2,
  BarChart3,
  FolderKanban,
  Plug,
  Settings as SettingsIcon,
  MoreHorizontal,
  X,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import './i18n';
import { useTranslation } from 'react-i18next';
import { DashboardSkeleton, StoryListSkeleton, ConnectionStatus, RouteProgress, LoadingState } from './components/ui';
import type { LucideIcon } from 'lucide-react';

// ============================================================
// 移动端底部 Tab 按钮
// ============================================================
const MobileTabButton: React.FC<{
  icon: LucideIcon;
  label: string;
  active: boolean;
  onClick: () => void;
  badge?: number;
}> = ({ icon: Icon, label, active, onClick, badge }) => (
  <button
    onClick={onClick}
    className={`flex-1 flex flex-col items-center gap-0.5 py-2 transition ${
      active ? 'text-primary' : 'text-slate-500'
    }`}
  >
    <div className="relative">
      <Icon size={20} />
      {badge !== undefined && badge > 0 && (
        <span className="absolute -top-1.5 -right-2 min-w-4 h-4 px-1 text-[9px] font-bold rounded-full bg-amber-500 text-white flex items-center justify-center">
          {badge > 99 ? '99+' : badge}
        </span>
      )}
    </div>
    <span className="text-[10px] font-medium leading-none">{label}</span>
  </button>
);

// ============================================================
// 移动端「更多」面板导航项
// ============================================================
const MORE_NAV_ITEMS: { key: NavKey; label: string; icon: LucideIcon }[] = [
  { key: 'execution', label: 'app.nav.execution', icon: FileCode2 },
  { key: 'reports', label: 'app.nav.reports', icon: BarChart3 },
  { key: 'projects', label: 'projects.title', icon: FolderKanban },
  { key: 'integrations', label: 'app.nav.integrations', icon: Plug },
  { key: 'settings', label: 'app.nav.settings', icon: SettingsIcon },
];

const App: React.FC = () => {
  const { t, i18n } = useTranslation();
  const [stories, setStories] = React.useState<Story[]>([]);
  const [total, setTotal] = React.useState(0);
  const [page, setPage] = React.useState(1);
  const [pageSize] = React.useState(50);
  const [selectedStoryId, setSelectedStoryId] = React.useState<number | null>(null);
  const [activeNav, setActiveNav] = React.useState<NavKey>(() => {
    // P0: 读取用户设置的默认视图
    const saved = localStorage.getItem('abm_default_view') as NavKey | null;
    return saved || 'dashboard';
  });
  const [isCreateOpen, setIsCreateOpen] = useState(false);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState('');

  // UX: 路由切换进度条 + 移动端更多面板 + SSE 连接状态
  const [routeProgress, setRouteProgress] = useState(false);
  const [mobileMoreOpen, setMobileMoreOpen] = useState(false);
  const [sseStatus, setSSEStatus] = useState<SSEConnectionStatus>('connecting');

  // Multi-project support
  const [projects, setProjects] = useState<Project[]>([]);
  const [selectedProjectId, setSelectedProjectId] = useState<number | null>(
    () => {
      const stored = localStorage.getItem('abm_project_id');
      return stored ? Number(stored) : null;
    }
  );

  // Role simulator (Epic 7.1: role-based default view)
  const [role, setRole] = useState<'human' | 'agent'>('human');
  const [user, setUser] = useState('admin-developer');
  const [lang, setLang] = useState<'zh' | 'en'>(localStorage.getItem('abm_lang') as 'zh' | 'en' || 'zh');
  const [userMenuOpen, setUserMenuOpen] = useState(false);
  const userMenuRef = React.useRef<HTMLDivElement>(null);

  React.useEffect(() => {
    const storedRole = localStorage.getItem('abm_role') as 'human' | 'agent' | null;
    const storedUser = localStorage.getItem('abm_user');
    if (storedRole && storedUser) { setRole(storedRole); setUser(storedUser); }
    else { localStorage.setItem('abm_role', 'human'); localStorage.setItem('abm_user', 'admin-developer'); }
  }, []);

  const fetchStories = React.useCallback(async (silent = false) => {
    if (!silent) { setLoading(true); setError(''); }
    try {
      const data = await storyApi.list({ page, pageSize, projectId: selectedProjectId ?? undefined });
      setStories(data.stories);
      setTotal(data.total);
    } catch (err: any) {
      if (!silent) setError(t('app.connectionError'));
    } finally {
      if (!silent) setLoading(false);
    }
  }, [page, pageSize, t, selectedProjectId]);

  React.useEffect(() => { fetchStories(); }, [fetchStories, role]);

  // UX: 乐观更新 — 操作后先更新本地状态,失败时回滚
  const updateStoryLocal = useCallback((id: number, patch: Partial<Story>) => {
    setStories((prev) => prev.map((s) => s.id === id ? { ...s, ...patch } : s));
  }, []);

  // UX: SSE 防抖 — 多个 SSE 事件快速连发时只 refetch 一次
  const silentRefreshRef = React.useRef<ReturnType<typeof setTimeout> | null>(null);
  const debouncedSilentRefresh = useCallback(() => {
    if (silentRefreshRef.current) clearTimeout(silentRefreshRef.current);
    silentRefreshRef.current = setTimeout(() => fetchStories(true), 300);
  }, [fetchStories]);

  // UX: 路由切换进度条触发
  const triggerRouteProgress = useCallback(() => {
    setRouteProgress(true);
    setTimeout(() => setRouteProgress(false), 450);
  }, []);

  // Fetch projects on mount
  const fetchProjects = React.useCallback(async () => {
    try {
      const data = await projectApi.list();
      setProjects(data);
      // 如果存储的 projectId 已不存在(被归档/删除),重置为 null
      if (selectedProjectId && !data.find((p) => p.id === selectedProjectId)) {
        setSelectedProjectId(null);
        localStorage.removeItem('abm_project_id');
      }
    } catch (err: any) {
      // 项目加载失败不阻塞主流程
      console.error('Failed to load projects', err);
    }
  }, [selectedProjectId]);

  React.useEffect(() => { fetchProjects(); }, []);

  const handleProjectChange = React.useCallback((id: number | null) => {
    setSelectedProjectId(id);
    if (id) localStorage.setItem('abm_project_id', String(id));
    else localStorage.removeItem('abm_project_id');
  }, []);

  // UX Epic 4.1: SSE real-time updates — 局部更新 + 乐观更新 + 连接状态
  useSSE((event) => {
    // 防抖静默刷新(不触发 loading 状态)
    debouncedSilentRefresh();

    // 乐观局部更新 — 不等全量 refetch 即更新 UI
    if (event.type === 'story.status_changed' && event.payload) {
      updateStoryLocal(event.storyId, { status: event.payload.status, updatedAt: new Date().toISOString() });
    } else if (event.type === 'story.reviewed' && event.payload) {
      updateStoryLocal(event.storyId, {
        status: event.payload.status,
        reviewedBy: event.payload.reviewedBy,
        reviewComment: event.payload.reviewComment,
        updatedAt: new Date().toISOString(),
      });
    } else if (event.type === 'story.updated' && event.payload) {
      updateStoryLocal(event.storyId, event.payload);
    } else if (event.type === 'story.created' && event.payload) {
 // 新需求插入到列表头部
      setStories((prev) => [event.payload, ...prev]);
      setTotal((prev) => prev + 1);
    }

    // Toast 通知
    if (event.type === 'story.created') toast(t('toast.storyCreated'), { icon: '📋' });
    if (event.type === 'story.reviewed') toast.success(t('toast.storyReviewed'));
    if (event.type === 'execution.logged') toast(t('toast.executionLogged'), { icon: '⚡' });
    if (event.type === 'story.status_changed') toast.success(t('toast.statusUpdated'));
  }, !selectedStoryId, { onStatusChange: setSSEStatus });

  const handleRoleToggle = (newRole: 'human' | 'agent') => {
    const newUser = newRole === 'human' ? 'admin-developer' : 'coder-agent-1';
    localStorage.setItem('abm_role', newRole);
    localStorage.setItem('abm_user', newUser);
    setRole(newRole); setUser(newUser);
    setUserMenuOpen(false);
    if (newRole === 'agent') { setActiveNav('board'); setSelectedStoryId(null); }
    fetchStories();
  };

  const handleLangToggle = () => {
    const newLang = lang === 'zh' ? 'en' : 'zh';
    setLang(newLang);
    localStorage.setItem('abm_lang', newLang);
    i18n.changeLanguage(newLang);
    setUserMenuOpen(false);
  };

  const handleNavChange = (key: NavKey) => {
    triggerRouteProgress();
    setActiveNav(key);
    setSelectedStoryId(null);
    setMobileMoreOpen(false);
  };

  const handleManageProjects = () => {
    triggerRouteProgress();
    setActiveNav('projects');
    setSelectedStoryId(null);
  };

  // 用户菜单外部点击关闭
  React.useEffect(() => {
    if (!userMenuOpen) return;
    const handler = (e: MouseEvent) => {
      if (userMenuRef.current && !userMenuRef.current.contains(e.target as Node)) {
        setUserMenuOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [userMenuOpen]);

  // P1: 深色模式 — 应用启动时读取 localStorage 并设置 document class
  React.useEffect(() => {
    const savedTheme = localStorage.getItem('abm_theme') || 'light';
    const applyTheme = (theme: string) => {
      if (theme === 'dark') {
        document.documentElement.classList.add('dark');
      } else if (theme === 'system') {
        const prefersDark = window.matchMedia('(prefers-color-scheme: dark)').matches;
        document.documentElement.classList.toggle('dark', prefersDark);
      } else {
        document.documentElement.classList.remove('dark');
      }
    };
    applyTheme(savedTheme);
    // 监听系统主题变化
    const mediaQuery = window.matchMedia('(prefers-color-scheme: dark)');
    const handler = () => {
      if (localStorage.getItem('abm_theme') === 'system') applyTheme('system');
    };
    mediaQuery.addEventListener('change', handler);
    return () => mediaQuery.removeEventListener('change', handler);
  }, []);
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

  // 面包屑
  const breadcrumbItems: BreadcrumbItem[] = React.useMemo(() => {
    const items: BreadcrumbItem[] = [
      { label: t('app.breadcrumb.home'), onClick: () => { setSelectedStoryId(null); setActiveNav('dashboard'); } },
    ];
    if (selectedStoryId) {
      if (activeNav === 'dashboard') items.push({ label: t('app.breadcrumb.dashboard'), onClick: () => setSelectedStoryId(null) });
      else items.push({ label: t('app.breadcrumb.board'), onClick: () => setSelectedStoryId(null) });
      items.push({ label: `STORY-${String(selectedStoryId).padStart(3, '0')}` });
    } else if (activeNav === 'dashboard') {
      items.push({ label: t('app.breadcrumb.dashboard') });
    } else if (activeNav === 'board') {
      items.push({ label: t('app.breadcrumb.board') });
    } else if (activeNav === 'approvals') {
      items.push({ label: t('app.nav.approvals') });
    } else if (activeNav === 'execution') {
      items.push({ label: t('app.nav.execution') });
    } else if (activeNav === 'reports') {
      items.push({ label: t('app.nav.reports') });
    } else if (activeNav === 'integrations') {
      items.push({ label: t('app.nav.integrations') });
    } else if (activeNav === 'settings') {
      items.push({ label: t('app.nav.settings') });
    } else if (activeNav === 'projects') {
      items.push({ label: t('projects.title') });
    }
    return items;
  }, [activeNav, selectedStoryId, t]);

  const pendingCount = React.useMemo(
    () => stories.filter((s) => s.status === 'PENDING_REVIEW').length,
    [stories]
  );

  return (
    <div className="min-h-screen flex bg-background">
      <Toaster
        position="top-right"
        toastOptions={{
          duration: 3500,
          style: {
            background: '#FFFFFF',
            color: '#0F172A',
            border: '1px solid #E2E8F0',
            borderRadius: '8px',
            fontSize: '13px',
            padding: '10px 14px',
            boxShadow: '0 10px 30px -10px rgba(15, 23, 42, 0.18), 0 4px 8px -4px rgba(15, 23, 42, 0.06)',
          },
          success: { iconTheme: { primary: '#059669', secondary: '#FFFFFF' } },
          error: { iconTheme: { primary: '#DC2626', secondary: '#FFFFFF' } },
        }}
      />

      {/* 左侧 Sidebar */}
      <Sidebar
        activeNav={activeNav}
        onNavChange={handleNavChange}
        pendingCount={pendingCount}
        projects={projects}
        selectedProjectId={selectedProjectId}
        onProjectChange={handleProjectChange}
        onManageProjects={handleManageProjects}
      />

      {/* 主内容区 */}
      <div className="flex-1 flex flex-col min-w-0">
        {/* Topbar */}
        <header className="sticky top-0 z-30 bg-white border-b border-slate-200">
          <div className="h-16 px-6 flex items-center justify-between gap-4">
            {/* 左:面包屑 */}
            <div className="flex items-center gap-4 min-w-0 flex-1">
              <Breadcrumb items={breadcrumbItems} />
            </div>

            {/* 右:操作区 */}
            <div className="flex items-center gap-2 shrink-0">
              {/* SSE 连接状态指示器 */}
              <div className="hidden sm:block">
                <ConnectionStatus status={sseStatus} />
              </div>

              {/* 创建需求 */}
              <button
                onClick={() => setIsCreateOpen(true)}
                className="hidden sm:inline-flex items-center gap-1.5 px-3 py-1.5 bg-primary hover:bg-primary-hover text-white rounded-md text-xs font-medium shadow-sm transition active:scale-[0.98]"
                title={t('app.keyboardShortcut')}
              >
                <Plus size={14} />
                <span>{t('app.propose')}</span>
                <kbd className="hidden lg:inline-block ml-1 px-1.5 py-0.5 text-xs font-mono font-medium bg-white/15 border border-white/20 rounded">⌘K</kbd>
              </button>

              {/* 通知 */}
              <NotificationBell />

              {/* 用户菜单 */}
              <div className="relative" ref={userMenuRef}>
                <button
                  onClick={() => setUserMenuOpen(!userMenuOpen)}
                  className="flex items-center gap-2 px-2 py-1.5 rounded-md hover:bg-slate-100 transition"
                >
                  <div className={`w-7 h-7 rounded-full flex items-center justify-center text-white text-xs font-semibold ${
                    role === 'human' ? 'bg-violet-600' : 'bg-indigo-600'
                  }`}>
                    {user.charAt(0).toUpperCase()}
                  </div>
                  <div className="hidden sm:flex flex-col items-start leading-tight">
                    <span className="text-xs font-medium text-slate-900">{user}</span>
                    <span className="text-xs text-slate-500">
                      {role === 'human' ? t('app.userMenu.human') : t('app.userMenu.agent')}
                    </span>
                  </div>
                  <ChevronDown size={14} className="text-slate-400" />
                </button>

                {/* 下拉菜单 */}
                {userMenuOpen && (
                  <div className="absolute right-0 top-full mt-1 w-64 bg-white border border-slate-200 rounded-md shadow-dropdown z-50 animate-fade-in-up overflow-hidden">
                    {/* 模拟模式提示 */}
                    <div className="px-3 py-2.5 border-b border-slate-200 bg-slate-50">
                      <div className="flex items-center gap-2 text-xs">
                        {role === 'human'
                          ? <ShieldAlert size={12} className="text-violet-600" />
                          : <Terminal size={12} className="text-indigo-600" />
                        }
                        <span className="text-slate-600 font-medium">
                          {role === 'human' ? t('app.roleSimulatorHuman') : t('app.roleSimulatorAgent')}
                        </span>
                      </div>
                    </div>

                    {/* 角色切换 */}
                    <div className="p-3 border-b border-slate-200">
                      <div className="text-xs font-semibold text-slate-500 uppercase tracking-wider mb-2">
                        {t('app.userMenu.role')}
                      </div>
                      <div className="grid grid-cols-2 gap-1.5">
                        <button
                          onClick={() => handleRoleToggle('human')}
                          className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium transition ${
                            role === 'human'
                              ? 'bg-violet-50 text-violet-700 border border-violet-200'
                              : 'text-slate-600 hover:bg-slate-100 border border-transparent'
                          }`}
                        >
                          <ShieldAlert size={12} />
                          {t('app.userMenu.human')}
                        </button>
                        <button
                          onClick={() => handleRoleToggle('agent')}
                          className={`flex items-center justify-center gap-1.5 px-2 py-1.5 rounded-md text-xs font-medium transition ${
                            role === 'agent'
                              ? 'bg-indigo-50 text-indigo-700 border border-indigo-200'
                              : 'text-slate-600 hover:bg-slate-100 border border-transparent'
                          }`}
                        >
                          <Terminal size={12} />
                          {t('app.userMenu.agent')}
                        </button>
                      </div>
                    </div>

                    {/* 语言切换 */}
                    <button
                      onClick={handleLangToggle}
                      className="w-full flex items-center justify-between px-3 py-2.5 text-sm text-slate-700 hover:bg-slate-50 transition"
                    >
                      <span className="flex items-center gap-2">
                        <Globe size={14} className="text-slate-400" />
                        {t('app.userMenu.language')}
                      </span>
                      <span className="text-xs font-mono text-slate-500">{lang === 'zh' ? '中文' : 'EN'}</span>
                    </button>
                  </div>
                )}
              </div>
            </div>
          </div>
        </header>

        {/* 路由切换进度条 */}
        <RouteProgress active={routeProgress} />

        {/* 主内容 — 移动端底部留白避免被 Tab 遮挡 */}
        <main className="flex-1 px-6 py-6 max-w-[1600px] w-full mx-auto pb-20 md:pb-6">
          {error && (
            <div className="mb-6 p-4 rounded-lg border border-red-200 bg-red-50 text-red-700 text-sm flex items-center justify-between animate-fade-in-up">
              <div className="flex items-center gap-2.5">
                <div className="p-1.5 rounded-md bg-red-100">
                  <AlertTriangle size={16} />
                </div>
                <span>{error}</span>
              </div>
              <button
                onClick={() => fetchStories()}
                className="flex items-center gap-1.5 px-3 py-1.5 bg-white hover:bg-red-50 border border-red-200 rounded-md text-xs font-medium transition"
              >
                <RefreshCw size={12} />
                {t('app.retry')}
              </button>
            </div>
          )}

          {selectedStoryId ? (
            <Suspense fallback={<LoadingState text={t('app.loadingFromServer')} />}>
              <StoryDetail
                storyId={selectedStoryId}
                onClose={() => setSelectedStoryId(null)}
                onRefreshList={fetchStories}
                currentRole={role}
                currentUser={user}
              />
            </Suspense>
          ) : loading && stories.length === 0 ? (
            // UX: 根据当前页面展示对应骨架屏,而非单一 spinner
            activeNav === 'dashboard' ? <DashboardSkeleton /> :
            activeNav === 'board' ? <StoryListSkeleton /> :
            <LoadingState text={t('app.loadingFromServer')} />
          ) : activeNav === 'dashboard' ? (
            <Dashboard stories={stories} total={total} onSelectStory={setSelectedStoryId} onCreateStory={() => setIsCreateOpen(true)} />
          ) : activeNav === 'board' ? (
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
          ) : activeNav === 'approvals' ? (
            <Suspense fallback={<LoadingState text={t('common.loading')} />}><ApprovalsCenter currentRole={role} currentUser={user} /></Suspense>
          ) : activeNav === 'execution' ? (
            <Suspense fallback={<LoadingState text={t('common.loading')} />}><ExecutionCenter currentRole={role} currentUser={user} onSelectStory={setSelectedStoryId} /></Suspense>
          ) : activeNav === 'reports' ? (
            <Suspense fallback={<LoadingState text={t('common.loading')} />}><ReportsCenter /></Suspense>
          ) : activeNav === 'projects' ? (
            <Suspense fallback={<LoadingState text={t('common.loading')} />}><ProjectsCenter /></Suspense>
          ) : activeNav === 'integrations' ? (
            <Suspense fallback={<LoadingState text={t('common.loading')} />}><IntegrationsCenter /></Suspense>
          ) : activeNav === 'settings' ? (
            <Suspense fallback={<LoadingState text={t('common.loading')} />}><SettingsCenter currentRole={role} currentUser={user} /></Suspense>
          ) : (
            <div className="flex flex-col items-center justify-center py-24 text-center">
              <div className="w-16 h-16 rounded-xl bg-slate-100 border border-slate-200 flex items-center justify-center text-slate-400 mb-4">
                <Terminal size={28} />
              </div>
              <h3 className="text-base font-semibold text-slate-700">{t('app.nav.comingSoon')}</h3>
              <p className="text-sm text-slate-500 mt-1">{t('app.nav.comingSoon')}</p>
            </div>
          )}
        </main>
      </div>

      {isCreateOpen && (
        <Suspense fallback={null}>
          <CreateStoryModal
            onClose={() => setIsCreateOpen(false)}
            onSuccess={() => { setIsCreateOpen(false); fetchStories(); }}
            defaultProjectId={selectedProjectId}
            projects={projects}
          />
        </Suspense>
      )}

      {/* 移动端浮动创建按钮 — 上移避免遮挡底部 Tab */}
      <button
        onClick={() => setIsCreateOpen(true)}
        className="md:hidden fixed bottom-20 right-4 w-12 h-12 rounded-full bg-primary hover:bg-primary-hover text-white shadow-lg flex items-center justify-center active:scale-90 transition-all z-30"
        title={t('app.propose')}
      >
        <Plus size={22} />
      </button>

      {/* 移动端底部 Tab 导航 — 扩展为 3+更多 */}
      <nav className="md:hidden fixed bottom-0 left-0 right-0 bg-white border-t border-slate-200 flex z-30 items-stretch">
        <MobileTabButton icon={LayoutGrid} label={t('app.nav.dashboard')} active={activeNav === 'dashboard'} onClick={() => handleNavChange('dashboard')} />
        <MobileTabButton icon={ClipboardList} label={t('app.nav.board')} active={activeNav === 'board'} onClick={() => handleNavChange('board')} badge={pendingCount} />
        <MobileTabButton icon={CheckSquare} label={t('app.nav.approvals')} active={activeNav === 'approvals'} onClick={() => handleNavChange('approvals')} badge={pendingCount} />
        <MobileTabButton icon={MoreHorizontal} label={t('common.more')} active={false} onClick={() => setMobileMoreOpen(true)} />
      </nav>

      {/* 移动端「更多」底部弹出面板 */}
      {mobileMoreOpen && (
        <>
          {/* 遮罩层 */}
          <div
            className="md:hidden fixed inset-0 bg-slate-900/40 z-40 bottom-sheet-overlay"
            onClick={() => setMobileMoreOpen(false)}
          />
          {/* 弹出面板 */}
          <div className="md:hidden fixed bottom-0 left-0 right-0 bg-white rounded-t-2xl z-50 bottom-sheet-enter max-h-[70vh] overflow-y-auto">
            {/* 拖拽指示器 */}
            <div className="flex justify-center pt-3 pb-1">
              <div className="w-10 h-1 rounded-full bg-slate-300" />
            </div>
            {/* 关闭按钮 */}
            <div className="flex items-center justify-between px-5 py-2">
              <h3 className="text-sm font-semibold text-slate-900">{t('common.more')}</h3>
              <button onClick={() => setMobileMoreOpen(false)} className="p-1 text-slate-400 hover:text-slate-600">
                <X size={18} />
              </button>
            </div>
            {/* 导航项网格 */}
            <div className="grid grid-cols-3 gap-3 p-5">
              {MORE_NAV_ITEMS.map((item) => {
                const Icon = item.icon;
                const isActive = activeNav === item.key;
                return (
                  <button
                    key={item.key}
                    onClick={() => handleNavChange(item.key)}
                    className={`flex flex-col items-center gap-2 p-3 rounded-xl transition ${
                      isActive ? 'bg-primary/10 text-primary' : 'bg-slate-50 text-slate-600 hover:bg-slate-100'
                    }`}
                  >
                    <div className={`w-10 h-10 rounded-lg flex items-center justify-center ${
                      isActive ? 'bg-primary/15' : 'bg-slate-100'
                    }`}>
                      <Icon size={18} />
                    </div>
                    <span className="text-xs font-medium text-center leading-tight">{t(item.label)}</span>
                  </button>
                );
              })}
            </div>
          </div>
        </>
      )}
    </div>
  );
};

export default App;



