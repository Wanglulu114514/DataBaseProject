"""
一键运行全部测试。

用法：
    cd tests
    python run_all.py

或分模块运行：
    pytest test_load.py -v -s        # 仅负载测试
    pytest test_concurrency.py -v -s  # 仅并发测试
    pytest test_security.py -v -s     # 仅安全测试
"""

import subprocess
import sys


def run(label: str, args: list[str]):
    print(f"\n{'=' * 60}")
    print(f"  {label}")
    print(f"{'=' * 60}")
    result = subprocess.run([sys.executable, "-m", "pytest"] + args,
                            capture_output=False)
    return result.returncode


def main():
    print("毕业设计管理系统 —— 自动化测试")
    print("确保后端已启动: cd backend && python app.py")
    print()

    results = {}

    # 1. 安全性测试（无副作用，最先跑）
    results["安全性测试"] = run(
        "安全性测试 (SQL注入 / 认证绕过 / 输入校验)",
        ["test_security.py", "-v", "-s", "--tb=short"]
    )

    # 2. 并发测试
    results["并发测试"] = run(
        "并发测试 (行级锁 / 唯一约束 / 读写并发)",
        ["test_concurrency.py", "-v", "-s", "--tb=short"]
    )

    # 3. 负载测试
    results["负载测试"] = run(
        "负载测试 (突发访问 / 速率限制 / 响应时间)",
        ["test_load.py", "-v", "-s", "--tb=short"]
    )

    # 汇总
    print(f"\n{'=' * 60}")
    print("  测试结果汇总")
    print(f"{'=' * 60}")
    passed = sum(1 for v in results.values() if v == 0)
    total = len(results)
    for name, code in results.items():
        status = "通过" if code == 0 else "失败"
        print(f"  [{status}] {name}")

    print(f"\n  合计: {passed}/{total} 通过")
    return 0 if passed == total else 1


if __name__ == "__main__":
    sys.exit(main())
