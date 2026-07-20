import React from 'react';
import { useTranslation } from 'react-i18next';
import { Story, StoryStatus, StoryPriority, StoryType, storyApi } from '../api/client';
import {
  Search, Plus, Download, ChevronLeft, ChevronRight, TableProperties, LayoutGrid, Kanban,
  CheckCheck, X, FileSpreadsheet, ArrowUpDown, ArrowUp, ArrowDown, Columns3, Gauge,
} from 'lucide-react';
import { toast } from 'react-hot-toast';
import KanbanBoard from './KanbanBoard';
import { StatusBadge, TypeBadge, PriorityBadge, StoryIdTag, TagPill, Card, Button, ButtonGroup, NoResults } from './ui';
import { formatRelativeTime, PRIORITY_META } from '../lib/constants';
import {
  useReactTable,
  getCoreRowModel,
  getSortedRowModel,
  getFilteredRowModel,
  flexRender,
  createColumnHelper,
  SortingState,
  ColumnResizeMode,
  VisibilityState,
  type ColumnDef,
} from '@tanstack/react-table';

interface StoryListProps {
  stories: Story[];
  total: number;
  page: number;
  pageSize: number;
  onPageChange: (page: number) => void;
  onSelectStory: (id: number) => void;
  onCreateStoryClick: () => void;
  currentRole: 'human' | 'agent';
  onRefresh: () => void;
}

type ViewMode = 'table' | 'cards' | 'kanban';
type Density = 'compact' | 'standard' | 'comfortable';

// ============================================================
// 密度配置
// ============================================================
const DENSITY_CONFIG: Record<Density, { cell: string; header: string; rowGap: string }> = {
  compact: { cell: 'py-1.5 px-3', header: 'py-2 px-3', rowGap: 'text-xs' },
  standard: { cell: 'py-2.5 px-3', header: 'py-2.5 px-3', rowGap: 'text-sm' },
  comfortable: { cell: 'py-4 px-4', header: 'py-3.5 px-4', rowGap: 'text-sm' },
};

// ============================================================
// 列定义
// ============================================================
const columnHelper = createColumnHelper<Story>();

const COLUMNS = [
  columnHelper.accessor('id', {
    id: 'id',
    header: 'ID',
    size: 110,
    minSize: 80,
    cell: (info) => <StoryIdTag id={info.getValue()} size="xs" />,
  }),
  columnHelper.accessor('title', {
    id: 'title',
    header: '标题',
    size: 360,
    minSize: 200,
    cell: (info) => (
      <span className="font-medium text-slate-900 line-clamp-1 cursor-pointer hover:text-primary transition-colors">
        {info.getValue()}
      </span>
    ),
  }),
  columnHelper.accessor('type', {
    id: 'type',
    header: '类型',
    size: 100,
    minSize: 80,
    cell: (info) => <TypeBadge type={info.getValue()} size="xs" withIcon />,
  }),
  columnHelper.accessor('priority', {
    id: 'priority',
    header: '优先级',
    size: 90,
    minSize: 70,
    sortingFn: (a, b) => PRIORITY_META[a.original.priority].weight - PRIORITY_META[b.original.priority].weight,
    cell: (info) => <PriorityBadge priority={info.getValue()} size="xs" />,
  }),
  columnHelper.accessor('status', {
    id: 'status',
    header: '状态',
    size: 120,
    minSize: 100,
    cell: (info) => <StatusBadge status={info.getValue()} size="xs" withDot />,
  }),
  columnHelper.accessor('assignee', {
    id: 'assignee',
    header: '指派',
    size: 130,
    minSize: 90,
    cell: (info) => {
      const v = info.getValue();
      return v ? <span className="font-mono text-slate-600">{v}</span> : <span className="text-slate-400">—</span>;
    },
  }),
  columnHelper.accessor('updatedAt', {
    id: 'updatedAt',
    header: '更新时间',
    size: 130,
    minSize: 100,
    cell: (info) => <span className="text-slate-500">{formatRelativeTime(info.getValue())}</span>,
  }),
];

const DEFAULT_COLUMN_VISIBILITY: VisibilityState = {
  id: true, title: true, type: true, priority: true, status: true, assignee: true, updatedAt: true,
};

export const StoryList: React.FC<StoryListProps> = ({
  stories, total, page, pageSize, onPageChange, onSelectStory, onCreateStoryClick, currentRole, onRefresh,
}) => {
  const { t } = useTranslation();
  // 视图模式持久化
  const [viewMode, setViewMode] = React.useState<ViewMode>(() =>
    (localStorage.getItem('abm_viewMode') as ViewMode) || 'table'
  );
  const [density, setDensity] = React.useState<Density>(() =>
    (localStorage.getItem('abm_density') as Density) || 'standard'
  );

  // 筛选(从 URL 恢复)
  const [search, setSearch] = React.useState(() => {
    const params = new URLSearchParams(window.location.search);
    return params.get('q') || '';
  });
  const [debouncedSearch, setDebouncedSearch] = React.useState(search);
  const [statusFilter, setStatusFilter] = React.useState<StoryStatus | 'ALL'>(() =>
    (new URLSearchParams(window.location.search).get('status') as StoryStatus | 'ALL') || 'ALL'
  );
  const [priorityFilter, setPriorityFilter] = React.useState<StoryPriority | 'ALL'>(() =>
    (new URLSearchParams(window.location.search).get('priority') as StoryPriority | 'ALL') || 'ALL'
  );
  const [typeFilter, setTypeFilter] = React.useState<StoryType | 'ALL'>(() =>
    (new URLSearchParams(window.location.search).get('type') as StoryType | 'ALL') || 'ALL'
  );

  const [selectedIds, setSelectedIds] = React.useState<Set<number>>(new Set());
  const [sorting, setSorting] = React.useState<SortingState>([]);
  const [columnVisibility, setColumnVisibility] = React.useState<VisibilityState>(DEFAULT_COLUMN_VISIBILITY);
  const [columnSizing, setColumnSizing] = React.useState<Record<string, number>>({});
  const [columnResizeMode] = React.useState<ColumnResizeMode>('onChange');
  const [showColumnToggle, setShowColumnToggle] = React.useState(false);
  const columnToggleRef = React.useRef<HTMLDivElement>(null);

  // 搜索 debounce 300ms
  React.useEffect(() => {
    const t = setTimeout(() => setDebouncedSearch(search), 300);
    return () => clearTimeout(t);
  }, [search]);

  // 持久化视图模式与密度
  React.useEffect(() => { localStorage.setItem('abm_viewMode', viewMode); }, [viewMode]);
  React.useEffect(() => { localStorage.setItem('abm_density', density); }, [density]);

  // 同步筛选状态到 URL
  React.useEffect(() => {
    const params = new URLSearchParams();
    if (search) params.set('q', search);
    if (statusFilter !== 'ALL') params.set('status', statusFilter);
    if (priorityFilter !== 'ALL') params.set('priority', priorityFilter);
    if (typeFilter !== 'ALL') params.set('type', typeFilter);
    const newUrl = params.toString() ? `?${params.toString()}` : window.location.pathname;
    window.history.replaceState({}, '', newUrl);
  }, [search, statusFilter, priorityFilter, typeFilter]);

  // 列显隐下拉外部点击关闭
  React.useEffect(() => {
    if (!showColumnToggle) return;
    const handler = (e: MouseEvent) => {
      if (columnToggleRef.current && !columnToggleRef.current.contains(e.target as Node)) {
        setShowColumnToggle(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [showColumnToggle]);

  const filteredStories = React.useMemo(() => {
    return stories.filter((story) => {
      const matchesSearch = !debouncedSearch ||
        story.title.toLowerCase().includes(debouncedSearch.toLowerCase()) ||
        story.description.toLowerCase().includes(debouncedSearch.toLowerCase());
      const matchesStatus = statusFilter === 'ALL' || story.status === statusFilter;
      const matchesPriority = priorityFilter === 'ALL' || story.priority === priorityFilter;
      const matchesType = typeFilter === 'ALL' || story.type === typeFilter;
      return matchesSearch && matchesStatus && matchesPriority && matchesType;
    });
  }, [stories, debouncedSearch, statusFilter, priorityFilter, typeFilter]);

  // 高亮搜索词
  const highlightMatch = (text: string) => {
    if (!debouncedSearch) return text;
    const idx = text.toLowerCase().indexOf(debouncedSearch.toLowerCase());
    if (idx === -1) return text;
    return (
      <>
        {text.slice(0, idx)}
        <mark className="bg-amber-100 text-amber-900 rounded px-0.5">{text.slice(idx, idx + debouncedSearch.length)}</mark>
        {text.slice(idx + debouncedSearch.length)}
      </>
    );
  };

  const table = useReactTable({
    data: filteredStories,
    columns: COLUMNS as ColumnDef<Story, any>[],
    state: { sorting, columnVisibility, columnSizing },
    onSortingChange: setSorting,
    onColumnVisibilityChange: setColumnVisibility,
    onColumnSizingChange: setColumnSizing,
    columnResizeMode,
    getCoreRowModel: getCoreRowModel(),
    getSortedRowModel: getSortedRowModel(),
    getFilteredRowModel: getFilteredRowModel(),
  });

  const handleExport = (format: 'csv' | 'md') => {
    window.open(storyApi.exportUrl(format), '_blank');
    toast.success(`正在导出 ${format.toUpperCase()} 文件`);
  };

  const handleBulkReview = async (approve: boolean) => {
    if (selectedIds.size === 0) return;
    try {
      const result = await storyApi.bulkReview(Array.from(selectedIds), approve);
      toast.success(`批量${approve ? '批准' : '拒绝'}成功 ${result.success.length} 条${result.failed.length > 0 ? `,失败 ${result.failed.length} 条` : ''}`);
      setSelectedIds(new Set());
      onRefresh();
    } catch (err: any) {
      toast.error(err.response?.data?.error || '批量操作失败');
    }
  };

  const toggleSelect = (id: number) => {
    setSelectedIds((prev) => {
      const next = new Set(prev);
      if (next.has(id)) next.delete(id); else next.add(id);
      return next;
    });
  };

  const totalPages = Math.max(1, Math.ceil(total / pageSize));
  const hasActiveFilters = search !== '' || statusFilter !== 'ALL' || priorityFilter !== 'ALL' || typeFilter !== 'ALL';
  const activeFilterCount = [search, statusFilter !== 'ALL', priorityFilter !== 'ALL', typeFilter !== 'ALL'].filter(Boolean).length;

  const clearFilters = () => {
    setSearch('');
    setStatusFilter('ALL');
    setPriorityFilter('ALL');
    setTypeFilter('ALL');
  };

  const densityConfig = DENSITY_CONFIG[density];

  return (
    <div className="space-y-4 animate-fade-in-up">
      {/* Header */}
      <div className="flex flex-col md:flex-row gap-3 items-start md:items-center justify-between">
        <div className="flex items-center gap-3">
          <h2 className="text-lg font-semibold text-slate-900 tracking-tight">{t('storyList.title')}</h2>
          <span className="px-2 py-0.5 rounded-md bg-slate-100 border border-slate-200 text-xs text-slate-600 font-mono">
            {filteredStories.length} / {total}
          </span>
          {activeFilterCount > 0 && (
            <span className="px-1.5 py-0.5 rounded-full bg-primary/10 text-primary text-xs font-medium">
              {activeFilterCount} {t('common.filter')}
            </span>
          )}
        </div>
        <div className="flex flex-wrap items-center gap-2 w-full md:w-auto justify-end">
          {/* Export */}
          <div className="flex items-center gap-1">
            <button
              onClick={() => handleExport('csv')}
              title={t('storyList.exportCsv')}
              className="p-1.5 bg-white border border-slate-300 rounded-md text-slate-600 hover:text-slate-900 hover:border-slate-400 transition"
            >
              <FileSpreadsheet size={15} />
            </button>
            <button
              onClick={() => handleExport('md')}
              title={t('storyList.exportMd')}
              className="p-1.5 bg-white border border-slate-300 rounded-md text-slate-600 hover:text-slate-900 hover:border-slate-400 transition"
            >
              <Download size={15} />
            </button>
          </div>

          {/* View switcher */}
          <ButtonGroup<ViewMode>
            value={viewMode}
            onChange={setViewMode}
            size="sm"
            items={[
              { value: 'table', label: t('storyList.viewTable'), icon: <TableProperties size={13} /> },
              { value: 'cards', label: t('storyList.viewCards'), icon: <LayoutGrid size={13} /> },
              { value: 'kanban', label: t('storyList.viewKanban'), icon: <Kanban size={13} /> },
            ]}
          />

          <Button size="sm" icon={<Plus size={15} />} onClick={onCreateStoryClick}>
            {t('app.propose')}
          </Button>
        </div>
      </div>

      {/* Bulk actions bar */}
      {selectedIds.size > 0 && currentRole === 'human' && (
        <Card className="p-3 flex items-center justify-between animate-fade-in-up border-primary/20 bg-primary/5">
          <div className="flex items-center gap-2 text-sm text-slate-700">
            <div className="p-1.5 rounded-md bg-primary/10 text-primary">
              <CheckCheck size={14} />
            </div>
            {t('storyList.bulkSelected', { count: selectedIds.size })}
          </div>
          <div className="flex gap-2">
            <Button size="xs" variant="success" icon={<Plus size={12} />} onClick={() => handleBulkReview(true)}>
              {t('storyList.bulkApprove')}
            </Button>
            <Button size="xs" variant="danger" icon={<X size={12} />} onClick={() => handleBulkReview(false)}>
              {t('storyList.bulkReject')}
            </Button>
            <Button size="xs" variant="ghost" onClick={() => setSelectedIds(new Set())}>
              {t('storyList.bulkCancel')}
            </Button>
          </div>
        </Card>
      )}

      {/* Filters */}
      <Card className="p-3">
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-4 gap-2.5">
          <div className="relative">
            <Search size={14} className="absolute inset-y-0 left-3 my-auto text-slate-400 pointer-events-none" />
            <input
              type="text"
              placeholder={t('storyList.searchPlaceholder')}
              value={search}
              onChange={(e) => setSearch(e.target.value)}
              className="w-full pl-9 pr-3 py-2 input-field text-sm"
            />
            {search && (
              <button
                onClick={() => setSearch('')}
                className="absolute inset-y-0 right-2 my-auto p-1 text-slate-400 hover:text-slate-600"
              >
                <X size={13} />
              </button>
            )}
          </div>
          <select value={statusFilter} onChange={(e) => setStatusFilter(e.target.value as any)} className="input-field text-sm py-2">
            <option value="ALL">{t('storyList.filterAllStatus')}</option>
            <option value="PENDING_REVIEW">{t('status.PENDING_REVIEW')}</option>
            <option value="APPROVED">{t('status.APPROVED')}</option>
            <option value="REJECTED">{t('status.REJECTED')}</option>
            <option value="IN_PROGRESS">{t('status.IN_PROGRESS')}</option>
            <option value="DONE">{t('status.DONE')}</option>
            <option value="BLOCKED">{t('status.BLOCKED')}</option>
            <option value="CANCELLED">{t('status.CANCELLED')}</option>
          </select>
          <select value={priorityFilter} onChange={(e) => setPriorityFilter(e.target.value as any)} className="input-field text-sm py-2">
            <option value="ALL">{t('storyList.filterAllPriority')}</option>
            <option value="P0">{t('priority.P0')}</option>
            <option value="P1">{t('priority.P1')}</option>
            <option value="P2">{t('priority.P2')}</option>
            <option value="P3">{t('priority.P3')}</option>
          </select>
          <select value={typeFilter} onChange={(e) => setTypeFilter(e.target.value as any)} className="input-field text-sm py-2">
            <option value="ALL">{t('storyList.filterAllType')}</option>
            <option value="feature">{t('type.feature')}</option>
            <option value="bug">{t('type.bug')}</option>
            <option value="optimization">{t('type.optimization')}</option>
            <option value="refactor">{t('type.refactor')}</option>
            <option value="security">{t('type.security')}</option>
          </select>
        </div>
        {hasActiveFilters && (
          <div className="mt-2.5 pt-2.5 border-t border-slate-200 flex items-center justify-between">
            <span className="text-xs text-slate-500">{t('storyList.filtersApplied')}</span>
            <button
              onClick={clearFilters}
              className="text-xs text-primary hover:text-primary-hover font-medium flex items-center gap-1 transition"
            >
              <X size={11} /> {t('storyList.clearFilters')}
            </button>
          </div>
        )}
      </Card>

      {/* Content */}
      {viewMode === 'kanban' ? (
        <KanbanBoard stories={filteredStories} currentRole={currentRole} onSelectStory={onSelectStory} onRefresh={onRefresh} />
      ) : filteredStories.length === 0 ? (
        <Card>
          <NoResults
            title={t('storyList.noResults')}
            description={hasActiveFilters ? t('storyList.noResultsDesc') : t('common.noData')}
          />
        </Card>
      ) : viewMode === 'table' ? (
        <Card className="overflow-hidden">
          {/* 表格工具栏:密度切换 + 列显隐 */}
          <div className="flex items-center justify-between px-3 py-2 border-b border-slate-200 bg-slate-50/50">
            <div className="text-xs text-slate-500">
              点击列头排序 · 拖拽列边调整宽度
            </div>
            <div className="flex items-center gap-2">
              {/* 密度切换 */}
              <div className="flex items-center gap-1 bg-white border border-slate-200 rounded-md p-0.5">
                <Gauge size={12} className="text-slate-400 ml-1.5" />
                {(['compact', 'standard', 'comfortable'] as Density[]).map((d) => (
                  <button
                    key={d}
                    onClick={() => setDensity(d)}
                    className={`px-2 py-0.5 text-xs rounded transition ${
                      density === d ? 'bg-primary/10 text-primary font-medium' : 'text-slate-500 hover:text-slate-700'
                    }`}
                    title={`${d} 密度`}
                  >
                    {d === 'compact' ? '紧凑' : d === 'standard' ? '标准' : '宽松'}
                  </button>
                ))}
              </div>

              {/* 列显隐 */}
              <div className="relative" ref={columnToggleRef}>
                <button
                  onClick={() => setShowColumnToggle(!showColumnToggle)}
                  className="flex items-center gap-1.5 px-2 py-1 bg-white border border-slate-200 rounded-md text-xs text-slate-600 hover:text-slate-900 hover:border-slate-400 transition"
                >
                  <Columns3 size={13} />
                  <span>列</span>
                </button>
                {showColumnToggle && (
                  <div className="absolute right-0 top-full mt-1 w-44 bg-white border border-slate-200 rounded-md shadow-dropdown z-20 animate-fade-in-up py-1">
                    <div className="px-3 py-1.5 text-xs font-semibold text-slate-500 uppercase tracking-wider border-b border-slate-200">
                      显示列
                    </div>
                    {table.getAllLeafColumns().map((column) => (
                      <label
                        key={column.id}
                        className="flex items-center gap-2 px-3 py-1.5 text-sm text-slate-700 hover:bg-slate-50 cursor-pointer"
                      >
                        <input
                          type="checkbox"
                          checked={column.getIsVisible()}
                          onChange={column.getToggleVisibilityHandler()}
                          className="accent-primary"
                        />
                        <span>{typeof column.columnDef.header === 'string' ? column.columnDef.header : column.id}</span>
                      </label>
                    ))}
                  </div>
                )}
              </div>
            </div>
          </div>

          <div className="overflow-x-auto">
            <table className="w-full text-left border-collapse" style={{ minWidth: table.getTotalSize() }}>
              <thead>
                <tr className="border-b border-slate-200 bg-slate-50 text-slate-500 text-xs font-semibold uppercase tracking-wider">
                  {currentRole === 'human' && (
                    <th className="py-2.5 px-3 w-10" scope="col">
                      <input
                        type="checkbox"
                        className="accent-primary cursor-pointer"
                        checked={selectedIds.size === filteredStories.length && filteredStories.length > 0}
                        onChange={(e) => {
                          if (e.target.checked) setSelectedIds(new Set(filteredStories.map((s) => s.id)));
                          else setSelectedIds(new Set());
                        }}
                        aria-label="全选"
                      />
                    </th>
                  )}
                  {table.getHeaderGroups()[0]?.headers.map((header) => {
                    const sortDir = header.column.getIsSorted();
                    return (
                      <th
                        key={header.id}
                        scope="col"
                        className={`${densityConfig.header} text-xs font-semibold uppercase tracking-wider text-slate-500 select-none relative`}
                        style={{ width: header.getSize() }}
                      >
                        {header.column.getCanSort() ? (
                          <button
                            onClick={header.column.getToggleSortingHandler()}
                            className="flex items-center gap-1 hover:text-slate-900 transition"
                          >
                            {flexRender(header.column.columnDef.header, header.getContext())}
                            {sortDir === 'asc' ? (
                              <ArrowUp size={12} className="text-primary" />
                            ) : sortDir === 'desc' ? (
                              <ArrowDown size={12} className="text-primary" />
                            ) : (
                              <ArrowUpDown size={11} className="text-slate-300" />
                            )}
                          </button>
                        ) : (
                          flexRender(header.column.columnDef.header, header.getContext())
                        )}
                        {/* 列宽调整手柄 */}
                        {header.column.getCanResize() && (
                          <span
                            onMouseDown={header.getResizeHandler()}
                            onTouchStart={header.getResizeHandler()}
                            className="absolute right-0 top-0 h-full w-1 cursor-col-resize bg-slate-200 opacity-0 hover:opacity-100 transition-opacity"
                            style={{ transform: header.column.getIsResizing() ? 'translateX(0)' : 'none' }}
                          />
                        )}
                      </th>
                    );
                  })}
                </tr>
              </thead>
              <tbody className="divide-y divide-slate-200">
                {table.getRowModel().rows.map((row) => {
                  const story = row.original;
                  const isSelected = selectedIds.has(story.id);
                  return (
                    <tr
                      key={story.id}
                      className={`transition-colors duration-150 ${isSelected ? 'bg-primary/5' : 'hover:bg-slate-50'}`}
                    >
                      {currentRole === 'human' && (
                        <td className={`${densityConfig.cell}`}>
                          <input
                            type="checkbox"
                            checked={isSelected}
                            onChange={() => toggleSelect(story.id)}
                            className="accent-primary cursor-pointer"
                            aria-label={`选择 STORY-${story.id}`}
                          />
                        </td>
                      )}
                      {row.getVisibleCells().map((cell) => (
                        <td
                          key={cell.id}
                          className={`${densityConfig.cell} ${cell.column.id === 'title' ? 'cursor-pointer' : ''} ${cell.column.id === 'id' ? 'cursor-pointer' : ''}`}
                          onClick={() => {
                            if (cell.column.id === 'title' || cell.column.id === 'id') onSelectStory(story.id);
                          }}
                          style={{ width: cell.column.getSize() }}
                        >
                          {cell.column.id === 'title'
                            ? <span className="line-clamp-1">{highlightMatch(story.title)}</span>
                            : flexRender(cell.column.columnDef.cell, cell.getContext())}
                        </td>
                      ))}
                    </tr>
                  );
                })}
              </tbody>
            </table>
          </div>

          {/* Pagination */}
          <div className="flex items-center justify-between px-3 py-2.5 border-t border-slate-200 text-xs text-slate-600">
            <div className="text-xs text-slate-500">
              {t('storyList.paginationTotal', { total, page, totalPages })}
            </div>
            <div className="flex items-center gap-1">
              <button
                onClick={() => onPageChange(page - 1)}
                disabled={page <= 1}
                className="p-1.5 rounded-md disabled:opacity-30 hover:bg-slate-100 transition flex items-center"
                aria-label="上一页"
              >
                <ChevronLeft size={14} />
              </button>
              <span className="px-2 font-mono text-slate-700">{page} / {totalPages}</span>
              <button
                onClick={() => onPageChange(page + 1)}
                disabled={page >= totalPages}
                className="p-1.5 rounded-md disabled:opacity-30 hover:bg-slate-100 transition flex items-center"
                aria-label="下一页"
              >
                <ChevronRight size={14} />
              </button>
            </div>
          </div>
        </Card>
      ) : (
        <div className="grid grid-cols-1 sm:grid-cols-2 lg:grid-cols-3 gap-4">
          {filteredStories.map((story) => (
            <Card
              key={story.id}
              interactive
              onClick={() => onSelectStory(story.id)}
              className="p-4 space-y-3"
            >
              <div className="flex items-start justify-between gap-2">
                <StoryIdTag id={story.id} />
                <StatusBadge status={story.status} size="xs" withDot />
              </div>
              <div className="space-y-1.5">
                <h3 className="font-semibold text-slate-900 text-sm leading-snug line-clamp-2">{highlightMatch(story.title)}</h3>
                <p className="text-slate-500 text-xs line-clamp-2 leading-relaxed">{story.description}</p>
              </div>
              {story.tags.length > 0 && (
                <div className="flex flex-wrap gap-1">
                  {story.tags.slice(0, 3).map((tag) => <TagPill key={tag.id} tag={tag} size="xs" />)}
                  {story.tags.length > 3 && <span className="text-xs text-slate-400">+{story.tags.length - 3}</span>}
                </div>
              )}
              <div className="flex items-center justify-between pt-2 border-t border-slate-200 text-xs">
                <div className="flex gap-2 items-center">
                  <TypeBadge type={story.type} size="xs" />
                  <PriorityBadge priority={story.priority} size="xs" />
                  {story.estimate && <span className="text-slate-500 font-mono">{story.estimate}pt</span>}
                </div>
                {story.assignee && <span className="text-slate-500 font-mono">{story.assignee}</span>}
              </div>
            </Card>
          ))}
        </div>
      )}
    </div>
  );
};

export default StoryList;
