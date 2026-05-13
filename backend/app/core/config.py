import os
from pathlib import Path

# Cross-platform base directory
BASE_DIR = Path(__file__).resolve().parent.parent.parent

# Load .env file if exists (for Windows local dev)
_env_file = BASE_DIR / ".env"
if _env_file.exists():
    with open(_env_file) as f:
        for line in f:
            line = line.strip()
            if line and not line.startswith("#") and "=" in line:
                key, _, value = line.partition("=")
                os.environ.setdefault(key.strip(), value.strip())

DATABASE_URL = os.getenv("DATABASE_URL", f"sqlite+aiosqlite:///{BASE_DIR / 'data' / 'research.db'}")

# Normalize path separators for Windows
if DATABASE_URL.startswith("sqlite"):
    db_path = DATABASE_URL.split("///", 1)[-1] if "///" in DATABASE_URL else ""
    if db_path and not os.path.isabs(db_path):
        abs_path = str((BASE_DIR / db_path).resolve())
        # Use forward slashes for SQLAlchemy even on Windows
        DATABASE_URL = f"sqlite+aiosqlite:///{abs_path.replace(os.sep, '/')}"

SECRET_KEY = os.getenv("SECRET_KEY", "dev-secret-change-in-production")
ALGORITHM = "HS256"
ACCESS_TOKEN_EXPIRE_MINUTES = 60 * 24 * 7  # 7 days

# Ensure data directory exists
_data_dir = BASE_DIR / "data"
_data_dir.mkdir(exist_ok=True)

# Upload directory for images
UPLOAD_DIR = BASE_DIR / "data" / "uploads"
UPLOAD_DIR.mkdir(exist_ok=True)

# Email settings
SMTP_HOST = os.getenv("SMTP_HOST", "")
SMTP_PORT = int(os.getenv("SMTP_PORT", "587"))
SMTP_USER = os.getenv("SMTP_USER", "")
SMTP_PASSWORD = os.getenv("SMTP_PASSWORD", "")
SMTP_FROM = os.getenv("SMTP_FROM", "")
