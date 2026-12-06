"""Student Education Flow: Flask web server and REST API.

Run locally: python app.py
Render/Gunicorn entrypoint: app:app
All Python sources live directly in the project's root directory.
"""
from datetime import date, datetime
from pathlib import Path
from zoneinfo import ZoneInfo
import csv
import io

from flask import Flask, Response, g, jsonify, render_template, request
from pydantic import BaseModel, Field, ValidationError
from sqlalchemy import func, select
from werkzeug.exceptions import HTTPException as WerkzeugHTTPException

from config import ROOT, get_settings
from database import Base, engine, SessionLocal
from models import (
    Institution, User, Student, Attendance, CallJob, AutomationRule, AuditLog,
    Inquiry, FeeRecord, PTMAppointment, ParentFeedback,
)
from security import APIError, authenticate, hash_password, issue_token, require_admin, verify_password
from voice import extract_reason, start_twilio_call, twiml_prompt, twiml_reply

settings = get_settings()
AGENTS = [
    ('attendance', 'Attendance Agent', 'Call parents when students are marked absent', 'active'),
    ('fees', 'Fee Reminder Agent', 'Track due balances and schedule reminders', 'setup'),
    ('admissions', 'Admission Enquiry Agent', 'Capture and manage prospective admissions', 'setup'),
    ('ptm', 'PTM Scheduling Agent', 'Coordinate parent-teacher appointments', 'setup'),
    ('feedback', 'Feedback Agent', 'Collect and review parent feedback', 'setup'),
]

class LoginIn(BaseModel):
    email: str = Field(min_length=3, max_length=255)
    password: str = Field(min_length=1, max_length=500)

class StudentIn(BaseModel):
    student_id: str = Field(min_length=2, max_length=40)
    name: str = Field(min_length=2, max_length=160)
    grade: str = Field(default='', max_length=40)
    section: str = Field(default='', max_length=20)
    guardian_name: str = Field(default='', max_length=160)
    guardian_phone: str = Field(default='', max_length=30)
    guardian_consent: bool = False
    preferred_language: str = 'hinglish'

class AttendanceIn(BaseModel):
    student_id: str = Field(min_length=2)
    day: date = Field(default_factory=date.today)
    status: str

class SimulateIn(BaseModel):
    response_text: str = Field(min_length=1, max_length=1800)

class RuleIn(BaseModel):
    enabled: bool

class InquiryIn(BaseModel):
    name: str = Field(min_length=2, max_length=140)
    phone: str = Field(min_length=4, max_length=30)
    grade: str = Field(default='', max_length=30)
    notes: str = Field(default='', max_length=3000)

class FeeIn(BaseModel):
    student_id: int
    amount: float = Field(gt=0)
    due_date: date

class PTMIn(BaseModel):
    student_id: int
    teacher: str = Field(min_length=1, max_length=120)
    scheduled_for: datetime

class FeedbackIn(BaseModel):
    student_id: int
    rating: int = Field(ge=1, le=5)
    comment: str = Field(default='', max_length=3000)


def parse_json(model_class):
    try:
        return model_class.model_validate(request.get_json(silent=True) or {})
    except ValidationError as exc:
        errors = exc.errors()
        error = errors[0] if errors else {}
        field = '.'.join(str(s) for s in error.get('loc', []))
        raise APIError(422, f'{field}: {error.get("msg", "Invalid input")}'.strip(': ')) from exc


def parse_day() -> date:
    raw = request.args.get('day', '')
    if not raw:
        return date.today()
    try:
        return date.fromisoformat(raw)
    except ValueError as exc:
        raise APIError(422, 'Date must use YYYY-MM-DD format') from exc


def audit(db, user, action, detail=''):
    db.add(AuditLog(institution_id=user.institution_id, actor_id=user.id, action=action, detail=detail[:500]))


def serialize_student(s):
    return {
        'id':s.id,'student_id':s.student_id,'name':s.name,'grade':s.grade,
        'section':s.section,'guardian_name':s.guardian_name,'guardian_phone':s.guardian_phone,
        'guardian_consent':s.guardian_consent,'preferred_language':s.preferred_language,
    }


def serialize_call(c, s):
    return {
        'id':c.id,'student_id':s.student_id,'student_name':s.name,
        'guardian_name':s.guardian_name,'guardian_phone':s.guardian_phone,
        'status':c.status,'kind':c.kind,'reason_category':c.reason_category,
        'response_text':c.response_text,'parent_confirmed':c.parent_confirmed,
        'error':c.error,'created_at':c.created_at.isoformat(),'attempts':c.attempts,
    }


def check_student(db, user, student_id: int):
    student = db.get(Student, student_id)
    if not student or student.institution_id != user.institution_id:
        raise APIError(404, 'Student not found')
    return student


def upsert_attendance(db, user, student, day, status):
    if status not in ('present', 'absent', 'late', 'excused'):
        raise APIError(422, 'Status must be present, absent, late or excused')
    record = db.scalar(select(Attendance).where(
        Attendance.institution_id == user.institution_id,
        Attendance.student_id == student.id, Attendance.day == day,
    ))
    if record:
        record.status = status
    else:
        record = Attendance(institution_id=user.institution_id,student_id=student.id,day=day,status=status)
        db.add(record)
    return record


def seed(db):
    if db.scalar(select(func.count(Institution.id))) > 0:
        return
    institution = Institution(name=settings.admin_school)
    db.add(institution)
    db.flush()
    db.add(User(
        institution_id=institution.id,email=settings.admin_email.strip().lower(),
        password_hash=hash_password(settings.admin_password),
        full_name='School Administrator',role='admin',
    ))
    for key, title, _, stage in AGENTS:
        db.add(AutomationRule(institution_id=institution.id,key=key,title=title,enabled=(stage=='active')))
    if settings.demo_mode:
        samples = [
            ('STU-1001','Aarav Sharma','8','A','Priya Sharma','+919876543210','hinglish'),
            ('STU-1002','Ananya Gupta','9','B','Rohit Gupta','+919876543211','hindi'),
            ('STU-1003','Kabir Mehta','7','A','Neha Mehta','+919876543212','english'),
            ('STU-1004','Meera Singh','10','C','Vikram Singh','+919876543213','hinglish'),
            ('STU-1005','Ishaan Verma','8','B','Pooja Verma','+919876543214','hindi'),
            ('STU-1006','Sara Khan','9','A','Ahmed Khan','+919876543215','english'),
            ('STU-1007','Riya Patel','7','B','Amit Patel','+919876543216','hinglish'),
            ('STU-1008','Dev Kapoor','10','A','Simran Kapoor','+919876543217','hindi'),
        ]
        for idx, (code, name, grade, section, guardian, phone, language) in enumerate(samples):
            student = Student(
                institution_id=institution.id,student_id=code,name=name,grade=grade,
                section=section,guardian_name=guardian,guardian_phone=phone,
                guardian_consent=False,preferred_language=language,
            )
            db.add(student)
            db.flush()
            db.add(Attendance(
                institution_id=institution.id, student_id=student.id,
                day=date.today(),status='absent' if idx in (0,2,4) else 'present',
            ))
        db.add(Inquiry(institution_id=institution.id,name='Sample Enquiry',phone='+910000000000',grade='6',notes='Demo admission enquiry'))
    db.commit()


def initialize_database():
    if settings.app_env == 'production':
        if settings.jwt_secret.startswith('REPLACE_') or len(settings.jwt_secret) < 32:
            raise RuntimeError('Set a securely randomized JWT_SECRET (32+ chars) in Render')
        if settings.database_url.startswith('sqlite'):
            raise RuntimeError('Production needs persistent PostgreSQL DATABASE_URL, not SQLite')
        if settings.admin_password == 'ChangeMe123!' or len(settings.admin_password) < 12:
            raise RuntimeError('Change default ADMIN_PASSWORD before deploying')
        if settings.demo_mode:
            raise RuntimeError('Set DEMO_MODE=false in production')
    Base.metadata.create_all(bind=engine)  # MVP initial setup; add reviewed migrations before schema changes
    with SessionLocal() as db:
        seed(db)
    if settings.sentry_dsn:
        import sentry_sdk
        sentry_sdk.init(dsn=settings.sentry_dsn, traces_sample_rate=0.1)


def create_app():
    app = Flask(__name__, template_folder=str(ROOT/'templates'), static_folder=str(ROOT/'static'))
    app.config['MAX_CONTENT_LENGTH'] = 3_000_000
    app.config['JSON_SORT_KEYS'] = False

    @app.errorhandler(APIError)
    def api_error(exc):
        return jsonify({'detail':exc.detail}), exc.status

    @app.errorhandler(WerkzeugHTTPException)
    def http_error(exc):
        if request.path.startswith('/api/'):
            return jsonify({'detail':exc.description}), exc.code
        return exc

    @app.errorhandler(500)
    def internal_error(_exc):
        if request.path.startswith('/api/'):
            return jsonify({'detail':'Server error. Check server logs.'}), 500
        return 'Internal server error', 500

    @app.before_request
    def load_identity():
        path = request.path
        if not path.startswith('/api/') or path == '/api/health' or path == '/api/auth/login' or path.startswith('/api/webhooks/twilio/'):
            return
        g.db = SessionLocal()
        g.user = authenticate(g.db, request.headers.get('Authorization', ''))

    @app.teardown_request
    def close_database(error):
        db = getattr(g,'db',None)
        if db is not None:
            if error:
                db.rollback()
            db.close()

    @app.get('/')
    def home():
        return render_template('index.html', demo_mode=settings.demo_mode)

    @app.get('/api/health')
    def health():
        return jsonify({'status':'ok','name':settings.app_name,'mode':'demo' if settings.demo_mode else 'live','framework':'Flask'})

    @app.post('/api/auth/login')
    def login():
        payload = parse_json(LoginIn)
        with SessionLocal() as db:
            user = db.scalar(select(User).where(User.email==payload.email.strip().lower()))
            if not user or not verify_password(payload.password,user.password_hash):
                raise APIError(401,'Incorrect email or password')
            return jsonify({'access_token':issue_token(user),'token_type':'bearer','user':{
                'email':user.email,'name':user.full_name,'role':user.role,'institution_id':user.institution_id,
            }})

    @app.get('/api/me')
    def me():
        school = g.db.get(Institution,g.user.institution_id)
        return jsonify({'email':g.user.email,'name':g.user.full_name,'role':g.user.role,
            'institution':school.name,'institution_id':g.user.institution_id,'demo_mode':settings.demo_mode})

    @app.get('/api/overview')
    def overview():
        db,user,day = g.db,g.user,parse_day()
        rows = db.scalars(select(Attendance).where(Attendance.institution_id==user.institution_id,Attendance.day==day)).all()
        marked=len(rows)
        present=sum(a.status=='present' for a in rows)
        absent=sum(a.status=='absent' for a in rows)
        jobs=db.scalars(select(CallJob).where(CallJob.institution_id==user.institution_id).order_by(CallJob.created_at.desc()).limit(6)).all()
        return jsonify({
            'day':str(day), 'total_students':db.scalar(select(func.count(Student.id)).where(Student.institution_id==user.institution_id)) or 0,
            'marked':marked,'present':present,'absent':absent,
            'attendance_rate':round(present/marked*100,1) if marked else 0,
            'calls_made':db.scalar(select(func.count(CallJob.id)).where(CallJob.institution_id==user.institution_id)) or 0,
            'responses':db.scalar(select(func.count(CallJob.id)).where(CallJob.institution_id==user.institution_id,CallJob.status=='completed')) or 0,
            'recent_calls':[serialize_call(c,db.get(Student,c.student_id)) for c in jobs],
        })

    @app.get('/api/students')
    def students():
        db,user = g.db,g.user
        query=select(Student).where(Student.institution_id==user.institution_id)
        search=request.args.get('search','').strip()[:80]
        if search:
            query=query.where(Student.name.ilike(f'%{search}%') | Student.student_id.ilike(f'%{search}%'))
        return jsonify([serialize_student(s) for s in db.scalars(query.order_by(Student.name)).all()])

    @app.post('/api/students')
    def create_student():
        db,user,p=g.db,require_admin(g.user),parse_json(StudentIn)
        if p.preferred_language not in ('english','hindi','hinglish'):
            raise APIError(422,'Unsupported language')
        if db.scalar(select(Student.id).where(Student.institution_id==user.institution_id,Student.student_id==p.student_id)):
            raise APIError(409,'Student ID already exists')
        student=Student(institution_id=user.institution_id,**p.model_dump())
        db.add(student)
        db.flush()
        audit(db,user,'student.created',student.student_id)
        db.commit()
        return jsonify(serialize_student(student)),201

    @app.patch('/api/students/<int:student_id>')
    def update_student(student_id):
        db,user,p=g.db,require_admin(g.user),parse_json(StudentIn)
        if p.preferred_language not in ('english','hindi','hinglish'):
            raise APIError(422,'Unsupported language')
        student=check_student(db,user,student_id)
        duplicate=db.scalar(select(Student.id).where(Student.institution_id==user.institution_id,Student.student_id==p.student_id,Student.id!=student_id))
        if duplicate:
            raise APIError(409,'Student ID already exists')
        for key,value in p.model_dump().items():
            setattr(student,key,value)
        audit(db,user,'student.updated',student.student_id)
        db.commit()
        return jsonify(serialize_student(student))

    @app.get('/api/attendance')
    def attendance():
        db,user,day=g.db,g.user,parse_day()
        rows=db.scalars(select(Attendance).where(Attendance.institution_id==user.institution_id,Attendance.day==day)).all()
        return jsonify([{
            'id':a.id,'student_id':db.get(Student,a.student_id).student_id,
            'student_name':db.get(Student,a.student_id).name,
            'grade':db.get(Student,a.student_id).grade,'status':a.status,'day':str(a.day),
        } for a in rows])

    @app.post('/api/attendance')
    def mark_attendance():
        db,user,p=g.db,require_admin(g.user),parse_json(AttendanceIn)
        s=db.scalar(select(Student).where(Student.institution_id==user.institution_id,Student.student_id==p.student_id))
        if not s:
            raise APIError(404,'Student ID not found')
        record=upsert_attendance(db,user,s,p.day,p.status)
        audit(db,user,'attendance.updated',f'{s.student_id} {p.day} {p.status}')
        db.commit()
        return jsonify({'message':'Attendance saved','student_id':s.student_id,'status':record.status})

    @app.post('/api/attendance/upload')
    def attendance_upload():
        db,user=g.db,require_admin(g.user)
        file=request.files.get('file')
        if not file or not (file.filename or '').lower().endswith('.csv'):
            raise APIError(400,'Upload a CSV file')
        content=file.stream.read(2_000_001)
        if len(content)>2_000_000:
            raise APIError(413,'Maximum CSV size is 2 MB')
        try:
            rows=list(csv.DictReader(io.StringIO(content.decode('utf-8-sig'))))
        except (UnicodeDecodeError,csv.Error) as exc:
            raise APIError(422,'Invalid UTF-8 CSV') from exc
        if not rows or not {'student_id','date','status'}.issubset(rows[0].keys()):
            raise APIError(422,'CSV must contain student_id,date,status')
        imported=0
        errors=[]
        for i,row in enumerate(rows,2):
            try:
                student=db.scalar(select(Student).where(Student.institution_id==user.institution_id,Student.student_id==row['student_id'].strip()))
                if not student:
                    raise ValueError('Unknown student')
                day=date.fromisoformat(row['date'].strip())
                status=row['status'].strip().lower()
                if status not in ('present','absent','late','excused'):
                    raise ValueError('Invalid status')
                upsert_attendance(db,user,student,day,status)
                imported+=1
            except (ValueError,KeyError,AttributeError) as exc:
                errors.append({'row':i,'error':str(exc)})
        audit(db,user,'attendance.import',f'{imported} rows')
        db.commit()
        return jsonify({'imported':imported,'skipped':len(errors),'errors':errors[:20]})

    @app.get('/api/calls')
    def calls():
        db,user=g.db,g.user
        jobs=db.scalars(select(CallJob).where(CallJob.institution_id==user.institution_id).order_by(CallJob.created_at.desc()).limit(200)).all()
        return jsonify([serialize_call(c,db.get(Student,c.student_id)) for c in jobs])

    @app.post('/api/calls/generate')
    def generate_calls():
        db,user,day=g.db,require_admin(g.user),parse_day()
        absent=db.scalars(select(Attendance).where(Attendance.institution_id==user.institution_id,Attendance.day==day,Attendance.status=='absent')).all()
        created=0
        skipped=0
        for record in absent:
            existing=db.scalar(select(CallJob.id).where(CallJob.institution_id==user.institution_id,CallJob.attendance_id==record.id,CallJob.kind=='absence'))
            if existing:
                skipped+=1
                continue
            student=db.get(Student,record.student_id)
            if not student.guardian_phone or not student.guardian_consent:
                skipped+=1
                continue
            db.add(CallJob(institution_id=user.institution_id,student_id=student.id,attendance_id=record.id,kind='absence'))
            created+=1
        audit(db,user,'calls.generate',f'{created} jobs on {day}')
        db.commit()
        return jsonify({'created':created,'skipped':skipped,'note':'Only students with guardian contact and explicit call consent are queued.'})

    def get_call_job(call_id):
        call=g.db.get(CallJob,call_id)
        if not call or call.institution_id!=g.user.institution_id:
            raise APIError(404,'Call job not found')
        return call

    @app.post('/api/calls/<int:call_id>/start')
    def start_call(call_id):
        db,user=g.db,require_admin(g.user)
        call=get_call_job(call_id)
        if call.status not in ('queued','failed'):
            raise APIError(409,'This job cannot be started again')
        student=check_student(db,user,call.student_id)
        if not student.guardian_consent or not student.guardian_phone:
            raise APIError(403,'Guardian phone number and permission required')
        attendance_record=db.get(Attendance,call.attendance_id) if call.attendance_id is not None else None
        if call.kind=='absence' and (not attendance_record or attendance_record.status!='absent'):
            raise APIError(409,'Attendance is no longer absent; call cancelled')
        if settings.demo_mode:
            raise APIError(409,'Demo mode: use Simulate Response instead. Live calls are disabled.')
        hour=datetime.now(ZoneInfo('Asia/Kolkata')).hour
        if not (settings.call_start_hour <= hour < settings.call_end_hour):
            raise APIError(403,'Calling is restricted to configured local calling hours')
        if settings.telephony_provider!='twilio':
            raise APIError(501,'Exotel calling is not implemented. Configure Twilio to place calls.')
        sid=start_twilio_call(student.guardian_phone,call.id)
        call.provider_sid=sid
        call.status='dialing'
        call.attempts+=1
        audit(db,user,'calls.start',str(call.id))
        db.commit()
        return jsonify({'message':'Call initiated','sid':sid,'status':call.status})

    @app.post('/api/calls/<int:call_id>/simulate')
    def simulate(call_id):
        db,user,p=g.db,require_admin(g.user),parse_json(SimulateIn)
        if not settings.demo_mode:
            raise APIError(403,'Simulation is available only in demo mode')
        call=get_call_job(call_id)
        if call.status=='completed':
            raise APIError(409,'Already completed')
        result=extract_reason(p.response_text)
        call.status='completed'
        call.attempts+=1
        call.response_text=result['summary']
        call.reason_category=result['category']
        call.parent_confirmed=result['parent_confirmed']
        audit(db,user,'calls.simulated',str(call.id))
        db.commit()
        return jsonify({'status':'completed',**result})

    @app.get('/api/agents')
    def agents():
        rules={r.key:r for r in g.db.scalars(select(AutomationRule).where(AutomationRule.institution_id==g.user.institution_id)).all()}
        return jsonify([{
            'key':key,'title':title,'description':description,'stage':stage,
            'enabled':rules[key].enabled if key in rules else False,'integration_ready':key=='attendance',
        } for key,title,description,stage in AGENTS])

    @app.patch('/api/agents/<string:key>')
    def update_agent(key):
        db,user,p=g.db,require_admin(g.user),parse_json(RuleIn)
        rule=db.scalar(select(AutomationRule).where(AutomationRule.institution_id==user.institution_id,AutomationRule.key==key))
        if not rule:
            raise APIError(404,'Unknown agent')
        if key!='attendance' and p.enabled:
            raise APIError(409,'This agent supports data tracking only; automated outreach is not yet enabled')
        rule.enabled=p.enabled
        audit(db,user,'agent.toggle',f'{key}: {p.enabled}')
        db.commit()
        return jsonify({'enabled':rule.enabled})

    @app.get('/api/reports')
    def reports():
        db,user=g.db,g.user
        rows=db.scalars(select(Attendance).where(Attendance.institution_id==user.institution_id)).all()
        grouped={}
        for row in rows:
            label=str(row.day)
            entry=grouped.setdefault(label,{'day':label,'present':0,'absent':0,'late':0,'excused':0})
            entry[row.status]+=1
        calls=db.scalars(select(CallJob).where(CallJob.institution_id==user.institution_id)).all()
        reasons={}
        for call in calls:
            if call.reason_category:
                reasons[call.reason_category]=reasons.get(call.reason_category,0)+1
        return jsonify({'attendance':sorted(grouped.values(),key=lambda x:x['day'])[-14:], 'reasons':reasons,
            'call_status':{status:sum(c.status==status for c in calls) for status in ('queued','dialing','completed','failed','no-answer')}})

    @app.get('/api/inquiries')
    def inquiries():
        db,user=g.db,g.user
        rows=db.scalars(select(Inquiry).where(Inquiry.institution_id==user.institution_id)).all()
        return jsonify([{'id':x.id,'name':x.name,'phone':x.phone,'grade':x.grade,'notes':x.notes,'status':x.status} for x in rows])

    @app.post('/api/inquiries')
    def inquiry_create():
        db,user,p=g.db,require_admin(g.user),parse_json(InquiryIn)
        db.add(Inquiry(institution_id=user.institution_id,**p.model_dump()))
        audit(db,user,'inquiry.created',p.name)
        db.commit()
        return jsonify({'message':'Saved'})

    @app.get('/api/fees')
    def fees():
        db,user=g.db,g.user
        rows=db.scalars(select(FeeRecord).where(FeeRecord.institution_id==user.institution_id)).all()
        return jsonify([{'id':x.id,'student_name':db.get(Student,x.student_id).name,'amount':float(x.amount),
            'due_date':str(x.due_date),'status':x.status} for x in rows])

    @app.post('/api/fees')
    def fee_create():
        db,user,p=g.db,require_admin(g.user),parse_json(FeeIn)
        check_student(db,user,p.student_id)
        db.add(FeeRecord(institution_id=user.institution_id,**p.model_dump()))
        audit(db,user,'fee.created',str(p.student_id))
        db.commit()
        return jsonify({'message':'Fee recorded; automated reminders not yet enabled'})

    @app.get('/api/ptm')
    def ptm():
        db,user=g.db,g.user
        rows=db.scalars(select(PTMAppointment).where(PTMAppointment.institution_id==user.institution_id)).all()
        return jsonify([{'id':x.id,'student_name':db.get(Student,x.student_id).name,'teacher':x.teacher,
            'scheduled_for':x.scheduled_for.isoformat(),'status':x.status} for x in rows])

    @app.post('/api/ptm')
    def ptm_create():
        db,user,p=g.db,require_admin(g.user),parse_json(PTMIn)
        check_student(db,user,p.student_id)
        db.add(PTMAppointment(institution_id=user.institution_id,**p.model_dump()))
        audit(db,user,'ptm.created',str(p.student_id))
        db.commit()
        return jsonify({'message':'Appointment recorded'})

    @app.get('/api/feedback')
    def feedback():
        db,user=g.db,g.user
        rows=db.scalars(select(ParentFeedback).where(ParentFeedback.institution_id==user.institution_id)).all()
        return jsonify([{'id':x.id,'student_name':db.get(Student,x.student_id).name,
            'rating':x.rating,'comment':x.comment} for x in rows])

    @app.post('/api/feedback')
    def feedback_create():
        db,user,p=g.db,require_admin(g.user),parse_json(FeedbackIn)
        check_student(db,user,p.student_id)
        db.add(ParentFeedback(institution_id=user.institution_id,**p.model_dump()))
        audit(db,user,'feedback.created',str(p.student_id))
        db.commit()
        return jsonify({'message':'Feedback recorded'})

    @app.get('/api/audit-logs')
    def audit_logs():
        db,user=g.db,require_admin(g.user)
        rows=db.scalars(select(AuditLog).where(AuditLog.institution_id==user.institution_id).order_by(AuditLog.created_at.desc()).limit(100)).all()
        return jsonify([{'action':x.action,'detail':x.detail,'at':x.created_at.isoformat()} for x in rows])

    def verified_twilio():
        if not settings.twilio_auth_token or not settings.verify_twilio_signature:
            raise APIError(403,'Webhook verification unavailable')
        from twilio.request_validator import RequestValidator
        fields=request.form.to_dict(flat=True)
        path=request.full_path.rstrip('?')
        url=f'{settings.base_url.rstrip("/")}{path}'
        signature=request.headers.get('X-Twilio-Signature','')
        if not RequestValidator(settings.twilio_auth_token).validate(url,fields,signature):
            raise APIError(403,'Invalid webhook signature')
        return fields

    @app.post('/api/webhooks/twilio/voice/<int:call_id>')
    def twilio_voice(call_id):
        verified_twilio()
        with SessionLocal() as db:
            call=db.get(CallJob,call_id)
            if not call:
                raise APIError(404,'Unknown call')
            student=db.get(Student,call.student_id)
            xml=twiml_prompt(student.name,student.preferred_language).replace(
                '__ACTION__',f'{settings.base_url.rstrip("/")}/api/webhooks/twilio/answer/{call.id}')
            call.status='in-progress'
            db.commit()
            return Response(xml,mimetype='application/xml')

    @app.post('/api/webhooks/twilio/answer/<int:call_id>')
    def twilio_answer(call_id):
        fields=verified_twilio()
        with SessionLocal() as db:
            call=db.get(CallJob,call_id)
            if not call:
                raise APIError(404,'Unknown call')
            transcript=str(fields.get('SpeechResult',''))[:1800]
            result=extract_reason(transcript)
            call.status='completed' if transcript else 'no-answer'
            call.response_text=result['summary']
            call.reason_category=result['category']
            call.parent_confirmed=result['parent_confirmed']
            db.commit()
            return Response(twiml_reply(),mimetype='application/xml')

    @app.post('/api/webhooks/twilio/status/<int:call_id>')
    def twilio_status(call_id):
        fields=verified_twilio()
        with SessionLocal() as db:
            call=db.get(CallJob,call_id)
            if not call:
                raise APIError(404,'Unknown call')
            status=str(fields.get('CallStatus',''))
            if status in ('failed','busy','no-answer','canceled') and call.status!='completed':
                call.status='no-answer' if status in ('busy','no-answer') else 'failed'
            elif status=='completed' and call.status not in ('completed','no-answer'):
                call.status='no-answer'
            db.commit()
            return jsonify({'ok':True})

    initialize_database()
    return app


app = create_app()

if __name__ == '__main__':
    app.run(host='127.0.0.1',port=5000,debug=settings.app_env=='development')
