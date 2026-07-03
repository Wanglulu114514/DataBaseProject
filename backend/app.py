# backend/app.py
"""
Flask 应用入口。
启动方式：  cd backend && python app.py
生产环境：  gunicorn -w 4 -b 0.0.0.0:5000 app:app
"""
import os
import json
import logging
import logging.handlers
from flask import Flask, request, g, jsonify
from flask_cors import CORS
from flask_jwt_extended import JWTManager
from flask_limiter import Limiter
from flask_limiter.util import get_remote_address
import time

from config import Config
from models import db

# ── 路由蓝图 ──────────────────────────────────────────────
from routes.auth         import auth_bp
from routes.topics       import topics_bp
from routes.applications import apps_bp
from routes.proposals    import proposals_bp
from routes.midterm      import midterm_bp
from routes.thesis       import thesis_bp
from routes.scores       import scores_bp
from routes.defense      import defense_bp
from routes.admin        import admin_bp
from routes.misc         import misc_bp
from routes.notifications import notif_bp
from routes.deadlines     import deadlines_bp
from routes.exports       import exports_bp
from routes.appeals       import appeals_bp


# ══════════════════════════════════════════════════════════
# 日志配置
# ══════════════════════════════════════════════════════════
LOG_DIR  = os.path.join(os.path.dirname(__file__), "..", "logs")
LOG_FILE = os.path.join(LOG_DIR, "app.log")

def _setup_logging():
    os.makedirs(LOG_DIR, exist_ok=True)
    fmt = logging.Formatter(
        fmt="%(asctime)s | %(levelname)-8s | %(name)s | %(message)s",
        datefmt="%Y-%m-%d %H:%M:%S"
    )
    file_handler = logging.handlers.TimedRotatingFileHandler(
        LOG_FILE, when="midnight", interval=1, backupCount=14, encoding="utf-8"
    )
    file_handler.setLevel(logging.DEBUG)
    file_handler.setFormatter(fmt)
    file_handler.suffix = "%Y-%m-%d"

    console_handler = logging.StreamHandler()
    console_handler.setLevel(logging.INFO)
    console_handler.setFormatter(fmt)

    root = logging.getLogger()
    root.setLevel(logging.DEBUG)
    if not root.handlers:
        root.addHandler(file_handler)
        root.addHandler(console_handler)

    logging.getLogger("sqlalchemy.engine").setLevel(logging.WARNING)
    logging.getLogger("werkzeug").setLevel(logging.WARNING)
    return logging.getLogger("app")


logger = _setup_logging()


# ══════════════════════════════════════════════════════════
# 应用工厂
# ══════════════════════════════════════════════════════════
def create_app(config_class=Config):
    app = Flask(__name__)
    app.config.from_object(config_class)
    config_class.validate()

    os.makedirs(app.config["UPLOAD_FOLDER"], exist_ok=True)

    db.init_app(app)
    CORS(app, resources={r"/api/*": {
        "origins": os.environ.get("CORS_ORIGINS", "http://localhost:5173,http://localhost:3000").split(",")
    }})
    JWTManager(app)

    # ── 速率限制 ──────────────────────────────────────────
    limiter = Limiter(
        key_func=get_remote_address,
        default_limits=[app.config.get("RATELIMIT_DEFAULT", "200 per minute")],
        storage_uri=app.config.get("RATELIMIT_STORAGE_URI", "memory://"),
        strategy=app.config.get("RATELIMIT_STRATEGY", "fixed-window"),
        headers_enabled=True,
    )
    limiter.init_app(app)
    app.extensions["limiter"] = limiter

    for bp in [auth_bp, topics_bp, apps_bp, proposals_bp,
               midterm_bp, thesis_bp, scores_bp, defense_bp,
               admin_bp, misc_bp, notif_bp, deadlines_bp,
               exports_bp, appeals_bp]:
        app.register_blueprint(bp, url_prefix="/api")

    # ── 请求日志钩子 ──────────────────────────────────────
    @app.before_request
    def _before():
        g._req_start = time.perf_counter()
        # 设置 MySQL 会话变量供触发器使用
        try:
            from flask_jwt_extended import get_jwt_identity
            from routes import _identity
            identity = _identity()
            operator = f"{identity.get('role','?')}:{identity.get('id','?')}" if identity else "anonymous"
            db.session.execute(db.text("SET @operator_id = :oid"), {"oid": operator})
        except Exception:
            pass

    @app.after_request
    def _after(response):
        elapsed_ms = (time.perf_counter() - g._req_start) * 1000
        user_info = ""
        try:
            auth_header = request.headers.get("Authorization", "")
            if auth_header.startswith("Bearer "):
                import jwt as _jwt
                payload = _jwt.decode(
                    auth_header[7:], app.config.get("JWT_SECRET_KEY", ""),
                    algorithms=["HS256"], options={"verify_exp": False}
                )
                identity = json.loads(payload.get("sub", "{}")) if isinstance(payload.get("sub"), str) else payload.get("sub", {})
                if identity:
                    user_info = f" | user={identity.get('role','?')}:{identity.get('id','?')}"
        except Exception:
            pass
        level = logging.WARNING if response.status_code >= 400 else logging.INFO
        logger.log(level, "%s %s  →  %d  (%.1f ms)%s",
                   request.method, request.path, response.status_code, elapsed_ms, user_info)
        return response

    @app.teardown_request
    def _teardown(exc):
        if exc is not None:
            logger.exception("未捕获异常: %s", exc)

    @app.errorhandler(Exception)
    def _json_error(exc):
        logger.exception("全局异常: %s", exc)
        status = getattr(exc, "code", 500)
        if status is None or not isinstance(status, int):
            status = 500
        msg = str(exc)
        if "OperationalError" in type(exc).__name__ or \
           "IntegrityError" in type(exc).__name__ or \
           "DataError" in type(exc).__name__:
            msg = "数据库操作失败，请检查输入数据是否符合格式要求"
        return jsonify({"msg": msg}), status

    @app.route("/api/health")
    def health():
        try:
            db.session.execute(db.text("SELECT 1"))
            return jsonify({"status": "ok", "db": "connected"}), 200
        except Exception as e:
            return jsonify({"status": "error", "db": str(e)}), 503

    logger.info("Flask 应用启动，共注册 %d 条路由", len(list(app.url_map.iter_rules())))
    return app


app = create_app()

if __name__ == "__main__":
    app.run(host="0.0.0.0", port=5000, debug=True, threaded=True)
