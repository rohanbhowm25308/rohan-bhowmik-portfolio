// =========================================
// TYPING ANIMATION
// =========================================

const roles = [
  "AI/ML Developer",
  "Data Scientist Enthusiast",
  "Machine Learning Enthusiast",
  "Web Developer",
  "Cybersecurity Explorer",
  "Problem Solving",
  "Real-World Project Builder",
  "Team Leader & Collaborator",
  "Future Tech Innovator",
  "Analytical Thinking",
  "Time Management",
  "Adaptibility",
  "Communication"
];

let roleIndex = 0;
let charIndex = 0;

const typingText = document.getElementById("typing");

function type() {

  if (charIndex < roles[roleIndex].length) {

    typingText.textContent += roles[roleIndex].charAt(charIndex);

    charIndex++;

    setTimeout(type, 100);

  } else {

    setTimeout(erase, 1500);

  }

}

function erase() {

  if (charIndex > 0) {

    typingText.textContent =
      roles[roleIndex].substring(0, charIndex - 1);

    charIndex--;

    setTimeout(erase, 50);

  } else {

    roleIndex++;

    if (roleIndex >= roles.length) {
      roleIndex = 0;
    }

    setTimeout(type, 500);

  }

}

if (typingText) type();


// =========================================
// COUNTER ANIMATION
// =========================================

const counters = document.querySelectorAll(".counter");

counters.forEach(counter => {

  counter.innerText = "0";

  const updateCounter = () => {

    const target =
      +counter.getAttribute("data-target");

    const count =
      +counter.innerText;

    const increment = target / 100;

    if (count < target) {

      counter.innerText =
        `${Math.ceil(count + increment)}`;

      setTimeout(updateCounter, 20);

    } else {

      counter.innerText = target;

    }

  };

  updateCounter();

});


// Project search and category filter work together, including voice navigation.
let projectCategory = 'all';
function filterProjects(category) {
  projectCategory = ['all','aiml','datascience','web','android'].includes(category) ? category : 'all';
  const query = (document.getElementById('projectSearch')?.value || '').trim().toLowerCase();
  const cards = document.querySelectorAll('#projects .project-card');
  let visibleCount = 0;
  cards.forEach(card => {
    const searchable = [card.querySelector('h3')?.textContent, card.querySelector('.project-description')?.textContent, card.dataset.topic].filter(Boolean).join(' ').toLowerCase();
    const visible = (projectCategory === 'all' || card.classList.contains(projectCategory)) && searchable.includes(query);
    card.style.display = visible ? '' : 'none';
    if (visible) visibleCount++;
  });
  document.querySelectorAll('#projects .filter-buttons button').forEach(button=>{
    const active=(button.dataset.category || '') === projectCategory;
    button.setAttribute('aria-pressed',String(active));
  });
  const resultStatus = document.getElementById('project-results-status');
  if (resultStatus) resultStatus.textContent = visibleCount === cards.length ? `Showing all ${cards.length} projects` : `Showing ${visibleCount} of ${cards.length} projects`;
  const emptyState = document.getElementById('project-empty-state');
  if (emptyState) emptyState.hidden = visibleCount !== 0;
  document.dispatchEvent(new CustomEvent('rb:projects-filtered'));
}
function searchProjects(){filterProjects(projectCategory);}
if(document.getElementById('projects'))filterProjects(new URLSearchParams(location.search).get('category')||'all');

// =========================================
// SCROLL TO TOP BUTTON
// =========================================

const topBtn =
document.createElement("button");

topBtn.innerHTML = "↑";
topBtn.classList.add("portfolio-top-button");
topBtn.setAttribute("aria-label", "Back to top");

document.body.appendChild(topBtn);

topBtn.style.position = "fixed";
topBtn.style.bottom = "20px";
topBtn.style.right = "20px";
topBtn.style.width = "50px";
topBtn.style.height = "50px";
topBtn.style.border = "none";
topBtn.style.borderRadius = "50%";
topBtn.style.background = "#00d9ff";
topBtn.style.color = "#fff";
topBtn.style.fontSize = "20px";
topBtn.style.cursor = "pointer";
topBtn.style.display = "none";
topBtn.style.zIndex = "999";

window.addEventListener("scroll", () => {

  if (window.scrollY > 300) {

    topBtn.style.display = "block";

  } else {

    topBtn.style.display = "none";

  }

});

topBtn.addEventListener("click", () => {

  window.scrollTo({

    top: 0,

    behavior: "smooth"

  });

});

// Animated blue circuit field, independent of page content.
(() => {
 const host=document.getElementById('particles-js'); if(!host)return;
 const canvas=document.createElement('canvas');host.appendChild(canvas);const c=canvas.getContext('2d');if(!c)return;
 const reduced=matchMedia('(prefers-reduced-motion: reduce)');let w,h,tracks=[],raf;
 function resize(){
  w=innerWidth;h=innerHeight;
  const d=Math.min(devicePixelRatio||1,2);
  canvas.width=Math.round(w*d);canvas.height=Math.round(h*d);
  c.setTransform(d,0,0,d,0,0);
  // More circuits, distributed across the whole viewport rather than clustered at random.
  const count=Math.max(28,Math.min(84,Math.round(w/21.5)));
  const cols=Math.max(2,Math.round(Math.sqrt(count*(w/Math.max(h,1))/1.3)));
  const rows=Math.ceil(count/cols);
  tracks=[];
  for(let row=0;row<rows;row++){
   const n=Math.floor(count/rows)+(row<count%rows?1:0);
   const cw=w/n,ch=h/rows;
   for(let col=0;col<n;col++){
    const cx=(col+.5+(Math.random()-.5)*.68)*cw;
    const cy=(row+.5+(Math.random()-.5)*.68)*ch;
    const dir=(row+col)%2?1:-1;
    const len=Math.min(w*.35,70+Math.random()*150);
    tracks.push({x:cx-dir*len*.5,y:cy+21,dir,len,phase:Math.random(),speed:.08+Math.random()*.12});
   }
  }
 }
 function paint(t){c.clearRect(0,0,w,h);for(const r of tracks){const x=r.x,y=r.y,L=r.len,k=r.dir;const pts=[[x,y],[x+k*L*.35,y],[x+k*L*.55,y-42],[x+k*L,y-42]];c.beginPath();pts.forEach(([a,b],i)=>i?c.lineTo(a,b):c.moveTo(a,b));c.strokeStyle='rgba(0,170,255,.26)';c.lineWidth=1.2;c.stroke();const q=(r.phase+(reduced.matches?0:t*.001*r.speed))%1;const i=Math.min(2,Math.floor(q*3)),u=q*3-i;const X=pts[i][0]+(pts[i+1][0]-pts[i][0])*u,Y=pts[i][1]+(pts[i+1][1]-pts[i][1])*u;c.shadowColor='#00bfff';c.shadowBlur=12;c.fillStyle='#70e5ff';c.fillRect(X-2,Y-2,4,4);c.shadowBlur=0;c.strokeStyle='rgba(40,200,255,.48)';c.strokeRect(x-2,y-2,4,4);}if(!reduced.matches)raf=requestAnimationFrame(paint);}
 function restart(){cancelAnimationFrame(raf);resize();paint(0);}addEventListener('resize',restart,{passive:true});reduced.addEventListener('change',restart);restart();
})();

// =========================================
// CONSOLE MESSAGE
// =========================================

console.log(
  "🚀 Portfolio Developed by Rohan Bhowmik"
);

// =========================
// VOICE COMMANDS
// =========================

const voiceBtn = document.getElementById("voiceBtn");

const SpeechRecognition =
    window.SpeechRecognition ||
    window.webkitSpeechRecognition;

if (SpeechRecognition && voiceBtn) {

    const recognition = new SpeechRecognition();

    recognition.lang = "en-US";

    // Give the chatbot microphone and page voice controls exclusive turns.
    document.addEventListener('rb:dictation-start', () => {
        try { recognition.abort(); } catch (_) {}
    });

    voiceBtn.addEventListener("click", () => {

        document.dispatchEvent(new CustomEvent('rb:voice-control-start'));
        try { recognition.start(); } catch (_) { voiceBtn.textContent = "AI Voice Control"; return; }

        voiceBtn.innerHTML = "Listening...";

        console.log("Listening...");
    });
    recognition.onresult = (event) => {

    const command = event.results[0][0].transcript.toLowerCase().trim().replace(/[.!?]+$/, "");

    console.log("Command:", command);

    // Navigate to actual pages. Explicit project category commands take priority.
    if (/\b(ai|a i|machine learning) projects\b/.test(command)) {
        window.portfolioNavigate('projects.html?category=aiml');
    } else if (/\b(web|web development|web dev) projects\b/.test(command)) {
        window.portfolioNavigate('projects.html?category=web');
    } else if (/\b(data science|ds) projects\b/.test(command)) {
        window.portfolioNavigate('projects.html?category=datascience');
    } else if (/\bandroid projects\b/.test(command)) {
        window.portfolioNavigate('projects.html?category=android');
    } else if (command.includes('github statistics') || command.includes('github stats')) {
        window.portfolioNavigate('github.html');
    } else if (command.includes('portfolio statistics') || command.includes('portfolio stats')) {
        window.portfolioNavigate('statistics.html');
    } else if (command.includes('work experience') || /^(go to |show |open )?experience$/.test(command)) {
        window.portfolioNavigate('experience.html');
    } else if (command.includes('tech roadmap') || /^(go to |show |open )?roadmap$/.test(command)) {
        window.portfolioNavigate('roadmap.html');
    } else if (command.includes('why hire me') || command.includes('hire me')) {
        window.portfolioNavigate('hire-me.html');
    } else if (/^(go (to )?|show |open )?(home|homepage|home page)$/.test(command)) {
        window.portfolioNavigate('index.html');
    } else if (command.includes('about')) {
        window.portfolioNavigate('about.html');
    } else if (command.includes('skills')) {
        window.portfolioNavigate('skills.html');
    } else if (/^(go to |show |open )?(all |featured )?projects$/.test(command)) {
        window.portfolioNavigate('projects.html');
    } else if (command.includes('contact')) {
        window.portfolioNavigate('contact.html');
    } else if (command.includes('resume')) {
        const a=document.createElement('a');a.href='Rohan Bhowmik Resume.pdf';a.download='Rohan Bhowmik Resume.pdf';a.click();
    } else if (command.includes('github')) {
        window.open('https://github.com/rohanbhowm25308','_blank','noopener');
    }

    // LinkedIn
    else if (command.includes("linkedin") || command.includes("open linkedin")) {
        window.open("https://www.linkedin.com/in/rohan-bhowmik-b014473a1", "_blank");
    }

    // Instagram
    else if (command.includes("instagram") || command.includes("open instagram")) {
        window.open("https://www.instagram.com/rohan_._.bhowmik.84/", "_blank");
    }
    
    // AI Projects
    else if (command.includes("ai smart chatbot") || command.includes("chatbot")) {
        window.open("https://wonderful-biscochitos-41fd94.netlify.app/", "_blank");
    }

    else if (command.includes("hand gesture recognition")) {
        window.open("https://github.com/rohanbhowm25308/Syntecxhub_-Project---Hand-Gesture-Recognition", "_blank");
    }

    else if (command.includes("personal voice assistant") || command.includes("voice assistant")) {
        window.open("https://github.com/rohanbhowm25308/Syntecxhub_Project-Personal-Voice-Assistant", "_blank");
    }

    else if (command.includes("a star maze solver") || command.includes("a star")) {
        window.open("https://github.com/rohanbhowm25308/Syntecxhub_Project-Maze-Solver-using-A--Search-", "_blank");
    }

    else if (command.includes("ai sentiment analysis dashboard") || command.includes("ai sentiment analysis")) {
        window.open("https://sentiment-analysis-dashboard-yote.onrender.com/", "_blank");
    }

    else if (command.includes("medical diagnosis assistant") || command.includes("ai medical diagnosis assistant")) {
        window.open("https://deft-chimera-a5944f.netlify.app/", "_blank");
    }

    else if (command.includes("agenticaicustomerintelligencesystem") || command.includes("agentic ai")) {
        window.open("https://agentic-ai-customer-intelligence-system.onrender.com", "_blank");
    }

    else if (command.includes("NEXUS – AI Career & Student Intelligence Platform") || command.includes("nexus ai")) {
        window.open("https://ai-powered-registration-assistant.onrender.com", "_blank");
    }

    else if (command.includes("nova — ai study assistant") || command.includes("ai study assistant")) {
        window.open("https://nova-ai-study-assistant-1.onrender.com/", "_blank");
    }

    else if (command.includes("ai career accelerator") || command.includes("ai career accelerator")) {
        window.open("https://ai-career-accelerator-er1h.onrender.com/", "_blank");
    }

    else if (command.includes("nova ai career recommendation engine") || command.includes("ai career recommendation engine")) {
        window.open("https://glowing-strudel-81f1c4.netlify.app/", "_blank");
    }

    else if (command.includes("project dna ai recommender") || command.includes("project dna ai recommender")) {
        window.open("https://projectdna-ai-recommender.onrender.com/", "_blank");
    }

    else if (command.includes("career guidance assistant") || command.includes("career guidance assistant")) {
        window.open("https://career-guidance-assistant.onrender.com/", "_blank");
    }

    else if (command.includes("orchestr ai") || command.includes("orchester ai")) {
        window.open("https://orchestr-ai-retk.onrender.com", "_blank");
    }

    else if (command.includes("Aejis Swarm") || command.includes("ejis swarm")) {
        window.open("https://aegisswarm.onrender.com", "_blank");
    }

    else if (command.includes("veriscope ai") || command.includes("variscope ai")) {
        window.open("https://veriscope-ai-1.onrender.com/", "_blank");
    }

    else if (command.includes("EcoNexa AI") || command.includes("eco nexa ai")) {
        window.open("https://econexa-ai.onrender.com/", "_blank");
    }

    else if (command.includes("GrowthPilot AI") || command.includes("growth pilot ai")) {
        window.open("https://growthpilot-ai-oink.onrender.com/", "_blank");
    }

    else if (command.includes("FitVision AI") || command.includes("fitvision ai")) {
        window.open("https://fitvision-ai-37ve.onrender.com/", "_blank");
    }

    else if (command.includes("TalentMind AI") || command.includes("talent mind ai")) {
        window.open("https://talentmind-ai-tnje.onrender.com/", "_blank");
    }

    else if (command.includes("BeyondTrip AI") || command.includes("beyond trip ai")) {
        window.open("https://beyondtrip-ai.onrender.com", "_blank");
    }

    else if (command.includes("AquaHeat AI") || command.includes("aqua heat ai")) {
        window.open("https://aquaheat-ai.onrender.com/", "_blank");
    }

    else if (command.includes("Robot Browser AI") || command.includes("robot browser ai")) {
        window.open("https://robot-browser-ai.onrender.com/", "_blank");
    }

    else if (command.includes("DSA King System") || command.includes("dsa king system")) {
        window.open("https://dsa-king-system.onrender.com", "_blank");
    }

    else if (command.includes("ThreatGuard MCP") || command.includes("threatguard mcp")) {
        window.open("https://threatguard-mcp.onrender.com/", "_blank");
    }

    else if (command.includes("NexaBridge AI") || command.includes("nexa bridge ai")) {
        window.open("https://nexabridge-ai.onrender.com", "_blank");
    }

    else if (command.includes("CODEPHANTOM AI") || command.includes("code phantom ai")) {
        window.open("https://codephantom-ai.onrender.com/", "_blank");
    }

    // ===== Data Science =====

    else if (command.includes("customer segmentation")) {
        window.open("https://customer-segmentation-lnyk.onrender.com/", "_blank");
    }

    else if (command.includes("product return prediction") || command.includes("product return prediction")) {
        window.open("https://github.com/rohanbhowm25308/E-Commerce-Product-Return-Sustainability-Prediction/blob/main/E-Commerce_Return_Prediction.ipynb", "_blank");
    }

    else if (command.includes("advancededaandfeatureengineering") || command.includes("advanced eda")) {
        window.open("https://github.com/rohanbhowm25308/Advanced-EDA-and-Feature-Engineering/blob/main/Data%20Science%20Project%201%20-%20Advanced%20EDA%20and%20Feature%20Engineering%20-%20Copy.ipynb", "_blank");
    }

    else if (command.includes("nlpandsentimentanalysis") || command.includes("nlp and sentiment analysis")) {
        window.open("https://nlp-sentiment-analysis-kp9w.onrender.com/", "_blank");
    }

    else if (command.includes("supervised learning fraud detection pipeline") || command.includes("fraud detection pipeline")) {
        window.open("https://github.com/rohanbhowm25308/Supervised-Learning-Fraud-Detection-Pipeline-/blob/main/Data%20Science%20Project%202%20Supervised%20Learning(Fraud%20Detection%20pipeline).ipynb", "_blank");
    }

    else if (command.includes("datapilot ai") || command.includes("data pilot ai")) {
        window.open("https://datapilot-ai-fcb0.onrender.com/", "_blank");
    }

    else if (command.includes("nexora intelligence") || command.includes("nexora intelligence")) {
        window.open("https://nexora-ntelligence.onrender.com", "_blank");
    }

    else if (command.includes("customer churn analysis python") || command.includes("customer churn analysis python")) {
        window.open("https://github.com/rohanbhowm25308/customer-churn-analysis-python/blob/main/Customer_Churn_Analysis_Using_Python.ipynb", "_blank");
    }

    else if (command.includes("ChurnScope Customer Churn Analytics") || command.includes("churnscope")) {
        window.open("https://github.com/rohanbhowm25308/ChurnScope-Customer-Churn-Analytics/blob/main/ChurnScope_Customer_Churn_Analysis.ipynb", "_blank");
    }

    else if (command.includes("Student Performance Statistical Analysis") || command.includes("student performance analysis")) {
        window.open("https://github.com/rohanbhowm25308/Student-Performance-Statistical-Analysis/blob/main/Student_Performance_Insights_Statistical_Analysis.ipynb", "_blank");
    }

    else if (command.includes("Diabetes Risk Prediction & Healthcare Analytics") || command.includes("diabetes risk prediction and healthcare analytics")) {
        window.open("https://github.com/rohanbhowm25308/Diabetes-Risk-Prediction-Healthcare-Analytics/blob/main/Diabetes_Risk_Prediction_and_Healthcare_Analytics.ipynb", "_blank");
    }

    else if (command.includes("Air Quality Data Science") || command.includes("air quality data science")) {
        window.open("https://github.com/rohanbhowm25308/Air-Quality-Data-Science/blob/main/Air_Quality_Data_Science_Project.ipynb", "_blank");
    }

    else if (command.includes("IrisVision AI") || command.includes("iris vision ai")) {
        window.open("https://github.com/rohanbhowm25308/IrisVision-AI/blob/main/IrisVision_AI.ipynb", "_blank");
    }

    else if (command.includes("RealtyScope") || command.includes("realtyscope")) {
        window.open("https://github.com/rohanbhowm25308/RealtyScope/blob/main/RealtyScope.ipynb", "_blank");
    }

    else if (command.includes("Churn Intelligence Lab") || command.includes("churn intelligence lab")) {
        window.open("https://github.com/rohanbhowm25308/Churn-Intelligence-Lab/blob/main/Churn_Intelligence_Lab.ipynb", "_blank");
    }

    // ===== Android =====

    else if (command.includes("women shield system") || command.includes("women shield")) {
        window.open("https://drive.google.com/file/d/1ssTmCp5XQHujxGwOKh9DktOnEXq1KdIL/view?usp=sharing", "_blank");
    }

    // ===== Web Development =====

    else if (command.includes("netflix")) {
        window.open("https://phenomenal-conkies-3894c2.netlify.app/", "_blank");
    }

    else if (command.includes("spotify")) {
        window.open("https://splendid-gelato-0c1ce4.netlify.app/", "_blank");
    }

    else if (command.includes("hotel booking")) {
        window.open("https://precious-liger-20c754.netlify.app/", "_blank");
    }

    else if (command.includes("product landing page") || command.includes("startup landing page")) {
        window.open("https://astounding-valkyrie-f4ea9c.netlify.app/", "_blank");
    }

    else if (command.includes("food delivery")) {
        window.open("https://sweet-dieffenbachia-a0ad3a.netlify.app/", "_blank");
    }

    else if (command.includes("weather dashboard")) {
        window.open("https://dreamy-moxie-c05ff6.netlify.app/", "_blank");
    }

    else if (command.includes("movie finder")) {
        window.open("https://hilarious-gelato-37f449.netlify.app/", "_blank");
    }

    else if (command.includes("product catalog")) {
        window.open("https://mellifluous-crostata-56bafc.netlify.app/", "_blank");
    }

    else if (command.includes("e learning platform") || command.includes("smart learning portal")) {
        window.open("https://monumental-creponne-461fc1.netlify.app/", "_blank");
    }

    else if (command.includes("game interface")) {
        window.open("https://gleaming-centaur-b2aa6a.netlify.app/", "_blank");
    }

    else if (command.includes("calculator")) {
        window.open("https://relaxed-queijadas-744e98.netlify.app/", "_blank");
    }

    else if (command.includes("age calculator")) {
        window.open("https://guileless-beijinho-26fa48.netlify.app/", "_blank");
    }

    else if (command.includes("temperature converter")) {
        window.open("https://sparkling-raindrop-0c9cbd.netlify.app/", "_blank");
    }

    else if (command.includes("stopwatch")) {
        window.open("https://stunning-belekoy-cd8a5d.netlify.app/", "_blank");
    }

    // AI Projects
    else if (command.includes("ai projects")) {
        window.portfolioNavigate("projects.html?category=aiml");
    }

    // Web Projects
    else if (command.includes("web development") || command.includes("web dev projects")) {
        window.portfolioNavigate("projects.html?category=web");
    }

    // Data Science Projects
    else if (command.includes("data science projects") || command.includes("DS projects")) {
        window.portfolioNavigate("projects.html?category=datascience");
    }

    // Android Projects
    else if (command.includes("android")) {
        window.portfolioNavigate("projects.html?category=android");
    }

    else {
        alert("Command not recognized. Please try again");
    }

};

 
recognition.onend = () => {
    voiceBtn.textContent = "AI Voice Control";
};
recognition.onerror = () => { voiceBtn.textContent = 'AI Voice Control'; };
} else if (voiceBtn) {
  voiceBtn.addEventListener('click',()=>alert('Voice recognition is unavailable in this browser. Try Chrome or Edge, or use the navigation links.'));
}

// Visitor counter: only the homepage has this element. Keep the prior local counter.
const visitorElement=document.getElementById('visitorCount');
if(visitorElement){
  try {
    const count=(Number(localStorage.getItem('visitorCount'))||0)+1;
    localStorage.setItem('visitorCount',String(count)); visitorElement.textContent=String(count);
  } catch(_) {visitorElement.textContent='Unavailable';}
  fetch('https://api.countapi.xyz/hit/rohanbhowmik-ai-portfolio/visits').then(r=>{if(!r.ok)throw Error('Unavailable');return r.json();}).then(data=>{if(Number.isFinite(data.value))visitorElement.textContent=String(data.value);}).catch(()=>{});
}
window.addEventListener('scroll',()=>{
  const height=document.documentElement.scrollHeight-document.documentElement.clientHeight;
  const bar=document.getElementById('progress-bar');
  if(bar)bar.style.width=(height>0?Math.max(0,Math.min(100,scrollY/height*100)):0)+'%';
},{passive:true});
const helpBtn=document.getElementById('helpBtn');
const voiceHelp=document.getElementById('voiceHelp');
const closeHelp=document.querySelector('.close-help');
if(helpBtn&&voiceHelp&&closeHelp){
  const open=()=>{voiceHelp.style.display='block';closeHelp.focus();};
  const close=()=>{voiceHelp.style.display='none';helpBtn.focus();};
  helpBtn.addEventListener('click',open);closeHelp.addEventListener('click',close);
  voiceHelp.addEventListener('click',e=>{if(e.target===voiceHelp)close();});
  addEventListener('keydown',e=>{if(e.key==='Escape'&&voiceHelp.style.display==='block')close();});
}

/* =================================
   SKILLS PROGRESS BAR ANIMATION
================================= */

const skillsSection = document.querySelector("#skills");
const skillProgressBars = document.querySelectorAll(".skill-progress");

if (skillsSection && skillProgressBars.length > 0) {

    const skillsObserver = new IntersectionObserver(
        (entries) => {

            entries.forEach((entry) => {

                if (entry.isIntersecting) {

                    skillProgressBars.forEach((bar) => {

                        const progress =
                            bar.getAttribute("data-progress");

                        // Reset first
                        bar.style.width = "0%";

                        // Start animation
                        setTimeout(() => {
                            bar.style.width = progress + "%";
                        }, 100);
                    });

                } else {

                    // Reset when leaving Skills section
                    skillProgressBars.forEach((bar) => {
                        bar.style.width = "0%";
                    });

                }

            });

        },
        {
            threshold: 0.25
        }
    );

    skillsObserver.observe(skillsSection);
}
