"""Response classification and optional Twilio telephony.

The live call uses Twilio's Gather STT, not Sarvam streaming STT/TTS.
Sarvam and LangGraph are NOT connected in this version.
"""
import json
import xml.etree.ElementTree as ET
import httpx
from config import get_settings
from security import APIError

CATEGORIES = {
    'illness': ('fever','sick','ill','cold','doctor','hospital','bukhar','बुखार','बीमार','tabiyat','तबीयत','unwell'),
    'travel': ('travel','trip','out of station','gaon','गाँव','village','journey'),
    'family': ('family','function','wedding','shaadi','शादी','relative','emergency'),
    'transport': ('bus','transport','vehicle','traffic','gaadi','गाड़ी'),
    'weather': ('rain','weather','barish','बारिश','flood'),
}

def classify_reason(text: str) -> str:
    low = text.lower()
    for category, keywords in CATEGORIES.items():
        if any(word in low for word in keywords):
            return category
    return 'other' if text.strip() else 'unconfirmed'

def extract_reason(text: str) -> dict:
    """LLM classification when configured, honest deterministic fallback otherwise."""
    s = get_settings()
    fallback = {'category': classify_reason(text), 'summary': text[:400], 'parent_confirmed': bool(text.strip())}
    if not text.strip():
        return fallback
    prompt = ('Return ONLY JSON with keys category (illness, travel, family, transport, weather, other), '
              'summary (one brief sentence), parent_confirmed (boolean). Extract only stated facts; '
              'do not invent details. Parent speech:\n' + text[:1800])
    try:
        with httpx.Client(timeout=12.0) as client:
            if s.llm_provider == 'gemini' and s.gemini_api_key:
                response = client.post(
                    f'https://generativelanguage.googleapis.com/v1beta/models/{s.gemini_model}:generateContent',
                    params={'key': s.gemini_api_key},
                    json={'contents': [{'parts': [{'text': prompt}]}], 'generationConfig': {'responseMimeType': 'application/json'}},
                )
                response.raise_for_status()
                raw = response.json()['candidates'][0]['content']['parts'][0]['text']
            elif s.llm_provider == 'openai' and s.openai_api_key:
                response = client.post(
                    'https://api.openai.com/v1/chat/completions',
                    headers={'Authorization': f'Bearer {s.openai_api_key}'},
                    json={'model': s.openai_model, 'messages': [{'role':'user','content':prompt}], 'response_format':{'type':'json_object'}},
                )
                response.raise_for_status()
                raw = response.json()['choices'][0]['message']['content']
            else:
                return fallback
        result = json.loads(raw)
        if result.get('category') not in ('illness','travel','family','transport','weather','other'):
            return fallback
        return {'category':result['category'], 'summary':str(result.get('summary') or text)[:400], 'parent_confirmed':bool(result.get('parent_confirmed', True))}
    except (httpx.HTTPError, KeyError, IndexError, ValueError, TypeError):
        return fallback

def start_twilio_call(phone: str, job_id: int) -> str:
    s = get_settings()
    if not all([s.twilio_account_sid, s.twilio_auth_token, s.twilio_phone_number]):
        raise APIError(503, 'Twilio is not configured; set SID, token and phone in .env')
    if not s.base_url.startswith('https://'):
        raise APIError(503, 'Twilio callbacks require a public HTTPS BASE_URL')
    url = f'https://api.twilio.com/2010-04-01/Accounts/{s.twilio_account_sid}/Calls.json'
    try:
        with httpx.Client(timeout=20.0) as client:
            response = client.post(url, auth=(s.twilio_account_sid, s.twilio_auth_token), data={
                'To':phone, 'From':s.twilio_phone_number,
                'Url':f'{s.base_url.rstrip("/")}/api/webhooks/twilio/voice/{job_id}',
                'StatusCallback':f'{s.base_url.rstrip("/")}/api/webhooks/twilio/status/{job_id}',
                'StatusCallbackEvent':'initiated ringing answered completed','Method':'POST',
            })
        if response.is_error:
            raise APIError(502, f'Twilio rejected call (HTTP {response.status_code}). Check telephony configuration.')
        return response.json()['sid']
    except (httpx.HTTPError, ValueError, KeyError) as exc:
        raise APIError(502, 'Unable to initiate Twilio call; check provider configuration and connectivity') from exc

def twiml_prompt(student_name: str, language: str) -> str:
    root = ET.Element('Response')
    gather = ET.SubElement(root,'Gather',{'input':'speech','action':'__ACTION__','method':'POST',
                        'timeout':'5','speechTimeout':'auto','language':'hi-IN' if language in ('hindi','hinglish') else 'en-IN'})
    spoken = (f'Namaste. Main school ka automated assistant bol raha hoon. Aaj {student_name} absent mark hue hain. Kripya absence ka reason batayein.'
              if language != 'english' else
              f'Hello. This is an automated assistant from your school. {student_name} was marked absent today. Please tell us why.')
    ET.SubElement(gather,'Say',{'language':'hi-IN' if language != 'english' else 'en-IN'}).text = spoken
    ET.SubElement(root,'Say').text = 'We could not hear your response. The school may contact you later.'
    return ET.tostring(root, encoding='unicode')

def twiml_reply() -> str:
    return '<Response><Say>Thank you. Your response has been recorded for the school office. Goodbye.</Say><Hangup/></Response>'
