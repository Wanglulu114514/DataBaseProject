// pages/admin/WorkflowOverview.tsx — 流程总览（支持滚动和搜索）
import { useState, useMemo } from "react";
import { useData } from "@/lib/hooks";
import { getApplications, getProposals, getMidterm, getThesis } from "@/lib/api";
import type { Application, Proposal, MidtermCheck, Thesis } from "@/types";
import { Tabs, TabsContent, TabsList, TabsTrigger } from "@/components/ui/tabs";
import { Table, TableBody, TableCell, TableHead, TableHeader, TableRow } from "@/components/ui/table";
import { Badge } from "@/components/ui/badge";
import { Input } from "@/components/ui/input";
import { Spinner } from "@/components/ui/spinner";

export default function WorkflowOverview() {
  return (
    <Tabs defaultValue="applications">
      <TabsList>
        <TabsTrigger value="applications">选题申请</TabsTrigger>
        <TabsTrigger value="proposals">开题报告</TabsTrigger>
        <TabsTrigger value="midterm">中期检查</TabsTrigger>
        <TabsTrigger value="thesis">论文成果</TabsTrigger>
      </TabsList>
      <TabsContent value="applications"><ApplicationsTab /></TabsContent>
      <TabsContent value="proposals"><ProposalsTab /></TabsContent>
      <TabsContent value="midterm"><MidtermTab /></TabsContent>
      <TabsContent value="thesis"><ThesisTab /></TabsContent>
    </Tabs>
  );
}

function ApplicationsTab() {
  const { data, loading } = useData<Application[]>(getApplications, []);
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    if (!data) return [];
    if (!search.trim()) return data;
    const q = search.trim().toLowerCase();
    return data.filter((a) =>
      String(a.app_id).includes(q) ||
      a.student_id.toLowerCase().includes(q) ||
      (a.student_name || "").toLowerCase().includes(q) ||
      (a.topic_title || "").toLowerCase().includes(q)
    );
  }, [data, search]);

  const counts = filtered.reduce((acc, a) => { acc[a.status] = (acc[a.status] || 0) + 1; return acc; }, {} as Record<string, number>);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-3 h-full flex flex-col">
      <div className="flex flex-wrap gap-3 items-center">
        <Input
          placeholder="搜索申请ID / 学号 / 姓名 / 课题..."
          value={search}
          onChange={(e) => setSearch(e.target.value)}
          className="max-w-sm"
        />
        <div className="flex gap-2 flex-wrap">
          {Object.entries(counts).map(([k, v]) => <Badge key={k} variant={k === "已通过" ? "default" : k === "已拒绝" ? "destructive" : "outline"}>{k}: {v}</Badge>)}
        </div>
      </div>
      <div className="flex-1 min-h-0 overflow-auto rounded border">
        <Table>
          <TableHeader className="sticky top-0 bg-white dark:bg-card z-10">
            <TableRow>
              <TableHead className="w-16">ID</TableHead><TableHead>学号</TableHead><TableHead>学生</TableHead><TableHead>课题</TableHead><TableHead>时间</TableHead><TableHead>状态</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">{search ? "没有匹配的记录" : "暂无数据"}</TableCell></TableRow>
            ) : (
              filtered.map((a) => (
                <TableRow key={a.app_id}>
                  <TableCell>{a.app_id}</TableCell><TableCell>{a.student_id}</TableCell>
                  <TableCell>{a.student_name}</TableCell><TableCell>{a.topic_title}</TableCell>
                  <TableCell className="text-xs">{a.apply_time?.slice(0, 16)}</TableCell>
                  <TableCell><Badge variant={a.status === "已通过" ? "default" : a.status === "已拒绝" ? "destructive" : "outline"}>{a.status}</Badge></TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {search && <p className="text-xs text-muted-foreground">筛选 {filtered.length} / {data?.length ?? 0} 条</p>}
    </div>
  );
}

function ProposalsTab() {
  const { data, loading } = useData<Proposal[]>(getProposals, []);
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    if (!data) return [];
    if (!search.trim()) return data;
    const q = search.trim().toLowerCase();
    return data.filter((p) =>
      p.student_id.toLowerCase().includes(q) ||
      (p.student_name || "").toLowerCase().includes(q) ||
      (p.teacher_name || "").toLowerCase().includes(q)
    );
  }, [data, search]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-3 h-full flex flex-col">
      <Input
        placeholder="搜索学号 / 学生姓名 / 指导教师..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />
      <div className="flex-1 min-h-0 overflow-auto rounded border">
        <Table>
          <TableHeader className="sticky top-0 bg-white dark:bg-card z-10">
            <TableRow>
              <TableHead>学号</TableHead><TableHead>学生</TableHead><TableHead>指导教师</TableHead><TableHead>提交时间</TableHead><TableHead>状态</TableHead><TableHead>批注</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">{search ? "没有匹配的记录" : "暂无数据"}</TableCell></TableRow>
            ) : (
              filtered.map((p) => (
                <TableRow key={p.proposal_id}>
                  <TableCell>{p.student_id}</TableCell><TableCell>{p.student_name}</TableCell>
                  <TableCell>{p.teacher_name}</TableCell><TableCell className="text-xs">{p.submit_time?.slice(0, 16)}</TableCell>
                  <TableCell><Badge variant={p.status === "通过" ? "default" : p.status === "退回" ? "destructive" : "outline"}>{p.status}</Badge></TableCell>
                  <TableCell className="max-w-48 truncate">{p.comment ?? "-"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {search && <p className="text-xs text-muted-foreground">筛选 {filtered.length} / {data?.length ?? 0} 条</p>}
    </div>
  );
}

function MidtermTab() {
  const { data, loading } = useData<MidtermCheck[]>(getMidterm, []);
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    if (!data) return [];
    if (!search.trim()) return data;
    const q = search.trim().toLowerCase();
    return data.filter((m) =>
      m.student_id.toLowerCase().includes(q) ||
      (m.student_name || "").toLowerCase().includes(q) ||
      (m.teacher_name || "").toLowerCase().includes(q)
    );
  }, [data, search]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-3 h-full flex flex-col">
      <Input
        placeholder="搜索学号 / 学生姓名 / 检查教师..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />
      <div className="flex-1 min-h-0 overflow-auto rounded border">
        <Table>
          <TableHeader className="sticky top-0 bg-white dark:bg-card z-10">
            <TableRow>
              <TableHead>学号</TableHead><TableHead>学生</TableHead><TableHead>检查教师</TableHead><TableHead>时间</TableHead><TableHead>结论</TableHead><TableHead>完成情况</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">{search ? "没有匹配的记录" : "暂无数据"}</TableCell></TableRow>
            ) : (
              filtered.map((m, i) => (
                <TableRow key={i}>
                  <TableCell>{m.student_id}</TableCell><TableCell>{m.student_name}</TableCell>
                  <TableCell>{m.teacher_name}</TableCell><TableCell className="text-xs">{m.check_time?.slice(0, 16)}</TableCell>
                  <TableCell><Badge>{m.conclusion}</Badge></TableCell>
                  <TableCell className="max-w-[200px] truncate">{m.progress_desc?.slice(0, 60)}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {search && <p className="text-xs text-muted-foreground">筛选 {filtered.length} / {data?.length ?? 0} 条</p>}
    </div>
  );
}

function ThesisTab() {
  const { data, loading } = useData<Thesis[]>(getThesis, []);
  const [search, setSearch] = useState("");
  const filtered = useMemo(() => {
    if (!data) return [];
    if (!search.trim()) return data;
    const q = search.trim().toLowerCase();
    return data.filter((t) =>
      t.student_id.toLowerCase().includes(q) ||
      (t.student_name || "").toLowerCase().includes(q) ||
      (t.topic_title || "").toLowerCase().includes(q) ||
      (t.reviewer_name || "").toLowerCase().includes(q)
    );
  }, [data, search]);

  if (loading) return <Spinner />;

  return (
    <div className="space-y-3 h-full flex flex-col">
      <Input
        placeholder="搜索学号 / 姓名 / 课题 / 评阅教师..."
        value={search}
        onChange={(e) => setSearch(e.target.value)}
        className="max-w-sm"
      />
      <div className="flex-1 min-h-0 overflow-auto rounded border">
        <Table>
          <TableHeader className="sticky top-0 bg-white dark:bg-card z-10">
            <TableRow>
              <TableHead>学号</TableHead><TableHead>学生</TableHead><TableHead>课题</TableHead><TableHead>评阅教师</TableHead><TableHead>提交时间</TableHead><TableHead>摘要</TableHead>
            </TableRow>
          </TableHeader>
          <TableBody>
            {filtered.length === 0 ? (
              <TableRow><TableCell colSpan={6} className="text-center text-muted-foreground py-8">{search ? "没有匹配的记录" : "暂无数据"}</TableCell></TableRow>
            ) : (
              filtered.map((t) => (
                <TableRow key={t.thesis_id}>
                  <TableCell>{t.student_id}</TableCell><TableCell>{t.student_name}</TableCell>
                  <TableCell>{t.topic_title}</TableCell>
                  <TableCell>{t.reviewer_name ?? <Badge variant="outline">待分配</Badge>}</TableCell>
                  <TableCell className="text-xs">{t.submit_time?.slice(0, 16)}</TableCell>
                  <TableCell className="max-w-[250px] truncate">{t.abstract?.slice(0, 80) ?? "-"}</TableCell>
                </TableRow>
              ))
            )}
          </TableBody>
        </Table>
      </div>
      {search && <p className="text-xs text-muted-foreground">筛选 {filtered.length} / {data?.length ?? 0} 条</p>}
    </div>
  );
}
