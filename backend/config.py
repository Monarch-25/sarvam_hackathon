"""Configuration loader for AaharSaathi.

Reads SARVAM_API_KEY from environment first, falling back to config.md.
Never logs or exposes the raw API key.
"""

from pathlib import Path
import os

BASE_DIR = Path(__file__).resolve().parent.parent
CONFIG_MD_PATH = BASE_DIR / "config.md"
DB_PATH = BASE_DIR / "aaharsaathi.db"

SARVAM_BASE_URL = "https://api.sarvam.ai"

SUPPORTED_LANGUAGES = {
    "en-IN": {"name": "English", "native": "English", "short": "EN"},
    "hi-IN": {"name": "Hindi", "native": "हिन्दी", "short": "हिन्दी"},
    "ta-IN": {"name": "Tamil", "native": "தமிழ்", "short": "தமிழ்"},
    "te-IN": {"name": "Telugu", "native": "తెలుగు", "short": "తెలుగు"},
    "kn-IN": {"name": "Kannada", "native": "ಕನ್ನಡ", "short": "ಕನ್ನಡ"},
    "ml-IN": {"name": "Malayalam", "native": "മലയാളം", "short": "മലയാളം"},
    "mr-IN": {"name": "Marathi", "native": "मराठी", "short": "मराठी"},
    "bn-IN": {"name": "Bengali", "native": "বাংলা", "short": "বাংলা"},
    "gu-IN": {"name": "Gujarati", "native": "ગુજરાતી", "short": "ગુજરાતી"},
    "pa-IN": {"name": "Punjabi", "native": "ਪੰਜਾਬੀ", "short": "ਪੰਜਾਬੀ"},
    "od-IN": {"name": "Odia", "native": "ଓଡ଼ିଆ", "short": "ଓଡ଼ିଆ"},
}


def get_sarvam_api_key() -> str:
    env_key = os.environ.get("SARVAM_API_KEY", "").strip()
    if env_key:
        return env_key

    if CONFIG_MD_PATH.exists():
        content = CONFIG_MD_PATH.read_text(encoding="utf-8")
        for line in content.splitlines():
            line = line.strip()
            if not line or line.startswith("#"):
                continue
            if "=" in line:
                k, v = line.split("=", 1)
                if k.strip().lower() in ("sarvam_api", "sarvam_api_key", "api_key"):
                    val = v.strip().strip('"').strip("'")
                    if val and val != "your_sarvam_api_key_here":
                        return val

    raise RuntimeError(
        "Sarvam API key not configured. Set SARVAM_API_KEY env var or add "
        "`sarvam_api = <key>` in config.md (copied from config.example.md)."
    )


def has_sarvam_api_key() -> bool:
    try:
        return bool(get_sarvam_api_key())
    except RuntimeError:
        return False


def get_lang_label(code: str) -> str:
    meta = SUPPORTED_LANGUAGES.get(code)
    return meta["name"] if meta else code
