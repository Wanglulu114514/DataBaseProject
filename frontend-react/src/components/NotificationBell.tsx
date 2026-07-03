// components/NotificationBell.tsx — 通知铃铛（轮询未读数）
import { useState, useEffect, useCallback } from "react";
import { Bell } from "lucide-react";
import { Button } from "@/components/ui/button";
import { Popover, PopoverContent, PopoverTrigger } from "@/components/ui/popover";
import { getNotifications, getUnreadCount, markAllRead, markNotificationRead, type NotifItem } from "@/lib/api";
import { useAuth } from "@/lib/auth";

export default function NotificationBell() {
  const { user } = useAuth();
  const [unread, setUnread] = useState(0);
  const [open, setOpen] = useState(false);
  const [items, setItems] = useState<NotifItem[]>([]);

  const fetchUnread = useCallback(async () => {
    try { const { count } = await getUnreadCount(); setUnread(count); } catch { /* ignore */ }
  }, []);

  useEffect(() => {
    if (!user) return;
    fetchUnread();
    const timer = setInterval(fetchUnread, 30000);
    return () => clearInterval(timer);
  }, [user, fetchUnread]);

  useEffect(() => {
    if (open) { getNotifications(1, 10).then(r => setItems(r.data)).catch(() => {}); }
  }, [open]);

  async function handleMarkOne(notifId: number) {
    await markNotificationRead(notifId);
    setItems(prev => prev.map(n => n.notif_id === notifId ? { ...n, is_read: true } : n));
    fetchUnread();
  }

  async function handleMarkAll() {
    await markAllRead();
    setItems(prev => prev.map(n => ({ ...n, is_read: true })));
    setUnread(0);
  }

  if (!user) return null;

  return (
    <Popover open={open} onOpenChange={setOpen}>
      <PopoverTrigger asChild>
        <Button variant="outline" size="sm"
          className="relative bg-white dark:bg-gray-800 text-gray-800 dark:text-gray-100 hover:bg-gray-100 dark:hover:bg-gray-700">
          <Bell className="h-4 w-4" />
          {unread > 0 && (
            <span className="absolute -top-1 -right-1 bg-red-500 text-white text-xs
              rounded-full h-5 w-5 flex items-center justify-center">
              {unread > 99 ? "99+" : unread}
            </span>
          )}
        </Button>
      </PopoverTrigger>
      <PopoverContent className="w-80 p-0" align="end">
        <div className="flex items-center justify-between px-4 py-2 border-b">
          <span className="font-semibold text-sm">通知</span>
          {unread > 0 && (
            <button onClick={handleMarkAll} className="text-xs text-blue-600 hover:underline">
              全部已读
            </button>
          )}
        </div>
        <div className="max-h-64 overflow-y-auto">
          {items.length === 0 ? (
            <p className="text-gray-400 dark:text-muted-foreground text-sm px-4 py-8 text-center">暂无通知</p>
          ) : (
            items.map(n => (
              <div key={n.notif_id}
                onClick={() => handleMarkOne(n.notif_id)}
                className={`px-4 py-3 border-b last:border-b-0 cursor-pointer
                  hover:bg-gray-50 dark:hover:bg-muted ${n.is_read ? "" : "bg-blue-50 dark:bg-blue-950"}`}>
                <p className="text-sm font-medium">{n.title}</p>
                <p className="text-xs text-gray-500 dark:text-muted-foreground mt-1">{n.content}</p>
                <p className="text-xs text-gray-400 dark:text-muted-foreground mt-1">
                  {new Date(n.created_at).toLocaleString("zh-CN")}
                </p>
              </div>
            ))
          )}
        </div>
      </PopoverContent>
    </Popover>
  );
}
