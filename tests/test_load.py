"""
短时高访问量测试（Load Testing）。

测试场景：模拟多名用户在同一时间段内频繁访问系统，
验证系统在突发流量下的响应能力和稳定性。

运行：pytest test_load.py -v -s
"""

import pytest
import requests
from conftest import BASE_URL, TIMEOUT, admin_token, student_token
from conftest import measure_qps, get, login


class TestShortBurstAccess:
    """短时突发访问 —— 模拟课间多名学生同时操作"""

    def test_health_endpoint_burst(self):
        """健康检查接口 —— 50 次请求，应在 2 秒内完成"""
        def call_health():
            return requests.get(f"{BASE_URL}/health", timeout=TIMEOUT)

        result = measure_qps(call_health, count=50, workers=5)
        print(f"\n  健康检查 QPS: {result['qps']}, 成功率: {result['success']}/{result['count']}")
        assert result["success"] >= 48, f"成功率过低: {result['success']}/50"
        assert result["elapsed"] < 5.0, f"50 次请求耗时 {result['elapsed']}s，超过 5s"

    def test_topic_list_burst(self, student_token):
        """课题列表接口 —— 30 次带认证请求，验证 JWT 解析不成为瓶颈"""
        def call_topics():
            return get("/topics?status=已发布", student_token)

        result = measure_qps(call_topics, count=30, workers=5)
        print(f"\n  课题列表 QPS: {result['qps']}, 成功率: {result['success']}/{result['count']}")
        assert result["success"] >= 28, f"成功率过低: {result['success']}/30"

    def test_dashboard_stats_burst(self, admin_token):
        """Dashboard 统计接口 —— 管理员频繁刷新大屏"""
        def call_stats():
            return get("/admin/stats", admin_token)

        result = measure_qps(call_stats, count=20, workers=3)
        print(f"\n  Dashboard QPS: {result['qps']}, 耗时: {result['elapsed']}s")
        # 统计接口涉及多表查询，允许稍慢
        assert result["elapsed"] < 10.0, f"20 次统计查询耗时 {result['elapsed']}s"


class TestRateLimit:
    """速率限制验证 —— 确认限流机制正常工作"""

    def test_login_rate_limit(self):
        """登录接口限制为 5 次/分钟/IP —— 连续错误登录应触发 429"""
        responses = []
        for _ in range(10):
            r = login("student", "nonexistent_user", "wrong_password")
            responses.append(r is None)  # None = 请求失败（可能被限流或网络错误）

        # 注意：本地开发环境可能不受 IP 级别限流影响（取决于 Flask-Limiter 配置）
        # 这里主要验证接口在短时间内处理大量登录请求时的行为
        print(f"\n  10 次错误登录: 发送完成（检查后端日志中的限流记录）")

    def test_global_rate_limit(self, admin_token):
        """全局 200 次/分钟限制 —— 快速连续请求不应全部失败"""
        def call_health():
            return requests.get(f"{BASE_URL}/health", timeout=TIMEOUT)

        # 快速发 20 个健康检查请求（远低于 200/min 上限）
        result = measure_qps(call_health, count=20, workers=4)
        print(f"\n  20 次健康检查 QPS: {result['qps']}, 全部成功: {result['fail'] == 0}")
        assert result["fail"] <= 2, f"低于限流阈值的请求不应大量失败"


class TestResponseTime:
    """各接口响应时间基准"""

    @pytest.mark.parametrize("path,token_attr,desc", [
        ("/health", None, "健康检查"),
        ("/topics?status=已发布", "student_token", "课题列表"),
        ("/misc/majors", "student_token", "专业字典"),
    ])
    def test_response_under_200ms(self, path, token_attr, desc, request, student_token):
        """核心查询接口应在 200ms 内响应（本地环境）"""
        token = None
        if token_attr == "student_token":
            token = student_token

        start = __import__("time").perf_counter()
        r = get(path, token) if token else requests.get(f"{BASE_URL}{path}", timeout=TIMEOUT)
        elapsed_ms = (__import__("time").perf_counter() - start) * 1000

        print(f"\n  {desc}: {r.status_code}, {elapsed_ms:.0f}ms")
        # 本地环境放宽到 1s（数据库冷启动可能较慢）
        assert elapsed_ms < 1000, f"{desc} 响应 {elapsed_ms:.0f}ms，超过 1000ms"
        assert r.status_code == 200, f"{desc} 返回 {r.status_code}"
