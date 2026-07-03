// components/ExportButtons.tsx — 导出按钮组（管理员使用）
import {
  DropdownMenu, DropdownMenuContent, DropdownMenuItem,
  DropdownMenuLabel, DropdownMenuSeparator, DropdownMenuTrigger,
} from "@/components/ui/dropdown-menu";
import { Button } from "@/components/ui/button";
import { Download, FileSpreadsheet, FileText } from "lucide-react";
import { toast } from "sonner";
import {
  downloadExport,
  getExportScoresXlsxUrl, getExportStudentsXlsxUrl,
  getExportTeachersXlsxUrl, getExportTopicsXlsxUrl,
  getExportDefenseXlsxUrl,
} from "@/lib/api";

export default function ExportButtons() {
  const doExport = async (url: string, name: string) => {
    try {
      await downloadExport(url, name);
      toast.success(`${name} 导出成功`);
    } catch {
      toast.error("导出失败");
    }
  };

  return (
    <DropdownMenu>
      <DropdownMenuTrigger asChild>
        <Button variant="outline" size="sm">
          <Download className="w-4 h-4 mr-1" /> 导出
        </Button>
      </DropdownMenuTrigger>
      <DropdownMenuContent align="end" className="w-48">
        <DropdownMenuLabel>Excel 报表</DropdownMenuLabel>
        <DropdownMenuSeparator />
        <DropdownMenuItem onClick={() => doExport(getExportScoresXlsxUrl(), "成绩汇总.xlsx")}>
          <FileSpreadsheet className="w-4 h-4 mr-2" /> 成绩汇总
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => doExport(getExportStudentsXlsxUrl(), "学生信息.xlsx")}>
          <FileSpreadsheet className="w-4 h-4 mr-2" /> 学生信息
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => doExport(getExportTeachersXlsxUrl(), "教师信息.xlsx")}>
          <FileSpreadsheet className="w-4 h-4 mr-2" /> 教师信息
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => doExport(getExportTopicsXlsxUrl(), "课题列表.xlsx")}>
          <FileSpreadsheet className="w-4 h-4 mr-2" /> 课题列表
        </DropdownMenuItem>
        <DropdownMenuItem onClick={() => doExport(getExportDefenseXlsxUrl(), "答辩安排.xlsx")}>
          <FileSpreadsheet className="w-4 h-4 mr-2" /> 答辩安排
        </DropdownMenuItem>
      </DropdownMenuContent>
    </DropdownMenu>
  );
}
