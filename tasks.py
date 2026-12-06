"""Optional Celery worker scaffold. No auto-dialing occurs here.
Start a separate worker after configuring Redis: celery -A tasks.celery_app worker --loglevel=INFO
"""
from celery import Celery
from config import get_settings

s = get_settings()
celery_app = Celery('student_education_flow',broker=s.celery_broker_url or s.redis_url or 'memory://',backend=s.redis_url or 'cache+memory://')
celery_app.conf.update(task_serializer='json',accept_content=['json'],result_serializer='json',timezone='Asia/Kolkata',enable_utc=True)

@celery_app.task(name='student_education_flow.healthcheck')
def healthcheck():
    return {'worker':'healthy'}
