// pages/admin/AdminPage.tsx — 管理员端入口
import { useState } from "react";
import { useKeepAlive } from "@/lib/hooks";
import RoleLayout from "@/components/layout/RoleLayout";
import Dashboard from "./Dashboard";
import TopicReview from "./TopicReview";
import UserManagement from "./UserManagement";
import WorkflowOverview from "./WorkflowOverview";
import DefenseArrangement from "./DefenseArrangement";
import ScoreManagement from "./ScoreManagement";
import ProgressPage from "./ProgressPage";
import ProfileTab from "@/components/ProfileTab";
import MajorClassManager from "./MajorClassManager";
import NotificationList from "@/components/NotificationList";
import AppealsManagement from "./AppealsManagement";
import DeadlineManagement from "./DeadlineManagement";
import OperationLogs from "./OperationLogs";

const TABS = [
  { key: "dashboard", label: "总览" },
  { key: "topics", label: "课题审核" },
  { key: "users", label: "用户管理" },
  { key: "progress", label: "进度总览" },
  { key: "workflow", label: "流程总览" },
  { key: "defense", label: "答辩安排" },
  { key: "scores", label: "成绩管理" },
  { key: "appeals", label: "申诉管理" },
  { key: "deadlines", label: "截止日期" },
  { key: "majors", label: "专业/班级" },
  { key: "logs", label: "操作日志" },
  { key: "notifications", label: "通知" },
  { key: "profile", label: "个人资料" },
];

export default function AdminPage() {
  const [tab, setTab] = useState("dashboard");
  const { shouldRender, isVisible } = useKeepAlive(tab, "dashboard");

  return (
    <RoleLayout tabs={TABS} active={tab} onTab={setTab}>
      {shouldRender("dashboard") && <div className={isVisible("dashboard") ? "" : "hidden"}><Dashboard /></div>}
      {shouldRender("topics")    && <div className={isVisible("topics") ? "" : "hidden"}><TopicReview /></div>}
      {shouldRender("users")     && <div className={isVisible("users") ? "" : "hidden"}><UserManagement /></div>}
      {shouldRender("progress")  && <div className={isVisible("progress") ? "" : "hidden"}><ProgressPage /></div>}
      {shouldRender("workflow")  && <div className={isVisible("workflow") ? "" : "hidden"}><WorkflowOverview /></div>}
      {shouldRender("defense")   && <div className={isVisible("defense") ? "" : "hidden"}><DefenseArrangement /></div>}
      {shouldRender("scores")    && <div className={isVisible("scores") ? "" : "hidden"}><ScoreManagement /></div>}
      {shouldRender("appeals")  && <div className={isVisible("appeals") ? "" : "hidden"}><AppealsManagement /></div>}
      {shouldRender("deadlines") && <div className={isVisible("deadlines") ? "" : "hidden"}><DeadlineManagement /></div>}
      {shouldRender("majors")   && <div className={isVisible("majors") ? "" : "hidden"}><MajorClassManager /></div>}
      {shouldRender("logs")     && <div className={isVisible("logs") ? "" : "hidden"}><OperationLogs /></div>}
      {shouldRender("notifications") && <div className={isVisible("notifications") ? "" : "hidden"}><NotificationList /></div>}
      {shouldRender("profile")   && <div className={isVisible("profile") ? "" : "hidden"}><ProfileTab /></div>}
    </RoleLayout>
  );
}
