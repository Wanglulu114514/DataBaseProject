// components/OnboardingGuide.tsx — 首次使用引导（学生端 / 教师端）
import { useState, useEffect } from "react";
import { Button } from "@/components/ui/button";
import { Card, CardContent, CardFooter, CardHeader, CardTitle } from "@/components/ui/card";
import { Progress } from "@/components/ui/progress";
import {
  GraduationCap, BookOpen, FileCheck, ClipboardCheck, FileText,
  Users, Mic, BarChart3, Bell, ChevronLeft, ChevronRight, X
} from "lucide-react";

interface Step {
  icon: React.ReactNode;
  title: string;
  description: string;
  detail?: string;
}

interface Props {
  role: "student" | "teacher";
  onClose: () => void;
}

const STUDENT_STEPS: Step[] = [
  {
    icon: <GraduationCap className="w-8 h-8 text-blue-500" />,
    title: "激活账号",
    description: "使用管理员提供的激活校验码设置密码，完成账号激活。",
    detail: "登录页选择「激活账号」，输入你的学号和激活校验码完成首次登录。",
  },
  {
    icon: <BookOpen className="w-8 h-8 text-emerald-500" />,
    title: "选择课题",
    description: "在「课题选题」页面浏览教师发布的课题，选择心仪的课题提交申请。",
    detail: "你可以按课题名称、教师姓名搜索，也可以查看课题详情和名额。导师确认后即选题成功。",
  },
  {
    icon: <FileCheck className="w-8 h-8 text-violet-500" />,
    title: "提交开题报告",
    description: "选题确认后，在「开题报告」页面提交你的开题报告文档，等待导师审核。",
  },
  {
    icon: <ClipboardCheck className="w-8 h-8 text-amber-500" />,
    title: "完成中期检查",
    description: "在「中期检查」页面提交研究进展，导师会给出通过、需整改或不通过的结论。",
  },
  {
    icon: <FileText className="w-8 h-8 text-rose-500" />,
    title: "提交论文",
    description: "在「论文提交」页面上传你的毕业论文，填写摘要和代码仓库链接。",
  },
  {
    icon: <Mic className="w-8 h-8 text-indigo-500" />,
    title: "参加答辩",
    description: "在「答辩安排」页面查看你的答辩时间、地点。答辩结束后等待成绩公布。",
  },
  {
    icon: <BarChart3 className="w-8 h-8 text-cyan-500" />,
    title: "查看成绩",
    description: "在「成绩查看」页面查看你的最终成绩和各分项评分。如有异议可提交申诉。",
  },
  {
    icon: <Bell className="w-8 h-8 text-orange-500" />,
    title: "关注通知",
    description: "随时查看右上角铃铛图标里的系统通知，不要错过重要消息。",
  },
];

const TEACHER_STEPS: Step[] = [
  {
    icon: <BookOpen className="w-8 h-8 text-blue-500" />,
    title: "发布课题",
    description: "在「课题管理」页面创建你的毕业设计课题，设置课题类型和名额。",
    detail: "管理员审核通过后，课题会出现在学生选题列表中。",
  },
  {
    icon: <Users className="w-8 h-8 text-emerald-500" />,
    title: "审核选题申请",
    description: "在「选题审核」页面处理学生的选题申请，确认通过或拒绝。",
    detail: "你可以查看学生的基本信息，并根据课题名额决定是否接受其申请。",
  },
  {
    icon: <FileCheck className="w-8 h-8 text-violet-500" />,
    title: "审核开题报告",
    description: "在「开题审核」页面审阅学生的开题报告，给出通过或退回的评审意见。",
  },
  {
    icon: <ClipboardCheck className="w-8 h-8 text-amber-500" />,
    title: "中期检查记录",
    description: "在「中期检查」页面记录学生的研究进展，给出通过、需整改或不通过的结论。",
  },
  {
    icon: <FileText className="w-8 h-8 text-rose-500" />,
    title: "评阅论文",
    description: "在「论文评阅」页面查看并下载学生的论文，给出评阅意见。",
    detail: "如果被管理员指定为评阅教师，你也可以在此查看被分配评阅的论文。",
  },
  {
    icon: <Mic className="w-8 h-8 text-indigo-500" />,
    title: "参加答辩",
    description: "在「答辩安排」页面查看你参与的答辩场次、时间和地点。",
  },
  {
    icon: <BarChart3 className="w-8 h-8 text-cyan-500" />,
    title: "录入成绩",
    description: "在「成绩录入」页面对你的学生进行各项评分和评语撰写。",
    detail: "最终成绩 = 指导评分 × 30% + 评阅评分 × 30% + 答辩评分 × 40%。",
  },
  {
    icon: <Bell className="w-8 h-8 text-orange-500" />,
    title: "查看通知",
    description: "关注右上角通知铃铛，及时了解系统动态和待办事项。",
  },
];

export default function OnboardingGuide({ role, onClose }: Props) {
  const [step, setStep] = useState(0);
  const steps = role === "student" ? STUDENT_STEPS : TEACHER_STEPS;
  const current = steps[step];
  const progress = ((step + 1) / steps.length) * 100;
  const isLast = step === steps.length - 1;

  return (
    <div className="fixed inset-0 z-50 flex items-center justify-center bg-black/50 p-4">
      <Card className="max-w-lg w-full shadow-2xl animate-in zoom-in-95">
        <CardHeader className="pb-2">
          <div className="flex items-center justify-between">
            <CardTitle className="text-base text-gray-500 dark:text-gray-400">
              {role === "student" ? "学生操作指南" : "教师操作指南"}
            </CardTitle>
            <Button variant="ghost" size="icon" onClick={onClose} className="h-8 w-8">
              <X className="w-4 h-4" />
            </Button>
          </div>
          <Progress value={progress} className="h-1.5 mt-1" />
        </CardHeader>
        <CardContent className="pt-4 space-y-4">
          <div className="flex items-start gap-4">
            <div className="shrink-0 p-2 bg-gray-50 dark:bg-muted rounded-xl">
              {current.icon}
            </div>
            <div className="space-y-2">
              <div className="flex items-center gap-2">
                <span className="text-xs font-mono bg-gray-100 dark:bg-gray-800 px-2 py-0.5 rounded-full text-gray-500 dark:text-gray-400">
                  {step + 1} / {steps.length}
                </span>
                <h3 className="text-lg font-semibold text-gray-800 dark:text-gray-100">
                  {current.title}
                </h3>
              </div>
              <p className="text-sm text-gray-600 dark:text-gray-300 leading-relaxed">
                {current.description}
              </p>
              {current.detail && (
                <p className="text-xs text-gray-400 dark:text-gray-500 italic border-l-2 border-blue-300 dark:border-blue-700 pl-3">
                  {current.detail}
                </p>
              )}
            </div>
          </div>
        </CardContent>
        <CardFooter className="flex justify-between pt-0">
          <Button
            variant="ghost"
            onClick={() => setStep(s => s - 1)}
            disabled={step === 0}
          >
            <ChevronLeft className="w-4 h-4 mr-1" /> 上一步
          </Button>
          <div className="flex gap-1">
            {steps.map((_, i) => (
              <div
                key={i}
                className={`w-2 h-2 rounded-full transition-colors ${
                  i === step
                    ? "bg-blue-500"
                    : i < step
                    ? "bg-blue-300 dark:bg-blue-700"
                    : "bg-gray-200 dark:bg-gray-700"
                }`}
              />
            ))}
          </div>
          {isLast ? (
            <Button onClick={onClose}>
              开始使用 <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          ) : (
            <Button variant="ghost" onClick={() => setStep(s => s + 1)}>
              下一步 <ChevronRight className="w-4 h-4 ml-1" />
            </Button>
          )}
        </CardFooter>
      </Card>
    </div>
  );
}
