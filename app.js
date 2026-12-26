const root = document.getElementById('viewRoot');
const modal = document.getElementById('projectModal');
const projectGrid = document.getElementById('projectGrid');
let selectedType = 'Podcast';
let projects = [];
let recorder = null;
let recordingStream = null;
let recordingChunks = [];
let recordingStartedAt = 0;
let recordingTimer = null;

const viewContent = {
  dashboard: null,
  projects: {eyebrow:'YOUR WORKSPACE',title:'My projects',desc:'All your creative work, gathered in one place.',heading:'Your projects',body:'Create a podcast, video or audio project to get started.'},
  podcast: {eyebrow:'PODCAST PRODUCTION',title:'Podcast studio',desc:'Plan your show, prepare episodes and bring your conversations to life.',heading:'Your podcast workspace',body:'Start by creating a podcast project. You can keep episode ideas, scripts and recordings together.'},
  video: {eyebrow:'VIDEO PRODUCTION',title:'Video editor',desc:'Shape your footage into a story, one cut at a time.',heading:'Your video workspace',body:'The video editing timeline is coming in the next build. Your projects will be ready here.'},
  audio: {eyebrow:'SOUND DESIGN',title:'Audio editor',desc:'A space for voice, music and sound.',heading:'Your audio workspace',body:'Multitrack audio editing will be added in a later build.'},
  recording: {eyebrow:'RECORDING ROOM',title:'Recording studio',desc:'Record audio directly in your browser. Your browser will ask for microphone permission.',heading:'Ready when you are',body:'Connect a microphone and make a short test recording.'},
  media: {eyebrow:'YOUR ASSETS',title:'Media library',desc:'Keep your audio, video and images organised.',heading:'Your media library',body:'Media you add to projects will be collected here as this workspace grows.'},
  scripts: {eyebrow:'WRITING ROOM',title:'Script writer',desc:'Prepare your next episode, interview or video.',heading:'A blank page for your next idea',body:'Script writing tools and episode templates are coming soon.'},
  export: {eyebrow:'FINAL DELIVERY',title:'Export center',desc:'Prepare finished productions for sharing and publishing.',heading:'Your exports',body:'Completed exports will appear here.'},
  settings: {eyebrow:'PREFERENCES',title:'Settings',desc:'Manage your creative workspace.',heading:'Workspace settings',body:'More settings will be available as accounts and cloud storage are added.'}
};

function dashboardMarkup(){
  return `<div class="welcome-row"><div><div class="eyebrow"><span class="live-dot"></span> YOUR CREATIVE SPACE</div><h1>Make something<br><span class="gradient-text">worth watching.</span></h1><p class="welcome-copy">Everything you need to record, edit and publish — all in one studio.</p></div><button class="primary-button" id="newProjectBtn"><span>＋</span> New project</button></div>
  <div class="quick-grid">
    <button class="quick-card podcast-card" data-view="podcast"><span class="quick-icon">◉</span><span class="quick-arrow">↗</span><span class="quick-title">Create a podcast</span><span class="quick-desc">Plan episodes, write scripts and record your voice.</span><span class="quick-link">Open podcast studio <b>→</b></span></button>
    <button class="quick-card video-card" data-view="video"><span class="quick-icon">▶</span><span class="quick-arrow">↗</span><span class="quick-title">Edit a video</span><span class="quick-desc">Bring your clips together and shape your story.</span><span class="quick-link">Open video editor <b>→</b></span></button>
    <button class="quick-card record-card" data-view="recording"><span class="quick-icon">●</span><span class="quick-arrow">↗</span><span class="quick-title">Start recording</span><span class="quick-desc">Capture a new voice track right in your browser.</span><span class="quick-link">Open recording studio <b>→</b></span></button>
  </div>
  <div class="section-heading"><div><h2>Recent projects</h2><p>Pick up where you left off.</p></div><button class="text-button" data-view="projects">View all projects <span>→</span></button></div>
  <div class="project-grid" id="projectGrid"></div>
  <div class="bottom-grid"><div class="panel activity-panel"><div class="panel-heading"><div><h3>Workspace activity</h3><p>Your latest creative moves</p></div><span class="panel-menu">•••</span></div><div class="activity-empty"><span class="activity-symbol">✧</span><span>Activity will appear here as you create.</span></div></div><div class="panel tip-panel"><div class="tip-label">CREATOR TIP <span>✦</span></div><h3>Great stories start with a simple idea.</h3><p>Start with a short recording or a rough cut. You can shape it into something bigger later.</p><button class="tip-action" data-view="recording">Try recording <span>→</span></button><div class="tip-orb"></div></div></div><footer>CLIPCAST <span>·</span> Your creative production studio</footer>`;
}

function renderProjects(){
  const target = document.getElementById('projectGrid');
  if(!target) return;
  if(!projects.length){
    target.innerHTML = '<div class="empty-project"><div class="empty-icon">✳</div><strong>Your next great idea starts here.</strong><span>Create your first project to see it here.</span><button class="outline-button" id="emptyCreateBtn">＋ Create project</button></div>';
    document.getElementById('emptyCreateBtn')?.addEventListener('click',openModal);
    return;
  }
  target.innerHTML = projects.map((p,i)=>`<article class="project-card"><div class="project-card-top"><span class="project-type">${p.type}</span><span style="color:#85899e;font-size:10px">JUST NOW</span></div><h3>${escapeHtml(p.name)}</h3><p>Created in CLIPCAST · ${p.type} project</p></article>`).join('');
}

function escapeHtml(value){return String(value).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]));}

function navigate(view){
  const item = viewContent[view] ? viewContent[view] : null;
  document.querySelectorAll('.nav-link[data-view]').forEach(b=>b.classList.toggle('active',b.dataset.view===view));
  document.getElementById('breadcrumbTitle').textContent = item ? item.title : 'Dashboard';
  if(view==='dashboard'){
    root.innerHTML=dashboardMarkup();
    renderProjects();
    bindDynamicButtons();
  } else if(view==='projects'){
    root.innerHTML=`<div class="view-header"><div class="eyebrow">${item.eyebrow}</div><h1>${item.title}</h1><p>${item.desc}</p></div><div class="section-heading"><div><h2>All projects</h2><p>Your creative work</p></div><button class="primary-button" id="newProjectBtn">＋ New project</button></div><div class="project-grid" id="projectGrid"></div>`;
    renderProjects();
    document.getElementById('newProjectBtn').addEventListener('click',openModal);
  } else {
    root.innerHTML=`<div class="view-header"><div class="eyebrow">${item.eyebrow}</div><h1>${item.title}</h1><p>${item.desc}</p></div><div class="feature-panel"><h2>${item.heading}</h2><p>${item.body}</p><div class="feature-actions">${view==='recording'?'<button class="primary-button" id="recordButton">● Start recording</button><button class="secondary-button" id="stopButton" disabled>Stop recording</button>':view==='podcast'?'<button class="primary-button" id="podcastCreate">＋ New podcast project</button><button class="secondary-button" data-view="scripts">Open script writer</button>':view==='video'?'<button class="primary-button" id="videoCreate">＋ New video project</button><button class="secondary-button" data-view="media">Browse media library</button>':'<button class="primary-button" id="newProjectBtn">＋ New project</button>'}</div><div id="recordStatus" class="record-status"><span class="record-pulse" id="recordPulse"></span><span id="recordMessage">${view==='recording'?'Microphone is not recording.':'Workspace ready.'}</span></div><div id="recordDownload"></div></div>`;
    document.getElementById('newProjectBtn')?.addEventListener('click',openModal);
    document.getElementById('podcastCreate')?.addEventListener('click',()=>{selectedType='Podcast';openModal();});
    document.getElementById('videoCreate')?.addEventListener('click',()=>{selectedType='Video';openModal();});
    document.getElementById('recordButton')?.addEventListener('click',startRecording);
    document.getElementById('stopButton')?.addEventListener('click',stopRecording);
  }
  document.querySelector('.sidebar').classList.remove('open');
  window.scrollTo({top:0,behavior:'smooth'});
}

function bindDynamicButtons(){
  document.getElementById('newProjectBtn')?.addEventListener('click',openModal);
  document.getElementById('emptyCreateBtn')?.addEventListener('click',openModal);
}

function openModal(){
  modal.classList.add('open');modal.setAttribute('aria-hidden','false');
  document.getElementById('projectName').focus();
}
function closeModal(){modal.classList.remove('open');modal.setAttribute('aria-hidden','true');}
document.getElementById('closeModal').addEventListener('click',closeModal);
modal.addEventListener('click',e=>{if(e.target===modal)closeModal();});
document.querySelectorAll('.type-option').forEach(button=>button.addEventListener('click',()=>{
  selectedType=button.dataset.type;
  document.querySelectorAll('.type-option').forEach(b=>b.classList.toggle('selected',b===button));
}));
document.getElementById('createProjectConfirm').addEventListener('click',()=>{
  const input=document.getElementById('projectName');
  const name=input.value.trim();
  if(!name){input.focus();input.placeholder='Please enter a project name';return;}
  projects.unshift({name,type:selectedType});
  input.value='';closeModal();navigate('projects');
});

async function startRecording(){
  const message=document.getElementById('recordMessage');
  const button=document.getElementById('recordButton');
  const stop=document.getElementById('stopButton');
  try{
    if(!navigator.mediaDevices?.getUserMedia || !window.MediaRecorder) throw new Error('Your browser does not support audio recording.');
    recordingStream=await navigator.mediaDevices.getUserMedia({audio:true});
    recordingChunks=[];
    recorder=new MediaRecorder(recordingStream);
    recorder.ondataavailable=e=>{if(e.data.size)recordingChunks.push(e.data);};
    recorder.onstop=()=>{
      const blob=new Blob(recordingChunks,{type:recorder.mimeType||'audio/webm'});
      const url=URL.createObjectURL(blob);
      const link=document.createElement('a');link.href=url;link.download='clipcast-recording.webm';link.className='secondary-button';link.textContent='↓ Download recording';
      const holder=document.getElementById('recordDownload');holder.innerHTML='';holder.appendChild(link);
      recordingStream?.getTracks().forEach(track=>track.stop());
      recordingStream=null;
    };
    recorder.start();recordingStartedAt=Date.now();
    document.getElementById('recordPulse').classList.add('on');
    message.textContent='Recording… 00:00';button.disabled=true;stop.disabled=false;
    recordingTimer=setInterval(()=>{const s=Math.floor((Date.now()-recordingStartedAt)/1000);message.textContent='Recording… '+String(Math.floor(s/60)).padStart(2,'0')+':'+String(s%60).padStart(2,'0');},500);
  }catch(error){message.textContent=error.message==='Permission denied'? 'Microphone permission was denied.':error.message;}
}
function stopRecording(){
  if(recorder&&recorder.state!=='inactive')recorder.stop();
  clearInterval(recordingTimer);
  document.getElementById('recordPulse')?.classList.remove('on');
  const message=document.getElementById('recordMessage');if(message)message.textContent='Recording finished. Your audio is ready to download.';
  const button=document.getElementById('recordButton');if(button)button.disabled=false;
  const stop=document.getElementById('stopButton');if(stop)stop.disabled=true;
}

document.addEventListener('click',event=>{const button=event.target.closest('[data-view]');if(button){event.preventDefault();navigate(button.dataset.view);}});
document.getElementById('mobileMenu').addEventListener('click',()=>document.querySelector('.sidebar').classList.toggle('open'));
renderProjects();
bindDynamicButtons();