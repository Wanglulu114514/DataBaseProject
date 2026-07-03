// pages/admin/DefenseArrangement.tsx — 答辩安排（含筛选+随机抽教师）
import { useState, useRef, useEffect, useCallback } from "react";
import { useData } from "@/lib/hooks";
import {
  getDefense, createDefense, searchStudents, searchTeachers,
  getNextGroupNo, getMajors, getClasses, randomSelectTeachers,
} from "@/lib/api";
import type { Defense, Student, Teacher, Major, ClassInfo } from "@/types";
import { Card, CardContent, CardHeader, CardTitle } from "@/components/ui/card";
import { Button } from "@/components/ui/button";
import { Input } from "@/components/ui/input";
import { Label } from "@/components/ui/label";
import { Badge } from "@/components/ui/badge";
import { Alert, AlertDescription } from "@/components/ui/alert";
import { Spinner } from "@/components/ui/spinner";
/* ──────────── 可搜索单选组件 ──────────── */

function SearchableSelect({
  placeholder,
  options,
  value,
  onChange,
  disabled,
}: {
  placeholder: string;
  options: { value: string; label: string }[];
  value: string;
  onChange: (value: string) => void;
  disabled?: boolean;
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const selected = options.find((o) => o.value === value);
  const filtered = query.trim()
    ? options.filter((o) => o.label.includes(query) || o.value === query)
    : options;

  function handleSelect(v: string) {
    onChange(v);
    setOpen(false);
    setQuery("");
  }

  return (
    <div className="relative" ref={containerRef}>
      <div
        className={`flex items-center justify-between border rounded-md px-3 py-2 bg-white dark:bg-card cursor-pointer text-sm min-w-[160px] ${disabled ? "opacity-50 cursor-not-allowed" : "hover:border-gray-400"}`}
        onClick={() => { if (!disabled) { setOpen(!open); setTimeout(() => inputRef.current?.focus(), 0); } }}
      >
        <span className={selected ? "text-gray-900 dark:text-foreground" : "text-gray-400 dark:text-muted-foreground"}>
          {selected ? selected.label : placeholder}
        </span>
        <span className="text-gray-400 ml-2 text-xs">{open ? "▲" : "▼"}</span>
      </div>
      {open && !disabled && (
        <div className="absolute z-30 w-full mt-1 bg-white dark:bg-card border rounded-md shadow-lg">
          <div className="p-2 border-b">
            <Input
              ref={inputRef}
              placeholder="输入关键词搜索..."
              value={query}
              onChange={(e) => setQuery(e.target.value)}
              className="h-8 text-sm"
            />
          </div>
          <div className="max-h-44 overflow-y-auto">
            {filtered.length === 0 ? (
              <div className="px-3 py-3 text-sm text-gray-400 dark:text-muted-foreground text-center">无匹配结果</div>
            ) : (
              filtered.map((opt) => (
                <button
                  key={opt.value}
                  type="button"
                  className={`w-full text-left px-3 py-2 text-sm hover:bg-blue-50 dark:hover:bg-blue-900/30 ${value === opt.value ? "bg-blue-100 dark:bg-blue-900/50 text-blue-700 dark:text-blue-300 font-medium" : ""}`}
                  onClick={() => handleSelect(opt.value)}
                >
                  {opt.label}
                </button>
              ))
            )}
          </div>
        </div>
      )}
    </div>
  );
}

/* ──────────── 可搜索多选组件（支持外部筛选参数） ──────────── */

interface SelectItem {
  id: string;
  name: string;
  extra?: string;
}

function SearchableMultiSelect({
  label,
  placeholder,
  searchPlaceholder,
  items,
  setItems,
  onSearch,
  idKey,
  filterDesc,
}: {
  label: string;
  placeholder: string;
  searchPlaceholder: string;
  items: SelectItem[];
  setItems: (items: SelectItem[]) => void;
  onSearch: (q: string) => Promise<SelectItem[]>;
  idKey: string;
  filterDesc?: string; // 筛选状态描述
}) {
  const [open, setOpen] = useState(false);
  const [query, setQuery] = useState("");
  const [results, setResults] = useState<SelectItem[]>([]);
  const [searching, setSearching] = useState(false);
  const containerRef = useRef<HTMLDivElement>(null);
  const inputRef = useRef<HTMLInputElement>(null);
  const debounceRef = useRef<ReturnType<typeof setTimeout>>();

  useEffect(() => {
    function handleClick(e: MouseEvent) {
      if (containerRef.current && !containerRef.current.contains(e.target as Node)) {
        setOpen(false);
      }
    }
    document.addEventListener("mousedown", handleClick);
    return () => document.removeEventListener("mousedown", handleClick);
  }, []);

  const doSearch = useCallback(
    async (q: string) => {
      if (!q.trim()) { setResults([]); return; }
      setSearching(true);
      try {
        const data = await onSearch(q.trim());
        const selectedIds = new Set(items.map((s) => s.id));
        setResults(data.filter((d) => !selectedIds.has(d.id)));
      } catch {
        setResults([]);
      } finally {
        setSearching(false);
      }
    },
    [items, onSearch],
  );

  function handleQueryChange(v: string) {
    setQuery(v);
    if (debounceRef.current) clearTimeout(debounceRef.current);
    debounceRef.current = setTimeout(() => doSearch(v), 250);
  }

  function add(item: SelectItem) {
    setItems([...items, item]);
    setQuery(""); setResults([]);
    inputRef.current?.focus();
  }

  function remove(id: string) {
    setItems(items.filter((s) => s.id !== id));
  }

  return (
    <div className="space-y-2" ref={containerRef}>
      <div className="flex items-center justify-between">
        <Label>{label}</Label>
        {filterDesc && (
          <span className="text-xs text-gray-400 dark:text-muted-foreground">{filterDesc}</span>
        )}
      </div>

      {/* 已选标签 */}
      <div className="flex flex-wrap gap-1.5 min-h-[36px] p-2 border rounded-md bg-white dark:bg-card">
        {items.length === 0 && (
          <span className="text-sm text-gray-400 dark:text-muted-foreground px-1">{placeholder}</span>
        )}
        {items.map((item) => (
          <Badge key={item.id} variant="secondary" className="cursor-default gap-1 pr-0.5">
            <span>
              {item.id} {item.name}
              {item.extra && <span className="text-gray-400 ml-1">·{item.extra}</span>}
            </span>
            <button type="button" className="ml-1 rounded-full w-4 h-4 inline-flex items-center justify-center hover:bg-gray-300 text-gray-500 hover:text-gray-800" onClick={() => remove(item.id)}>×</button>
          </Badge>
        ))}
      </div>

      {/* 搜索框 + 下拉 */}
      <div className="relative">
        <Input
          ref={inputRef}
          placeholder={searchPlaceholder}
          value={query}
          onChange={(e) => { handleQueryChange(e.target.value); if (!open) setOpen(true); }}
          onFocus={() => { if (results.length > 0 || query) setOpen(true); }}
        />
        <button type="button" className="absolute right-2 top-1/2 -translate-y-1/2 text-gray-400 hover:text-gray-600" onClick={() => { setOpen(!open); if (!open) inputRef.current?.focus(); }} tabIndex={-1}>
          {open ? "▲" : "▼"}
        </button>

        {open && (
          <div className="absolute z-20 w-full mt-1 bg-white dark:bg-card border rounded-md shadow-lg max-h-48 overflow-y-auto">
            {searching ? (
              <div className="flex items-center justify-center py-4"><Spinner /></div>
            ) : results.length === 0 ? (
              <div className="px-3 py-4 text-sm text-gray-400 text-center">
                {query.trim() ? "无匹配结果" : "输入关键词搜索"}
              </div>
            ) : (
              results.map((r) => (
                <button key={`${idKey}-${r.id}`} type="button" className="w-full text-left px-3 py-2 hover:bg-blue-50 text-sm border-b last:border-b-0" onClick={() => add(r)}>
                  <span className="font-medium">{r.id}</span>
                  <span className="ml-2">{r.name}</span>
                  {r.extra && <span className="ml-2 text-xs text-gray-400">{r.extra}</span>}
                </button>
              ))
            )}
          </div>
        )}
      </div>
    </div>
  );
}

/* ──────────── 主组件 ──────────── */

export default function DefenseArrangement() {
  const { data, loading, refresh } = useData<Defense[]>(getDefense, []);
  const [time, setTime] = useState("");
  const [location, setLocation] = useState("");
  const [groupNo, setGroupNo] = useState(1);
  const [groupNoLoading, setGroupNoLoading] = useState(true);
  const groupNoFetched = useRef(false);
  const [selectedStudents, setSelectedStudents] = useState<SelectItem[]>([]);
  const [selectedTeachers, setSelectedTeachers] = useState<SelectItem[]>([]);
  const [err, setErr] = useState("");
  const [msg, setMsg] = useState("");

  // 学生筛选
  const [majors, setMajors] = useState<Major[]>([]);
  const [classes, setClasses] = useState<ClassInfo[]>([]);
  const [filterMajor, setFilterMajor] = useState<string>("all");
  const [filterClass, setFilterClass] = useState<string>("all");

  // 时间验证错误（显示在按钮边上）
  const [timeErr, setTimeErr] = useState("");

  // 随机抽教师
  const [randomCount, setRandomCount] = useState(3);
  const [randoming, setRandoming] = useState(false);

  // 加载专业/班级列表
  useEffect(() => {
    getMajors().then(setMajors).catch(() => {});
    getClasses().then(setClasses).catch(() => {});
  }, []);

  // 自动获取下一个小组编号
  useEffect(() => {
    if (groupNoFetched.current) return;
    groupNoFetched.current = true;
    setGroupNoLoading(true);
    getNextGroupNo().then((r) => setGroupNo(r.next_group_no)).catch(() => {}).finally(() => setGroupNoLoading(false));
  }, []);

  async function refreshGroupNo() {
    setGroupNoLoading(true);
    try { const r = await getNextGroupNo(); setGroupNo(r.next_group_no); }
    finally { setGroupNoLoading(false); }
  }

  // 带筛选的学生搜索
  async function handleSearchStudents(q: string): Promise<SelectItem[]> {
    const data = await searchStudents(
      q,
      filterMajor !== "all" ? Number(filterMajor) : undefined,
      filterClass !== "all" ? Number(filterClass) : undefined,
    );
    return data.map((s: Student) => ({
      id: s.student_id,
      name: s.name,
      extra: s.major ?? undefined,
    }));
  }

  async function handleSearchTeachers(q: string): Promise<SelectItem[]> {
    const data = await searchTeachers(q);
    return data.map((t: Teacher) => ({
      id: t.teacher_id,
      name: t.name,
      extra: t.title,
    }));
  }

  // 时间验证
  function validateTime(): boolean {
    if (!time) { setTimeErr("请填写答辩时间"); return false; }
    try {
      const dt = new Date(time);
      if (dt < new Date()) { setTimeErr("答辩时间不能早于当前时间"); return false; }
      setTimeErr("");
      return true;
    } catch {
      setTimeErr("时间格式错误");
      return false;
    }
  }

  // 随机抽教师
  async function handleRandomTeachers() {
    if (!time) { setErr("请先填写答辩时间，以便计算教师冲突"); return; }
    setRandoming(true); setErr("");
    try {
      const teachers = await randomSelectTeachers(time, randomCount);
      // 合并到已选列表（去重）
      const existIds = new Set(selectedTeachers.map((t) => t.id));
      const newItems = teachers
        .filter((t) => !existIds.has(t.teacher_id))
        .map((t) => ({ id: t.teacher_id, name: t.name, extra: `${t.title}（已${t.defense_count}场）` }));
      setSelectedTeachers([...selectedTeachers, ...newItems]);
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "随机抽取失败");
    } finally {
      setRandoming(false);
    }
  }

  async function doCreate(e: React.FormEvent) {
    e.preventDefault();
    if (!validateTime()) return;
    if (!location) { setErr("请填写地点"); return; }
    if (selectedStudents.length === 0) { setErr("请至少选择一名学生"); return; }
    setErr(""); setMsg("");
    try {
      const r = await createDefense({
        defense_time: time,
        location,
        group_no: groupNo,
        student_ids: selectedStudents.map((s) => s.id),
        teacher_ids: selectedTeachers.map((t) => t.id),
      });
      setMsg(r.msg || "答辩安排已创建");
      setTime(""); setLocation(""); setGroupNo(1);
      setSelectedStudents([]); setSelectedTeachers([]);
      setFilterMajor("all"); setFilterClass("all");
      refresh();
    } catch (ex: unknown) {
      setErr(ex instanceof Error ? ex.message : "创建失败");
    }
  }

  if (loading) return <Spinner />;

  // 筛选描述
  const filterDesc = filterMajor !== "all" || filterClass !== "all"
    ? `筛选中：${filterMajor !== "all" ? majors.find(m => String(m.major_id) === filterMajor)?.major_name : ""}${filterClass !== "all" ? " / " + classes.find(c => String(c.class_id) === filterClass)?.class_name : ""}`
    : undefined;

  return (
    <div className="space-y-6">
      {msg && <Alert><AlertDescription>{msg}</AlertDescription></Alert>}
      {err && <Alert variant="destructive"><AlertDescription>{err}</AlertDescription></Alert>}

      {/* 现有安排 */}
      <h3 className="text-lg font-semibold">现有答辩安排</h3>
      {(data?.length ?? 0) === 0 ? (
        <p className="text-gray-400 dark:text-muted-foreground">暂无答辩安排</p>
      ) : (
        <div className="grid gap-3 md:grid-cols-2">
          {data?.map((d, i) => (
            <Card key={i}>
              <CardContent className="pt-4">
                <p className="font-semibold">第{d.group_no}组</p>
                <p className="text-sm text-gray-500 dark:text-muted-foreground">{d.defense_time?.slice(0, 16)} — {d.location}</p>
                <p className="text-xs text-gray-400 dark:text-muted-foreground mt-2">学生：{d.students?.map((s) => s.name).join("、")}</p>
                <p className="text-xs text-gray-400 dark:text-muted-foreground">委员：{d.teachers?.map((t) => t.name).join("、")}</p>
              </CardContent>
            </Card>
          ))}
        </div>
      )}

      {/* 新建 */}
      <Card>
        <CardHeader><CardTitle>新建答辩安排</CardTitle></CardHeader>
        <CardContent>
          <form onSubmit={doCreate} className="space-y-5">
            <div className="grid grid-cols-3 gap-4">
              <div className="space-y-2">
                <Label>答辩时间 *</Label>
                <Input
                  type="datetime-local"
                  value={time}
                  onChange={(e) => { setTime(e.target.value); setTimeErr(""); }}
                  className="w-full"
                />
                <p className="text-xs text-gray-400 dark:text-muted-foreground">点击右侧日历图标选择日期和时间</p>
              </div>
              <div className="space-y-2">
                <Label>地点 *</Label>
                <Input placeholder="例：计算机学院 302 会议室" value={location} onChange={(e) => setLocation(e.target.value)} />
              </div>
              <div className="space-y-2">
                <Label>小组编号</Label>
                <div className="flex items-center gap-2">
                  <Input type="number" min={1} value={groupNo} onChange={(e) => setGroupNo(Number(e.target.value))} className="flex-1" />
                  <Button type="button" variant="outline" size="sm" onClick={refreshGroupNo} disabled={groupNoLoading} title="重新获取下一个编号">
                    {groupNoLoading ? <Spinner className="h-4 w-4" /> : "↻"}
                  </Button>
                </div>
                <p className="text-xs text-gray-400 dark:text-muted-foreground">自动填充下一个可用编号，可手动修改</p>
              </div>
            </div>

            {/* 学生筛选 + 搜索 */}
            <div className="space-y-3 p-4 bg-gray-50 dark:bg-muted rounded-lg border">
              <Label className="text-base font-medium">选择学生（可按专业/班级筛选）</Label>
              <div className="grid grid-cols-2 gap-3">
                <div className="space-y-1">
                  <Label className="text-xs">按专业筛选</Label>
                  <SearchableSelect
                    placeholder="全部专业"
                    options={[{ value: "all", label: "全部专业" }, ...majors.map((m) => ({ value: String(m.major_id), label: m.major_name }))]}
                    value={filterMajor}
                    onChange={(v) => { setFilterMajor(v); setFilterClass("all"); }}
                  />
                </div>
                <div className="space-y-1">
                  <Label className="text-xs">按班级筛选</Label>
                  <SearchableSelect
                    placeholder={filterMajor === "all" ? "请先选择专业" : "全部班级"}
                    options={[{ value: "all", label: "全部班级" }, ...classes
                      .filter((c) => filterMajor === "all" || c.major_id === Number(filterMajor))
                      .map((c) => ({ value: String(c.class_id), label: c.class_name }))]}
                    value={filterClass}
                    onChange={setFilterClass}
                    disabled={filterMajor === "all"}
                  />
                </div>
              </div>
              <SearchableMultiSelect
                label=""
                placeholder="筛选后搜索并添加学生"
                searchPlaceholder="输入学号或姓名搜索..."
                items={selectedStudents}
                setItems={setSelectedStudents}
                onSearch={handleSearchStudents}
                idKey="student"
                filterDesc={filterDesc}
              />
            </div>

            {/* 教师选择 + 随机抽选 */}
            <div className="space-y-3 p-4 bg-gray-50 dark:bg-muted rounded-lg border">
              <div className="flex items-center justify-between">
                <Label className="text-base font-medium">选择答辩委员</Label>
                <div className="flex items-center gap-2">
                  <Label className="text-xs">抽取数量</Label>
                  <Input type="number" min={1} max={10} value={randomCount} onChange={(e) => setRandomCount(Number(e.target.value))} className="w-16 h-8 text-sm" />
                  <Button type="button" variant="outline" size="sm" onClick={handleRandomTeachers} disabled={randoming || !time} title={!time ? "请先填写答辩时间" : "根据答辩时间随机抽取教师（优先场数少的，且同一半天内无冲突）"}>
                    {randoming ? <Spinner className="h-4 w-4" /> : "随机抽取教师"}
                  </Button>
                </div>
              </div>
              <p className="text-xs text-gray-400">点击"随机抽取教师"将根据答辩时间自动选择场数最少且无冲突的教师；也可手动搜索添加。</p>
              <SearchableMultiSelect
                label=""
                placeholder="搜索并添加教师"
                searchPlaceholder="输入工号或姓名搜索..."
                items={selectedTeachers}
                setItems={setSelectedTeachers}
                onSearch={handleSearchTeachers}
                idKey="teacher"
              />
            </div>

            {/* 提交按钮 + 时间验证提示 */}
            <div className="flex items-center gap-4">
              <Button type="submit" className="w-48">创建答辩安排</Button>
              {timeErr && <p className="text-sm text-red-500">{timeErr}</p>}
            </div>
          </form>
        </CardContent>
      </Card>
    </div>
  );
}
