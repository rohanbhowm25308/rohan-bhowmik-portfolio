"""Flask integration tests. Run: python -m pytest -q test_app.py"""
import io
import os
from datetime import date
from pathlib import Path
import tempfile

# Always use an isolated local test database; never touch real school records.
_test_dir = tempfile.TemporaryDirectory(prefix='student_education_flow_tests_')
os.environ['DATABASE_URL'] = 'sqlite:///' + str(Path(_test_dir.name)/'test.db')
os.environ['APP_ENV'] = 'development'
os.environ['DEMO_MODE'] = 'true'
os.environ['JWT_SECRET'] = 'unit_testing_local_only_random_secret_not_for_production'
os.environ['ADMIN_EMAIL'] = 'admin@demo.school'
os.environ['ADMIN_PASSWORD'] = 'ChangeMe123!'

from app import app  # noqa: E402


def login(client):
    r=client.post('/api/auth/login',json={'email':'admin@demo.school','password':'ChangeMe123!'})
    assert r.status_code==200, r.json
    return {'Authorization':'Bearer '+r.json['access_token']}


def test_health_login_and_ui():
    with app.test_client() as client:
        r=client.get('/api/health')
        assert r.status_code==200 and r.json['framework']=='Flask'
        assert r.json['name']=='Student Education Flow'
        assert client.get('/api/students').status_code==401
        assert client.post('/api/auth/login',json={'email':'admin@demo.school','password':'wrong'}).status_code==401
        headers=login(client)
        assert client.get('/api/me',headers=headers).json['institution']=='Greenfield Academy'
        for route in ('/api/overview','/api/agents','/api/students','/api/attendance','/api/reports','/api/inquiries','/api/fees','/api/ptm','/api/feedback','/api/audit-logs'):
            assert client.get(route,headers=headers).status_code==200, route
        page=client.get('/')
        assert page.status_code==200 and b'Student Education Flow' in page.data
        assert client.get('/static/css/style.css').status_code==200
        assert client.get('/static/js/app.js').status_code==200


def test_students_consent_attendance_and_simulate():
    with app.test_client() as client:
        headers=login(client)
        student={'student_id':'QA-9001','name':'Test Learner','grade':'8','section':'A',
                 'guardian_name':'Demo Guardian','guardian_phone':'+910000000000',
                 'guardian_consent':False,'preferred_language':'hinglish'}
        created=client.post('/api/students',headers=headers,json=student)
        assert created.status_code==201, created.json
        pk=created.json['id']
        assert client.post('/api/students',headers=headers,json=student).status_code==409
        d=str(date.today())
        r=client.post('/api/attendance',headers=headers,json={'student_id':'QA-9001','day':d,'status':'absent'})
        assert r.status_code==200
        # No call job without guardian consent.
        before=client.post('/api/calls/generate',headers=headers,query_string={'day':d})
        assert before.status_code==200
        assert not any(x['student_id']=='QA-9001' for x in client.get('/api/calls',headers=headers).json)
        student['guardian_consent']=True
        assert client.patch(f'/api/students/{pk}',headers=headers,json=student).status_code==200
        generated=client.post('/api/calls/generate',headers=headers,query_string={'day':d})
        assert generated.status_code==200 and generated.json['created']>=1
        assert client.post('/api/calls/generate',headers=headers,query_string={'day':d}).json['created']==0
        jobs=client.get('/api/calls',headers=headers).json
        call=next(x for x in jobs if x['student_id']=='QA-9001')
        assert client.post(f'/api/calls/{call["id"]}/start',headers=headers).status_code==409
        sim=client.post(f'/api/calls/{call["id"]}/simulate',headers=headers,json={'response_text':'Aaj bukhar hai, isliye school nahi aa paaye'})
        assert sim.status_code==200 and sim.json['category']=='illness'
        assert client.post(f'/api/calls/{call["id"]}/simulate',headers=headers,json={'response_text':'repeat'}).status_code==409
        report=client.get('/api/reports',headers=headers).json
        assert report['call_status']['completed']>=1
        assert client.get('/api/overview',headers=headers).json['responses']>=1
        # Parent explanation never changes absence to present.
        entries=client.get('/api/attendance',headers=headers,query_string={'day':d}).json
        assert next(x for x in entries if x['student_id']=='QA-9001')['status']=='absent'


def test_csv_and_module_records():
    with app.test_client() as client:
        headers=login(client)
        csv_data=f'student_id,date,status\nSTU-1002,{date.today()},absent\nUNKNOWN,{date.today()},absent\n'
        r=client.post('/api/attendance/upload',headers=headers,data={'file':(io.BytesIO(csv_data.encode()),'attendance.csv')},content_type='multipart/form-data')
        assert r.status_code==200 and r.json['imported']==1 and r.json['skipped']==1
        assert client.post('/api/inquiries',headers=headers,json={'name':'Parent Test','phone':'+919000000000','grade':'8'}).status_code==200
        student=client.get('/api/students',headers=headers).json[0]
        sid=student['id']
        assert client.post('/api/fees',headers=headers,json={'student_id':sid,'amount':900,'due_date':str(date.today())}).status_code==200
        assert client.post('/api/ptm',headers=headers,json={'student_id':sid,'teacher':'Teacher A','scheduled_for':'2027-01-03T10:00:00'}).status_code==200
        assert client.post('/api/feedback',headers=headers,json={'student_id':sid,'rating':4,'comment':'Good'}).status_code==200
        assert client.patch('/api/agents/fees',headers=headers,json={'enabled':True}).status_code==409
        assert client.post('/api/webhooks/twilio/status/1',data={'CallStatus':'completed'}).status_code==403
        assert len(client.get('/api/audit-logs',headers=headers).json)>0
