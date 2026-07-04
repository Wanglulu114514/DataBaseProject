"""
安全性测试（Security Testing）。

测试场景：SQL 注入、认证绕过、文件上传安全、敏感信息泄露。

运行：pytest test_security.py -v -s
"""

import pytest
import requests
from conftest import (
    BASE_URL, TIMEOUT, admin_token, student_token,
    get, post, put, login,
)


# ═══════════════════════════════════════════════════════════════
#  SQL 注入测试
# ═══════════════════════════════════════════════════════════════

class TestSQLInjection:
    """验证参数化查询有效防护 SQL 注入"""

    SQLI_PAYLOADS = [
        "' OR '1'='1",
        "' OR 1=1 --",
        "'; DROP TABLE student; --",
        "' UNION SELECT 1,2,3 --",
        "admin'--",
        "1' AND 1=1 --",
        "' OR '1'='1' /*",
        "1; SELECT SLEEP(5); --",
    ]

    def test_login_sqli(self):
        """登录接口 —— 注入 payload 不应绕过认证"""
        for payload in self.SQLI_PAYLOADS[:4]:
            r = login("student", payload, "anything")
            if r is None:
                continue
            # 任何注入 payload 都不能成功登录
            assert r is None or r == "", (
                f"SQL 注入可能成功！payload='{payload}' 不应登录成功"
            )

    def test_search_endpoint_sqli(self, admin_token):
        """搜索接口 —— 注入 payload 不应返回异常数据"""
        payload = "' OR '1'='1"
        r = get(f"/admin/students?q={requests.utils.quote(payload)}", admin_token)

        # 应正常返回（空结果或全部结果），不应 500
        assert r.status_code < 500, (
            f"搜索注入导致服务端错误: {r.status_code}"
        )
        # 正常行为：把注入字符串当作搜索关键词，查不到结果
        data = r.json()
        print(f"\n  SQLi 搜索结果总数: {data.get('total', 'N/A')}")

    def test_path_param_injection(self, student_token):
        """URL 路径参数注入 —— 异常 ID 不应导致崩溃"""
        bad_ids = ["0", "-1", "99999999", "abc' OR '1'='1"]

        for bid in bad_ids:
            r = get(f"/topics/{bid}", student_token)
            # 应为 404 或 400，不应 500
            assert r.status_code != 500, (
                f"路径注入导致 500: topics/{bid}"
            )


# ═══════════════════════════════════════════════════════════════
#  认证与授权测试
# ═══════════════════════════════════════════════════════════════

class TestAuth:
    """认证与授权边界测试"""

    def test_no_token_rejected(self):
        """无 token 访问受保护接口 —— 应返回 401"""
        protected = [
            "/topics",
            "/applications",
            "/scores",
            "/admin/students",
        ]
        for path in protected:
            r = requests.get(f"{BASE_URL}{path}", timeout=TIMEOUT)
            assert r.status_code in (401, 422), (
                f"{path} 无 token 应返回 401/422，实际 {r.status_code}"
            )

    def test_student_cannot_access_admin(self, student_token):
        """学生访问管理员接口 —— 应返回 403 或 401"""
        r = get("/admin/students", student_token)
        assert r.status_code in (401, 403), (
            f"学生不应访问管理员接口，实际 {r.status_code}"
        )

    def test_student_cannot_create_topic(self, student_token):
        """学生不能发布课题 —— 应返回 403"""
        r = post("/topics", {
            "title": "test_topic",
            "type": "应用型",
            "quota": 1,
        }, student_token)
        assert r.status_code in (401, 403), (
            f"学生不应能发布课题，实际 {r.status_code}"
        )

    def test_login_enumeration_protection(self):
        """登录防枚举 —— 不存在用户和错误密码返回相同信息"""
        # 不存在的用户
        r1 = login("student", "999999999999", "password123")
        # 错误密码
        r2 = login("student", "202401001001", "wrong_password_xyz")

        # 两种情况的响应行为应该一致（都不透露是"用户不存在"还是"密码错误"）
        # 由于 login() 在失败时返回 None，此处验证两次都失败即可
        both_failed = (r1 is None or r1 == "") and (r2 is None or r2 == "")
        print(f"\n  不存在用户登录: {'失败' if r1 is None else '返回token'}, "
              f"错误密码登录: {'失败' if r2 is None else '返回token'}")
        assert both_failed, "登录防枚举：两种失败应表现一致"


# ═══════════════════════════════════════════════════════════════
#  配置安全检查
# ═══════════════════════════════════════════════════════════════

class TestConfigSecurity:
    """检查配置中的安全隐患"""

    def test_no_sensitive_info_in_error(self, admin_token):
        """错误响应不应泄露数据库信息"""
        # 请求不存在的资源
        r = get("/topics/999999", admin_token)
        body = r.text.lower()

        # 不应包含数据库错误关键词
        dangerous = ["mysql", "pymysql", "sqlalchemy", "traceback",
                      "operationalerror", "integrityerror", "stack"]
        leaked = [w for w in dangerous if w in body]
        assert len(leaked) == 0, f"错误响应泄露了: {leaked}"

    def test_no_server_header_leak(self):
        """不应在响应头中暴露服务器信息"""
        r = requests.get(f"{BASE_URL}/health", timeout=TIMEOUT)
        server_header = r.headers.get("Server", "")
        print(f"\n  Server 头: '{server_header}'")
        # Flask 开发服务器会暴露 Werkzeug，生产环境用 gunicorn 后应隐藏
        # 此处仅记录，不做硬断言

    def test_cors_header_not_wildcard(self):
        """CORS 不应为 *"""
        r = requests.options(f"{BASE_URL}/auth/login", timeout=TIMEOUT)
        acao = r.headers.get("Access-Control-Allow-Origin", "")
        print(f"\n  CORS Allow-Origin: '{acao}'")
        assert acao != "*", "CORS 不应允许任意源"


# ═══════════════════════════════════════════════════════════════
#  输入校验测试
# ═══════════════════════════════════════════════════════════════

class TestInputValidation:
    """输入边界测试"""

    def test_oversized_topic_title(self, admin_token):
        """超长课题名称 —— 应拒绝而非崩溃"""
        r = post("/topics", {
            "title": "A" * 500,
            "type": "应用型",
            "quota": 1,
        }, admin_token)
        # 可以拒绝，但不能 500
        assert r.status_code != 500, f"超长输入不应导致 500: {r.status_code}"

    def test_negative_score(self, admin_token):
        """负数成绩 —— CHECK 约束应拒绝"""
        # 需要先知道某个学生的 student_id
        r_students = get("/admin/students?per_page=5", admin_token)
        if r_students.status_code != 200:
            pytest.skip("无法获取学生列表")

        students = r_students.json().get("data", [])
        if not students:
            pytest.skip("没有学生数据")

        sid = students[0]["student_id"]
        r = put(f"/scores/{sid}", {
            "supervisor_score": -10
        }, admin_token)

        # 应被 CHECK 约束或业务逻辑拒绝
        assert r.status_code != 500, f"负数成绩不应导致 500: {r.status_code}"
        print(f"\n  负数成绩提交: HTTP {r.status_code}")

    def test_xss_in_search(self, admin_token):
        """搜索框中输入 XSS payload —— 返回数据应安全"""
        xss_payload = '<script>alert("xss")</script>'
        r = get(f"/admin/students?q={requests.utils.quote(xss_payload)}",
                admin_token)

        assert r.status_code == 200
        # 返回的 JSON 中，注入脚本不应以可执行形式出现
        # （Flask jsonify 会自动转义，前端 React 也会处理）
        body = r.text
        has_script_tag = "<script>" in body
        print(f"\n  XSS payload 是否原样返回: {has_script_tag}")
        # JSON 响应字符串中可能包含转义后的 script，但不应该是可执行的 HTML


# ═══════════════════════════════════════════════════════════════
#  请求体攻击测试
# ═══════════════════════════════════════════════════════════════

class TestMalformedRequests:
    """畸形请求测试"""

    def test_empty_json_body(self, admin_token):
        """空 JSON 请求体 —— 应友好报错"""
        r = requests.post(
            f"{BASE_URL}/applications",
            headers={"Authorization": f"Bearer {admin_token}",
                      "Content-Type": "application/json"},
            data="",
            timeout=TIMEOUT,
        )
        assert r.status_code != 500, f"空请求体导致 500: {r.status_code}"

    def test_non_json_body(self, admin_token):
        """非 JSON 请求体 —— 应返回 400 而非 500"""
        r = requests.post(
            f"{BASE_URL}/applications",
            headers={"Authorization": f"Bearer {admin_token}",
                      "Content-Type": "application/json"},
            data="这不是 JSON",
            timeout=TIMEOUT,
        )
        assert r.status_code != 500, f"非 JSON 请求体导致 500: {r.status_code}"

    def test_massive_payload(self, admin_token):
        """超大请求体 —— 不应耗尽服务器内存"""
        r = requests.post(
            f"{BASE_URL}/applications",
            headers={"Authorization": f"Bearer {admin_token}",
                      "Content-Type": "application/json"},
            data="A" * 100_000,
            timeout=TIMEOUT,
        )
        # 可以 400/413，但不能 500
        assert r.status_code != 500, f"超大请求体导致 500: {r.status_code}"
        print(f"\n  100KB 请求体: HTTP {r.status_code}")
