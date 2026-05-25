import { useState, useEffect, useRef, useCallback } from 'react';
import { Bell, CheckCheck, Trash2, X } from 'lucide-react';
import { api } from '../lib/api';
import toast from 'react-hot-toast';
import { cn } from '../lib/utils';

interface NotificationItem {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

function timeAgo(dateStr: string): string {
  const diff = Date.now() - new Date(dateStr).getTime();
  const mins = Math.floor(diff / 60000);
  const hours = Math.floor(diff / 3600000);
  const days = Math.floor(diff / 86400000);
  if (mins < 1) return 'Just now';
  if (mins < 60) return `${mins}m ago`;
  if (hours < 24) return `${hours}h ago`;
  return `${days}d ago`;
}

function typeEmoji(type: string): string {
  switch (type?.toUpperCase()) {
    case 'LOW_STOCK': return '📦';
    case 'EXPIRY_ALERT': return '⏰';
    case 'WARNING': return '⚠️';
    case 'ERROR': return '🔴';
    case 'SUCCESS': return '✅';
    case 'NEW_ORDER': return '🛒';
    case 'PAYMENT_ALERT': return '💳';
    default: return '🔔';
  }
}

export default function NotificationBell() {
  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [clearing, setClearing] = useState(false);
  const panelRef = useRef<HTMLDivElement>(null);

  const fetchNotifications = useCallback(async () => {
    try {
      const res = await api.get('/notifications');
      const d = res.data?.data;
      setNotifications(d?.notifications ?? []);
      setUnreadCount(d?.unreadCount ?? 0);
    } catch {
      // silent — network errors shouldn't break the UI
    }
  }, []);

  // Initial fetch + polling every 60 s
  useEffect(() => {
    fetchNotifications();
    const interval = setInterval(fetchNotifications, 60000);
    return () => clearInterval(interval);
  }, [fetchNotifications]);

  // Close panel on outside click
  useEffect(() => {
    const handler = (e: MouseEvent) => {
      if (panelRef.current && !panelRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    document.addEventListener('mousedown', handler);
    return () => document.removeEventListener('mousedown', handler);
  }, []);

  const handleBellClick = () => {
    const next = !open;
    setOpen(next);
    if (next) fetchNotifications();
  };

  const handleMarkOneRead = async (id: string) => {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) => n.id === id ? { ...n, isRead: true, readAt: new Date().toISOString() } : n)
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await api.put(`/notifications/${id}/read`);
    } catch {
      fetchNotifications(); // revert on error
      toast.error('Failed to mark as read');
    }
  };

  const handleMarkAllRead = async () => {
    // Optimistic update
    setNotifications((prev) =>
      prev.map((n) => ({ ...n, isRead: true, readAt: new Date().toISOString() }))
    );
    setUnreadCount(0);
    try {
      await api.put('/notifications/read-all');
    } catch {
      fetchNotifications();
      toast.error('Failed to mark all as read');
    }
  };

  const handleDeleteOne = async (id: string, e: React.MouseEvent) => {
    e.stopPropagation();
    const target = notifications.find((n) => n.id === id);
    // Optimistic update
    setNotifications((prev) => prev.filter((n) => n.id !== id));
    if (target && !target.isRead) setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await api.delete(`/notifications/${id}`);
    } catch {
      fetchNotifications();
      toast.error('Failed to delete notification');
    }
  };

  const handleClearAll = async () => {
    if (!window.confirm('Clear all notifications? This cannot be undone.')) return;
    setClearing(true);
    // Optimistic update
    setNotifications([]);
    setUnreadCount(0);
    try {
      await api.delete('/notifications/clear-all');
    } catch {
      fetchNotifications();
      toast.error('Failed to clear notifications');
    } finally {
      setClearing(false);
    }
  };

  return (
    <div ref={panelRef} className="relative">
      {/* Bell button */}
      <button
        onClick={handleBellClick}
        className={cn(
          'relative rounded-lg p-2 transition-colors',
          open ? 'bg-indigo-50 text-indigo-600' : 'text-gray-500 hover:bg-gray-100'
        )}
        title="Notifications"
      >
        <Bell className="h-5 w-5" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 flex h-4 w-4 items-center justify-center rounded-full bg-red-500 text-[10px] font-bold text-white border-2 border-white">
            {unreadCount > 99 ? '99+' : unreadCount}
          </span>
        )}
      </button>

      {/* Dropdown panel */}
      {open && (
        <div className="absolute right-0 top-full z-50 mt-2 w-96 max-w-[95vw] overflow-hidden rounded-xl border border-gray-200 bg-white shadow-2xl">

          {/* Panel header */}
          <div className="flex items-center justify-between border-b bg-gray-50 px-4 py-3">
            <div className="flex items-center gap-2">
              <span className="text-sm font-semibold text-gray-900">Notifications</span>
              {unreadCount > 0 && (
                <span className="rounded-full bg-red-500 px-2 py-0.5 text-xs font-semibold text-white">
                  {unreadCount} new
                </span>
              )}
            </div>
            <div className="flex items-center gap-1">
              {unreadCount > 0 && (
                <button
                  onClick={handleMarkAllRead}
                  className="flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-indigo-600 hover:bg-indigo-50 hover:text-indigo-800 transition-colors"
                >
                  <CheckCheck className="h-3.5 w-3.5" />
                  Mark all read
                </button>
              )}
              {notifications.length > 0 && (
                <button
                  onClick={handleClearAll}
                  disabled={clearing}
                  className="flex items-center gap-1 rounded px-2 py-1 text-xs font-medium text-red-500 hover:bg-red-50 hover:text-red-700 transition-colors disabled:opacity-50"
                >
                  <Trash2 className="h-3.5 w-3.5" />
                  {clearing ? 'Clearing…' : 'Clear all'}
                </button>
              )}
            </div>
          </div>

          {/* Notification list */}
          <div className="max-h-96 overflow-y-auto">
            {notifications.length === 0 ? (
              <div className="py-12 text-center text-gray-400">
                <Bell className="mx-auto mb-2 h-8 w-8 opacity-30" />
                <p className="text-sm">No notifications</p>
              </div>
            ) : (
              notifications.map((notif) => (
                <div
                  key={notif.id}
                  onClick={() => !notif.isRead && handleMarkOneRead(notif.id)}
                  className={cn(
                    'group relative flex items-start gap-3 border-b px-4 py-3 last:border-0 transition-colors',
                    notif.isRead
                      ? 'cursor-default bg-white hover:bg-gray-50'
                      : 'cursor-pointer bg-indigo-50/60 hover:bg-indigo-50'
                  )}
                >
                  {/* Type icon */}
                  <span className="mt-0.5 flex-shrink-0 text-base">{typeEmoji(notif.type)}</span>

                  {/* Content */}
                  <div className="min-w-0 flex-1 pr-6">
                    <p className={cn('text-sm', notif.isRead ? 'text-gray-700' : 'font-semibold text-gray-900')}>
                      {notif.title}
                    </p>
                    <p className="mt-0.5 text-xs leading-relaxed text-gray-500 break-words">
                      {notif.message}
                    </p>
                    <p className="mt-1 text-xs text-gray-400">
                      {timeAgo(notif.createdAt)}
                      {!notif.isRead && (
                        <span className="ml-2 font-semibold text-indigo-600">• New</span>
                      )}
                    </p>
                  </div>

                  {/* Unread dot */}
                  {!notif.isRead && (
                    <span className="mt-1.5 h-2 w-2 flex-shrink-0 rounded-full bg-indigo-500" />
                  )}

                  {/* Delete button — visible on row hover via group */}
                  <button
                    onClick={(e) => handleDeleteOne(notif.id, e)}
                    title="Delete notification"
                    className="absolute right-2 top-2 rounded p-1 text-gray-400 opacity-0 transition-all group-hover:opacity-100 hover:bg-red-50 hover:text-red-500"
                  >
                    <X className="h-3.5 w-3.5" />
                  </button>
                </div>
              ))
            )}
          </div>

          {/* Panel footer */}
          {notifications.length > 0 && (
            <div className="border-t bg-gray-50 px-4 py-2.5 text-center">
              <span className="text-xs text-gray-400">
                {notifications.length} notification{notifications.length !== 1 ? 's' : ''}
                {unreadCount > 0 ? ` · ${unreadCount} unread` : ' · All read'}
              </span>
            </div>
          )}
        </div>
      )}
    </div>
  );
}
