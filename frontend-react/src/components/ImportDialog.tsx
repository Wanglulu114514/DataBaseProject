// components/ImportDialog.tsx — 批量导入对话框（支持 CSV/XLSX）
import { useState, useRef } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardHeader } from "@/components/ui/card";
import { Spinner } from "@/components/ui/spinner";
import { toast } from "sonner";
import { Upload, FileSpreadsheet, Download, AlertTriangle, CheckCircle2, XCircle } from "lucide-react";

export interface ImportResult {
  msg: string;
  success: number;
  skipped: number;
  errors: string[];
}

interface Props {
  type: "student" | "teacher";
  onImport: (file: File) => Promise<ImportResult>;
  onDone: () => void;
}

export default function ImportDialog({ type, onImport, onDone }: Props) {
  const [file, setFile] = useState<File | null>(null);
  const [importing, setImporting] = useState(false);
  const [result, setResult] = useState<ImportResult | null>(null);
  const inputRef = useRef<HTMLInputElement>(null);

  const label = type === "student" ? "学生" : "教师";

  // 下载模板
  const downloadTemplate = () => {
    const rows = type === "student"
      ? [["学号", "姓名", "性别", "专业", "班级", "邮箱", "电话", "学年"]]
      : [["工号", "姓名", "密码", "职称", "院系", "邮箱", "电话"]];
    const content = rows.map(r => r.join(",")).join("\n");
    const blob = new Blob(["\uFEFF" + content], { type: "text/csv;charset=utf-8;" });
    const url = URL.createObjectURL(blob);
    const a = document.createElement("a");
    a.href = url;
    a.download = type === "student" ? "学生导入模板.csv" : "教师导入模板.csv";
    document.body.appendChild(a); a.click();
    document.body.removeChild(a); URL.revokeObjectURL(url);
  };

  const handleImport = async () => {
    if (!file) return;
    setImporting(true);
    try {
      const res = await onImport(file);
      setResult(res);
      toast.success(res.msg);
    } catch (e: any) {
      toast.error(e.message || "导入失败");
    } finally {
      setImporting(false);
    }
  };

  return (
    <div className="space-y-4">
      {!result ? (
        <>
          <div className="flex items-center gap-2 text-sm text-gray-500 dark:text-muted-foreground">
            <Button variant="outline" size="sm" onClick={downloadTemplate}>
              <Download className="w-4 h-4 mr-1" /> 下载{label}导入模板（CSV）
            </Button>
          </div>

          <div
            className={`border-2 border-dashed rounded-lg p-8 text-center cursor-pointer transition-colors
              ${file ? "border-blue-400 bg-blue-50 dark:bg-blue-950" : "border-gray-300 dark:border-gray-600 hover:border-blue-400 dark:hover:border-blue-400"}`}
            onClick={() => inputRef.current?.click()}
          >
            <input
              ref={inputRef}
              type="file"
              accept=".csv,.xls,.xlsx"
              className="hidden"
              onChange={(e) => setFile(e.target.files?.[0] ?? null)}
            />
            {file ? (
              <div className="space-y-2">
                <FileSpreadsheet className="w-10 h-10 mx-auto text-blue-500" />
                <p className="font-semibold text-blue-700 dark:text-blue-300">{file.name}</p>
                <p className="text-xs text-gray-500 dark:text-gray-400">{(file.size / 1024).toFixed(1)} KB</p>
              </div>
            ) : (
              <div className="space-y-2">
                <Upload className="w-10 h-10 mx-auto text-gray-400" />
                <p className="text-gray-600 dark:text-gray-300">点击选择 {label} 导入文件</p>
                <p className="text-xs text-gray-400 dark:text-gray-500">支持 .csv、.xls、.xlsx 格式</p>
              </div>
            )}
          </div>

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={onDone}>取消</Button>
            <Button onClick={handleImport} disabled={!file || importing}>
              {importing ? <><Spinner className="w-4 h-4 mr-1" /> 导入中...</> : "开始导入"}
            </Button>
          </div>
        </>
      ) : (
        <div className="space-y-4">
          {/* 结果统计 */}
          <div className="grid grid-cols-2 gap-3">
            <Card className="border-green-200 dark:border-green-800 bg-green-50 dark:bg-green-950">
              <CardContent className="p-4 text-center">
                <CheckCircle2 className="w-6 h-6 mx-auto text-green-600 dark:text-green-400" />
                <div className="text-2xl font-bold text-green-700 dark:text-green-300 mt-1">{result.success}</div>
                <div className="text-xs text-green-600 dark:text-green-400">成功导入</div>
              </CardContent>
            </Card>
            <Card className="border-amber-200 dark:border-amber-800 bg-amber-50 dark:bg-amber-950">
              <CardContent className="p-4 text-center">
                <AlertTriangle className="w-6 h-6 mx-auto text-amber-600 dark:text-amber-400" />
                <div className="text-2xl font-bold text-amber-700 dark:text-amber-300 mt-1">{result.skipped}</div>
                <div className="text-xs text-amber-600 dark:text-amber-400">跳过</div>
              </CardContent>
            </Card>
          </div>

          {/* 错误详情 */}
          {result.errors.length > 0 && (
            <div className="max-h-48 overflow-auto rounded border border-red-200 dark:border-red-800 bg-red-50 dark:bg-red-950 p-3">
              <div className="flex items-center gap-1 text-sm font-semibold text-red-700 dark:text-red-300 mb-2">
                <XCircle className="w-4 h-4" /> 错误详情（{result.errors.length} 条）
              </div>
              <ul className="text-xs text-red-600 dark:text-red-400 space-y-0.5 list-disc list-inside">
                {result.errors.map((e, i) => (
                  <li key={i}>{e}</li>
                ))}
              </ul>
            </div>
          )}

          <div className="flex justify-end gap-2">
            <Button variant="outline" onClick={() => { setResult(null); setFile(null); }}>继续导入</Button>
            <Button onClick={onDone}>完成</Button>
          </div>
        </div>
      )}
    </div>
  );
}
