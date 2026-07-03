// pages/ForbiddenPage.tsx — 403 页面
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { ShieldAlert, ArrowLeft } from "lucide-react";

interface Props {
  message?: string;
  onBack?: () => void;
}

export default function ForbiddenPage({ message, onBack }: Props) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <Card className="border-0 shadow-lg max-w-md w-full text-center">
        <CardContent className="pt-10 pb-10 space-y-4">
          <ShieldAlert className="w-16 h-16 mx-auto text-amber-300 dark:text-amber-600" />
          <h1 className="text-6xl font-bold text-amber-200 dark:text-amber-800">403</h1>
          <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-200">访问被拒绝</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            {message || "您没有权限访问此页面。请联系管理员获取相应权限。"}
          </p>
          {onBack && (
            <Button onClick={onBack} variant="outline" className="mt-2">
              <ArrowLeft className="w-4 h-4 mr-1" /> 返回
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
