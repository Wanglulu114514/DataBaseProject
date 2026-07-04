# backend/config.py
import os
import logging
import secrets

_logger = logging.getLogger("app")

class Config:
    # ── MySQL 连接 ──────────────────────────────────────────
    MYSQL_HOST     = os.environ.get("MYSQL_HOST",     "localhost")
    MYSQL_PORT     = int(os.environ.get("MYSQL_PORT", 3306))
    MYSQL_USER     = os.environ.get("MYSQL_USER",     "root")
    MYSQL_PASSWORD = os.environ.get("MYSQL_PASSWORD", "please-replace-with-env-var")
    MYSQL_DB       = os.environ.get("MYSQL_DB",       "graduation_mgmt")

    SQLALCHEMY_DATABASE_URI = (
        f"mysql+pymysql://{MYSQL_USER}:{MYSQL_PASSWORD}"
        f"@{MYSQL_HOST}:{MYSQL_PORT}/{MYSQL_DB}?charset=utf8mb4"
    )
    SQLALCHEMY_TRACK_MODIFICATIONS = False

    # ── SQLAlchemy 连接池 ────────────────────────────────────
    SQLALCHEMY_POOL_SIZE        = 10
    SQLALCHEMY_MAX_OVERFLOW     = 20
    SQLALCHEMY_POOL_TIMEOUT     = 30
    SQLALCHEMY_POOL_RECYCLE     = 1800
    SQLALCHEMY_POOL_PRE_PING    = True

    # ── JWT ────────────────────────────────────────────────
    JWT_SECRET_KEY          = os.environ.get("JWT_SECRET_KEY", "change_me_in_production")
    JWT_ACCESS_TOKEN_EXPIRES = 60 * 60 * 8   # 8 小时

    # ── 速率限制 ────────────────────────────────────────────
    RATELIMIT_STORAGE_URI = os.environ.get("RATELIMIT_STORAGE_URI", "memory://")
    RATELIMIT_STRATEGY     = "fixed-window"
    RATELIMIT_DEFAULT      = os.environ.get("RATELIMIT_DEFAULT", "200 per minute; 1000 per hour")
    RATELIMIT_HEADERS_ENABLED = True

    # ── 文件上传 ────────────────────────────────────────────
    UPLOAD_FOLDER  = os.path.join(os.path.dirname(__file__), "..", "uploads")
    MAX_CONTENT_LENGTH = 50 * 1024 * 1024  # 50 MB

    @classmethod
    def validate(cls):
        """启动时校验关键配置，弱密码给出警告"""
        if cls.MYSQL_PASSWORD == "please-replace-with-env-var":
            _logger.warning(
                "⚠ MYSQL_PASSWORD 未通过环境变量设置，当前使用占位符。"
                "请在项目根目录创建 .env 文件（参考 .env.example）或在系统中设置 MYSQL_PASSWORD 环境变量。"
            )
        if cls.JWT_SECRET_KEY == "change_me_in_production":
            cls.JWT_SECRET_KEY = secrets.token_hex(32)
            _logger.warning(
                "⚠ JWT_SECRET_KEY 未设置，已自动生成随机密钥（%s...）。"
                "生产环境请通过环境变量 JWT_SECRET_KEY 固定设置。",
                cls.JWT_SECRET_KEY[:8]
            )
