// pages/admin/OperationLogs.tsx — 操作日志查看（管理员端）
import { useState, useEffect, useCallback } from "react";
import { getOperationLogs } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Button } from "@/components/ui/button";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";

interface LogEntry {
  log_id: number;
  operator_id: string;
  action: string;
  target_type: string | null;
  target_id: string | null;
  detail: any;
  ip_address: string | null;
  created_at: string;
}

const TARGET_TYPES = [
  "", "student", "teacher", "admin", "topic", "proposal",
  "midterm_check", "thesis", "score", "defense_arrangement",
  "defense_score_detail", "grade_appeal", "major", "class_info",
  "deadline", "session", "user",
];

function actionBadgeClass(action: string): string {
  if (action.startsWith("trigger.")) return "bg-purple-100 text-purple-700 border-purple-200";
  if (action.includes("delete")) return "bg-red-100 text-red-700 border-red-200";
  if (action.includes("create") || action.includes("upload")) return "bg-green-100 text-green-700 border-green-200";
  if (action.includes("update") || action.includes("review") || action.includes("assign")) return "bg-blue-100 text-blue-700 border-blue-200";
  if (action.includes("login") || action.includes("activate")) return "bg-cyan-100 text-cyan-700 border-cyan-200";
  return "bg-gray-100 text-gray-700 border-gray-200";
}

function operatorLabel(op: string): string {
  const [role, id] = op.split(":");
  const roleMap: Record<string, string> = {
    student: "学生", teacher: "教师", admin: "管理员", system: "系统", anonymous: "匿名", "?": "未知",
  };
  return `${roleMap[role] || role}:${id}`;
}

export default function OperationLogs() {
  const [data, setData] = useState<LogEntry[]>([]);
  const [total, setTotal] = useState(0);
  const [page, setPage] = useState(1);
  const [perPage] = useState(30);
  const [pages, setPages] = useState(0);
  const [loading, setLoading] = useState(true);
  const [err, setErr] = useState("");

  // 筛选
  const [actionFilter, setActionFilter] = useState("");
  const [operatorFilter, setOperatorFilter] = useState("");
  const [targetTypeFilter, setTargetTypeFilter] = useState("");
  const [expandedId, setExpandedId] = useState<number | null>(null);

  const fetchLogs = useCallback(async () => {
    setLoading(true);
    setErr("");
    try {
      const res = await getOperationLogs({
        page, perPage,
        action: actionFilter || undefined,
        operator: operatorFilter || undefined,
        target_type: targetTypeFilter || undefined,
      });
      setData(res.data);
      setTotal(res.total);
      setPages(res.pages);
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, [page, perPage, actionFilter, operatorFilter, targetTypeFilter]);

  useEffect(() => { fetchLogs(); }, [fetchLogs]);

  function doSearch() {
    setPage(1);
    fetchLogs();
  }

  function resetFilters() {
    setActionFilter("");
    setOperatorFilter("");
    setTargetTypeFilter("");
    setPage(1);
  }

  return (
    <div className="space-y-4">
      <Card>
        <CardHeader>
          <CardTitle>操作日志</CardTitle>
        </CardHeader>
        <CardContent className="space-y-4">
          {/* 筛选栏 */}
          <div className="flex flex-wrap gap-3 items-end">
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">操作动作</label>
              <Input
                placeholder="如: student.update"
                value={actionFilter}
                onChange={(e) => setActionFilter(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && doSearch()}
                className="w-48"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">操作者</label>
              <Input
                placeholder="如: admin:1"
                value={operatorFilter}
                onChange={(e) => setOperatorFilter(e.target.value)}
                onKeyDown={(e) => e.key === "Enter" && doSearch()}
                className="w-36"
              />
            </div>
            <div className="space-y-1">
              <label className="text-xs text-muted-foreground">目标类型</label>
              <Select
                value={targetTypeFilter || "all"}
                onValueChange={(v) => setTargetTypeFilter(v === "all" ? "" : v)}
              >
                <SelectTrigger className="w-40">
                  <SelectValue placeholder="全部" />
                </SelectTrigger>
                <SelectContent>
                  <SelectItem value="all">全部</SelectItem>
                  {TARGET_TYPES.filter(Boolean).map((t) => (
                    <SelectItem key={t} value={t}>{t}</SelectItem>
                  ))}
                </SelectContent>
              </Select>
            </div>
            <Button size="sm" onClick={doSearch}>查询</Button>
            <Button size="sm" variant="outline" onClick={resetFilters}>重置</Button>
            <span className="text-sm text-muted-foreground ml-auto">
              共 {total} 条
            </span>
          </div>

          {err && (
            <Alert variant="destructive">
              <AlertDescription>{err}</AlertDescription>
            </Alert>
          )}

          {loading ? (
            <Spinner />
          ) : (
            <>
              {/* 日志表格 */}
              <div className="rounded-md border overflow-x-auto">
                <Table>
                  <TableHeader>
                    <TableRow>
                      <TableHead className="w-16">ID</TableHead>
                      <TableHead className="w-28">操作者</TableHead>
                      <TableHead className="w-48">动作</TableHead>
                      <TableHead className="w-32">目标类型</TableHead>
                      <TableHead className="w-24">目标ID</TableHead>
                      <TableHead>详情</TableHead>
                      <TableHead className="w-32">IP</TableHead>
                      <TableHead className="w-36">时间</TableHead>
                    </TableRow>
                  </TableHeader>
                  <TableBody>
                    {data.length === 0 ? (
                      <TableRow>
                        <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                          暂无日志记录
                        </TableCell>
                      </TableRow>
                    ) : (
                      data.map((log) => (
                        <TableRow key={log.log_id}>
                          <TableCell className="text-xs text-muted-foreground">{log.log_id}</TableCell>
                          <TableCell className="text-xs font-medium">{operatorLabel(log.operator_id)}</TableCell>
                          <TableCell>
                            <Badge variant="outline" className={`text-xs ${actionBadgeClass(log.action)}`}>
                              {log.action}
                            </Badge>
                          </TableCell>
                          <TableCell className="text-xs">{log.target_type || "-"}</TableCell>
                          <TableCell className="text-xs font-mono">{log.target_id || "-"}</TableCell>
                          <TableCell className="text-xs max-w-xs">
                            {log.detail ? (
                              <div>
                                <span
                                  className="cursor-pointer text-blue-600 hover:underline"
                                  onClick={() => setExpandedId(expandedId === log.log_id ? null : log.log_id)}
                                >
                                  {expandedId === log.log_id ? "收起" : "展开"}
                                </span>
                                {expandedId === log.log_id && (
                                  <pre className="mt-1 p-2 bg-muted rounded text-xs overflow-x-auto max-h-40">
                                    {typeof log.detail === "string"
                                      ? JSON.stringify(JSON.parse(log.detail), null, 2)
                                      : JSON.stringify(log.detail, null, 2)}
                                  </pre>
                                )}
                                {expandedId !== log.log_id && (
                                  <span className="text-muted-foreground ml-1">
                                    {typeof log.detail === "string"
                                      ? log.detail.slice(0, 60) + (log.detail.length > 60 ? "..." : "")
                                      : JSON.stringify(log.detail).slice(0, 60) + "..."}
                                  </span>
                                )}
                              </div>
                            ) : (
                              "-"
                            )}
                          </TableCell>
                          <TableCell className="text-xs text-muted-foreground font-mono">{log.ip_address || "-"}</TableCell>
                          <TableCell className="text-xs text-muted-foreground">
                            {log.created_at?.slice(0, 19).replace("T", " ")}
                          </TableCell>
                        </TableRow>
                      ))
                    )}
                  </TableBody>
                </Table>
              </div>

              {/* 分页 */}
              {pages > 1 && (
                <div className="flex items-center justify-between">
                  <span className="text-sm text-muted-foreground">
                    第 {page} / {pages} 页
                  </span>
                  <div className="flex gap-2">
                    <Button
                      size="sm" variant="outline"
                      disabled={page <= 1}
                      onClick={() => setPage(page - 1)}
                    >
                      上一页
                    </Button>
                    <Button
                      size="sm" variant="outline"
                      disabled={page >= pages}
                      onClick={() => setPage(page + 1)}
                    >
                      下一页
                    </Button>
                  </div>
                </div>
              )}
            </>
          )}
        </CardContent>
      </Card>

      {/* 图例 */}
      <Card>
        <CardContent className="pt-4">
          <div className="flex flex-wrap gap-3 text-xs text-muted-foreground">
            <span>图例：</span>
            <Badge variant="outline" className="bg-purple-100 text-purple-700 border-purple-200">trigger.* 数据库触发器</Badge>
            <Badge variant="outline" className="bg-green-100 text-green-700 border-green-200">create/upload 新建</Badge>
            <Badge variant="outline" className="bg-blue-100 text-blue-700 border-blue-200">update/review 修改</Badge>
            <Badge variant="outline" className="bg-red-100 text-red-700 border-red-200">delete 删除</Badge>
            <Badge variant="outline" className="bg-cyan-100 text-cyan-700 border-cyan-200">login/activate 认证</Badge>
          </div>
        </CardContent>
      </Card>
    </div>
  );
}
