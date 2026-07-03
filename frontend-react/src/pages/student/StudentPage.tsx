// pages/student/StudentPage.tsx — 学生端入口
import { useState, useEffect } from "react";
import { useKeepAlive } from "@/lib/hooks";
import RoleLayout from "@/components/layout/RoleLayout";
import OnboardingGuide from "@/components/OnboardingGuide";
import TopicSelection from "./TopicSelection";
import ProposalTab from "./ProposalTab";
import MidtermTab from "./MidtermTab";
import ThesisTab from "./ThesisTab";
import ThesisResult from "./ThesisResult";
import ScoresTab from "./ScoresTab";
import DefenseView from "@/components/DefenseView";
import ProfileTab from "@/components/ProfileTab";
import NotificationList from "@/components/NotificationList";

const ONBOARDING_KEY = "gbms_student_onboarding_done";

const TABS = [
  { key: "topics", label: "课题选题" },
  { key: "proposal", label: "开题报告" },
  { key: "midterm", label: "中期检查" },
  { key: "thesis", label: "论文提交" },
  { key: "defense", label: "答辩安排" },
  { key: "result", label: "论文成果" },
  { key: "scores", label: "成绩查看" },
  { key: "notifications", label: "通知" },
  { key: "profile", label: "个人资料" },
];

export default function StudentPage() {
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
      {showGuide && <OnboardingGuide role="student" onClose={handleCloseGuide} />}
      {shouldRender("topics")   && <div className={isVisible("topics") ? "" : "hidden"}><TopicSelection /></div>}
      {shouldRender("proposal") && <div className={isVisible("proposal") ? "" : "hidden"}><ProposalTab /></div>}
      {shouldRender("midterm")  && <div className={isVisible("midterm") ? "" : "hidden"}><MidtermTab /></div>}
      {shouldRender("thesis")   && <div className={isVisible("thesis") ? "" : "hidden"}><ThesisTab /></div>}
      {shouldRender("defense")  && <div className={isVisible("defense") ? "" : "hidden"}><DefenseView /></div>}
      {shouldRender("result")   && <div className={isVisible("result") ? "" : "hidden"}><ThesisResult /></div>}
      {shouldRender("scores")   && <div className={isVisible("scores") ? "" : "hidden"}><ScoresTab /></div>}
      {shouldRender("notifications") && <div className={isVisible("notifications") ? "" : "hidden"}><NotificationList /></div>}
      {shouldRender("profile")  && <div className={isVisible("profile") ? "" : "hidden"}><ProfileTab /></div>}
    </RoleLayout>
  );
}
