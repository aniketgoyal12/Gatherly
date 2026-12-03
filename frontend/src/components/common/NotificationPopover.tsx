import React, { useCallback, useEffect, useRef, useState } from 'react';
import { Link, useLocation } from 'react-router-dom';
import { apiClient } from '@/api/client';
import { useAuth } from '@/context/AuthContext';
import type { ApiResponse, NotificationItem } from '@/types';
import { Bell, Check, CheckCheck, ExternalLink } from 'lucide-react';

interface NotificationPopoverProps {
  buttonClassName?: string;
}

export const NotificationPopover: React.FC<NotificationPopoverProps> = ({ buttonClassName }) => {
  const { isAuthenticated } = useAuth();
  const location = useLocation();

  const [open, setOpen] = useState(false);
  const [notifications, setNotifications] = useState<NotificationItem[]>([]);
  const [unreadCount, setUnreadCount] = useState(0);
  const [loading, setLoading] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);

  const loadNotifications = useCallback(async () => {
    if (!isAuthenticated) {
      setNotifications([]);
      setUnreadCount(0);
      return;
    }
    setLoading(true);
    try {
      const res = await apiClient.get<
        ApiResponse<{ notifications: NotificationItem[]; unreadCount?: number }>
      >('/notifications');
      const list = res.data?.data?.notifications || [];
      const computedUnread =
        typeof res.data?.data?.unreadCount === 'number'
          ? res.data.data.unreadCount
          : list.filter((n) => n.readStatus === false).length;
      setNotifications(list);
      setUnreadCount(computedUnread);
    } catch {
      // Non-blocking header utility
    } finally {
      setLoading(false);
    }
  }, [isAuthenticated]);

  useEffect(() => {
    loadNotifications();
  }, [loadNotifications, location.pathname]);

  useEffect(() => {
    setOpen(false);
  }, [location.pathname]);

  useEffect(() => {
    if (!open) return;
    const handleOutside = (e: MouseEvent) => {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    };
    const handleEscape = (e: KeyboardEvent) => {
      if (e.key === 'Escape') setOpen(false);
    };
    document.addEventListener('mousedown', handleOutside);
    window.addEventListener('keydown', handleEscape);
    return () => {
      document.removeEventListener('mousedown', handleOutside);
      window.removeEventListener('keydown', handleEscape);
    };
  }, [open]);

  const handleMarkRead = async (nId: string) => {
    setNotifications((prev) =>
      prev.map((item) => ((item._id || item.id) === nId ? { ...item, readStatus: true } : item))
    );
    setUnreadCount((prev) => Math.max(0, prev - 1));
    try {
      await apiClient.patch(`/notifications/${nId}/read`);
    } catch {
      loadNotifications();
    }
  };

  const handleMarkAllRead = async () => {
    setNotifications((prev) => prev.map((item) => ({ ...item, readStatus: true })));
    setUnreadCount(0);
    try {
      await apiClient.patch('/notifications/read-all');
    } catch {
      loadNotifications();
    }
  };

  if (!isAuthenticated) return null;

  return (
    <div className="relative" ref={containerRef}>
      <button
        type="button"
        onClick={() => {
          const next = !open;
          setOpen(next);
          if (next) loadNotifications();
        }}
        aria-expanded={open}
        aria-haspopup="dialog"
        aria-label={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
        title={unreadCount > 0 ? `${unreadCount} unread notifications` : 'Notifications'}
        className={
          buttonClassName ||
          'relative p-2 rounded-full text-navy-700 hover:text-navy-950 hover:bg-cream-200 transition-colors cursor-pointer'
        }
      >
        <Bell className="w-4 h-4" />
        {unreadCount > 0 && (
          <span className="absolute -top-0.5 -right-0.5 min-w-[16px] h-4 px-1 rounded-full bg-coral-500 text-white text-[9px] font-black flex items-center justify-center">
            {unreadCount > 9 ? '9+' : unreadCount}
          </span>
        )}
      </button>

      {open && (
        <div
          role="dialog"
          aria-label="Recent notifications"
          className="absolute right-0 mt-2 w-80 sm:w-96 rounded-2xl bg-cream-50 border border-cream-300 shadow-2xl overflow-hidden z-50"
        >
          <div className="px-4 py-3 bg-cream-100 border-b border-cream-200 flex items-center justify-between gap-2">
            <div>
              <span className="text-xs font-black text-navy-950 block">Notifications</span>
              <span className="text-[10px] font-semibold text-navy-500">
                {unreadCount > 0 ? `${unreadCount} unread alert(s)` : 'All caught up'}
              </span>
            </div>
            {unreadCount > 0 && (
              <button
                type="button"
                onClick={handleMarkAllRead}
                className="inline-flex items-center gap-1 text-[11px] font-bold text-coral-600 hover:underline cursor-pointer"
              >
                <CheckCheck className="w-3.5 h-3.5" />
                <span>Mark all read</span>
              </button>
            )}
          </div>

          <div className="max-h-80 overflow-y-auto divide-y divide-cream-200">
            {loading && notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-navy-500">Loading alerts...</div>
            ) : notifications.length === 0 ? (
              <div className="p-6 text-center text-xs text-navy-500">
                No notifications yet. Activity updates will appear here.
              </div>
            ) : (
              notifications.slice(0, 6).map((item) => {
                const nId = item._id || item.id || '';
                const isUnread = item.readStatus === false;
                return (
                  <div
                    key={nId}
                    className={`p-3.5 text-xs transition-colors flex items-start justify-between gap-2.5 ${
                      isUnread ? 'bg-coral-50/40 dark:bg-coral-500/10' : 'hover:bg-cream-100'
                    }`}
                  >
                    <div className="space-y-0.5 min-w-0 flex-1">
                      <div className="flex items-center gap-1.5">
                        {isUnread && (
                          <span className="w-1.5 h-1.5 rounded-full bg-coral-500 shrink-0" />
                        )}
                        <p className="font-bold text-navy-950 truncate">{item.title}</p>
                      </div>
                      {(item.message || item.body) && (
                        <p className="text-[11px] text-navy-600 line-clamp-2 leading-relaxed">
                          {item.message || item.body}
                        </p>
                      )}
                      {item.createdAt && (
                        <span className="text-[10px] text-navy-400 block">
                          {new Date(item.createdAt).toLocaleString([], {
                            month: 'short',
                            day: 'numeric',
                            hour: '2-digit',
                            minute: '2-digit',
                          })}
                        </span>
                      )}
                    </div>

                    {isUnread && nId && (
                      <button
                        type="button"
                        onClick={() => handleMarkRead(nId)}
                        title="Mark as read"
                        className="p-1 rounded-lg text-navy-500 hover:text-emerald-600 hover:bg-cream-200 transition-colors cursor-pointer shrink-0"
                      >
                        <Check className="w-3.5 h-3.5" />
                      </button>
                    )}
                  </div>
                );
              })
            )}
          </div>

          <Link
            to="/notifications"
            onClick={() => setOpen(false)}
            className="flex items-center justify-center gap-1.5 py-2.5 bg-cream-100 border-t border-cream-200 text-xs font-bold text-coral-600 hover:bg-cream-200 transition-colors"
          >
            <span>Open Notifications Center</span>
            <ExternalLink className="w-3 h-3" />
          </Link>
        </div>
      )}
    </div>
  );
};

export default NotificationPopover;
