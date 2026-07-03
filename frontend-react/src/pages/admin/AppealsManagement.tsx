// pages/admin/AppealsManagement.tsx — 申诉管理（管理员端）
import { useState, useEffect, useCallback } from "react";
import { getAppeals, handleAppeal } from "@/lib/api";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Badge } from "@/components/ui/badge";
import {
  Table, TableBody, TableCell, TableHead, TableHeader, TableRow,
} from "@/components/ui/table";
import {
  Dialog, DialogContent, DialogHeader, DialogTitle,
  DialogFooter, DialogDescription,
} from "@/components/ui/dialog";
import { Textarea } from "@/components/ui/textarea";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Select, SelectContent, SelectItem, SelectTrigger, SelectValue } from "@/components/ui/select";

interface AppealItem {
  appeal_id: number; student_id: string; student_name?: string;
  score_id: number; reason: string; status: string; response?: string;
  handled_by?: string;
  created_at: string; resolved_at?: string;
}

const STATUS_VARIANTS: Record<string, "default" | "outline" | "destructive"> = {
  "待处理": "outline",
  "已受理": "default",
  "已驳回": "destructive",
};

export default function AppealsManagement() {
  const [appeals, setAppeals] = useState<AppealItem[]>([]);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  // 搜索
  const [search, setSearch] = useState("");
  const [statusFilter, setStatusFilter] = useState("全部");

  // 处理弹窗
  const [dialogOpen, setDialogOpen] = useState(false);
  const [selected, setSelected] = useState<AppealItem | null>(null);
  const [resolveStatus, setResolveStatus] = useState("已受理");
  const [responseText, setResponseText] = useState("");
  const [handling, setHandling] = useState(false);
  const [handleErr, setHandleErr] = useState("");

  const load = useCallback(async () => {
    setLoading(true); setError("");
    try {
      const data = await getAppeals();
      setAppeals(data);
    } catch (ex: unknown) {
      setError(ex instanceof Error ? ex.message : "加载失败");
    } finally {
      setLoading(false);
    }
  }, []);

  useEffect(() => { load(); }, [load]);

  async function doHandle() {
    if (!selected) return;
    setHandling(true); setHandleErr("");
    try {
      await handleAppeal(selected.appeal_id, resolveStatus, responseText);
      setDialogOpen(false);
      await load();
    } catch (ex: unknown) {
      setHandleErr(ex instanceof Error ? ex.message : "处理失败");
    } finally {
      setHandling(false);
    }
  }

  function openDialog(a: AppealItem) {
    setSelected(a);
    setResolveStatus("已受理");
    setResponseText("");
    setHandleErr("");
    setDialogOpen(true);
  }

  // 筛选
  const filtered = appeals.filter((a) => {
    const keyword = search.toLowerCase();
    const matchSearch =
      !keyword ||
      String(a.appeal_id).includes(keyword) ||
      a.student_id.toLowerCase().includes(keyword) ||
      (a.student_name || "").toLowerCase().includes(keyword) ||
      a.reason.toLowerCase().includes(keyword);
    const matchStatus = statusFilter === "全部" || a.status === statusFilter;
    return matchSearch && matchStatus;
  });

  return (
    <div className="space-y-4 h-full flex flex-col">
      {/* 工具栏 */}
      <div className="flex flex-wrap gap-3 items-center">
        <div className="relative flex-1 min-w-[200px] max-w-sm">
          <Input
            placeholder="搜索学号、姓名或申诉原因..."
            value={search}
            onChange={(e) => setSearch(e.target.value)}
          />
        </div>
        <Select value={statusFilter} onValueChange={setStatusFilter}>
          <SelectTrigger className="w-28">
            <SelectValue />
          </SelectTrigger>
          <SelectContent>
            <SelectItem value="全部">全部</SelectItem>
            <SelectItem value="待处理">待处理</SelectItem>
            <SelectItem value="已受理">已受理</SelectItem>
            <SelectItem value="已驳回">已驳回</SelectItem>
          </SelectContent>
        </Select>
        <Button variant="outline" onClick={load} disabled={loading}>
          {loading ? "刷新中..." : "刷新"}
        </Button>
      </div>

      {error && (
        <Alert variant="destructive"><AlertDescription>{error}</AlertDescription></Alert>
      )}

      {/* 表格容器 */}
      <Card className="flex-1 flex flex-col min-h-0">
        <CardHeader className="pb-3">
          <CardTitle className="text-lg">
            申诉管理
            {filtered.length !== appeals.length && (
              <span className="text-sm text-muted-foreground ml-2">
                （筛选 {filtered.length} / {appeals.length}）
              </span>
            )}
          </CardTitle>
        </CardHeader>
        <CardContent className="flex-1 min-h-0 overflow-auto p-0">
          <Table>
            <TableHeader className="sticky top-0 bg-white dark:bg-card z-10">
              <TableRow>
                <TableHead className="w-16">编号</TableHead>
                <TableHead>学号</TableHead>
                <TableHead>姓名</TableHead>
                <TableHead className="w-64">申诉原因</TableHead>
                <TableHead className="w-20">状态</TableHead>
                <TableHead className="w-36">提交时间</TableHead>
                <TableHead className="w-36">处理时间</TableHead>
                <TableHead className="w-24">操作</TableHead>
              </TableRow>
            </TableHeader>
            <TableBody>
              {filtered.length === 0 && !loading && (
                <TableRow>
                  <TableCell colSpan={8} className="text-center text-muted-foreground py-8">
                    {search || statusFilter !== "全部" ? "没有匹配的申诉记录" : "暂无申诉记录"}
                  </TableCell>
                </TableRow>
              )}
              {filtered.map((a) => (
                <TableRow key={a.appeal_id}>
                  <TableCell className="font-mono text-xs">#{a.appeal_id}</TableCell>
                  <TableCell className="font-mono text-xs">{a.student_id}</TableCell>
                  <TableCell>{a.student_name || "-"}</TableCell>
                  <TableCell className="max-w-64 truncate" title={a.reason}>
                    {a.reason}
                  </TableCell>
                  <TableCell>
                    <Badge variant={STATUS_VARIANTS[a.status] || "outline"}>{a.status}</Badge>
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {a.created_at ? new Date(a.created_at).toLocaleString("zh-CN") : "-"}
                  </TableCell>
                  <TableCell className="text-xs text-muted-foreground">
                    {a.resolved_at ? new Date(a.resolved_at).toLocaleString("zh-CN") : "-"}
                  </TableCell>
                  <TableCell>
                    {a.status === "待处理" ? (
                      <Button size="sm" onClick={() => openDialog(a)}>
                        处理
                      </Button>
                    ) : (
                      <Button size="sm" variant="outline" onClick={() => openDialog(a)}>
                        查看
                      </Button>
                    )}
                  </TableCell>
                </TableRow>
              ))}
            </TableBody>
          </Table>
        </CardContent>
      </Card>

      {/* 处理弹窗 */}
      <Dialog open={dialogOpen} onOpenChange={setDialogOpen}>
        <DialogContent className="max-w-lg">
          <DialogHeader>
            <DialogTitle>
              {selected?.status === "待处理" ? "处理申诉" : "申诉详情"}
            </DialogTitle>
            <DialogDescription>
              学生：{selected?.student_name || selected?.student_id}（{selected?.student_id}）
            </DialogDescription>
          </DialogHeader>
          <div className="space-y-4">
            <div>
              <Label className="text-sm text-muted-foreground">申诉原因</Label>
              <p className="mt-1 p-3 bg-gray-50 dark:bg-muted rounded text-sm whitespace-pre-wrap">{selected?.reason}</p>
            </div>
            {selected?.response && (
              <div>
                <Label className="text-sm text-muted-foreground">已有回复</Label>
                <p className="mt-1 p-3 bg-blue-50 dark:bg-blue-950 rounded text-sm whitespace-pre-wrap">{selected.response}</p>
              </div>
            )}
            {selected?.status === "待处理" ? (
              <div className="space-y-3">
                <div className="space-y-2">
                  <Label>处理结果</Label>
                  <Select value={resolveStatus} onValueChange={setResolveStatus}>
                    <SelectTrigger>
                      <SelectValue />
                    </SelectTrigger>
                    <SelectContent>
                      <SelectItem value="已受理">已受理</SelectItem>
                      <SelectItem value="已驳回">已驳回</SelectItem>
                    </SelectContent>
                  </Select>
                </div>
                <div className="space-y-2">
                  <Label>处理说明</Label>
                  <Textarea
                    value={responseText}
                    onChange={(e) => setResponseText(e.target.value)}
                    placeholder="请输入处理说明或理由..."
                    rows={3}
                  />
                </div>
              </div>
            ) : (
              <div className="space-y-2">
                <Label className="text-sm text-muted-foreground">状态</Label>
                <Badge variant={STATUS_VARIANTS[selected?.status || "待处理"] || "outline"}>{selected?.status}</Badge>
              </div>
            )}
            {handleErr && (
              <Alert variant="destructive"><AlertDescription>{handleErr}</AlertDescription></Alert>
            )}
          </div>
          <DialogFooter>
            <Button variant="outline" onClick={() => setDialogOpen(false)}>
              {selected?.status === "待处理" ? "取消" : "关闭"}
            </Button>
            {selected?.status === "待处理" && (
              <Button onClick={doHandle} disabled={handling || !resolveStatus}>
                {handling ? "处理中..." : "确认处理"}
              </Button>
            )}
          </DialogFooter>
        </DialogContent>
      </Dialog>
    </div>
  );
}
