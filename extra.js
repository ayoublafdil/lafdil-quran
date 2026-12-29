const J=async u=>{const r=await fetch(u);if(!r.ok)throw 0;return r.json()};
const nameOf=k=>k.split('|')[1];
const back=()=>el('button','رجوع','full').onclick=home;
let reciters;
async function listen(key){
  app.innerHTML='';el('h1','استمع: سورة '+nameOf(key));const msg=el('p','جارٍ تحميل قائمة القراء...');back();
  try{
    reciters=reciters||(await J('https://mp3quran.net/api/v3/reciters?language=ar')).reciters;
    const n=String(parseInt(key)),sel=el('select');sel.setAttribute('aria-label','القارئ');
    reciters.forEach(r=>r.moshaf.forEach(m=>{if(m.surah_list.split(',').includes(n))sel.add(new Option(r.name+'، '+m.name,m.server))}));
    const au=el('audio','','full');au.controls=true;au.style.width='100%';
    const lab=el('p'),loop=el('input','','',lab);loop.type='checkbox';loop.style.width='auto';lab.append(' تكرار السورة للحفظ');
    loop.onchange=()=>au.loop=loop.checked;
    const set=()=>au.src=sel.value+n.padStart(3,'0')+'.mp3';sel.onchange=set;set();
    msg.textContent=sel.length+' تلاوة متاحة. المصدر: mp3quran.net';
  }catch(e){msg.textContent='تعذر تحميل القراء. تأكد من الإنترنت.'}
}
async function tafsir(key,btn){
  if(!await ensure(key,btn))return;
  app.innerHTML='';el('h1','تفسير سورة '+nameOf(key));const msg=el('p','جارٍ تحميل التفسير...');back();
  try{
    const t=(await J('https://api.alquran.cloud/v1/surah/'+parseInt(key)+'/ar.muyassar')).data.ayahs;
    msg.textContent='التفسير الميسر (مجمع الملك فهد)، عبر Al Quran Cloud. اضغط على الآية.';
    all()[key].split('|').forEach((a,i)=>{const d=el('details','','opt');el('summary',a+' ('+(i+1)+')','',d);el('p',t[i]?t[i].text:'','',d)});
    el('p','فوائدي من السورة (تُحفظ على هاتفك):');
    const n=el('textarea');n.rows=5;
    try{n.value=localStorage.getItem('note'+parseInt(key))||''}catch(e){}
    n.oninput=()=>{try{localStorage.setItem('note'+parseInt(key),n.value)}catch(e){}};
    back();
  }catch(e){msg.textContent='تعذر تحميل التفسير. تأكد من الإنترنت.'}
}
function speed(){
  if(!Object.keys(all()).length)return alert('اتصل بالإنترنت وافتح سورة أولاً.');
  let score=0,left=60;
  app.innerHTML='';el('h1','تحدي الدقيقة');const info=el('p'),box=el('div');back();
  const show=()=>info.textContent='الوقت: '+left+'ث، النقاط: '+score;
  const next=()=>{
    box.innerHTML='';const k=mix(Object.keys(all()))[0],v=all()[k].split('|'),i=Math.random()*(v.length-1)|0;
    el('p','سورة '+nameOf(k)+': ما بعد الآية '+(i+1)+'؟','',box);el('div',v[i],'q',box);
    const others=mix([...new Set(Object.values(all()).join('|').split('|'))].filter(x=>x!==v[i+1])).slice(0,2);
    mix([v[i+1],...others]).forEach(c=>el('button',c,'opt',box).onclick=()=>{if(c===v[i+1])score++;else left=Math.max(0,left-5);show();next()});
  };
  show();next();
  const t=setInterval(()=>{
    if(!info.isConnected)return clearInterval(t);
    if(--left<=0){clearInterval(t);left=0;stats.speed=Math.max(stats.speed||0,score);stats.points=(stats.points||0)+score*10;save();box.innerHTML='';el('p','انتهى الوقت. أفضل رقم لك: '+stats.speed,'q',box)}
    show();
  },1000);
}
function challenges(){
  app.innerHTML='';el('h1','التحديات');
  const p=stats.points||0,full=Object.values(stats.best).filter(x=>x===100).length;
  el('p','المستوى '+(Math.floor(p/100)+1)+'، النقاط: '+p);
  el('p','أوسمة: '+([stats.streak>=7?'أسبوع متواصل':'',full>=5?'متقن 5 سور':'',(stats.speed||0)>=10?'سريع البديهة':''].filter(Boolean).join('، ')||'لا شيء بعد'));
  const keys=STARTERS,k=keys[Math.floor(Date.now()/864e5)%keys.length];
  el('button','تحدي اليوم: سورة '+nameOf(k),'main full').onclick=async e=>{if(await ensure(k,e.target))start(k,'mix')};
  el('button','تحدي الدقيقة','full').onclick=speed;
  back();
}
const oldHome=home,oldEnd=end;
home=function(){
  oldHome();const sel=app.querySelector('select');
  el('button','استمع للسورة','full').onclick=()=>listen(sel.value);
  el('button','التفسير والفوائد','full').onclick=e=>tafsir(sel.value,e.target);
  el('button','التحديات','full').onclick=challenges;
};
end=function(){stats.points=(stats.points||0)+S.res.filter(Boolean).length*10;oldEnd()};
home();
(async()=>{for(const k of STARTERS)if(!await ensure(k,document.createElement('button'),true))break})();
