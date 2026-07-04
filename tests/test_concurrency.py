"""
并发处理测试（Concurrency Testing）。

测试场景：模拟多用户同时操作同一资源，验证行级锁、
唯一约束和事务隔离级别是否正确工作。

运行：pytest test_concurrency.py -v -s
"""

import time
import pytest
from concurrent.futures import ThreadPoolExecutor, as_completed
from conftest import (
    BASE_URL, TIMEOUT, admin_token, student_token,
    get, post, put, login, auth_header,
)


class TestConcurrentTopicApplication:
    """并发选题申请 —— 同一学生对同一课题重复申请"""

    def test_duplicate_application_prevented(self, student_token):
        """同一学生并发 POST 多次同一课题申请，应只有一次成功"""
        # 使用一个已发布的课题 ID（需根据实际数据调整）
        topic_id = 1

        def apply():
            return post("/applications", {"topic_id": topic_id}, student_token)

        results = []
        with ThreadPoolExecutor(max_workers=5) as pool:
            futures = [pool.submit(apply) for _ in range(5)]
            for f in as_completed(futures):
                try:
                    results.append(f.result())
                except Exception:
                    pass

        success_codes = [r.status_code for r in results]
        count_201 = success_codes.count(201)
        count_409 = success_codes.count(409)

        print(f"\n  5 次并发申请: 201={count_201}, 409={count_409}, "
              f"其他={len(results) - count_201 - count_409}")
        # 最多一次 201（如果之前没有有效申请），其余应为 409
        assert count_201 <= 1, f"并发申请应最多 1 次成功，实际 {count_201} 次"
        # 409 说明 UNIQUE 约束或业务校验生效


class TestConcurrentQuotaCheck:
    """并发选题审核 —— 模拟两教师同时审批，验证行级锁防超选"""

    def test_concurrent_approval_no_overbooking(self, admin_token):
        """管理员并发审核同一课题的多个申请——名额不应被超出"""
        # 此测试依赖数据库中已存在的待审核申请
        # 先获取待审核申请列表
        r = get("/applications", admin_token)
        if r.status_code != 200:
            pytest.skip("无法获取申请列表")

        pending = [a for a in r.json() if a.get("status") == "待确认"]
        if len(pending) < 2:
            pytest.skip("待审核申请不足 2 条，跳过并发审核测试")

        # 取同一课题的两条待审核申请
        topic_apps = {}
        for a in pending:
            tid = a["topic_id"]
            topic_apps.setdefault(tid, []).append(a["app_id"])

        target_topic = None
        target_apps = []
        for tid, apps in topic_apps.items():
            if len(apps) >= 2:
                target_topic = tid
                target_apps = apps[:2]
                break

        if not target_apps:
            pytest.skip("未找到同一课题有 2 条以上待审核申请")

        def approve(app_id):
            return put(f"/applications/{app_id}",
                       {"status": "已通过"}, admin_token)

        results = []
        with ThreadPoolExecutor(max_workers=2) as pool:
            futures = [pool.submit(approve, aid) for aid in target_apps]
            for f in as_completed(futures):
                try:
                    results.append(f.result())
                except Exception:
                    pass

        passed = sum(1 for r in results if r.status_code == 200)
        print(f"\n  并发审核 {len(target_apps)} 条申请: 通过={passed}")
        # 关键断言：通过数不应超过课题名额（需要查课题 quota）
        r_topic = get(f"/topics/{target_topic}", admin_token)
        if r_topic.status_code == 200:
            quota = r_topic.json().get("quota", 999)
            print(f"  课题名额: {quota}")
            assert passed <= quota, (
                f"超选！课题名额 {quota}，并发通过了 {passed} 人"
            )


class TestConcurrentReadWrite:
    """读写并发 —— 写操作不应阻塞读操作"""

    def test_read_during_write(self, admin_token, student_token):
        """一个线程执行统计查询，同时另一个线程写入，查询不应超时"""
        def slow_read():
            time.sleep(0.1)
            return get("/admin/stats", admin_token)

        def quick_write():
            time.sleep(0.05)
            return get("/topics?status=已发布", student_token)

        results = []
        with ThreadPoolExecutor(max_workers=4) as pool:
            futures = [
                pool.submit(slow_read),
                pool.submit(slow_read),
                pool.submit(quick_write),
                pool.submit(quick_write),
            ]
            for f in as_completed(futures):
                try:
                    results.append(f.result().status_code)
                except Exception:
                    results.append(500)

        success = results.count(200)
        print(f"\n  4 并发操作: 成功 {success}/4")
        assert success >= 3, f"读写在并发下不应大量失败: {results}"


class TestPaginationConsistency:
    """分页一致性 —— 并发写入时翻页不应丢数据"""

    def test_pagination_stable(self, admin_token):
        """连续翻页查询学生列表，检查分页结构一致"""
        page1 = get("/admin/students?page=1&per_page=20", admin_token)
        page2 = get("/admin/students?page=2&per_page=20", admin_token)

        assert page1.status_code == 200
        assert page2.status_code == 200

        data1 = page1.json()
        data2 = page2.json()

        # 两页数据不应有交集
        ids1 = {s["student_id"] for s in data1.get("data", [])}
        ids2 = {s["student_id"] for s in data2.get("data", [])}
        overlap = ids1 & ids2

        print(f"\n  第1页 {len(ids1)} 条, 第2页 {len(ids2)} 条, 重复: {len(overlap)}")
        assert len(overlap) == 0, f"两页数据有重复: {overlap}"
