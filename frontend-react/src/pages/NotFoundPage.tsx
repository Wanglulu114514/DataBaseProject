// pages/NotFoundPage.tsx — 404 页面
import { Button } from "@/components/ui/button";
import { Card, CardContent } from "@/components/ui/card";
import { FileQuestion, ArrowLeft } from "lucide-react";

interface Props {
  onBack?: () => void;
}

export default function NotFoundPage({ onBack }: Props) {
  return (
    <div className="min-h-[60vh] flex items-center justify-center">
      <Card className="border-0 shadow-lg max-w-md w-full text-center">
        <CardContent className="pt-10 pb-10 space-y-4">
          <FileQuestion className="w-16 h-16 mx-auto text-gray-300 dark:text-gray-600" />
          <h1 className="text-6xl font-bold text-gray-200 dark:text-gray-700">404</h1>
          <h2 className="text-xl font-semibold text-gray-700 dark:text-gray-200">页面未找到</h2>
          <p className="text-sm text-gray-500 dark:text-gray-400">
            您访问的页面不存在或已被移除。<br />
            请检查链接是否正确，或返回主页。
          </p>
          {onBack && (
            <Button onClick={onBack} className="mt-2">
              <ArrowLeft className="w-4 h-4 mr-1" /> 返回主页
            </Button>
          )}
        </CardContent>
      </Card>
    </div>
  );
}
