import { useQuery, useMutation, useQueryClient } from '@tanstack/react-query';
import { api, apiError } from '../../lib/api';
import { formatDate } from '../../lib/utils';
import { Bell, CheckCheck, Trash2, X, ShoppingCart, Package, AlertTriangle, Info, Clock } from 'lucide-react';
import toast from 'react-hot-toast';

interface Notification {
  id: string;
  title: string;
  message: string;
  type: string;
  isRead: boolean;
  readAt?: string | null;
  createdAt: string;
}

const typeIcon = (type: string) => {
  switch (type?.toUpperCase()) {
    case 'NEW_ORDER':       return <ShoppingCart className="h-4 w-4 text-blue-500" />;
    case 'LOW_STOCK':       return <Package className="h-4 w-4 text-amber-500" />;
    case 'EXPIRY_ALERT':    return <Clock className="h-4 w-4 text-orange-500" />;
    case 'WARNING':         return <AlertTriangle className="h-4 w-4 text-orange-500" />;
    case 'PAYMENT_ALERT':   return <AlertTriangle className="h-4 w-4 text-red-500" />;
    default:                return <Info className="h-4 w-4 text-gray-400" />;
  }
};

export default function Notifications() {
  const qc = useQueryClient();

  const { data, isLoading } = useQuery({
    queryKey: ['notifications'],
    queryFn: () => api.get('/notifications'),
  });

  const markAllMutation = useMutation({
    mutationFn: () => api.put('/notifications/read-all'),
    onSuccess: () => {
      toast.success('All notifications marked as read');
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const markOneMutation = useMutation({
    mutationFn: (id: string) => api.put(`/notifications/${id}/read`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
    onError: (err) => toast.error(apiError(err)),
  });

  const deleteOneMutation = useMutation({
    mutationFn: (id: string) => api.delete(`/notifications/${id}`),
    onSuccess: () => qc.invalidateQueries({ queryKey: ['notifications'] }),
    onError: (err) => toast.error(apiError(err)),
  });

  const clearAllMutation = useMutation({
    mutationFn: () => api.delete('/notifications/clear-all'),
    onSuccess: () => {
      toast.success('All notifications cleared');
      qc.invalidateQueries({ queryKey: ['notifications'] });
    },
    onError: (err) => toast.error(apiError(err)),
  });

  const handleClearAll = () => {
    if (!window.confirm('Clear all notifications? This cannot be undone.')) return;
    clearAllMutation.mutate();
  };

  const responseData = data?.data?.data;
  const notifications: Notification[] = responseData?.notifications ?? [];
  const unread = responseData?.unreadCount ?? notifications.filter((n) => !n.isRead).length;

  return (
    <div className="p-6 max-w-2xl mx-auto">
      <div className="flex items-center justify-between mb-6">
        <div>
          <h1 className="text-2xl font-bold text-gray-900">Notifications</h1>
          <p className="text-gray-500 text-sm mt-1">
            {unread > 0 ? `${unread} unread` : 'All caught up'}
          </p>
        </div>
        <div className="flex items-center gap-2">
          {unread > 0 && (
            <button
              onClick={() => markAllMutation.mutate()}
              disabled={markAllMutation.isPending}
              className="flex items-center gap-2 px-4 py-2 bg-indigo-600 text-white rounded-xl text-sm hover:bg-indigo-700 disabled:opacity-60"
            >
              <CheckCheck className="h-4 w-4" /> Mark all read
            </button>
          )}
          {notifications.length > 0 && (
            <button
              onClick={handleClearAll}
              disabled={clearAllMutation.isPending}
              className="flex items-center gap-2 px-4 py-2 bg-red-50 text-red-600 border border-red-200 rounded-xl text-sm hover:bg-red-100 disabled:opacity-60"
            >
              <Trash2 className="h-4 w-4" />
              {clearAllMutation.isPending ? 'Clearing…' : 'Clear all'}
            </button>
          )}
        </div>
      </div>

      <div className="bg-white rounded-xl border overflow-hidden">
        {isLoading ? (
          Array.from({ length: 5 }).map((_, i) => (
            <div key={i} className="px-5 py-4 border-b last:border-0">
              <div className="h-4 bg-gray-100 rounded animate-pulse w-3/4 mb-2" />
              <div className="h-3 bg-gray-100 rounded animate-pulse w-1/2" />
            </div>
          ))
        ) : notifications.length === 0 ? (
          <div className="py-16 text-center text-gray-400">
            <Bell className="h-10 w-10 mx-auto mb-2 opacity-30" />
            <p className="text-sm">No notifications</p>
          </div>
        ) : (
          notifications.map((n) => (
            <div
              key={n.id}
              className={`group relative flex items-start gap-4 px-5 py-4 border-b last:border-0 transition-colors ${
                n.isRead ? 'bg-white hover:bg-gray-50' : 'bg-indigo-50/50 hover:bg-indigo-50'
              }`}
            >
              <div className="mt-0.5 flex-shrink-0">{typeIcon(n.type)}</div>
              <div className="flex-1 min-w-0 pr-16">
                <p className={`text-sm ${n.isRead ? 'text-gray-700' : 'font-semibold text-gray-900'}`}>
                  {n.title}
                </p>
                <p className="text-xs text-gray-500 mt-0.5">{n.message}</p>
                <p className="text-xs text-gray-400 mt-1">{formatDate(n.createdAt)}</p>
              </div>

              {/* Action buttons — always in flow on the right */}
              <div className="absolute right-4 top-1/2 -translate-y-1/2 flex items-center gap-1 opacity-0 group-hover:opacity-100 transition-opacity">
                {!n.isRead && (
                  <button
                    onClick={() => markOneMutation.mutate(n.id)}
                    disabled={markOneMutation.isPending}
                    className="rounded px-2 py-1 text-xs text-indigo-600 hover:bg-indigo-100 disabled:opacity-50 whitespace-nowrap"
                    title="Mark as read"
                  >
                    Mark read
                  </button>
                )}
                <button
                  onClick={() => deleteOneMutation.mutate(n.id)}
                  disabled={deleteOneMutation.isPending}
                  className="rounded p-1 text-gray-400 hover:bg-red-50 hover:text-red-500 disabled:opacity-50"
                  title="Delete notification"
                >
                  <X className="h-4 w-4" />
                </button>
              </div>

              {/* Unread indicator dot */}
              {!n.isRead && (
                <span className="absolute left-1.5 top-1/2 -translate-y-1/2 h-2 w-2 rounded-full bg-indigo-500" />
              )}
            </div>
          ))
        )}
      </div>
    </div>
  );
}
