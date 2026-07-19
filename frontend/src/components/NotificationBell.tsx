import React from 'react';
import { notificationApi, Notification } from '../api/client';
import { Bell, X } from 'lucide-react';

export const NotificationBell: React.FC = () => {
  const [notifications, setNotifications] = React.useState<Notification[]>([]);
  const [open, setOpen] = React.useState(false);
  const [loading] = React.useState(false);

  const fetchNotifications = React.useCallback(async () => {
    try {
      const data = await notificationApi.list(true);
      setNotifications(data);
    } catch {}
  }, []);

  React.useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 30000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  const handleMarkRead = async (id: number) => {
    await notificationApi.markRead(id);
    setNotifications((prev) => prev.filter((n) => n.id !== id));
  };

  const unreadCount = notifications.length;

  return (
    <div className="relative">
      <button
        onClick={() => { setOpen(!open); if (!open) fetchNotifications(); }}
        className="relative p-2 rounded-lg hover:bg-slate-800 text-slate-400 hover:text-white transition"
        aria-label={`通知 (${unreadCount} 条未读)`}
      >
        <Bell size={18} />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 min-w-4 px-1 items-center justify-center text-[9px] font-bold rounded-full bg-rose-500 text-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <>
          <div className="fixed inset-0 z-40" onClick={() => setOpen(false)} />
          <div className="absolute right-0 top-full mt-2 w-80 max-h-96 overflow-y-auto glass-panel rounded-xl border border-slate-800 shadow-2xl z-50">
            <div className="flex items-center justify-between p-3 border-b border-slate-800">
              <span className="text-sm font-bold text-white">通知中心</span>
              <button onClick={() => setOpen(false)} className="text-slate-400 hover:text-white">
                <X size={14} />
              </button>
            </div>
            {loading ? (
              <div className="p-4 text-center text-slate-500 text-xs">加载中...</div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-slate-500 text-xs">暂无未读通知</div>
            ) : (
              <div className="divide-y divide-slate-800">
                {notifications.map((n) => (
                  <div key={n.id} className="p-3 hover:bg-slate-800/30 space-y-1">
                    <div className="flex items-start justify-between gap-2">
                      <span className="text-xs font-semibold text-white">{n.title}</span>
                      <button onClick={() => handleMarkRead(n.id)} className="text-slate-500 hover:text-white shrink-0">
                        <X size={12} />
                      </button>
                    </div>
                    <p className="text-[11px] text-slate-400">{n.body}</p>
                    <span className="text-[10px] text-slate-500">{new Date(n.createdAt).toLocaleString()}</span>
                  </div>
                ))}
              </div>
            )}
          </div>
        </>
      )}
    </div>
  );
};
