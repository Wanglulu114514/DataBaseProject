"""
测试配置文件 —— 共享 Fixture 和工具函数。

运行方式：
    cd tests
    pytest conftest.py test_load.py test_concurrency.py test_security.py -v

依赖：pip install pytest requests
"""

import time
import json
import pytest
import requests

BASE_URL = "http://localhost:5000/api"
TIMEOUT = 10

# ── 预设测试账号（需先在数据库中创建） ──────────────────────
ADMIN_ACCOUNT = "admin"
ADMIN_PASSWORD = "admin123"

# 测试教师和学生账号（如果不存在，部分测试会跳过）
TEST_TEACHER_ID = "T0001"
TEST_TEACHER_PASSWORD = "teacher123"

TEST_STUDENT_ID = "202401001001"
TEST_STUDENT_PASSWORD = "student123"


def login(role: str, account: str, password: str) -> str | None:
    """统一登录，返回 access_token，失败返回 None"""
    try:
        r = requests.post(
            f"{BASE_URL}/auth/login",
            json={"role": role, "account": account, "password": password},
            timeout=TIMEOUT
        )
        if r.status_code == 200:
            data = r.json()
            return data.get("access_token") or data.get("token")
        return None
    except requests.RequestException:
        return None


def auth_header(token: str) -> dict:
    return {"Authorization": f"Bearer {token}"}


def get(path: str, token: str = None):
    headers = auth_header(token) if token else {}
    return requests.get(f"{BASE_URL}{path}", headers=headers, timeout=TIMEOUT)


def post(path: str, data: dict, token: str = None):
    headers = auth_header(token) if token else {}
    return requests.post(f"{BASE_URL}{path}", json=data, headers=headers, timeout=TIMEOUT)


def put(path: str, data: dict, token: str = None):
    headers = auth_header(token) if token else {}
    return requests.put(f"{BASE_URL}{path}", json=data, headers=headers, timeout=TIMEOUT)


@pytest.fixture(scope="session")
def admin_token():
    """获取管理员 token，整个测试会话复用"""
    token = login("admin", ADMIN_ACCOUNT, ADMIN_PASSWORD)
    if not token:
        pytest.skip("无法登录管理员账号，请确认数据库已启动且账号存在")
    return token


@pytest.fixture(scope="session")
def teacher_token():
    """获取教师 token"""
    token = login("teacher", TEST_TEACHER_ID, TEST_TEACHER_PASSWORD)
    if not token:
        pytest.skip("无法登录教师账号")
    return token


@pytest.fixture(scope="session")
def student_token():
    """获取学生 token"""
    token = login("student", TEST_STUDENT_ID, TEST_STUDENT_PASSWORD)
    if not token:
        pytest.skip("无法登录学生账号")
    return token


def measure_qps(func, count: int = 50, workers: int = 5):
    """
    用多线程在短时间内发送 count 个请求，返回 QPS 和成功率。
    func: 无参函数，返回 requests.Response
    """
    from concurrent.futures import ThreadPoolExecutor, as_completed

    results = []
    start = time.perf_counter()
    with ThreadPoolExecutor(max_workers=workers) as pool:
        futures = [pool.submit(func) for _ in range(count)]
        for f in as_completed(futures):
            try:
                results.append(f.result())
            except Exception:
                results.append(None)
    elapsed = time.perf_counter() - start
    success = sum(1 for r in results if r is not None and r.status_code < 500)
    qps = count / elapsed if elapsed > 0 else 0
    return {"count": count, "elapsed": round(elapsed, 2), "qps": round(qps, 1),
            "success": success, "fail": count - success}
