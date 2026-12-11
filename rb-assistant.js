/* Public portfolio guide. The Groq credential is never present in this file. */
(() => {
  'use strict';
  if (document.getElementById('rb-assistant')) return;
  const storeKey = 'rb-portfolio-chat-v1';
  const greeting = "Hello! I'm RB, Rohan's AI portfolio assistant. Ask me about his skills, projects, internships, career roadmap or how to get in touch.";
  const root = document.createElement('div');
  root.id = 'rb-assistant'; root.className = 'rb-assistant';
  root.innerHTML = `
    <section class="rb-chat-panel" id="rb-chat-panel" aria-label="RB portfolio assistant" hidden>
      <header class="rb-chat-header"><div class="rb-chat-avatar" aria-hidden="true">RB</div><div class="rb-chat-heading"><strong>RB AI Assistant</strong><span id="rb-chat-status" class="rb-chat-status" data-mode="local">Portfolio guide</span></div>
        <button type="button" class="rb-chat-icon" id="rb-chat-reset" aria-label="Clear conversation" title="Clear conversation"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="M3 12a9 9 0 1 0 2.6-6.4L3 8m0-5v5h5"/></svg></button>
        <button type="button" class="rb-chat-icon" id="rb-chat-close" aria-label="Close chat" title="Close chat"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m6 6 12 12M18 6 6 18"/></svg></button></header>
      <div id="rb-chat-log" class="rb-chat-log" role="log" aria-live="polite" aria-relevant="additions text"></div>
      <div class="rb-chat-chips" aria-label="Suggested questions"><button type="button">About Rohan</button><button type="button">Technical skills</button><button type="button">AI projects</button><button type="button">Work experience</button><button type="button">Why hire him?</button><button type="button">Contact Rohan</button></div>
      <form id="rb-chat-form" class="rb-chat-compose"><textarea id="rb-chat-input" rows="1" maxlength="800" aria-label="Your question" aria-describedby="rb-chat-voice-status" placeholder="Ask me about Rohan..."></textarea><button type="button" id="rb-chat-mic" class="rb-chat-mic" aria-label="Dictate your message" aria-pressed="false" aria-controls="rb-chat-input" aria-describedby="rb-chat-voice-status" title="Type with your voice"><svg class="rb-mic-symbol" viewBox="0 0 24 24" aria-hidden="true"><rect x="9" y="2" width="6" height="12" rx="3"/><path d="M5 10v2a7 7 0 0 0 14 0v-2M12 19v3m-4 0h8"/></svg><svg class="rb-mic-stop" viewBox="0 0 24 24" aria-hidden="true"><rect x="6" y="6" width="12" height="12" rx="3"/></svg></button><button type="submit" id="rb-chat-send" class="rb-chat-send" aria-label="Send message"><svg viewBox="0 0 24 24" aria-hidden="true"><path d="m22 2-7 20-4-9-9-4 20-7ZM11 13 22 2"/></svg></button></form>
      <p id="rb-chat-voice-status" class="rb-chat-voice-status" role="status" aria-live="polite">Speak to type, then press Enter or Send.</p>
      <p class="rb-chat-note">Public portfolio information only. AI requests may be processed by Groq. Please avoid sensitive information.</p>
    </section>
    <button type="button" class="rb-launcher" id="rb-chat-launcher" aria-controls="rb-chat-panel" aria-expanded="false" aria-label="Open RB AI assistant" title="Ask RB AI"><span class="rb-launcher-logo" aria-hidden="true"><svg class="rb-launcher-mark" viewBox="0 0 48 32" focusable="false"><g fill="currentColor" fill-rule="evenodd"><path d="M4 5 H15 C21 5 24 8 24 13 C24 17 22 20 18 21 L24 27 H17 L11 20 H10 V27 H4 Z M10 10 V15 H15 C17 15 18 14 18 12.5 C18 11 17 10 15 10 Z"/><path d="M27 5 H37 C42 5 44 8 44 12 C44 15 43 17 40 18 C43 19 44 21 44 23 C44 26 41 27 37 27 H27 Z M33 10 V15 H36 C38 15 39 14 39 12.5 C39 11 38 10 36 10 Z M33 19 V22 H37 C38.5 22 39 21.5 39 20.5 C39 19.5 38.5 19 37 19 Z"/></g></svg><svg class="rb-launcher-close" viewBox="0 0 24 24" focusable="false"><path d="M6 6 L18 18 M18 6 L6 18" fill="none" stroke="currentColor" stroke-width="2.2" stroke-linecap="round"/></svg></span></button>`;
  document.body.append(root);
  const $ = s => root.querySelector(s);
  const panel = $('#rb-chat-panel'), launcher = $('#rb-chat-launcher'), log = $('#rb-chat-log'), input = $('#rb-chat-input'), sendButton = $('#rb-chat-send'), form = $('#rb-chat-form'), status = $('#rb-chat-status');
  let history = [], busy = false, knowledgePromise, requestController, epoch = 0;
  const micButton = $('#rb-chat-mic'), voiceStatus = $('#rb-chat-voice-status');
  const Recognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  const voiceAvailable = typeof Recognition === 'function' && window.isSecureContext !== false;
  let dictation = null;
  if (!voiceAvailable) {
    micButton.disabled = true;
    micButton.title = window.isSecureContext === false ? 'Voice typing needs HTTPS or localhost.' : 'Voice typing is unavailable in this browser.';
    voiceStatus.textContent = window.isSecureContext === false ? 'Open the HTTPS website to use voice typing. You can still type here.' : 'Voice typing is unavailable in this browser. You can still type here.';
  }

  function voiceState(state, message) {
    micButton.dataset.state = state;
    micButton.setAttribute('aria-pressed', String(state === 'starting' || state === 'listening'));
    const active = state === 'starting' || state === 'listening';
    micButton.setAttribute('aria-label', active ? 'Stop voice typing' : 'Dictate your message');
    if (voiceAvailable) micButton.title = active ? 'Stop voice typing' : 'Type with your voice';
    micButton.disabled = !voiceAvailable || busy || state === 'stopping';
    voiceStatus.dataset.state = state;
    if (message) voiceStatus.textContent = message;
  }

  // Invalidating the session before abort() makes late events harmless. Text is
  // kept in the composer; recognition never calls submit() or navigates a page.
  function cancelDictation(message) {
    const session = dictation;
    if (!session) return;
    dictation = null;
    clearTimeout(session.startTimer); clearTimeout(session.stopTimer);
    try { session.recognition.abort(); } catch (_) {}
    voiceState('idle', message || 'Voice typing stopped. Review your message, then press Enter or Send.');
  }

  function stopDictation() {
    const session = dictation;
    if (!session || session.stopping) return;
    // A permission prompt may still be open. Cancel the session immediately
    // rather than letting a delayed permission grant start the microphone.
    if (!session.started) {
      cancelDictation('Voice typing cancelled. Tap the microphone when you are ready.');
      return;
    }
    session.stopping = true;
    clearTimeout(session.startTimer);
    voiceState('stopping', 'Finishing your words…');
    // stop() may deliver one final result. Enter, typing or closing the chat
    // still cancels immediately, preventing that result from replacing edits.
    session.stopTimer = setTimeout(() => {
      if (dictation === session) cancelDictation();
    }, 1800);
    try { session.recognition.stop(); } catch (_) { cancelDictation(); }
  }

  function startDictation() {
    if (!voiceAvailable || busy || panel.hidden) return;
    if (dictation) { stopDictation(); return; }
    if (input.value.length >= input.maxLength) {
      voiceState('idle', 'Your message is at the 800-character limit. Edit it before adding more.');
      return;
    }
    document.dispatchEvent(new CustomEvent('rb:dictation-start'));
    let recognition;
    try { recognition = new Recognition(); }
    catch (_) { voiceState('error', 'Voice typing could not start. Please type your message or try again.'); return; }
    const session = { recognition, draft: input.value, started: false, stopping: false, heard: false };
    dictation = session;
    recognition.lang = document.documentElement.lang === 'en' ? 'en-IN' : (document.documentElement.lang || navigator.language || 'en-IN');
    recognition.continuous = false;
    recognition.interimResults = true;
    recognition.maxAlternatives = 1;
    voiceState('starting', 'Allow microphone access to start voice typing…');
    session.startTimer = setTimeout(() => {
      if (dictation === session) cancelDictation('The microphone did not start. Check its permission, then try again.');
    }, 15000);
    recognition.onstart = () => {
      if (dictation !== session) { try { recognition.abort(); } catch (_) {} return; }
      session.started = true;
      clearTimeout(session.startTimer);
      if (!session.stopping) {
        voiceState('listening', 'Listening… Speak your question. Tap the stop button when done.');
        // Keep Enter available on a keyboard without opening a mobile keyboard.
        if (matchMedia('(pointer:fine)').matches) input.focus({preventScroll:true});
      }
    };
    recognition.onresult = event => {
      if (dictation !== session || panel.hidden || busy) return;
      // The result list contains the whole utterance, including revised interim
      // words. Rebuild it instead of repeatedly appending duplicate transcripts.
      const parts = [];
      for (let i = 0; i < event.results.length; i++) {
        const transcript = event.results[i][0]?.transcript;
        if (typeof transcript === 'string' && transcript.trim()) parts.push(transcript.trim());
      }
      const speech = parts.join(' ');
      if (!speech) return;
      session.heard = true;
      const separator = session.draft && !/\s$/.test(session.draft) ? ' ' : '';
      const composed = session.draft + separator + speech;
      input.value = composed.slice(0, input.maxLength);
      input.scrollTop = input.scrollHeight;
      if (composed.length >= input.maxLength) cancelDictation('Your message reached 800 characters. Review it, then press Enter or Send.');
    };
    recognition.onerror = event => {
      if (dictation !== session) return;
      const messages = {
        'not-allowed': 'Microphone access was denied. Allow it in your browser settings, or type your message.',
        'service-not-allowed': 'Voice typing is blocked by this browser. You can still type your message.',
        'audio-capture': 'No microphone is available. Connect one, or type your message.',
        'network': 'Voice typing could not connect. Check your connection, or type your message.',
        'no-speech': 'No speech was heard. Tap the microphone to try again, or type your message.',
        'language-not-supported': 'This voice language is unavailable. Please type your message.',
        'aborted': 'Voice typing stopped. Your message is ready to edit.'
      };
      cancelDictation(messages[event.error] || 'Voice typing stopped. Please try again or type your message.');
      voiceStatus.dataset.state = 'error';
    };
    recognition.onend = () => {
      if (dictation !== session) return;
      dictation = null;
      clearTimeout(session.startTimer); clearTimeout(session.stopTimer);
      voiceState('idle', session.heard ? 'Ready to review. Press Enter or Send when you are happy with your message.' : 'No speech was heard. Tap the microphone to try again, or type your message.');
      if (!panel.hidden && matchMedia('(pointer:fine)').matches) input.focus({preventScroll:true});
    };
    try { recognition.start(); }
    catch (_) { cancelDictation('Voice typing could not start. Please try again or type your message.'); }
  }
  micButton.addEventListener('click', startDictation);
  input.addEventListener('input', () => cancelDictation('Voice typing stopped while you edit. Press Enter or Send when ready.'));
  document.addEventListener('rb:voice-control-start', () => cancelDictation('Voice typing stopped while website voice control is active.'));
  window.addEventListener('pagehide', () => cancelDictation());
  document.addEventListener('visibilitychange', () => { if (document.hidden) cancelDictation(); });
  const pageLinks = {'Home':'index.html','About':'about.html','Technical skills':'skills.html','Work experience':'experience.html','Tech roadmap':'roadmap.html','Why hire him?':'hire-me.html','Projects':'projects.html','GitHub statistics':'github.html','Contact':'contact.html'};
  function restore() {
    try {
      const data = JSON.parse(sessionStorage.getItem(storeKey) || '[]');
      if (Array.isArray(data)) history = data.filter(m=>m && ['user','assistant'].includes(m.role) && typeof m.content === 'string').slice(-20).map(m=>({role:m.role,content:m.content.slice(0,6000),links:Array.isArray(m.links)?m.links.filter(l=>l && typeof l.label==='string' && typeof l.url==='string').slice(0,6):[]}));
    } catch (_) {}
  }
  function save() { try { sessionStorage.setItem(storeKey,JSON.stringify(history.slice(-20))); } catch (_) {} }
  function allowedUrl(url) {
    if (Object.values(pageLinks).includes(url)) return url;
    try { const u = new URL(url); return ['https:','http:','mailto:','tel:'].includes(u.protocol) ? u.href : null; } catch (_) { return null; }
  }
  function render(m) {
    const el = document.createElement('div'); el.className = 'rb-chat-message'; el.dataset.role = m.role;
    el.textContent = m.content;
    if (m.links?.length) {
      for (const link of m.links.slice(0,6)) {
        const safe = allowedUrl(link.url); if (!safe) continue;
        const a = document.createElement('a'); a.href=safe; a.textContent=link.label; a.rel='noopener noreferrer';
        if (/^https?:/.test(safe)) a.target='_blank';
        el.append(document.createElement('br'),a);
      }
    }
    log.append(el); log.scrollTop=log.scrollHeight;
    return el;
  }
  function append(role, content, links=[]) { const m={role,content,links}; history.push(m); history=history.slice(-20); render(m); save(); }
  function draw() { log.replaceChildren(); render({role:'assistant',content:greeting}); history.forEach(render); }
  function setOpen(open) { if(!open)cancelDictation();panel.hidden=!open; launcher.setAttribute('aria-expanded',String(open)); launcher.setAttribute('aria-label',open?'Close RB AI assistant':'Open RB AI assistant'); if(open){log.scrollTop=log.scrollHeight;loadKnowledge().catch(()=>{}); if(matchMedia('(pointer:fine)').matches) setTimeout(()=>{if(!panel.hidden)input.focus({preventScroll:true});},60);} else launcher.focus({preventScroll:true}); }
  launcher.addEventListener('click',()=>setOpen(panel.hidden));
  $('#rb-chat-close').addEventListener('click',()=>setOpen(false));
  document.addEventListener('keydown',e=>{if(e.key==='Escape'&&!panel.hidden){e.stopPropagation();setOpen(false);}});
  $('#rb-chat-reset').addEventListener('click',()=>{cancelDictation();epoch++;requestController?.abort();history=[];save();draw();setBusy(false);input.value='';status.textContent='Portfolio guide';status.dataset.mode='local';if(voiceAvailable)voiceState('idle','Speak to type, then press Enter or Send.');});
  function setBusy(value) { busy=value;sendButton.disabled=value;micButton.disabled=!voiceAvailable||value||Boolean(dictation?.stopping);root.querySelectorAll('.rb-chat-chips button').forEach(b=>b.disabled=value); }
  function loadKnowledge() {
    if (!knowledgePromise) knowledgePromise=fetch(new URL('portfolio-knowledge.json',location.href)).then(r=>{if(!r.ok)throw Error('Knowledge unavailable');return r.json();}).catch(e=>{knowledgePromise=null;throw e;});
    return knowledgePromise;
  }
  const normal = s=>String(s).toLowerCase().replace(/[^a-z0-9]+/g,' ').trim();
  const route = label=>({label,url:pageLinks[label]});
  function offlineAnswer(question,k) {
    const q=normal(question);
    const result=(content,links=[])=>({content,links});
    if (!q || /^(hi|hello|hey|good morning|good evening)$/.test(q)) return result(greeting);
    if (!k) return result('The portfolio data is unavailable right now. You can still explore the website using the links below.',[route('About'),route('Projects'),route('Contact')]);
    // Match a named project before answering broad topic questions.
    const stop = new Set(['ai','ml','a','the','and','app','website','project','projects','system','about','tell','me','rohan','his','what','is','of','show','explain','can','you','in','to','with','for']);
    const words = new Set(q.split(' ').filter(w=>!stop.has(w)&&w.length>2));
    const ranked=k.projects.map(p=>{const title=normal(p.title);const tokens=title.split(' ').filter(w=>!stop.has(w)&&w.length>2);const common=tokens.filter(w=>words.has(w));const exact=title.length>6&&(q===title||q.includes(title));return {p,score:exact?100+title.length:common.length>=2&&common.length===tokens.length?70+common.length:0};}).sort((a,b)=>b.score-a.score);
    if(ranked[0]?.score>0) {const p=ranked[0].p;return result(`${p.title} (${p.category})\n\n${p.description || 'This project is listed in the portfolio.'}`, [...p.links,route('Projects')]);}
    if (/\b(resume|cv)\b/.test(q)) return result('You can download Rohan’s resume from the Download Resume button on the homepage.',[{label:'Open homepage',url:'index.html'},route('Contact')]);
    if (/\b(contact|email|phone|whatsapp|linkedin|instagram|hire|recruit|reach)\b/.test(q)&&!/(why hire|strength|hire him|hire rohan|hire me)/.test(q)) return result('Rohan is open to internships, collaborations and early-career opportunities. Visit his contact page to send a message, connect on social platforms or use his listed phone and WhatsApp links.',[route('Contact')]);
    if (/\b(roadmap|learning|learn next|future|goals|system design)\b/.test(q)) return result('Rohan’s technical roadmap includes the following learning goals:\n\n'+k.roadmap.join('\n• ').replace(/^/,'• '),[route('Tech roadmap')]);
    if (/\b(why hire|strengths|why should|hire me|hire him|hire rohan)\b/.test(q)) return result('Rohan’s portfolio highlights these strengths:\n\n• '+k.strengths.join('\n• '),[route('Why hire him?')]);
    if (/\b(experience|internship|internships|training|isro|ibm|work|certificate|certification)\b/.test(q)) {
      const p=k.experience.find(x=>x.title.includes('Internships'));
      if (/\b(isro|ibm|training|certificate|certification|internship|internships)\b/.test(q)&&p) return result(`${p.title}\n${p.description}\n\nListed programmes and organisations: ${p.technologies}. For exact dates or credential details, please contact Rohan.`,[route('Work experience'),route('Contact')]);
      return result(k.experience.map(x=>`${x.title}\n${x.description}`).join('\n\n'),[route('Work experience')]);
    }
    if (/\b(github|followers|stars|forks|repositories|contributions|streak|statistics)\b/.test(q)&&!/(project|projects)/.test(q)) return result('GitHub statistics are fetched dynamically on the GitHub Statistics page. I don’t have live counters in the chat knowledge base.',[route('GitHub statistics'),...k.contact.filter(x=>x.name==='GitHub').map(x=>({label:'Visit GitHub',url:x.url}))]);
    if (/\b(project|projects|portfolio|build|built|applications|demos)\b/.test(q)&&!/(about rohan|who is|tell me about rohan)/.test(q)) {
      let category=null;if(/\b(data science|analytics|data analysis)\b/.test(q))category='Data Science';else if(/\b(android|mobile)\b/.test(q))category='Android';else if(/\b(web|full stack|frontend)\b/.test(q))category='Web Development';else if(/\b(ai|ml|machine learning|agentic|gen ai|artificial intelligence)\b/.test(q))category='AI/ML';
      const list=category?k.projects.filter(p=>p.category===category):k.projects;
      return result(`There are ${list.length} ${category||''} project listings in the current portfolio. Here are a few:\n\n`+list.slice(0,6).map(p=>`• ${p.title}: ${p.description}`).join('\n\n')+'\n\nYou can explore the complete list, live demos and source code on the Projects page.',[route('Projects')]);
    }
    if (/\b(skills|technologies|dsa|python|programming|algorithm|algorithms|languages|flask|sql|full stack)\b/.test(q)) return result(`Rohan’s focus areas are ${k.specializations.join(', ')}.\n\nThe technical skills page lists ${k.skills.join(', ')}. He has completed his study of DSA using Python and applies algorithmic thinking and problem-solving to practical projects.`,[route('Technical skills'),route('Tech roadmap')]);
    if (/\b(rohan|about|education|student|degree|who|background|introduction)\b/.test(q)) return result(k.summary[0]+'\n\n'+k.summary[1],[route('About'),route('Work experience')]);
    return result('I can help with questions about Rohan’s public portfolio, skills, projects, internships, technical roadmap and contact information. I don’t have enough portfolio information to answer that specific question.',[route('About'),route('Projects'),route('Contact')]);
  }
  async function getReply(question) {
    requestController=new AbortController();const active=requestController;
    const timer=setTimeout(()=>active.abort(),16000);
    try {
      // Live Server cannot execute serverless functions; use the public-data guide there.
      const r=await fetch('/api/chat',{method:'POST',headers:{'Content-Type':'application/json'},body:JSON.stringify({messages:history.slice(-10).map(m=>({role:m.role,content:m.content.slice(0,1600)}))}),signal:active.signal});
      if(r.ok){const data=await r.json();if(typeof data.reply==='string'&&data.reply.trim())return {content:data.reply.trim().slice(0,6000),links:[],mode:'ai'};}
    } catch (_) {} finally {clearTimeout(timer);}
    let k=null;try{k=await loadKnowledge();}catch(_){}
    return {...offlineAnswer(question,k),mode:'local'};
  }
  async function submit(question) {
    if(busy)return;
    question=question.trim().slice(0,800);
    cancelDictation(question ? 'Message sent. Tap the microphone to dictate another question.' : 'Voice typing stopped. Type your question or tap the microphone to try again.');
    if(!question)return;
    const id=++epoch;append('user',question);input.value='';setBusy(true);
    const thinking=render({role:'assistant',content:'Thinking…'});thinking.classList.add('rb-thinking');
    try {
      const response=await getReply(question);if(id!==epoch)return;
      thinking.remove();append('assistant',response.content,response.links);status.dataset.mode=response.mode;status.textContent=response.mode==='ai'?'Groq AI · portfolio guide':'Portfolio guide · local mode';
    } catch (_) {if(id===epoch){thinking.remove();append('assistant','Something went wrong. Please try again or visit the contact page.',[route('Contact')]);}}
    finally {if(id===epoch)setBusy(false);}
  }
  form.addEventListener('submit',e=>{e.preventDefault();submit(input.value);});
  input.addEventListener('keydown',e=>{if(e.key==='Enter'&&!e.shiftKey&&!e.isComposing){e.preventDefault();submit(input.value);}});
  root.querySelectorAll('.rb-chat-chips button').forEach(b=>b.addEventListener('click',()=>submit(b.textContent)));
  restore();draw();
})();
