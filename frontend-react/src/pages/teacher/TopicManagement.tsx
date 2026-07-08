// pages/teacher/TopicManagement.tsx — 课题管理
import { useState } from "react";
import { useData } from "@/lib/hooks";
import { getTopics, createTopic, updateTopic } from "@/lib/api";
import type { Topic } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Textarea } from "@/components/ui/textarea";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";

export default function TopicManagement() {
  const { data, loading, refresh } = useData<Topic[]>(() => getTopics(""), []);
  const [title, setTitle] = useState("");
  const [desc, setDesc] = useState("");
  const [type, setType] = useState("工程型");
  const [quota, setQuota] = useState(1);
  const [msg, setMsg] = useState("");
  const [err, setErr] = useState("");

  if (loading) return <Spinner />;

  async function doCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!title.trim()) { setErr("课题名称必填"); return; }
    setMsg(""); setErr("");
    try {
      const r = await createTopic({ title, description: desc, type, quota });
      setMsg(r.msg || "课题已提交，等待审核");
      setTitle(""); setDesc(""); refresh();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "创建失败");
    }
  }

  async function doClose(topicId: number) {
    try {
      await updateTopic(topicId, { status: "已完结" } as Partial<Topic>);
      refresh();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "操作失败");
    }
  }

  return (
    <div className="space-y-6">
      {msg && <Alert><AlertDescription>{msg}</AlertDescription></Alert>}
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      {/* 发布课题表单 */}
      <Card>
        <CardHeader><CardTitle>发布新课题</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={doCreate} className="space-y-4">
            <div className="space-y-2">
              <Label>课题名称 *</Label>
              <Input value={title} onChange={(e) => setTitle(e.target.value)} />
            </div>
            <div className="space-y-2">
              <Label>课题描述</Label>
              <Textarea value={desc} onChange={(e) => setDesc(e.target.value)} rows={3} />
            </div>
            <div className="grid grid-cols-2 gap-4">
              <div className="space-y-2">
                <Label>类型</Label>
                <select value={type} onChange={(e) => setType(e.target.value)}
                  className="w-full rounded-md border px-3 py-2 text-sm">
                  {["应用型", "研究型", "设计型", "工程型", "其他"].map((t) => (
                    <option key={t} value={t}>{t}</option>
                  ))}
                </select>
              </div>
              <div className="space-y-2">
                <Label>可招人数</Label>
                <Input type="number" min={1} max={10} value={quota}
                  onChange={(e) => setQuota(Number(e.target.value))} />
              </div>
            </div>
            <Button type="submit">发布课题</Button>
          </form>
        </CardContent>
      </Card>

      {/* 课题列表 */}
      <Card>
        <CardHeader><CardTitle>我的课题</CardTitle></CardHeader>
        <CardContent>
          {(data?.length ?? 0) === 0 ? (
            <p className="text-gray-400">暂无课题</p>
          ) : (
            <div className="grid gap-3 md:grid-cols-2">
              {data?.map((t) => (
                <Card key={t.topic_id} className="border">
                  <CardContent className="pt-4">
                    <div className="flex items-start justify-between">
                      <div className="flex-1">
                        <div className="flex items-center gap-2 mb-1">
                          <Badge>{t.type}</Badge>
                          <Badge variant={t.status === "已发布" ? "default" : t.status === "已完结" ? "destructive" : "outline"}>
                            {t.status}
                          </Badge>
                        </div>
                        <h4 className="font-semibold">{t.title}</h4>
                        <p className="text-sm text-gray-500 mt-1">{t.description}</p>
                        <p className="text-xs text-gray-400 mt-2">名额：{t.quota}</p>
                      </div>
                    </div>
                    {t.status !== "已完结" && (
                      <Button size="sm" variant="outline" className="mt-3"
                        onClick={() => doClose(t.topic_id)}>
                        完结课题
                      </Button>
                    )}
                  </CardContent>
                </Card>
              ))}
            </div>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
