import { Bell, Check, CheckCheck, Info } from 'lucide-react';
import { formatTimestampLabel } from '../../lib/validation';
import { NotificationRecord } from '../../types/platform';

interface NotificationsViewProps {
  notifications: NotificationRecord[];
  migration004Applied: boolean;
  onMarkRead: (id: string) => Promise<void>;
  onMarkAllRead: () => Promise<void>;
}

export function NotificationsView({
  notifications,
  migration004Applied,
  onMarkRead,
  onMarkAllRead,
}: NotificationsViewProps) {
  const unreadCount = notifications.filter((n) => !n.is_read).length;

  return (
    <div className="space-y-6">
      {!migration004Applied && (
        <div className="rounded-2xl bg-amber-50 border border-amber-200 p-4 flex items-start gap-3 text-xs text-amber-900">
          <Info className="w-4 h-4 text-amber-700 shrink-0 mt-0.5" />
          <p>
            Apply <code className="font-mono font-semibold">004_admin_developer_workflow.sql</code>{' '}
            in Supabase SQL Editor to enable persistent database notifications.
          </p>
        </div>
      )}

      <div className="rounded-2xl bg-white border border-slate-200 overflow-hidden">
        <div className="px-6 py-4 border-b border-slate-200 flex flex-wrap items-center justify-between gap-4">
          <div className="flex items-center gap-2.5">
            <Bell className="w-5 h-5 text-violet-700" />
            <div>
              <h2 className="font-display text-lg font-bold text-slate-950">Notifications</h2>
              <p className="text-xs text-slate-500">
                {unreadCount} unread notification{unreadCount === 1 ? '' : 's'}
              </p>
            </div>
          </div>

          {unreadCount > 0 && (
            <button
              type="button"
              onClick={() => void onMarkAllRead()}
              className="inline-flex items-center gap-1.5 px-3.5 py-2 text-xs font-semibold text-violet-700 bg-violet-50 hover:bg-violet-100 rounded-lg transition-colors"
            >
              <CheckCheck className="w-4 h-4" />
              <span>Mark All as Read</span>
            </button>
          )}
        </div>

        {notifications.length === 0 ? (
          <div className="p-10 text-center space-y-2">
            <Bell className="w-8 h-8 text-slate-300 mx-auto" />
            <p className="text-sm font-semibold text-slate-900">No Notifications Yet</p>
            <p className="text-xs text-slate-500 max-w-md mx-auto">
              Project stage updates, quotation notices, team assignments, and support replies will
              appear here.
            </p>
          </div>
        ) : (
          <ul className="divide-y divide-slate-100">
            {notifications.map((notif) => (
              <li
                key={notif.id}
                className={`px-6 py-4 flex flex-col sm:flex-row sm:items-center justify-between gap-4 ${
                  notif.is_read ? 'bg-white' : 'bg-violet-50/40'
                }`}
              >
                <div className="space-y-1">
                  <div className="flex items-center gap-2">
                    {!notif.is_read && (
                      <span className="w-2 h-2 rounded-full bg-violet-600 shrink-0" />
                    )}
                    <p className="text-sm font-bold text-slate-950">{notif.title}</p>
                    <span className="font-mono text-[10px] text-slate-500 uppercase">
                      {notif.event_type}
                    </span>
                  </div>
                  <p className="text-xs text-slate-600 leading-relaxed">{notif.body}</p>
                  <p className="font-mono text-[11px] text-slate-400">
                    {formatTimestampLabel(notif.created_at)}
                  </p>
                </div>

                {!notif.is_read && (
                  <button
                    type="button"
                    onClick={() => void onMarkRead(notif.id)}
                    className="inline-flex items-center gap-1.5 px-3 py-1.5 text-xs font-semibold text-slate-700 border border-slate-200 rounded-lg hover:bg-slate-50 self-start sm:self-auto shrink-0"
                  >
                    <Check className="w-3.5 h-3.5" />
                    <span>Mark Read</span>
                  </button>
                )}
              </li>
            ))}
          </ul>
        )}
      </div>
    </div>
  );
}
