from datetime import datetime, timezone, date
from sqlalchemy import Boolean, Date, DateTime, ForeignKey, Integer, JSON, Numeric, String, Text, UniqueConstraint
from sqlalchemy.orm import Mapped, mapped_column, relationship
from database import Base

def utcnow(): return datetime.now(timezone.utc)

class Institution(Base):
    __tablename__ = 'institutions'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    name: Mapped[str] = mapped_column(String(180))
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

class User(Base):
    __tablename__ = 'users'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey('institutions.id'), index=True)
    email: Mapped[str] = mapped_column(String(255), unique=True, index=True)
    password_hash: Mapped[str] = mapped_column(String(255))
    full_name: Mapped[str] = mapped_column(String(120), default='School Admin')
    role: Mapped[str] = mapped_column(String(30), default='admin')

class Student(Base):
    __tablename__ = 'students'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey('institutions.id'), index=True)
    student_id: Mapped[str] = mapped_column(String(40))
    name: Mapped[str] = mapped_column(String(160))
    grade: Mapped[str] = mapped_column(String(40), default='')
    section: Mapped[str] = mapped_column(String(20), default='')
    guardian_name: Mapped[str] = mapped_column(String(160), default='')
    guardian_phone: Mapped[str] = mapped_column(String(30), default='')
    guardian_consent: Mapped[bool] = mapped_column(Boolean, default=False)
    preferred_language: Mapped[str] = mapped_column(String(15), default='hinglish')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    __table_args__ = (UniqueConstraint('institution_id', 'student_id', name='uq_student_institution'),)

class Attendance(Base):
    __tablename__ = 'attendance_records'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey('institutions.id'), index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey('students.id'), index=True)
    day: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(15))
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    __table_args__ = (UniqueConstraint('institution_id', 'student_id', 'day', name='uq_attendance_day'),)

class CallJob(Base):
    __tablename__ = 'call_jobs'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey('institutions.id'), index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey('students.id'), index=True)
    attendance_id: Mapped[int | None] = mapped_column(ForeignKey('attendance_records.id'), nullable=True)
    kind: Mapped[str] = mapped_column(String(40), default='absence')
    status: Mapped[str] = mapped_column(String(24), default='queued')
    provider_sid: Mapped[str | None] = mapped_column(String(100), nullable=True)
    response_text: Mapped[str] = mapped_column(Text, default='')
    reason_category: Mapped[str] = mapped_column(String(30), default='')
    parent_confirmed: Mapped[bool] = mapped_column(Boolean, default=False)
    error: Mapped[str] = mapped_column(Text, default='')
    attempts: Mapped[int] = mapped_column(Integer, default=0)
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
    updated_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow, onupdate=utcnow)

class AutomationRule(Base):
    __tablename__ = 'automation_rules'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey('institutions.id'), index=True)
    key: Mapped[str] = mapped_column(String(50))
    title: Mapped[str] = mapped_column(String(120))
    enabled: Mapped[bool] = mapped_column(Boolean, default=False)
    __table_args__ = (UniqueConstraint('institution_id', 'key'),)

class AuditLog(Base):
    __tablename__ = 'audit_logs'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey('institutions.id'), index=True)
    actor_id: Mapped[int | None] = mapped_column(ForeignKey('users.id'), nullable=True)
    action: Mapped[str] = mapped_column(String(80))
    detail: Mapped[str] = mapped_column(Text, default='')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

class Inquiry(Base):
    __tablename__ = 'inquiries'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey('institutions.id'), index=True)
    name: Mapped[str] = mapped_column(String(140))
    phone: Mapped[str] = mapped_column(String(30))
    grade: Mapped[str] = mapped_column(String(30), default='')
    notes: Mapped[str] = mapped_column(Text, default='')
    status: Mapped[str] = mapped_column(String(30), default='new')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)

class FeeRecord(Base):
    __tablename__ = 'fee_records'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey('institutions.id'), index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey('students.id'))
    amount: Mapped[float] = mapped_column(Numeric(12,2))
    due_date: Mapped[date] = mapped_column(Date)
    status: Mapped[str] = mapped_column(String(24), default='pending')

class PTMAppointment(Base):
    __tablename__ = 'ptm_appointments'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey('institutions.id'), index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey('students.id'))
    teacher: Mapped[str] = mapped_column(String(120))
    scheduled_for: Mapped[datetime] = mapped_column(DateTime(timezone=True))
    status: Mapped[str] = mapped_column(String(24), default='scheduled')

class ParentFeedback(Base):
    __tablename__ = 'parent_feedback'
    id: Mapped[int] = mapped_column(Integer, primary_key=True)
    institution_id: Mapped[int] = mapped_column(ForeignKey('institutions.id'), index=True)
    student_id: Mapped[int] = mapped_column(ForeignKey('students.id'))
    rating: Mapped[int] = mapped_column(Integer)
    comment: Mapped[str] = mapped_column(Text, default='')
    created_at: Mapped[datetime] = mapped_column(DateTime(timezone=True), default=utcnow)
