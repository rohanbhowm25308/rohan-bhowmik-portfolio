"""SQLAlchemy ORM and connections: SQLite locally, PostgreSQL/Supabase in production."""
from sqlalchemy import create_engine, event
from sqlalchemy.orm import DeclarativeBase, sessionmaker
from config import get_settings

url = get_settings().database_url
# Supabase/Render may supply a standard PostgreSQL URL. SQLAlchemy defaults
# to psycopg2 for that scheme, while this project installs psycopg v3.
if url.startswith('postgres://'):
    url = 'postgresql+psycopg://' + url[len('postgres://'):]
elif url.startswith('postgresql://'):
    url = 'postgresql+psycopg://' + url[len('postgresql://'):]

engine = create_engine(
    url, connect_args={'check_same_thread': False} if url.startswith('sqlite') else {},
    pool_pre_ping=True,
)
if url.startswith('sqlite'):
    @event.listens_for(engine, 'connect')
    def enable_foreign_keys(connection, _record):
        cur = connection.cursor()
        cur.execute('PRAGMA foreign_keys=ON')
        cur.close()

SessionLocal = sessionmaker(bind=engine, autoflush=False, autocommit=False)

class Base(DeclarativeBase):
    pass
