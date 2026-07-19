import React from 'react';
import { notificationApi, Notification } from '../api/client';
import { Bell, X, CheckCheck, BellOff, Loader2 } from 'lucide-react';
import { formatRelativeTime } from '../lib/constants';
import { EmptyState } from './ui';

export const NotificationBell: React.FC = () => {
  const [notifications, setNotifications] = React.useState<Notification[]>([]);
  const [open, setOpen] = React.useState(false);
  const [loading, setLoading] = React.useState(false);
  const dropdownRef = React.useRef<HTMLDivElement>(null);

  const fetchNotifications = React.useCallback(async () => {
    setLoading(true);
    try {
      const data = await notificationApi.list(true);
      setNotifications(data);
    } catch {
      // 静默失败
    } finally {
      setLoading(false);
    }
  }, []);

  React.useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // 点击外部关闭
  React.useEffect(() => {
    if (!open) return;
    const handler = (e: MouseEvent) => {
      if (dropdownRef.current && !dropdownRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, [open]);

  const handleMarkRead = async (id: number) => {
    await notificationApi.markRead(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const handleMarkAllRead = async () => {
    await Promise.all(notifications.map((n) => notificationApi.markRead(n.id)));
    setNotifications([]);
  };

  const unreadCount = notifications.length;

  return (
    <div className="relative" ref={dropdownRef}>
      <button
        onClick={() => { setOpen(!open); if (!open) fetchNotifications(); }}
        className={`relative p-2 rounded-md transition ${open ? 'bg-slate-100 text-slate-900' : 'text-slate-500 hover:text-slate-900 hover:bg-slate-100'}`}
        aria-label={`通知 (${unreadCount} 条未读)`}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 px-1 items-center justify-center text-xs font-semibold rounded-full bg-red-500 text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div className="absolute right-0 top-full mt-1 w-80 max-h-96 bg-white border border-slate-200 rounded-lg shadow-dropdown z-50 animate-fade-in-up overflow-hidden">
          {/* Header */}
          <div className="flex items-center justify-between p-3 border-b border-slate-200">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-slate-900">通知中心</span>
              {unreadCount > 0 && (
                <span className="px-1.5 py-0.5 rounded-full text-xs font-semibold bg-red-50 text-red-700">
                  {unreadCount} 未读
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="p-1 text-slate-400 hover:text-emerald-600 transition rounded-md hover:bg-slate-100"
                  title="全部已读"
                  aria-label="全部已读"
                >
                  <CheckCheck size={14} />
                </button>
              )}
              <button
                onClick={() => setOpen(false)}
                className="p-1 text-slate-400 hover:text-slate-900 transition rounded-md hover:bg-slate-100"
                aria-label="关闭"
              >
                <X size={14} />
              </button>
            </div>
          </div>

          {/* Content */}
          <div className="max-h-80 overflow-y-auto">
            {loading ? (
              <div className="p-6 flex flex-col items-center gap-2 text-slate-400">
                <Loader2 size={20} className="animate-spin text-primary" />
                <span className="text-xs">加载中...</span>
              </div>
            ) : notifications.length === 0 ? (
              <EmptyState
                icon={<BellOff size={22} />}
                title="暂无未读通知"
                description="新的需求审核与执行事件会显示在这里"
                className="py-10"
              />
            ) : (
              <div className="divide-y divide-slate-200">
                {notifications.map((n) => (
                  <div
                    key={n.id}
                    className="p-3 hover:bg-slate-50 space-y-1.5 transition group cursor-default"
                  >
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-medium text-slate-900 leading-snug">{n.title}</span>
                      <button
                        onClick={() => handleMarkRead(n.id)}
                        className="text-slate-400 hover:text-slate-900 shrink-0 opacity-0 group-hover:opacity-100 transition rounded p-0.5 hover:bg-slate-200"
                        title="标记已读"
                        aria-label="标记已读"
                      >
                        <X size={11} />
                      </button>
                    </div>
                    <p className="text-xs text-slate-500 leading-relaxed">{n.body}</p>
                    <span className="text-xs text-slate-400 font-mono">{formatRelativeTime(n.createdAt)}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
};
