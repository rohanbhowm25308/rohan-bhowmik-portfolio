"""Optional scheduling scaffold; not started automatically."""
from apscheduler.schedulers.background import BackgroundScheduler
from zoneinfo import ZoneInfo

def make_scheduler():
    return BackgroundScheduler(timezone=ZoneInfo('Asia/Kolkata'))
