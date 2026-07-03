// pages/teacher/TeacherPage.tsx — 教师端入口
import { useState, useEffect } from "react";
import { useKeepAlive } from "@/lib/hooks";
import RoleLayout from "@/components/layout/RoleLayout";
import OnboardingGuide from "@/components/OnboardingGuide";
import TopicManagement from "./TopicManagement";
import ApplicationReview from "./ApplicationReview";
import ProposalReview from "./ProposalReview";
import MidtermCheck from "./MidtermCheck";
import ScoreEntry from "./ScoreEntry";
import ThesisReview from "./ThesisReview";
import DefenseView from "@/components/DefenseView";
import ProfileTab from "@/components/ProfileTab";
import NotificationList from "@/components/NotificationList";

const ONBOARDING_KEY = "gbms_teacher_onboarding_done";

const TABS = [
  { key: "topics", label: "课题管理" },
  { key: "applications", label: "选题审核" },
  { key: "proposals", label: "开题审核" },
  { key: "midterm", label: "中期检查" },
  { key: "thesis", label: "论文评阅" },
  { key: "defense", label: "答辩安排" },
  { key: "scores", label: "成绩录入" },
  { key: "notifications", label: "通知" },
  { key: "profile", label: "个人资料" },
];

export default function TeacherPage() {
  const [tab, setTab] = useState("topics");
  const { shouldRender, isVisible } = useKeepAlive(tab, "topics");
  const [showGuide, setShowGuide] = useState(false);

  useEffect(() => {
    if (!localStorage.getItem(ONBOARDING_KEY)) {
      setShowGuide(true);
    }
  }, []);

  const handleCloseGuide = () => {
    localStorage.setItem(ONBOARDING_KEY, "1");
    setShowGuide(false);
  };

  return (
    <RoleLayout tabs={TABS} active={tab} onTab={setTab} onShowGuide={() => setShowGuide(true)}>
      {showGuide && <OnboardingGuide role="teacher" onClose={handleCloseGuide} />}
      {shouldRender("topics")       && <div className={isVisible("topics") ? "" : "hidden"}><TopicManagement /></div>}
      {shouldRender("applications") && <div className={isVisible("applications") ? "" : "hidden"}><ApplicationReview /></div>}
      {shouldRender("proposals")    && <div className={isVisible("proposals") ? "" : "hidden"}><ProposalReview /></div>}
      {shouldRender("midterm")      && <div className={isVisible("midterm") ? "" : "hidden"}><MidtermCheck /></div>}
      {shouldRender("thesis")       && <div className={isVisible("thesis") ? "" : "hidden"}><ThesisReview /></div>}
      {shouldRender("scores")       && <div className={isVisible("scores") ? "" : "hidden"}><ScoreEntry /></div>}
      {shouldRender("notifications") && <div className={isVisible("notifications") ? "" : "hidden"}><NotificationList /></div>}
      {shouldRender("defense")      && <div className={isVisible("defense") ? "" : "hidden"}><DefenseView /></div>}
      {shouldRender("profile")      && <div className={isVisible("profile") ? "" : "hidden"}><ProfileTab /></div>}
    </RoleLayout>
  );
}
