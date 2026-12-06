"""Configuration is loaded from the project-root .env file (never ship real secrets)."""
from functools import lru_cache
from pathlib import Path
from pydantic_settings import BaseSettings, SettingsConfigDict

ROOT = Path(__file__).resolve().parent

class Settings(BaseSettings):
    model_config = SettingsConfigDict(env_file=str(ROOT / '.env'), env_file_encoding='utf-8', extra='ignore')
    app_name: str = 'Student Education Flow'
    app_env: str = 'development'
    demo_mode: bool = True
    database_url: str = 'sqlite:///./education.db'
    jwt_secret: str = 'REPLACE_WITH_LONG_RANDOM_SECRET_BEFORE_PRODUCTION'
    jwt_algorithm: str = 'HS256'
    token_expire_minutes: int = 720
    admin_email: str = 'admin@demo.school'
    admin_password: str = 'ChangeMe123!'
    admin_school: str = 'Greenfield Academy'
    supabase_url: str = ''
    supabase_anon_key: str = ''
    supabase_service_role_key: str = ''
    supabase_storage_bucket: str = 'school-files'
    llm_provider: str = 'gemini'
    gemini_api_key: str = ''
    gemini_model: str = 'gemini-2.0-flash'
    openai_api_key: str = ''
    openai_model: str = 'gpt-4o-mini'
    sarvam_api_key: str = ''
    sarvam_stt_model: str = 'saarika:v2.5'
    sarvam_tts_model: str = 'bulbul:v2'
    telephony_provider: str = 'twilio'
    twilio_account_sid: str = ''
    twilio_auth_token: str = ''
    twilio_phone_number: str = ''
    exotel_api_key: str = ''
    exotel_api_token: str = ''
    exotel_sid: str = ''
    base_url: str = 'http://127.0.0.1:5000'
    verify_twilio_signature: bool = True
    redis_url: str = ''
    celery_broker_url: str = ''
    sentry_dsn: str = ''
    langfuse_public_key: str = ''
    langfuse_secret_key: str = ''
    langfuse_host: str = 'https://cloud.langfuse.com'
    call_start_hour: int = 9
    call_end_hour: int = 18

@lru_cache(maxsize=1)
def get_settings() -> Settings:
    return Settings()
