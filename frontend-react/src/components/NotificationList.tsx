// components/NotificationList.tsx — 通知列表页面
import { useState, useEffect, useCallback } from "react";
import { getNotifications, markNotificationRead, markAllRead, type NotifItem } from "@/lib/api";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import { CheckCheck, RefreshCw, BellOff } from "lucide-react";

const typeLabels: Record<string, string> = {
  application_new: "选题申请",
  application_approved: "申请通过",
  application_rejected: "申请拒绝",
  proposal_submitted: "开题报告",
  proposal_approved: "审核通过",
  proposal_returned: "审核退回",
  midterm_result: "中期检查",
  reviewer_assigned: "评阅分配",
  thesis_submitted: "论文提交",
  score_updated: "成绩更新",
  score_complete: "成绩出炉",
  defense_arranged: "答辩安排",
  appeal_new: "成绩申诉",
  appeal_resolved: "申诉结果",
  topic_published: "课题审核",
  topic_rejected: "课题审核",
  supervisor_changed: "导师变更",
  supervisor_assigned: "指导分配",
};

const typeColors: Record<string, string> = {
  application_new: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  application_approved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  application_rejected: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  proposal_submitted: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  proposal_approved: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  proposal_returned: "bg-yellow-100 text-yellow-800 dark:bg-yellow-900 dark:text-yellow-200",
  midterm_result: "bg-purple-100 text-purple-800 dark:bg-purple-900 dark:text-purple-200",
  reviewer_assigned: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
  thesis_submitted: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  score_updated: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  score_complete: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  defense_arranged: "bg-teal-100 text-teal-800 dark:bg-teal-900 dark:text-teal-200",
  appeal_new: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  appeal_resolved: "bg-blue-100 text-blue-800 dark:bg-blue-900 dark:text-blue-200",
  topic_published: "bg-green-100 text-green-800 dark:bg-green-900 dark:text-green-200",
  topic_rejected: "bg-red-100 text-red-800 dark:bg-red-900 dark:text-red-200",
  supervisor_changed: "bg-orange-100 text-orange-800 dark:bg-orange-900 dark:text-orange-200",
  supervisor_assigned: "bg-indigo-100 text-indigo-800 dark:bg-indigo-900 dark:text-indigo-200",
};

export default function NotificationList() {
  const [notifs, setNotifs] = useState<NotifItem[]>([]);
  const [page, setPage] = useState(1);
  const [total, setTotal] = useState(0);
  const [loading, setLoading] = useState(false);
  const perPage = 20;

  const fetchData = useCallback(async (p: number) => {
    setLoading(true);
    try {
      const res = await getNotifications(p, perPage);
      setNotifs(res.data);
      setTotal(res.total);
    } catch { /* ignore */ }
    setLoading(false);
  }, []);

  useEffect(() => { fetchData(page); }, [page, fetchData]);

  async function handleMarkOne(notifId: number) {
    await markNotificationRead(notifId);
    setNotifs(prev => prev.map(n => n.notif_id === notifId ? { ...n, is_read: true } : n));
  }

  async function handleMarkAll() {
    await markAllRead();
    setNotifs(prev => prev.map(n => ({ ...n, is_read: true })));
    fetchData(page);
  }

  const totalPages = Math.ceil(total / perPage);

  return (
    <div className="space-y-4">
      {/* 顶部操作栏 */}
      <div className="flex items-center justify-between">
        <h2 className="text-lg font-semibold">
          通知中心
          <span className="text-sm text-gray-400 dark:text-muted-foreground ml-2">共 {total} 条</span>
        </h2>
        <div className="flex items-center gap-2">
          <Button variant="outline" size="sm" onClick={handleMarkAll}>
            <CheckCheck className="h-4 w-4 mr-1" />
            全部已读
          </Button>
          <Button variant="ghost" size="sm" onClick={() => fetchData(page)} disabled={loading}>
            <RefreshCw className={`h-4 w-4 ${loading ? "animate-spin" : ""}`} />
          </Button>
        </div>
      </div>

      {/* 通知列表 */}
      {loading && notifs.length === 0 ? (
        <div className="text-center py-12 text-gray-400 dark:text-muted-foreground">加载中...</div>
      ) : notifs.length === 0 ? (
        <div className="text-center py-12 text-gray-400 dark:text-muted-foreground flex flex-col items-center gap-2">
          <BellOff className="h-12 w-12" />
          <p>暂无通知</p>
        </div>
      ) : (
        <div className="space-y-2">
          {notifs.map(n => (
            <div
              key={n.notif_id}
              onClick={() => !n.is_read && handleMarkOne(n.notif_id)}
              className={`p-4 rounded-lg border cursor-pointer transition-colors
                ${n.is_read
                  ? "bg-white dark:bg-card border-gray-200 dark:border-gray-700 hover:bg-gray-50 dark:hover:bg-muted"
                  : "bg-blue-50 dark:bg-blue-950 border-blue-200 dark:border-blue-800 hover:bg-blue-100 dark:hover:bg-blue-900"}`}
            >
              <div className="flex items-start justify-between gap-3">
                <div className="flex-1 min-w-0">
                  <div className="flex items-center gap-2 mb-1">
                    <span className="font-medium text-sm">{n.title}</span>
                    <Badge variant="secondary" className={`text-xs ${typeColors[n.notif_type] || "bg-gray-100 dark:bg-gray-800 text-gray-700 dark:text-gray-300"}`}>
                      {typeLabels[n.notif_type] || n.notif_type}
                    </Badge>
                    {!n.is_read && (
                      <span className="w-2 h-2 bg-blue-500 rounded-full flex-shrink-0" />
                    )}
                  </div>
                  <p className="text-sm text-gray-600 dark:text-gray-300">{n.content}</p>
                </div>
                <span className="text-xs text-gray-400 dark:text-muted-foreground whitespace-nowrap flex-shrink-0">
                  {new Date(n.created_at).toLocaleString("zh-CN")}
                </span>
              </div>
            </div>
          ))}
        </div>
      )}

      {/* 分页 */}
      {totalPages > 1 && (
        <div className="flex items-center justify-center gap-2 pt-2">
          <Button
            variant="outline" size="sm"
            disabled={page <= 1}
            onClick={() => setPage(p => p - 1)}
          >
            上一页
          </Button>
          <span className="text-sm text-gray-500 dark:text-muted-foreground">
            {page} / {totalPages}
          </span>
          <Button
            variant="outline" size="sm"
            disabled={page >= totalPages}
            onClick={() => setPage(p => p + 1)}
          >
            下一页
          </Button>
        </div>
      )}
    </div>
  );
}
