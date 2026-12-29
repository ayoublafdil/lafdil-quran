/* مصحف كامل مع اختيار سورة من نافذة عائمة ومتابعة صوتية مرنة */
(() => {
"use strict";
const API="https://api.alquran.cloud/v1/quran/quran-uthmani";
const $=id=>document.getElementById(id), digits="٠١٢٣٤٥٦٧٨٩";
const shell=document.querySelector(".mushaf-shell");
let surahs=[],active=null,flat=[],cursor=0,fontSize=30;
let recognition=null,wanted=false,restartTimer=null,finalResultIndex=0,lastInterim="";
let indexedStarts=[],voiceLocated=false,lastSwitchAt=0;

function normalize(text){
 return (text||"").normalize("NFKC")
  .replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640]/g,"")
  .replace(/[أإآٱ]/g,"ا").replace(/[ؤ]/g,"و").replace(/[ئ]/g,"ي")
  .replace(/[ة]/g,"ه").replace(/[ى]/g,"ي")
  .replace(/[ـ۞۩]/g," ").replace(/[^\u0621-\u064A\s]/g," ")
  .replace(/\s+/g," ").trim();
}
const digit=n=>String(n).replace(/\d/g,d=>digits[+d]);
function editDistance(a,b){
 const prev=Array.from({length:b.length+1},(_,i)=>i);
 for(let i=1;i<=a.length;i++){let diagonal=prev[0];prev[0]=i;
  for(let j=1;j<=b.length;j++){const old=prev[j];prev[j]=Math.min(prev[j]+1,prev[j-1]+1,diagonal+(a[i-1]===b[j-1]?0:1));diagonal=old;}
 }return prev[b.length];
}
function similarity(a,b){if(!a||!b)return 0;return 1-editDistance(a,b)/Math.max(a.length,b.length);}
function wordMatch(spoken,target){
 if(spoken===target)return 1;
 const score=similarity(spoken,target);
 return score>=(Math.max(spoken.length,target.length)<=3?.67:.72)?score:0;
}
function buildIndex(){
 indexedStarts=[];
 surahs.forEach(s=>s.ayahs.forEach((ayah,ai)=>{
  const words=ayah.words.map(w=>w.normal);
  if(words.length)indexedStarts.push({surah:s,ayah:ai,words:words.slice(0,5),surahStart:ai===0});
 }));
}
function buildFlat(){
 flat=[];if(!active)return;
 active.ayahs.forEach((ayah,ai)=>ayah.words.forEach((w,wi)=>flat.push({...w,ai,wi,element:null})));
}
function render(){
 if(!active)return;
 $("surahName").textContent=active.name;
 $("surahMeta").textContent=active.numberOfAyahs+" آية • "+(active.revelationType==="Meccan"?"مكية":"مدنية");
 $("basmala").hidden=active.number===9||active.number===1;
 const host=$("quranText");host.replaceChildren();
 const frag=document.createDocumentFragment();
 active.ayahs.forEach((ayah,ai)=>{
  const line=document.createElement("span");line.className="ayah";line.dataset.ayah=ai;
  ayah.words.forEach((word,wi)=>{
   const span=document.createElement("span");span.className="word";span.textContent=word.text;
   const item=flat.find(x=>x.ai===ai&&x.wi===wi);if(item)item.element=span;
   line.append(span,document.createTextNode(" "));
  });
  const marker=document.createElement("span");marker.className="ayah-number";marker.textContent="۝"+digit(ai+1);line.append(marker,document.createTextNode(" "));
  frag.append(line);
 });
 host.append(frag);paint(false);
}
function paint(scroll=true){
 flat.forEach((w,i)=>{if(w.element){w.element.classList.toggle("done",i<cursor);w.element.classList.toggle("current",i===cursor);}});
 const current=flat[cursor];
 if(current?.element&&scroll)current.element.scrollIntoView({behavior:"smooth",block:"center"});
 if(current)$("surahMeta").textContent=active.numberOfAyahs+" آية • "+(active.revelationType==="Meccan"?"مكية":"مدنية")+" • الآية "+digit(current.ai+1)+"، الكلمة "+digit(current.wi+1);
}
function setSurah(surah,ayah=0,word=0){
 active=surah;buildFlat();cursor=flat.findIndex(x=>x.ai===ayah&&x.wi===word);if(cursor<0)cursor=0;
 render();shell.scrollTo({top:0,behavior:"smooth"});
}
function openSurahModal(){
 $("surahModal").hidden=false;$("toolsPanel").hidden=true;
 $("surahSearch").value="";renderSurahList("");setTimeout(()=>$("surahSearch").focus(),40);
}
function closeSurahModal(){$("surahModal").hidden=true;}
function renderSurahList(query){
 const host=$("surahList"),q=normalize(query);host.replaceChildren();
 surahs.filter(s=>!q||normalize(s.name).includes(q)||String(s.number).includes(q)).forEach(s=>{
  const b=document.createElement("button");b.type="button";b.className="surah-option";b.setAttribute("role","option");
  const n=document.createElement("span");n.className="surah-index";n.textContent=digit(s.number);
  const name=document.createElement("span");name.textContent=s.name;
  b.append(n,name);b.addEventListener("click",()=>{setSurah(s);closeSurahModal();});host.append(b);
 });
 if(!host.childElementCount){const empty=document.createElement("p");empty.textContent="لا توجد سورة بهذا الاسم.";host.append(empty);}
}
$("surahOpen").addEventListener("click",openSurahModal);
$("modalClose").addEventListener("click",closeSurahModal);
$("surahModal").addEventListener("click",e=>{if(e.target===$("surahModal"))closeSurahModal();});
$("surahSearch").addEventListener("input",e=>renderSurahList(e.target.value));
document.addEventListener("keydown",e=>{if(e.key==="Escape"){closeSurahModal();$("toolsPanel").hidden=true;}});
$("toolsToggle").addEventListener("click",()=>{$("toolsPanel").hidden=!$("toolsPanel").hidden;$("toolsToggle").setAttribute("aria-expanded",String(!$("toolsPanel").hidden));});
$("closeTools").addEventListener("click",()=>$("toolsPanel").hidden=true);
function setFontSize(n){fontSize=Math.max(22,Math.min(44,n));document.documentElement.style.setProperty("--font-size",fontSize+"px");$("fontSizeValue").value=fontSize;}
$("fontDown").addEventListener("click",()=>setFontSize(fontSize-2));$("fontUp").addEventListener("click",()=>setFontSize(fontSize+2));
$("themeToggle").addEventListener("click",()=>{const night=document.body.classList.toggle("night");$("themeToggle").textContent=night?"☀ الوضع النهاري":"☾ الوضع الليلي";document.querySelector('meta[name="theme-color"]').content=night?"#121212":"#FAF6EB";});

function locateBeginning(tokens){
 if(tokens.length<2)return null;
 let best=null;
 for(const entry of indexedStarts){
  const limit=Math.min(4,tokens.length,entry.words.length);let score=0,matched=0;
  for(let i=0;i<limit;i++){const m=wordMatch(tokens[i],entry.words[i]);if(m){score+=m;matched++;}else break;}
  if(matched<2)continue;
  score=score/matched+(entry.surahStart?.035:0)+(entry.ayah===0?.025:0)+Math.min(matched,4)*.012;
  if(!best||score>best.score)best={...entry,matched,score};
 }
 return best&&best.score>=.72?best:null;
}
function locateNewSurah(tokens){
 if(tokens.length<2)return null;let best=null;
 for(const s of surahs){
  if(s===active)continue;
  const words=s.ayahs[0]?.words.map(w=>w.normal)||[];let matched=0,score=0;
  for(let i=0;i<Math.min(3,tokens.length,words.length);i++){const m=wordMatch(tokens[i],words[i]);if(!m)break;matched++;score+=m;}
  if(matched>=2){score=score/matched;if(!best||score>best.score)best={surah:s,matched,score};}
 }
 return best&&best.score>=.74?best:null;
}
function findNext(token){
 if(!active||cursor>=flat.length)return false;
 let best=null;
 for(let i=cursor;i<Math.min(flat.length,cursor+5);i++){
  const score=wordMatch(token,flat[i].normal);
  if(score&&(!best||score>best.score))best={i,score};
 }
 if(!best)return false;
 cursor=best.i+1;paint();return true;
}
function setVoiceStatus(message){$("voiceStatus").textContent=message;}
function processTokens(tokens){
 if(!tokens.length)return;
 // عند تشغيل الميكروفون نعيد تحديد موضع البداية من القرآن كله، حتى لو كانت سورة الفاتحة ظاهرة افتراضياً.
 if(!voiceLocated){
  const found=locateBeginning(tokens);
  if(found){
   setSurah(found.surah,found.ayah,0);voiceLocated=true;
   for(let i=0;i<found.matched;i++)findNext(tokens[i]);
   setVoiceStatus("تم تحديد سورة "+found.surah.name+" وموضع القراءة تلقائياً");
  }
  return;
 }
 const switchCandidate=locateNewSurah(tokens.slice(-4));
 if(switchCandidate&&switchCandidate.score>=.82&&Date.now()-lastSwitchAt>4500){
  lastSwitchAt=Date.now();setSurah(switchCandidate.surah,0,0);
  for(let i=0;i<switchCandidate.matched;i++)findNext(tokens[tokens.length-switchCandidate.matched+i]);
  setVoiceStatus("انتقلت تلقائياً إلى سورة "+switchCandidate.surah.name);return;
 }
 let moved=0;
 for(const token of tokens){if(findNext(token))moved++;}
 if(moved)setVoiceStatus("تتبع القراءة… "+active.name+" · الآية "+digit((flat[Math.max(0,cursor-1)]?.ai||0)+1));
}
function processRecognitionEvent(event){
 // نعالج النتائج النهائية مرة واحدة، ونسمح للنتيجة المؤقتة بالتغير دون مضاعفة الكلمات.
 let fresh=[];
 for(let i=finalResultIndex;i<event.results.length;i++){
  const result=event.results[i];if(result.isFinal&&result[0]?.transcript)fresh.push(...normalize(result[0].transcript).split(" ").filter(Boolean));
 }
 const finals=event.results;let nextFinal=finalResultIndex;
 while(nextFinal<finals.length&&finals[nextFinal].isFinal)nextFinal++;
 finalResultIndex=nextFinal;
 if(fresh.length)processTokens(fresh);

 let interim="";
 for(let i=event.results.length-1;i>=finalResultIndex;i--){
  if(event.results[i]?.[0]?.transcript){interim=normalize(event.results[i][0].transcript);break;}
 }
 if(interim&&interim!==lastInterim){
  const old=lastInterim.split(" ").filter(Boolean),now=interim.split(" ").filter(Boolean);
  let common=0;while(common<old.length&&common<now.length&&old[common]===now[common])common++;
  const delta=now.slice(common);if(delta.length)processTokens(delta);
  lastInterim=interim;
 }
}
function startMic(){
 voiceLocated=false;lastSwitchAt=0;
 const Speech=window.SpeechRecognition||window.webkitSpeechRecognition;
 if(!Speech){setVoiceStatus("المتصفح لا يدعم التعرف الصوتي؛ جرّب Chrome.");return;}
 wanted=true;$("micButton").classList.add("on");$("micButton").setAttribute("aria-pressed","true");setVoiceStatus("أستمع… ابدأ من أي آية دون اختيار سورة");
 const launch=()=>{if(!wanted)return;try{
  recognition=new Speech();recognition.lang="ar-SA";recognition.continuous=true;recognition.interimResults=true;recognition.maxAlternatives=3;
  finalResultIndex=0;lastInterim="";
  recognition.onresult=processRecognitionEvent;
  recognition.onerror=e=>{if(e.error==="not-allowed"){wanted=false;stopMicUI();setVoiceStatus("اسمح بالوصول إلى الميكروفون من إعدادات المتصفح.");}};
  recognition.onend=()=>{recognition=null;if(wanted){clearTimeout(restartTimer);restartTimer=setTimeout(launch,300);}else stopMicUI();};
  recognition.start();
 }catch(e){if(wanted){clearTimeout(restartTimer);restartTimer=setTimeout(launch,700);}}};
 launch();
}
function stopMicUI(){$("micButton").classList.remove("on");$("micButton").setAttribute("aria-pressed","false");}
function stopMic(){wanted=false;clearTimeout(restartTimer);if(recognition){try{recognition.onend=null;recognition.stop();}catch(e){}recognition=null;}stopMicUI();setVoiceStatus("المتابعة الصوتية متوقفة");}
$("micButton").addEventListener("click",()=>wanted?stopMic():startMic());

async function loadQuran(){
 try{
  setVoiceStatus("جارٍ تحميل نص القرآن وبناء فهرس البحث الصوتي…");
  const response=await fetch(API);if(!response.ok)throw new Error("network");
  const data=await response.json();if(data.code!==200||!data.data?.surahs)throw new Error("invalid data");
  surahs=data.data.surahs.map(s=>({...s,ayahs:s.ayahs.map(a=>({text:a.text,words:a.text.replace(/[۞۩]/g,"").trim().split(/\s+/).filter(Boolean).map(text=>({text,normal:normalize(text)}))}))}));
  buildIndex();const requested=Number(new URLSearchParams(location.search).get("surah"))||1;
  setSurah(surahs[Math.min(114,Math.max(1,requested))-1]);
  renderSurahList("");setVoiceStatus("المصحف جاهز. اضغط الميكروفون وابدأ القراءة من أي موضع.");
 }catch(e){$("quranText").hidden=true;$("errorMessage").hidden=false;setVoiceStatus("تعذر تحميل القرآن؛ تحقق من اتصال الإنترنت.");console.error(e);}
}
window.addEventListener("beforeunload",stopMic);
loadQuran();
})();