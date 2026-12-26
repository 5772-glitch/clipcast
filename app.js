const root = document.getElementById('viewRoot');
const modal = document.getElementById('projectModal');
const projectGrid = document.getElementById('projectGrid');
let selectedType = 'Podcast';
let projects = JSON.parse(localStorage.getItem('clipcast-projects') || '[]');
let episodes = JSON.parse(localStorage.getItem('clipcast-episodes') || '[]');
let recorder = null;
let recordingStream = null;
let recordingChunks = [];
let recordingStartedAt = 0;
let recordingTimer = null;
let audioTracks = [];
let audioPlaying = false;
let audioPosition = 0;
let audioStartedAt = 0;
let audioFrame = null;
let waveformAudioContext = null;
let selectedAudioTrackId = null;
let audioUndoStack = [];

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
  } else if(view==='audio'){
    try {
      renderAudioEditor(item);
    } catch (error) {
      console.error('CLIPCAST Audio Editor error:', error);
      root.innerHTML = `<div class="view-header"><div class="eyebrow">AUDIO EDITOR</div><h1>Audio Editor</h1><p>We couldn't load the audio workspace.</p></div><div class="feature-panel"><h2>Something went wrong</h2><p id="audioErrorText">${escapeHtml(error && error.message ? error.message : 'Unknown error')}</p><button class="primary-button" id="audioRetry">Try again</button></div>`;
      document.getElementById('audioRetry')?.addEventListener('click', () => navigate('audio'));
    }
  } else if(view==='podcast'){
    renderPodcastStudio(item);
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

function renderPodcastStudio(item){
  root.innerHTML = `<div class="view-header"><div class="eyebrow">${item.eyebrow}</div><h1>${item.title}</h1><p>${item.desc}</p></div>
  <div class="podcast-toolbar"><div><h2>Episode planner</h2><p>Build your show one episode at a time.</p></div><button class="primary-button" id="addEpisodeBtn">＋ New episode</button></div>
  <div class="podcast-layout"><section class="panel episode-panel"><div class="panel-heading"><div><h3>Your episodes</h3><p id="episodeCount">0 episodes</p></div><span class="panel-menu">•••</span></div><div id="episodeList" class="episode-list"></div></section>
  <section class="panel script-panel"><div class="panel-heading"><div><h3>Episode script</h3><p>Write and save your ideas as you go.</p></div><span class="save-indicator" id="scriptSaveState">Saved locally</span></div><input id="scriptTitle" class="script-title-input" placeholder="Episode title" maxlength="90"><textarea id="episodeScript" class="script-editor" placeholder="Start writing your intro, talking points, interview questions or outro..."></textarea><div class="script-footer"><span>Autosaves in this browser</span><span id="scriptWords">0 words</span></div></section></div>
  <div class="podcast-note"><span>✦</span><div><strong>Creator tip</strong><p>Try outlining your intro, three main talking points and a short outro before you hit record.</p></div></div>`;
  renderEpisodeList();
  document.getElementById('addEpisodeBtn').addEventListener('click',createEpisode);
  document.getElementById('scriptTitle').addEventListener('input',saveCurrentScript);
  document.getElementById('episodeScript').addEventListener('input',saveCurrentScript);
  document.getElementById('episodeList').addEventListener('click',e=>{
    const button=e.target.closest('[data-episode]');
    if(!button)return;
    const episode=episodes.find(x=>x.id===button.dataset.episode);
    if(episode){activeEpisodeId=episode.id;loadEpisodeScript();renderEpisodeList();}
  });
  loadEpisodeScript();
}
let activeEpisodeId = null;
function renderEpisodeList(){
  const list=document.getElementById('episodeList');
  if(!list)return;
  document.getElementById('episodeCount').textContent=episodes.length+' episode'+(episodes.length===1?'':'s');
  if(!episodes.length){list.innerHTML='<div class="episode-empty"><span>◉</span><strong>No episodes yet</strong><small>Create your first episode to start planning.</small></div>';return;}
  list.innerHTML=episodes.map((ep,index)=>`<button class="episode-row ${ep.id===activeEpisodeId?'selected':''}" data-episode="${ep.id}"><span class="episode-number">${String(index+1).padStart(2,'0')}</span><span class="episode-info"><strong>${escapeHtml(ep.title)}</strong><small>${escapeHtml(ep.status||'Idea')} · ${ep.script?ep.script.trim().split(/\\s+/).filter(Boolean).length+' words':'No script yet'}</small></span><span class="episode-chevron">›</span></button>`).join('');
}
function createEpisode(){
  const title=prompt('Name your new episode:','New episode');
  if(!title||!title.trim())return;
  const episode={id:Date.now().toString(),title:title.trim(),script:'',status:'Idea'};
  episodes.unshift(episode);activeEpisodeId=episode.id;
  localStorage.setItem('clipcast-episodes',JSON.stringify(episodes));
  renderEpisodeList();loadEpisodeScript();
}
function loadEpisodeScript(){
  const title=document.getElementById('scriptTitle'),script=document.getElementById('episodeScript');
  if(!title||!script)return;
  const episode=episodes.find(x=>x.id===activeEpisodeId);
  title.value=episode?.title||'';
  script.value=episode?.script||'';
  updateScriptWords();
}
function saveCurrentScript(){
  const episode=episodes.find(x=>x.id===activeEpisodeId);
  if(!episode)return;
  episode.title=document.getElementById('scriptTitle').value;
  episode.script=document.getElementById('episodeScript').value;
  localStorage.setItem('clipcast-episodes',JSON.stringify(episodes));
  const state=document.getElementById('scriptSaveState');if(state)state.textContent='Saved locally';
  updateScriptWords();renderEpisodeList();
}
function updateScriptWords(){
  const field=document.getElementById('episodeScript'),count=document.getElementById('scriptWords');
  if(field&&count)count.textContent=field.value.trim()?field.value.trim().split(/\\s+/).length+' words':'0 words';
}


function renderAudioEditor(item){
  root.innerHTML = `<div class="view-header"><div class="eyebrow">${item.eyebrow}</div><h1>${item.title}</h1><p>${item.desc}</p></div>
  <div class="audio-toolbar"><div><h2>Multitrack workspace</h2><p>Import audio files and arrange your sound.</p></div><div class="audio-toolbar-actions"><input id="audioFileInput" type="file" accept="audio/*" multiple hidden><button class="secondary-button" id="addAudioTrack">＋ Add audio</button><button class="primary-button" id="audioPlay">▶ Play</button></div></div>
  <section class="panel audio-editor-panel"><div class="audio-transport"><button class="transport-button" id="audioStop" title="Stop">■</button><button class="transport-button play-transport" id="audioPlaySmall" title="Play">▶</button><span class="audio-time" id="audioTime">00:00</span><span class="audio-time-separator">/</span><span class="audio-time" id="audioDuration">00:00</span><input id="audioSeek" class="audio-seek" aria-label="Timeline position" type="range" min="0" max="1000" value="0"><button class="secondary-button audio-edit-button" id="splitAudio" disabled>Split</button><button class="secondary-button audio-edit-button" id="deleteAudioPart" disabled>Delete part</button><button class="secondary-button audio-edit-button" id="undoAudio" disabled>Undo</button><div class="audio-master-volume"><span>MASTER</span><input id="masterVolume" type="range" min="0" max="1" step="0.01" value="1"></div></div>
  <div class="audio-ruler"><span>TRACKS</span><div class="ruler-line"><span>0:00</span><span>0:30</span><span>1:00</span><span>1:30</span><span>2:00</span></div></div>
  <div id="audioTrackList" class="audio-track-list"><div class="audio-empty"><span>♫</span><strong>Your timeline is empty</strong><small>Add one or more audio files to start building your mix.</small><button class="outline-button" id="emptyAddAudio">＋ Import audio files</button></div></div>
  <div class="audio-timeline-footer"><span id="audioTrackCount">0 tracks</span><span>Audio files stay in this browser session.</span></div></section>
  <div class="podcast-note"><span>✦</span><div><strong>Getting started</strong><p>Add multiple recordings or music files, then use each track’s volume and mute controls to shape your mix. Export and advanced editing can be added next.</p></div></div>`;
  document.getElementById('addAudioTrack').addEventListener('click',()=>document.getElementById('audioFileInput').click());
  document.getElementById('emptyAddAudio')?.addEventListener('click',()=>document.getElementById('audioFileInput')?.click());
  document.getElementById('audioFileInput').addEventListener('change',e=>addAudioFiles(e.target.files));
  document.getElementById('audioPlay').addEventListener('click',toggleAudioPlayback);
  document.getElementById('audioPlaySmall').addEventListener('click',toggleAudioPlayback);
  document.getElementById('audioStop').addEventListener('click',stopAudioPlayback);
  document.getElementById('audioSeek').addEventListener('input',e=>{pauseAudioPlayback();audioPosition=(Number(e.target.value)/1000)*audioTotalDuration();updateAudioDisplay();});
  document.getElementById('splitAudio').addEventListener('click',splitSelectedAudioTrack);
  document.getElementById('deleteAudioPart').addEventListener('click',deleteSelectedAudioPart);
  document.getElementById('undoAudio').addEventListener('click',undoAudioEdit);
  document.getElementById('masterVolume').addEventListener('input',e=>audioTracks.forEach(t=>{t.audio.volume=Number(e.target.value)*(t.muted?0:t.volume);}));
  renderAudioTracks();
}
function addAudioFiles(files){
  Array.from(files||[]).forEach(file=>{
    if(!file.type.startsWith('audio/'))return;
    const url=URL.createObjectURL(file);
    const audio=new Audio(url);
    audio.preload='metadata';
    const track={id:Date.now().toString()+Math.random().toString(16).slice(2),name:file.name,url,audio,duration:0,sourceStart:0,sourceEnd:null,offset:0,volume:1,muted:false,waveform:null};
    audio.addEventListener('loadedmetadata',()=>{track.duration=Number.isFinite(audio.duration)?audio.duration:0;track.sourceEnd=track.duration;renderAudioTracks();});
    createWaveform(file,track);
    audio.addEventListener('error',()=>{});
    audioTracks.push(track);
  });
  document.getElementById('audioFileInput').value='';
  renderAudioTracks();
}
async function createWaveform(file,track){
  try{
    const AudioContextClass=window.AudioContext||window.webkitAudioContext;
    if(!AudioContextClass)return;
    waveformAudioContext=waveformAudioContext||new AudioContextClass();
    const bytes=await file.arrayBuffer();
    const buffer=await waveformAudioContext.decodeAudioData(bytes);
    const channel=buffer.getChannelData(0);
    const bucketCount=180;
    const blockSize=Math.max(1,Math.floor(channel.length/bucketCount));
    const peaks=[];
    for(let i=0;i<bucketCount;i++){let peak=0;const start=i*blockSize;const end=Math.min(channel.length,start+blockSize);for(let j=start;j<end;j++)peak=Math.max(peak,Math.abs(channel[j]));peaks.push(peak);}
    track.waveform=peaks;
    renderAudioTracks();
  }catch(error){console.warn('Could not decode waveform for',track.name,error);}
}
function drawAudioWaveforms(){
  const list=document.getElementById('audioTrackList');if(!list)return;
  list.querySelectorAll('canvas[data-waveform]').forEach(canvas=>{
    const track=audioTracks.find(t=>t.id===canvas.dataset.waveform);if(!track||!track.waveform)return;
    const rect=canvas.getBoundingClientRect();const width=Math.max(1,Math.floor(rect.width*window.devicePixelRatio));const height=Math.max(1,Math.floor(rect.height*window.devicePixelRatio));
    if(canvas.width!==width||canvas.height!==height){canvas.width=width;canvas.height=height;}
    const ctx=canvas.getContext('2d');if(!ctx)return;ctx.clearRect(0,0,width,height);
    const step=width/track.waveform.length;const barWidth=Math.max(1,step*0.58);ctx.fillStyle='rgba(215,205,255,0.82)';
    track.waveform.forEach((peak,index)=>{const barHeight=Math.max(2,peak*(height*0.82));const x=index*step+(step-barWidth)/2;ctx.fillRect(x,(height-barHeight)/2,barWidth,barHeight);});
  });
}
function audioTotalDuration(){return Math.max(0,...audioTracks.map(t=>(t.offset||0)+(t.duration||0)));}
function formatAudioTime(seconds){
  const n=Math.max(0,Math.floor(seconds||0));
  return String(Math.floor(n/60)).padStart(2,'0')+':'+String(n%60).padStart(2,'0');
}
function renderAudioTracks(){
  const list=document.getElementById('audioTrackList');
  if(!list)return;
  const count=document.getElementById('audioTrackCount');
  const duration=document.getElementById('audioDuration');
  if(count)count.textContent=audioTracks.length+' track'+(audioTracks.length===1?'':'s');
  const seek=document.getElementById('audioSeek');if(seek){seek.max='1000';seek.value=audioTotalDuration()?String(Math.round(audioPosition/audioTotalDuration()*1000)):'0';}
  const selected=audioTracks.some(t=>t.id===selectedAudioTrackId);const splitButton=document.getElementById('splitAudio');const deleteButton=document.getElementById('deleteAudioPart');const undoButton=document.getElementById('undoAudio');if(splitButton)splitButton.disabled=!selected;if(deleteButton)deleteButton.disabled=!selected;if(undoButton)undoButton.disabled=!audioUndoStack.length;
  if(duration)duration.textContent=formatAudioTime(audioTotalDuration());
  const ruler=document.querySelector('.ruler-line');
  if(ruler){const scale=Math.max(audioTotalDuration(),30);ruler.innerHTML=Array.from({length:5},(_,i)=>'<span>'+formatAudioTime(scale*i/4)+'</span>').join('');}
  if(!audioTracks.length){
    list.innerHTML='<div class="audio-empty"><span>♫</span><strong>Your timeline is empty</strong><small>Add one or more audio files to start building your mix.</small><button class="outline-button" id="emptyAddAudio">＋ Import audio files</button></div>';
    document.getElementById('emptyAddAudio')?.addEventListener('click',()=>document.getElementById('audioFileInput')?.click());
    return;
  }
  const total=Math.max(audioTotalDuration(),30);
  list.innerHTML=audioTracks.map((t,i)=>{
    const width=Math.max(8,Math.min(100,(t.duration/total)*100));
    const left=Math.max(0,Math.min(100-width,((t.offset||0)/total)*100));
    return `<div class="audio-track-row ${t.id===selectedAudioTrackId?"selected-audio-track":""}" data-track="${t.id}"><div class="audio-track-controls"><div class="audio-track-name"><span class="track-number">${String(i+1).padStart(2,'0')}</span><span title="${escapeHtml(t.name)}">${escapeHtml(t.name)}</span></div><div class="track-control-line"><button class="track-toggle ${t.muted?'muted':''}" data-mute="${t.id}">${t.muted?'MUTED':'MUTE'}</button><input aria-label="Track volume" data-volume="${t.id}" type="range" min="0" max="1" step="0.01" value="${t.volume}"><button class="track-remove" data-remove="${t.id}" title="Remove track">×</button></div></div><div class="audio-clip-lane"><div class="audio-clip ${t.id===selectedAudioTrackId?"selected-audio-clip":""}" data-select="${t.id}" data-move="${t.id}" title="Drag to move this clip" style="left:${left}%;width:${width}%"><canvas class="waveform-canvas" data-waveform="${t.id}" aria-label="Waveform for ${escapeHtml(t.name)}"></canvas><span>♫ ${escapeHtml(t.name)}</span><small>${formatAudioTime(t.duration)} · starts ${formatAudioTime(t.offset||0)}</small></div></div></div>`;
  }).join('');
  list.querySelectorAll('[data-select]').forEach(clip=>clip.addEventListener('click',event=>{if(event.target.closest('button'))return;selectedAudioTrackId=clip.dataset.select;renderAudioTracks();}));
  list.querySelectorAll('[data-mute]').forEach(b=>b.addEventListener('click',()=>{const t=audioTracks.find(x=>x.id===b.dataset.mute);if(t){t.muted=!t.muted;t.audio.volume=t.muted?0:t.volume;renderAudioTracks();}}));
  list.querySelectorAll('[data-volume]').forEach(input=>input.addEventListener('input',()=>{const t=audioTracks.find(x=>x.id===input.dataset.volume);if(t){t.volume=Number(input.value);t.audio.volume=t.muted?0:t.volume;}}));
  list.querySelectorAll('[data-remove]').forEach(b=>b.addEventListener('click',()=>removeAudioTrack(b.dataset.remove)));
  list.querySelectorAll('[data-move]').forEach(clip=>{clip.addEventListener('pointerdown',event=>{const track=audioTracks.find(x=>x.id===clip.dataset.move);if(!track)return;const lane=clip.parentElement;const startX=event.clientX;const startOffset=track.offset||0;const secondsPerPixel=Math.max(audioTotalDuration(),30)/Math.max(1,lane.clientWidth);clip.setPointerCapture(event.pointerId);const move=e=>{track.offset=Math.max(0,startOffset+(e.clientX-startX)*secondsPerPixel);const scale=Math.max(audioTotalDuration(),30);clip.style.left=Math.min(100,(track.offset/scale)*100)+'%';const small=clip.querySelector('small');if(small)small.textContent=formatAudioTime(track.duration)+' · starts '+formatAudioTime(track.offset);};const end=()=>{clip.removeEventListener('pointermove',move);clip.removeEventListener('pointerup',end);clip.removeEventListener('pointercancel',end);renderAudioTracks();};clip.addEventListener('pointermove',move);clip.addEventListener('pointerup',end);clip.addEventListener('pointercancel',end);});});
  requestAnimationFrame(drawAudioWaveforms);
}
function splitSelectedAudioTrack(){
  const track=audioTracks.find(t=>t.id===selectedAudioTrackId);if(!track)return;
  const cutAt=audioPosition-(track.offset||0);
  if(cutAt<=0.05||cutAt>=track.duration-0.05){alert('Move the playhead inside the selected clip before splitting.');return;}
  const old={duration:track.duration,sourceEnd:track.sourceEnd,waveform:track.waveform};
  const peaks=track.waveform||[];
  const splitIndex=Math.max(1,Math.min(peaks.length-1||1,Math.round((cutAt/track.duration)*(peaks.length||180))));
  const rightAudio=new Audio(track.url);rightAudio.preload='auto';
  const right={...track,id:Date.now().toString()+Math.random().toString(16).slice(2),name:track.name+' (part 2)',audio:rightAudio,duration:track.duration-cutAt,sourceStart:(track.sourceStart||0)+cutAt,sourceEnd:track.sourceEnd,offset:(track.offset||0)+cutAt,waveform:peaks.length?peaks.slice(splitIndex):null};
  track.duration=cutAt;track.sourceEnd=(track.sourceStart||0)+cutAt;track.waveform=peaks.length?peaks.slice(0,splitIndex):null;
  const index=audioTracks.indexOf(track);audioTracks.splice(index+1,0,right);
  audioUndoStack.push({type:'split',track,old,right});selectedAudioTrackId=right.id;renderAudioTracks();
}
function deleteSelectedAudioPart(){
  const index=audioTracks.findIndex(t=>t.id===selectedAudioTrackId);if(index<0)return;
  const track=audioTracks[index];track.audio.pause();audioUndoStack.push({type:'delete',track,index});
  audioTracks.splice(index,1);selectedAudioTrackId=audioTracks[Math.min(index,audioTracks.length-1)]?.id||null;renderAudioTracks();
}
function undoAudioEdit(){
  const action=audioUndoStack.pop();if(!action)return;
  if(action.type==='split'){
    action.right.audio.pause();action.track.duration=action.old.duration;action.track.sourceEnd=action.old.sourceEnd;action.track.waveform=action.old.waveform;
    audioTracks=audioTracks.filter(t=>t.id!==action.right.id);selectedAudioTrackId=action.track.id;
  }else if(action.type==='delete'){
    audioTracks.splice(Math.min(action.index,audioTracks.length),0,action.track);selectedAudioTrackId=action.track.id;
  }
  renderAudioTracks();
}
function removeAudioTrack(id){
  const track=audioTracks.find(t=>t.id===id);
  if(!track)return;
  track.audio.pause();URL.revokeObjectURL(track.url);
  audioTracks=audioTracks.filter(t=>t.id!==id);if(selectedAudioTrackId===id)selectedAudioTrackId=null;
  renderAudioTracks();
}
function toggleAudioPlayback(){
  if(!audioTracks.length)return;
  if(audioPlaying){pauseAudioPlayback();return;}
  if(audioPosition>=audioTotalDuration())audioPosition=0;
  audioPlaying=true;audioStartedAt=performance.now()-audioPosition*1000;
  const master=Number(document.getElementById('masterVolume')?.value??1);
  audioTracks.forEach(t=>{t.audio.pause();const localPosition=Math.max(0,audioPosition-(t.offset||0));t.audio.currentTime=Math.min((t.sourceStart||0)+localPosition,t.sourceEnd??(t.sourceStart||0)+(t.duration||0));t.audio.volume=master*(t.muted?0:t.volume);if(audioPosition>=(t.offset||0)&&localPosition<(t.duration||0))t.audio.play().catch(()=>{});});
  const play=document.getElementById('audioPlay'),small=document.getElementById('audioPlaySmall');
  if(play)play.textContent='Ⅱ Pause';if(small)small.textContent='Ⅱ';
  updateAudioClock();
}
function pauseAudioPlayback(){
  audioPlaying=false;audioTracks.forEach(t=>t.audio.pause());
  if(audioFrame)cancelAnimationFrame(audioFrame);
  const play=document.getElementById('audioPlay'),small=document.getElementById('audioPlaySmall');
  if(play)play.textContent='▶ Play';if(small)small.textContent='▶';
}
function stopAudioPlayback(){
  pauseAudioPlayback();audioPosition=0;
  audioTracks.forEach(t=>{try{t.audio.currentTime=0;}catch(e){}});
  updateAudioDisplay();
}
function updateAudioClock(){
  if(!audioPlaying)return;
  audioPosition=Math.min(audioTotalDuration(),(performance.now()-audioStartedAt)/1000);
  const master=Number(document.getElementById('masterVolume')?.value??1);
  audioTracks.forEach(t=>{const start=t.offset||0;const localPosition=audioPosition-start;const active=localPosition>=0&&localPosition<(t.duration||0);const sourcePosition=(t.sourceStart||0)+localPosition;if(active){if(Math.abs((t.audio.currentTime||0)-sourcePosition)>0.3)t.audio.currentTime=sourcePosition;t.audio.volume=master*(t.muted?0:t.volume);if(t.audio.paused)t.audio.play().catch(()=>{});}else if(!t.audio.paused)t.audio.pause();});
  updateAudioDisplay();
  if(audioPosition>=audioTotalDuration()){stopAudioPlayback();return;}
  audioFrame=requestAnimationFrame(updateAudioClock);
}
function updateAudioDisplay(){
  const time=document.getElementById('audioTime');
  if(time)time.textContent=formatAudioTime(audioPosition);
  const seek=document.getElementById('audioSeek');if(seek&&audioTotalDuration())seek.value=String(Math.round(audioPosition/audioTotalDuration()*1000));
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
  projects.unshift({name,type:selectedType,createdAt:new Date().toISOString()});
  localStorage.setItem('clipcast-projects',JSON.stringify(projects));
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