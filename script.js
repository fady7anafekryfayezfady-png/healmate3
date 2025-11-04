/* script.js (محدث: تحسين المنبه + إشعارات قوية) */

/* ---------- عناصر أساسية ---------- */
const startBtn = document.getElementById('startBtn');
const demoBtn = document.getElementById('demoBtn');
const appEl = document.getElementById('app');
const introEl = document.getElementById('intro');
const menuBtn = document.getElementById('menuBtn');
const sidebar = document.getElementById('sidebar');
const closeSidebar = document.getElementById('closeSidebar');
const fab = document.getElementById('fab');
const pages = Array.from(document.querySelectorAll('.page'));
const videoDialog = document.getElementById('videoDialog');
const iframe = document.getElementById('exerciseIframe');
const alarmRing = document.getElementById('alarmRing');
const music = document.getElementById('musicTrack');
const alarmOverlay = document.getElementById('alarmOverlay');
const stopAlarmBtn = document.getElementById('stopAlarmBtn');
const snoozeAlarmBtn = document.getElementById('snoozeAlarmBtn');
const alarmMedNameEl = document.getElementById('alarmMedName');
const alarmTimeEl = document.getElementById('alarmTime');

/* ---------- splash (3s) ---------- */
const splash = document.getElementById('splashLoader');
function hideSplashAndShowIntro(){
  if(splash){ splash.setAttribute('aria-hidden','true'); splash.style.display='none'; }
  introEl.style.display = 'flex';
}
setTimeout(hideSplashAndShowIntro, 3000);

/* ---------- beep helper ---------- */
let audioCtx = null;
function beep(freq=880, time=0.08){
  if(!audioCtx) audioCtx = new (window.AudioContext || window.webkitAudioContext)();
  if(audioCtx.state === 'suspended') audioCtx.resume();
  const o = audioCtx.createOscillator();
  const g = audioCtx.createGain();
  o.type='sine'; o.frequency.value=freq;
  o.connect(g); g.connect(audioCtx.destination);
  o.start();
  g.gain.setValueAtTime(0.0001, audioCtx.currentTime);
  g.gain.exponentialRampToValueAtTime(0.2, audioCtx.currentTime + 0.01);
  g.gain.exponentialRampToValueAtTime(0.0001, audioCtx.currentTime + time);
  setTimeout(()=> o.stop(), time*1000 + 50);
}

/* ---------- Start / Demo ---------- */
startBtn.addEventListener('click', () => {
  introEl.style.display='none';
  appEl.classList.remove('hidden');
  initAll();
  showPage('page-meds');
  beep(660,0.06);
  
  alarmRing.play().then(() => {
    alarmRing.pause();
    alarmRing.currentTime = 0;
  }).catch(()=>{});
  
  try { music.volume = 0.25; music.loop = true; music.play().catch(()=>{}); } catch(e){}
});

const testAlarmBtn = document.getElementById('testAlarmBtn');
if(testAlarmBtn) {
  testAlarmBtn.addEventListener('click', () => {
    requestNotificationPermission();
    
    alarmRing.volume = 1.0;
    alarmRing.play().then(() => {
      alert('✅ تم تفعيل المنبه بنجاح! الصوت هيشتغل عند موعد الدواء.');
      alarmRing.pause();
      alarmRing.currentTime = 0;
    }).catch(() => {
      alert('⚠️ يرجى السماح بتشغيل الصوت في المتصفح');
    });
  });
}

demoBtn.addEventListener('click', () => {
  localStorage.setItem('meds_v4', JSON.stringify([{name:'باراسيتامول',time:'08:00',repeat:true},{name:'فيتامين د',time:'14:00'}]));
  localStorage.setItem('notes_v4', 'ملاحظة تجريبية: افحص ضغطك يومياً.');
  
  alarmRing.play().then(() => {
    alarmRing.pause();
    alarmRing.currentTime = 0;
  }).catch(()=>{});
  
  introEl.style.display='none'; appEl.classList.remove('hidden'); initAll(); showPage('page-extras'); beep(880,0.06);
});

/* ---------- Sidebar / Nav ---------- */
function toggleSidebar(){ sidebar.classList.toggle('active'); document.body.classList.toggle('menu-open'); }
menuBtn.addEventListener('click', toggleSidebar);
closeSidebar.addEventListener('click', toggleSidebar);
Array.from(sidebar.querySelectorAll('.sidebar-link')).forEach(btn => {
  btn.addEventListener('click', () => { toggleSidebar(); showPage(btn.dataset.page); });
});
document.body.addEventListener('click', (e) => {
  if(document.body.classList.contains('menu-open') && !sidebar.contains(e.target) && !menuBtn.contains(e.target)) toggleSidebar();
});
document.querySelectorAll('.nav-btn').forEach(btn => {
  btn.addEventListener('click', () => {
    document.querySelectorAll('.nav-btn').forEach(b=>{ b.classList.remove('active'); b.setAttribute('aria-selected','false'); });
    btn.classList.add('active'); btn.setAttribute('aria-selected','true');
    showPage(btn.dataset.page); beep(900,0.04);
  });
});
function showPage(id){
  pages.forEach(p=>{ p.classList.remove('active'); p.setAttribute('aria-hidden','true'); });
  const el = document.getElementById(id);
  if(el){ el.classList.add('active'); el.setAttribute('aria-hidden','false'); }
  if(videoDialog.open){ iframe.src=''; videoDialog.close(); }
}

/* ---------- FAB ---------- */
fab.addEventListener('click', ()=>{ showPage('page-meds'); document.getElementById('medName').focus(); beep(720,0.05); });

/* ---------- Dark mode ---------- */
const darkToggle = document.getElementById('darkToggle');
darkToggle.addEventListener('click', ()=> {
  const isDark = document.body.classList.toggle('dark');
  localStorage.setItem('darkModePreference', isDark ? 'manual_on' : 'manual_off');
});
function autoDark(){
  const preference = localStorage.getItem('darkModePreference');
  if(preference === 'manual_on'){ document.body.classList.add('dark'); return; }
  if(preference === 'manual_off'){ document.body.classList.remove('dark'); return; }
  const h = new Date().getHours();
  if(h>=19 || h<6) document.body.classList.add('dark'); else document.body.classList.remove('dark');
}
autoDark();
setInterval(autoDark, 60 * 60 * 1000);

/* ---------- Speech & Alarm (ENHANCED) ---------- */
let voiceTimeoutId = null;
let currentAlarmMed = null;

function playVoiceReminder(text = 'حان وقت الدواء الآن.'){
  if(!('speechSynthesis' in window)) return;
  window.speechSynthesis.cancel();
  const msg = new SpeechSynthesisUtterance(text);
  msg.lang = 'ar-SA';
  msg.volume = 1.0;
  msg.rate = 0.9;
  window.speechSynthesis.speak(msg);
}

function continuousVoiceReminder(text, delay = 8000) {
  clearTimeout(voiceTimeoutId);
  function speakAndReschedule() {
    if (!alarmRing.paused) {
      playVoiceReminder(text);
      voiceTimeoutId = setTimeout(speakAndReschedule, delay);
    }
  }
  speakAndReschedule();
}

function startRingingAlarm(medName) {
  currentAlarmMed = medName;
  
  if (!music.paused) music.pause();
  
  alarmRing.volume = 1.0;
  alarmRing.play().catch(e => console.error('Alarm Play Error:', e));
  
  const textToSay = `تنبيه! حان وقت أخذ دواء ${medName} الآن!`;
  continuousVoiceReminder(textToSay, 8000);
  
  alarmMedNameEl.textContent = `⏰ حان وقت: ${medName}`;
  const now = new Date();
  alarmTimeEl.textContent = `${now.toLocaleTimeString('ar-EG', {hour:'2-digit', minute:'2-digit'})}`;
  alarmOverlay.style.display = 'flex';
}

function stopRingingAlarm(){ 
  alarmRing.pause(); 
  alarmRing.currentTime = 0; 
  window.speechSynthesis.cancel(); 
  clearTimeout(voiceTimeoutId); 
  voiceTimeoutId = null;
  alarmOverlay.style.display = 'none';
  currentAlarmMed = null;
  
  if(music.src && music.paused) {
    music.play().catch(()=>{});
  }
}

stopAlarmBtn.addEventListener('click', () => {
  stopRingingAlarm();
  if(currentAlarmMed) {
    addLog(`إيقاف منبه: ${currentAlarmMed}`);
  }
  beep(1200, 0.08);
});

snoozeAlarmBtn.addEventListener('click', () => {
  const medName = currentAlarmMed;
  stopRingingAlarm();
  addLog(`تأجيل منبه: ${medName} لمدة 5 دقائق`);
  
  setTimeout(() => {
    startRingingAlarm(medName);
    addLog(`تذكير مؤجل: ${medName}`);
  }, 5 * 60 * 1000);
  
  beep(880, 0.06);
});

function requestNotificationPermission(){ 
  if('Notification' in window){ 
    if(Notification.permission !== 'granted' && Notification.permission !== 'denied') 
      Notification.requestPermission(); 
  } 
}

function showMedicationNotification(medName){ 
  if('Notification' in window && Notification.permission === 'granted'){ 
    const title='⏰ HEAL MATE — تذكير دواء'; 
    const options={ 
      body:`حان وقت أخذ: ${medName} الآن.`, 
      icon:'icon.png', 
      vibrate:[200,100,200,100,200],
      requireInteraction: true,
      tag: 'medication-reminder'
    }; 
    const notification = new Notification(title, options);
    notification.onclick = () => {
      window.focus();
      notification.close();
    };
  } 
  startRingingAlarm(medName); 
}

/* ---------- Meds (kept) ---------- */
let meds = JSON.parse(localStorage.getItem('meds_v4') || '[]');
const medListEl = document.getElementById('medList');
function renderMeds(){
  medListEl.innerHTML = '';
  if(!meds.length){ medListEl.innerHTML = '<li class="muted">لا توجد أدوية مضافة بعد.</li>'; return; }
  meds.forEach((m, idx) => {
    const li = document.createElement('li');
    li.innerHTML = `<div>${m.time? `${m.name} — ${m.time}`: m.name}</div>`;
    const actions = document.createElement('div'); actions.style.display='flex';
    const takenBtn = document.createElement('button'); takenBtn.textContent='تم'; takenBtn.className='btn small-btn';
    takenBtn.style.marginLeft='8px'; takenBtn.addEventListener('click', ()=>{
      addLog(`أخذ الدواء: ${m.name}`); stopRingingAlarm(); playVoiceReminder(`تم أخذ ${m.name} بنجاح`); beep(1200,0.05);
      li.style.opacity='0.5';
    });
    const rm = document.createElement('button'); rm.textContent='حذف'; rm.className='btn danger small-btn';
    rm.addEventListener('click', ()=> { meds.splice(idx,1); saveMeds(); renderMeds(); addLog(`حذف الدواء: ${m.name}`); });
    actions.appendChild(takenBtn); actions.appendChild(rm);
    li.appendChild(actions); medListEl.appendChild(li);
  });
}
function saveMeds(){ localStorage.setItem('meds_v4', JSON.stringify(meds)); }
document.getElementById('addMedBtn').addEventListener('click', ()=>{
  const medNameInput = document.getElementById('medName');
  const name = medNameInput.value.trim();
  const time = document.getElementById('medTime').value;
  if(!name) return alert('اكتب اسم الدواء');
  
  alarmRing.play().then(() => {
    alarmRing.pause();
    alarmRing.currentTime = 0;
  }).catch(()=>{});
  
  meds.push({name, time, notified:false});
  saveMeds(); renderMeds(); addLog(`أضف دواء: ${name}`);
  medNameInput.value=''; document.getElementById('medTime').value=''; medNameInput.placeholder = '✅ تم الإضافة بنجاح!';
  setTimeout(()=> medNameInput.placeholder='اسم الدواء', 1500);
  beep(1000,0.06);
});
document.getElementById('clearMedsBtn').addEventListener('click', ()=> { if(confirm('مسح كل الأدوية؟')){ meds=[]; saveMeds(); renderMeds(); addLog('مسح كل الأدوية'); beep(600,0.06); }});
renderMeds();

/* ---------- Smart reminder ---------- */
setInterval(checkMedsDue, 30*1000);
function checkMedsDue(){
  const now = new Date();
  const currentMinute = now.getHours()*60 + now.getMinutes();
  const today = now.toISOString().slice(0,10);
  meds.forEach((m)=>{
    if(!m.time) return;
    const [h,min] = m.time.split(':').map(Number);
    if(isNaN(h)) return;
    const targetMinute = h*60 + min;
    if(Math.abs(currentMinute - targetMinute) <= 1){
      const lastNotifiedDate = m.lastNotified ? m.lastNotified.slice(0,10) : '';
      if(lastNotifiedDate !== today){
        showMedicationNotification(m.name);
        addLog(`تذكير: ${m.name}`);
        m.lastNotified = now.toISOString(); saveMeds();
      }
    }
  });
}

/* ---------- Vitals (kept) ---------- */
let vitals = JSON.parse(localStorage.getItem('vitals_v1') || '[]');
const vitalsLogList = document.getElementById('vitalsLogList');
function renderVitals(){
  vitalsLogList.innerHTML = '';
  if(!vitals.length){ vitalsLogList.innerHTML = '<li class="muted">لا توجد قراءات مسجلة بعد.</li>'; return; }
  vitals.sort((a,b)=> new Date(b.time) - new Date(a.time));
  vitals.forEach((v)=>{
    const date = new Date(v.time).toLocaleDateString();
    const time = new Date(v.time).toLocaleTimeString([], {hour:'2-digit', minute:'2-digit'});
    let content = `<div>${date} ${time} —`;
    if(v.bpSys && v.bpDia) content += ` الضغط: ${v.bpSys}/${v.bpDia}`;
    if(v.sugar) content += ` | السكر: ${v.sugar}`;
    if(v.weight) content += ` | الوزن: ${v.weight} كجم`;
    content += '</div>';
    const li = document.createElement('li'); li.innerHTML = content;
    const deleteBtn = document.createElement('button'); deleteBtn.textContent='✕'; deleteBtn.className='icon-btn danger small-btn'; deleteBtn.style.color='var(--danger)'; deleteBtn.style.padding='4px';
    deleteBtn.addEventListener('click', ()=> { vitals.splice(vitals.findIndex(item=>item.time===v.time),1); saveVitals(); renderVitals(); addLog('حذف قراءة حيوية'); });
    li.appendChild(deleteBtn); vitalsLogList.appendChild(li);
  });
}
function saveVitals(){ localStorage.setItem('vitals_v1', JSON.stringify(vitals)); }
document.getElementById('saveVitalsBtn').addEventListener('click', ()=>{
  const bpSys = document.getElementById('bpSys').value;
  const bpDia = document.getElementById('bpDia').value;
  const sugar = document.getElementById('sugar').value;
  const weight = document.getElementById('weight').value;
  if(!bpSys && !bpDia && !sugar && !weight) return alert('يرجى إدخال قراءة واحدة على الأقل.');
  const newEntry = { time: new Date().toISOString(), bpSys: bpSys? Number(bpSys): null, bpDia: bpDia? Number(bpDia): null, sugar: sugar? Number(sugar): null, weight: weight? Number(weight): null };
  vitals.push(newEntry); saveVitals(); renderVitals(); addLog('إضافة قراءة حيوية جديدة');
  document.getElementById('bpSys').value=''; document.getElementById('bpDia').value=''; document.getElementById('sugar').value=''; document.getElementById('weight').value='';
  beep(1000,0.06);
});
document.getElementById('exportVitalsBtn').addEventListener('click', ()=>{
  const data = JSON.stringify(vitals, null, 2); const blob = new Blob([data], {type:'application/json'}); const url = URL.createObjectURL(blob); const a = document.createElement('a'); a.href=url; a.download=`Vitals_Log_${new Date().toISOString().slice(0,10)}.json`; a.click(); URL.revokeObjectURL(url);
  addLog('تصدير سجل القياسات الحيوية');
});
renderVitals();

/* ---------- Notes, Tips, Music, Breathing ---------- */
const notesBox = document.getElementById('notesBox');
const savedMsg = document.getElementById('savedMsg');
notesBox.value = localStorage.getItem('notes_v4') || '';
document.getElementById('saveNotesBtn').addEventListener('click', ()=>{ localStorage.setItem('notes_v4', notesBox.value); savedMsg.style.display='block'; setTimeout(()=> savedMsg.style.display='none',1300); addLog('حفظ ملاحظة'); });
document.getElementById('clearNotesBtn').addEventListener('click', ()=> { if(confirm('مسح الملاحظات؟')){ notesBox.value=''; localStorage.removeItem('notes_v4'); addLog('مسح الملاحظات'); }});

const tips = ["ابدأ يومك بابتسامة — يوم جديد، فرصة جديدة 🌟","كل خطوة صغيرة تقودك لنتيجة كبيرة — استمر 💪","ثقتك بنفسك بداية الشفاء — امنح نفسك وقتًا ❤️","افعل اليوم شيئًا صغيرًا من أجل صحتك — ستشعر بالفخر لاحقًا.","الصبر و الروتين هما مفتاح التحسن المستمر."];
const tipEl = document.getElementById('dailyTip');
function showRandomTip(){ if(tipEl) tipEl.textContent = tips[Math.floor(Math.random()*tips.length)]; }
document.getElementById('newTipBtn').addEventListener('click', ()=> { showRandomTip(); beep(900,0.04); });
document.getElementById('saveTipBtn').addEventListener('click', ()=> { localStorage.setItem('favTip', tipEl.textContent); alert('تم الحفظ'); addLog('حفظ نصيحة'); });
showRandomTip();

/* ---------- Natural music tracks ---------- */
const tracks = [
  "https://cdn.pixabay.com/download/audio/2021/09/06/audio_7302d6ce02.mp3",
  "https://cdn.pixabay.com/download/audio/2022/03/15/audio_6e9e792fc3.mp3",
  "https://cdn.pixabay.com/download/audio/2023/04/10/audio_4a4db6d205.mp3"
];
let curTrack = 0; let playing=false;
const playMusicBtn = document.getElementById('playMusicBtn'); const changeTrackBtn = document.getElementById('changeTrackBtn');
function setMusicTrack(index){
  curTrack = index % tracks.length;
  music.src = tracks[curTrack];
  music.load();
  music.volume = 0.25;
  if(playMusicBtn) playMusicBtn.title = `المسار الحالي: ${curTrack+1}`;
  if(playMusicBtn) playMusicBtn.textContent = '▶ تشغيل / إيقاف';
  playing = false;
}
playMusicBtn.addEventListener('click', ()=>{
  if(!music.src) setMusicTrack(curTrack);
  if(playing){ music.pause(); playing=false; playMusicBtn.textContent='▶ تشغيل / إيقاف'; beep(660,0.05); }
  else { music.play().then(()=>{ playing=true; playMusicBtn.textContent='❚❚ إيقاف مؤقت'; beep(1000,0.05); addLog(`تشغيل الموسيقى: المسار ${curTrack+1}`); }).catch(()=>{ alert('تعذر تشغيل الموسيقى تلقائيًا — اضغط داخل التطبيق لتشغيلها.'); }); }
});
changeTrackBtn.addEventListener('click', ()=>{ if(playing){ music.pause(); playing=false; playMusicBtn.textContent='▶ تشغيل / إيقاف'; } setMusicTrack(curTrack+1); addLog(`تغيير المسار إلى ${curTrack+1}`); });

setMusicTrack(0);

/* ---------- Calories DB (generated small) ---------- */
const baseFoods = [
  {name:"كشري", kcal:760},{name:"مكرونة", kcal:420},{name:"أرز أبيض", kcal:205},{name:"فول مدمس", kcal:340},
  {name:"طعمية", kcal:150},{name:"بيض مسلوق", kcal:78},{name:"سلطة خضراء", kcal:35},{name:"شيش طاووق", kcal:250},
  {name:"كفتة", kcal:280},{name:"محشي ورق عنب", kcal:320},{name:"ملوخية", kcal:180},{name:"شوربة عدس", kcal:160},
  {name:"برجر", kcal:520},{name:"بيتزا", kcal:285},{name:"بطاطس مقلية", kcal:365},{name:"فراخ مشوية", kcal:165},
  {name:"سمك مشوي", kcal:130},{name:"شاورما فراخ", kcal:450},{name:"شاورما لحم", kcal:500},{name:"رغيف عيش بلدي", kcal:150},
  {name:"تفاحة", kcal:95},{name:"موز", kcal:105},{name:"برتقال", kcal:62},{name:"رز بلبن", kcal:230}
];
function normalizeText(s){ if(!s) return ''; return s.normalize('NFKC').toLowerCase().replace(/[\u064B-\u0652]/g,'').replace(/[^\w\u0600-\u06FF\s()-]/g,'').replace(/\s+/g,' ').trim(); }
let foodsDb = [];
baseFoods.forEach(f => foodsDb.push({ name: f.name, kcal: f.kcal, _n: normalizeText(f.name) }));
const variants = ["حصة","صغيرة","كبيرة","100 جرام","200 جرام","لشخص","(وجبة)","نصف حصة","1 كوب","قطع"];
let genIdx = 0;
while(foodsDb.length < 2000 && genIdx < 8000){
  const base = baseFoods[genIdx % baseFoods.length];
  const suf = variants[genIdx % variants.length];
  const times = Math.floor(genIdx / baseFoods.length);
  const extra = times ? ` ${times+1}` : '';
  const newName = `${base.name} ${suf}${extra}`.trim();
  if(!foodsDb.some(x => x.name === newName)){
    let kcal = base.kcal;
    if(newName.includes('100 جرام')) kcal = Math.round(base.kcal * 0.8);
    if(newName.includes('200 جرام')) kcal = Math.round(base.kcal * 1.6);
    if(newName.includes('صغيرة')) kcal = Math.round(base.kcal * 0.6);
    if(newName.includes('كبيرة')) kcal = Math.round(base.kcal * 1.3);
    foodsDb.push({ name: newName, kcal, _n: normalizeText(newName) });
  }
  genIdx++;
}
console.log('foodsDb size:', foodsDb.length);

function parseInputWithQuantity(input){
  input = (input||'').trim();
  if(!input) return { name:'', qty:1 };
  let qty = 1; let name = input;
  let m = input.match(/^(.*?)[\s×xX*]*([\d]+(?:[.,]\d+)?)\s*$/);
  if(m){ name = m[1].trim(); qty = Number(m[2].replace(',', '.')) || 1; }
  else { m = input.match(/^([\d]+(?:[.,]\d+)?)\s+(.*)$/); if(m){ qty = Number(m[1].replace(',', '.')) || 1; name = m[2].trim(); } }
  return { name, qty };
}
function searchFoodsRaw(query, limit=10){
  if(!query) return [];
  const q = normalizeText(query);
  const starts = foodsDb.filter(f => f._n.startsWith(q));
  const includes = foodsDb.filter(f => !f._n.startsWith(q) && f._n.includes(q));
  return starts.concat(includes).slice(0, limit);
}

/* calories UI */
const calInput = document.getElementById('calInput');
const calResultEl = document.getElementById('calResult');
const calcBtn = document.getElementById('calcBtn');
const clearCalcBtn = document.getElementById('clearCalcBtn');

function renderCalorieResultText(rawText){
  const parsed = parseInputWithQuantity(rawText);
  const name = parsed.name; const qty = parsed.qty || 1;
  if(!name){ calResultEl.textContent = 'اكتب اسم الأكلة...'; return; }
  const matches = searchFoodsRaw(name, 12);
  if(!matches.length){ calResultEl.textContent = 'الأكلة غير موجودة، جرّب اسم آخر.'; return; }
  const best = matches[0]; const total = Math.round(best.kcal * qty);
  const others = matches.map(m => `${m.name} — ${m.kcal} kcal`).join(' ; ');
  calResultEl.innerHTML = `<div class="result-item">${best.name} = ${best.kcal} kcal × ${qty} = <strong>${total} kcal</strong></div><div style="margin-top:8px;color:var(--muted);font-size:13px;">نتائج مقترحة: ${others}</div>`;
  addLog(`حساب سعرات: ${rawText} → ${total} kcal`);
}
let calTimer = null;
if(calInput) calInput.addEventListener('input', ()=> { clearTimeout(calTimer); calTimer=setTimeout(()=> renderCalorieResultText(calInput.value), 220); });
if(calcBtn) calcBtn.addEventListener('click', ()=> renderCalorieResultText(calInput.value));
if(clearCalcBtn) clearCalcBtn.addEventListener('click', ()=> { calInput.value=''; calResultEl.textContent='النتيجة هنا'; });

/* ---------- Exercises (100 منزلية) ---------- */
const exerciseSelect = document.getElementById('exerciseSelect');
const exercisePrevBtn = document.getElementById('exercisePrevBtn');
const exerciseNextBtn = document.getElementById('exerciseNextBtn');
const exerciseNameEl = document.getElementById('exerciseName');
const exerciseDescEl = document.getElementById('exerciseDesc');
const watchExerciseBtn = document.getElementById('watchExerciseBtn');
const addToLogExerciseBtn = document.getElementById('addToLogExerciseBtn');
const exerciseCountEl = document.getElementById('exerciseCount');

const exercises100 = [
  {name:"المشي السريع", desc:"تمرين كارديو بسيط لرفع معدل ضربات القلب.", video:"https://www.youtube.com/embed/2L2lnxIcNmo"},
  {name:"بلانك (Plank)", desc:"تقوية عضلات البطن والظهر.", video:"https://www.youtube.com/embed/odADwWzHR24"},
  {name:"سكوات (Squats)", desc:"تمارين للساقين والأرداف.", video:"https://www.youtube.com/embed/4pKly2JojMw"},
  {name:"ضغط (Push-ups)", desc:"تقوية الصدر والذراعين.", video:"https://www.youtube.com/embed/2L2lnxIcNmo"},
  {name:"لانجز (Lunges)", desc:"توازن وتقوية الساقين.", video:"https://www.youtube.com/embed/SEfs5TJZ6Nk"},
  {name:"تمارين بطن (Crunches)", desc:"تمارين لعضلات البطن.", video:"https://www.youtube.com/embed/SEfs5TJZ6Nk"},
  {name:"إطالة الظهر", desc:"تمدد لطيف للظهر.", video:"https://www.youtube.com/embed/odADwWzHR24"},
  {name:"تمارين الكتف", desc:"حركات لتقوية الكتف.", video:"https://www.youtube.com/embed/4pKly2JojMw"},
  {name:"قفز الحبل", desc:"كارديو سريع لزيادة الحرق.", video:"https://www.youtube.com/embed/SEfs5TJZ6Nk"},
  {name:"تمارين توازن", desc:"يحسّن الاستقرار العام.", video:"https://www.youtube.com/embed/2L2lnxIcNmo"}
];
for(let j = exercises100.length + 1; j <= 100; j++){
  exercises100.push({
    name: `تمرين منزلي ${j}`,
    desc: `وصف مختصر للتمرين ${j} — مناسب في البيت بدون معدات.`,
    video: j % 4 === 0 ? "https://www.youtube.com/embed/odADwWzHR24" :
           j % 4 === 1 ? "https://www.youtube.com/embed/SEfs5TJZ6Nk" :
           j % 4 === 2 ? "https://www.youtube.com/embed/4pKly2JojMw" :
                         "https://www.youtube.com/embed/2L2lnxIcNmo"
  });
}

function populateExerciseSelect(){
  exerciseSelect.innerHTML = '';
  exercises100.forEach((ex, idx) => {
    const opt = document.createElement('option');
    opt.value = String(idx);
    opt.textContent = `${idx+1}. ${ex.name}`;
    exerciseSelect.appendChild(opt);
  });
  exerciseCountEl.textContent = String(exercises100.length);
}
populateExerciseSelect();

function showSelectedExercise(idx){
  const ex = exercises100[idx];
  if(!ex) return;
  exerciseSelect.value = String(idx);
  exerciseNameEl.textContent = `${idx+1}. ${ex.name}`;
  exerciseDescEl.textContent = ex.desc;
  watchExerciseBtn.dataset.video = ex.video;
}
exerciseSelect.addEventListener('change', ()=> {
  const idx = Number(exerciseSelect.value);
  showSelectedExercise(idx);
});
exercisePrevBtn.addEventListener('click', ()=> {
  let idx = Number(exerciseSelect.value || 0);
  idx = Math.max(0, idx-1);
  showSelectedExercise(idx);
});
exerciseNextBtn.addEventListener('click', ()=> {
  let idx = Number(exerciseSelect.value || 0);
  idx = Math.min(exercises100.length-1, idx+1);
  showSelectedExercise(idx);
});

watchExerciseBtn.addEventListener('click', ()=> {
  const url = watchExerciseBtn.dataset.video;
  if(!url) return alert('رابط الفيديو غير متوفر');
  iframe.src = url + '?rel=0&autoplay=1';
  if(typeof videoDialog.showModal === 'function'){ videoDialog.showModal(); addLog('فتح فيديو تمرين'); }
  else window.open(url, '_blank');
});
const closeVideoBtn = document.getElementById('closeVideo');
if(closeVideoBtn) closeVideoBtn.addEventListener('click', ()=> { iframe.src=''; videoDialog.close(); });

addToLogExerciseBtn.addEventListener('click', ()=> {
  const txt = exerciseNameEl.textContent || 'تمرين منزلي';
  addLog(`تمرين: ${txt}`);
  alert('تم إضافة التمرين إلى السجل');
});

showSelectedExercise(0);

/* ---------- Hospital & Maps ---------- */
document.getElementById('findHospitalBtn').addEventListener('click', ()=>{
  if(!navigator.geolocation) return alert('الموقع غير مدعوم');
  navigator.geolocation.getCurrentPosition(pos=>{
    const lat=pos.coords.latitude; const lon=pos.coords.longitude;
    const url = `https://www.google.com/maps/search/مستشفى+أو+صيدلية+قريبة/@${lat},${lon},14z`;
    window.open(url, '_blank'); addLog('بحث عن مستشفى/صيدلية');
  }, err => alert('تعذّر الحصول على الموقع: رجاءً السماح بالوصول'));
});
document.getElementById('openMapsBtn').addEventListener('click', ()=> window.open('https://www.google.com/maps/', '_blank'));

/* ---------- Activity log ---------- */
let activity = JSON.parse(localStorage.getItem('activity_v1') || '[]');
const activityEl = document.getElementById('activityLog');
function addLog(text){ const entry={text, time: new Date().toISOString()}; activity.unshift(entry); if(activity.length>200) activity.pop(); localStorage.setItem('activity_v1', JSON.stringify(activity)); renderActivity(); }
function renderActivity(){ activityEl.innerHTML=''; if(!activity.length) activityEl.innerHTML = '<li class="muted">لا يوجد نشاط بعد.</li>'; activity.forEach(a=>{ const li=document.createElement('li'); li.textContent = `${new Date(a.time).toLocaleDateString()} ${new Date(a.time).toLocaleTimeString()} — ${a.text}`; activityEl.appendChild(li); }); }
document.getElementById('clearHistoryBtn').addEventListener('click', ()=> { if(confirm('مسح السجل؟')){ activity=[]; localStorage.removeItem('activity_v1'); renderActivity(); }});
document.getElementById('exportBtn').addEventListener('click', ()=> { const blob=new Blob([JSON.stringify(activity, null, 2)],{type:'application/json'}); const url=URL.createObjectURL(blob); const a=document.createElement('a'); a.href=url; a.download='activity.json'; a.click(); URL.revokeObjectURL(url); });

/* ---------- Breathing ---------- */
let breathInterval=null;
document.getElementById('startBreathBtn').addEventListener('click', ()=> startBreathing(4,4,4,3));
document.getElementById('stopBreathBtn').addEventListener('click', stopBreathing);
function startBreathing(inhale, hold, exhale, cycles=3){
  if(breathInterval) stopBreathing();
  let cycle=0; const status=document.getElementById('breathingText'); let step=0; let timer=inhale;
  status.textContent = `اشهيق ${timer}s`; addLog('بدء تمرين التنفس');
  breathInterval = setInterval(()=> {
    timer--;
    beep(step===0?440:(step===1?500:380),0.05);
    if(timer<=0){
      if(step===0){ step=1; timer=hold; status.textContent=`احبس ${timer}s`; }
      else if(step===1){ step=2; timer=exhale; status.textContent=`ازفر ${timer}s`; }
      else { cycle++; if(cycle>=cycles){ stopBreathing(); status.textContent='انتهى التمرين'; addLog('انتهى تمرين التنفس'); return; } step=0; timer=inhale; status.textContent=`اشهيق ${timer}s`; }
    } else {
      if(step===0) status.textContent=`اشهيق ${timer}s`;
      else if(step===1) status.textContent=`احبس ${timer}s`;
      else status.textContent=`ازفر ${timer}s`;
    }
  },1000);
}
function stopBreathing(){ clearInterval(breathInterval); breathInterval=null; document.getElementById('breathingText').textContent='تم الإيقاف'; }

/* ---------- AI Chat (متطور) ---------- */
const chatWindow = document.getElementById('chatWindow');
const chatInput = document.getElementById('chatInput');
const sendChatBtn = document.getElementById('sendChatBtn');
const voiceChatBtn = document.getElementById('voiceChatBtn');
const googleSearchBtn = document.getElementById('googleSearchBtn');
const quickButtons = document.querySelectorAll('.quick-buttons .quick');

let chatHistory = JSON.parse(localStorage.getItem('ai_chat_history_v1') || '[]');

function appendMessage(text, who='bot'){
  const div = document.createElement('div');
  div.className = `msg ${who==='user' ? 'user' : 'bot'}`;
  div.innerHTML = text.replace(/\n/g, '<br>');
  chatWindow.appendChild(div);
  chatWindow.scrollTop = chatWindow.scrollHeight;
}
function renderChatHistory(){ chatWindow.innerHTML=''; chatHistory.forEach(m => appendMessage(m.text, m.who)); }
renderChatHistory();
function pushChatHistory(text, who){ chatHistory.push({text, who, time: new Date().toISOString()}); if(chatHistory.length > 300) chatHistory.shift(); localStorage.setItem('ai_chat_history_v1', JSON.stringify(chatHistory)); }

function isEmergencySymptoms(text){
  if(!text) return false;
  const q = text.toLowerCase();
  const arr = ['صعوبة في التنفس','ضيق نفس','ألم صدر','فقدان الوعي','إغماء','نزيف','تشنجات','تغير في الوعي','خطر','لا يستجيب'];
  return arr.some(k => q.includes(k) || q.includes(k.toLowerCase()));
}

const conditionDatabase = [
  {keys:['صداع','راس يوجع','صداع نصفي','migraine'], reply: {
      summary: 'الصداع له أسباب عدة: توتر، صداع نصفي، ضغط، جفاف أو عوامل أخرى.',
      advice: 'جرّب شرب ماء، راحة في مكان مظلم، تجنب الإجهاد. راجع الطبيب لو الأعراض شديدة أو مصحوبة بترنح أو قيء مستمر.',
      note: 'معلومات عامة فقط.'
  }},
  {keys:['سعال','كحة','بلغم'], reply: {
      summary: 'السعال قد يكون فيروسيًا أو تحسسيًا أو بكتيريًا.',
      advice: 'البقاء رطبًا، استعمل مرطّب هواء، راجع الطبيب لو ضيق تنفس أو حمى عالية.',
      note: 'معلومات عامة فقط.'
  }},
  {keys:['اسهال','قيء','غثيان'], reply: {
      summary: 'الإسهال والقيء يمكن أن يسببا فقد سوائل.',
      advice: 'اشرب محاليل تعويضية وتجنّب المأكولات الدهنية. راجع الطبيب لو استمر أو ظهر دم أو علامات جفاف.',
      note: 'معلومات عامة فقط.'
  }}
];

function generateAIReply(userText){
  const q = (userText||'').trim();
  if(!q) return "من فضلك اكتب سؤالك أو صف الأعراض.";
  if(isEmergencySymptoms(q)){
    return "تحذير: أعراض قد تكون طارئة — توجّه فورًا لأقرب طوارئ أو اتصل بخدمة الطوارئ المحلية. هذا تحذير عام وليس بديلاً عن التقييم الطبي.";
  }
  if(/أفضل دواء|أنسب دواء|what is the best drug|best medication|أفضل علاج/i.test(q)){
    return "لا يمكن تقديم وصفة دوائية شخصية هنا. أقدّم معلومات عامة عن فئات الأدوية الممكنة أو إجراءات أولية آمنة. لو تحب، اشرح الأعراض بالتفصيل أو اسأل عن فئة دوائية عامة.";
  }
  for(const item of conditionDatabase){
    for(const k of item.keys){
      if(q.toLowerCase().includes(k)){
        const r = item.reply;
        return `${r.summary}\n\nنصيحة عملية: ${r.advice}\n\nملاحظة: ${r.note}\n\nهل تريد أن أبحث لك في الإنترنت أو أعطيك أسئلة تسأل الطبيب؟`;
      }
    }
  }
  const medMatch = q.match(/(?:دواء|عقار|معلومات عن|حول|what about)\s+(.+)/i);
  if(medMatch && medMatch[1]){
    const medName = medMatch[1].trim();
    return `طلبت معلومات عامة عن "${medName}". أستطيع البحث لك في الويب (مواقع موثوقة) أو أقدّم ملخصًا عامًا إن رغبت. تذكّر: لا نعطي وصفات دوائية هنا.`;
  }
  return "سؤال مهم — ممكن توضح أكثر: متى بدأت الأعراض؟ هل هناك حمى؟ هل تتناول أدوية حالياً؟ كلما أعطيت تفاصيل أوضح أقدر أقدّم نصيحة عامة أدق.";
}

function handleSendChat(){
  const text = chatInput.value.trim();
  if(!text) return;
  appendMessage(text, 'user'); pushChatHistory(text, 'user');
  chatInput.value = '';
  appendMessage('...جاري الفحص', 'bot');
  setTimeout(()=>{
    const nodes = chatWindow.querySelectorAll('.msg.bot');
    if(nodes.length) nodes[nodes.length-1].remove();
    const reply = generateAIReply(text);
    appendMessage(reply, 'bot'); pushChatHistory(reply, 'bot'); addLog(`AI Chat: ${text}`);
    if('speechSynthesis' in window){
      const u = new SpeechSynthesisUtterance(reply);
      u.lang = 'ar-SA'; u.rate = 0.95;
      window.speechSynthesis.cancel(); window.speechSynthesis.speak(u);
    }
  }, 600);
}
sendChatBtn.addEventListener('click', handleSendChat);
chatInput.addEventListener('keydown', (e)=> { if(e.key === 'Enter') handleSendChat(); });
quickButtons.forEach(b=> b.addEventListener('click', ()=> { chatInput.value = b.dataset.q; chatInput.focus(); }));

voiceChatBtn.addEventListener('click', ()=>{
  const SpeechRecognition = window.SpeechRecognition || window.webkitSpeechRecognition;
  if(!SpeechRecognition) return alert('التعرّف الصوتي غير مدعوم في متصفحك.');
  const rec = new SpeechRecognition(); rec.lang='ar-SA'; rec.interimResults=false; rec.maxAlternatives=1;
  voiceChatBtn.textContent = '...استمع';
  rec.onresult = (e) => {
    const txt = e.results[0][0].transcript;
    voiceChatBtn.textContent = '🎤';
    chatInput.value = txt;
    handleSendChat();
  };
  rec.onerror = () => { voiceChatBtn.textContent = '🎤'; alert('حدث خطأ في التعرف الصوتي'); };
  rec.start();
});

googleSearchBtn.addEventListener('click', ()=> {
  const q = (chatInput.value || '').trim();
  if(!q) return alert('اكتب نص البحث في مربع الدردشة أولاً.');
  const url = `https://www.google.com/search?q=${encodeURIComponent(q)}`;
  window.open(url, '_blank');
});

/* ---------- Init ---------- */
function initAll(){
  meds = JSON.parse(localStorage.getItem('meds_v4') || '[]'); renderMeds();
  vitals = JSON.parse(localStorage.getItem('vitals_v1') || '[]'); renderVitals();
  notesBox.value = localStorage.getItem('notes_v4') || '';
  setMusicTrack(0);
  activity = JSON.parse(localStorage.getItem('activity_v1') || '[]'); renderActivity();
  const fav = localStorage.getItem('favTip'); if(fav) tipEl.textContent = fav; else showRandomTip();
  autoDark(); requestNotificationPermission();
  renderChatHistory();
}

if(appEl && !introEl.classList.contains('hidden')) initAll();