const STARTERS=['1|الفاتحة', '93|الضحى', '94|الشرح', '95|التين', '97|القدر', '103|العصر', '105|الفيل', '106|قريش', '107|الماعون', '108|الكوثر', '109|الكافرون', '110|النصر', '111|المسد', '112|الإخلاص', '113|الفلق', '114|الناس'];
const BASE={};
let mine={};try{mine=JSON.parse(localStorage.getItem('mine'))||{}}catch(e){}
const app=document.getElementById('app');
const all=()=>({...BASE,...mine});
const mix=a=>{a=[...a];for(let i=a.length-1;i>0;i--){const j=Math.random()*(i+1)|0;[a[i],a[j]]=[a[j],a[i]]}return a};
const el=(tag,text,cls,parent=app)=>{const e=document.createElement(tag);if(text)e.textContent=text;if(cls)e.className=cls;parent.append(e);return e};
let S;
const NAMES='الفاتحة,البقرة,آل عمران,النساء,المائدة,الأنعام,الأعراف,الأنفال,التوبة,يونس,هود,يوسف,الرعد,إبراهيم,الحجر,النحل,الإسراء,الكهف,مريم,طه,الأنبياء,الحج,المؤمنون,النور,الفرقان,الشعراء,النمل,القصص,العنكبوت,الروم,لقمان,السجدة,الأحزاب,سبأ,فاطر,يس,الصافات,ص,الزمر,غافر,فصلت,الشورى,الزخرف,الدخان,الجاثية,الأحقاف,محمد,الفتح,الحجرات,ق,الذاريات,الطور,النجم,القمر,الرحمن,الواقعة,الحديد,المجادلة,الحشر,الممتحنة,الصف,الجمعة,المنافقون,التغابن,الطلاق,التحريم,الملك,القلم,الحاقة,المعارج,نوح,الجن,المزمل,المدثر,القيامة,الإنسان,المرسلات,النبأ,النازعات,عبس,التكوير,الانفطار,المطففين,الانشقاق,البروج,الطارق,الأعلى,الغاشية,الفجر,البلد,الشمس,الليل,الضحى,الشرح,التين,العلق,القدر,البينة,الزلزلة,العاديات,القارعة,التكاثر,العصر,الهمزة,الفيل,قريش,الماعون,الكوثر,الكافرون,النصر,المسد,الإخلاص,الفلق,الناس'.split(',');
const plain=s=>s.replace(/[\u064B-\u065F\u0670\u06D6-\u06ED\u0640\uFEFF]/g,'').replace(/ٱ/g,'ا');
async function ensure(key,btn,quiet){
  if(all()[key])return true;
  const n=parseInt(key),label=btn.textContent;btn.disabled=true;btn.textContent='جارٍ تحميل السورة...';
  try{
    const r=await fetch('https://api.alquran.cloud/v1/surah/'+n+'/quran-simple');
    if(!r.ok)throw 0;
    const v=(await r.json()).data.ayahs.map(a=>a.text.replace(/\uFEFF/g,'').trim());
    const w=v[0].split(' ');
    if(n!==1&&n!==9&&w.length>4&&plain(w.slice(0,4).join(' ')).startsWith('بسم الله الرحم'))v[0]=w.slice(4).join(' ');
    mine[key]=v.join('|');
    try{localStorage.setItem('mine',JSON.stringify(mine))}catch(e){}
    return true;
  }catch(e){if(!quiet)alert('تعذر تحميل السورة. تأكد من الاتصال بالإنترنت ثم أعد المحاولة.');return false}
  finally{btn.disabled=false;btn.textContent=label}
}
let stats={best:{},day:'',streak:0};try{stats={...stats,...JSON.parse(localStorage.getItem('stats'))}}catch(e){}
const save=()=>{try{localStorage.setItem('stats',JSON.stringify(stats))}catch(e){}};
const day=(back=0)=>{const d=new Date();d.setDate(d.getDate()-back);return d.toDateString()};
function review(key){
  app.innerHTML='';
  el('h1','مراجعة سورة '+key.split('|')[1]);el('p','اقرأ من حفظك، ثم اضغط على الآية لتتأكد.');
  all()[key].split('|').forEach((a,i)=>{
    const b=el('button','الآية '+(i+1),'opt');let shown=false;
    b.onclick=()=>{shown=!shown;b.textContent=shown?a+' ('+(i+1)+')':'الآية '+(i+1)};
  });
  el('button','رجوع','main full').onclick=home;
}

function home(){
  app.innerHTML='';
  el('h1','اختبر حفظك للقرآن');el('p','اختر السورة ونوع السؤال.');
  if(stats.streak&&(stats.day===day()||stats.day===day(1)))el('p','أيام متتالية: '+stats.streak);
  const sel=el('select');sel.setAttribute('aria-label','السورة');
  NAMES.forEach((name,i)=>{const k=Object.keys(all()).find(x=>parseInt(x)===i+1)||(i+1)+'|'+name;sel.add(new Option((i+1)+'. سورة '+k.split('|')[1],k))});
  const mode=el('select');mode.setAttribute('aria-label','نوع السؤال');
  [['next','ما الآية التالية؟'],['word','الكلمة الناقصة'],['order','رتّب كلمات الآية'],['mix','اختبار مختلط']].forEach(([v,t])=>mode.add(new Option(t,v)));
  el('button','ابدأ الاختبار','main full').onclick=async e=>{if(await ensure(sel.value,e.target))start(sel.value,mode.value)};
  el('button','راجع السورة','full').onclick=async e=>{if(await ensure(sel.value,e.target))review(sel.value)};
  const best=el('p');
  const show=()=>{const b=stats.best[sel.value];best.textContent=b===undefined?'لم تختبر هذه السورة بعد.':'أفضل نتيجة: '+b+'٪'};
  sel.onchange=show;show();
  el('button','أضف سورة أخرى','full').onclick=add;
}
function add(){
  app.innerHTML='';
  el('h1','أضف سورة');el('p','انسخ النص من مصحف إلكتروني موثوق، وضع كل آية في سطر مستقل دون أرقام. تُحفظ على هذا الجهاز.');
  const n=el('input');n.type='number';n.min=1;n.max=114;n.placeholder='رقم السورة';
  const name=el('input');name.placeholder='اسم السورة';
  const t=el('textarea');t.rows=8;t.placeholder='آية في كل سطر';
  const msg=el('p');
  el('button','حفظ السورة','main full').onclick=()=>{
    const v=t.value.split('\n').map(x=>x.trim()).filter(Boolean);
    if(!(n.value>=1&&n.value<=114)||!name.value.trim()||v.length<2){msg.textContent='أدخل رقماً من 1 إلى 114 واسم السورة وآيتين على الأقل.';return}
    mine[+n.value+'|'+name.value.trim()]=v.join('|');
    try{localStorage.setItem('mine',JSON.stringify(mine))}catch(e){}
    home();
  };
  el('button','رجوع','full').onclick=home;
}
function start(key,mode,only){
  const v=all()[key].split('|');
  const qs=mix(only||v.map((_,i)=>i)).slice(0,10).map(i=>{
    let type=mode==='mix'?mix(['next','word','order'])[0]:mode;
    if(type==='next'&&i===v.length-1)i--;
    if(type==='order'&&v[i].split(' ').length<2)type='word';
    return{i,type};
  });
  S={key,mode,only,v,qs,n:0,res:[],wrong:[]};ask();
}
function choices(answer,pool){
  const others=mix([...new Set(pool)].filter(x=>x!==answer)).slice(0,3);
  mix([answer,...others]).forEach(c=>{
    const b=el('button',c,'opt');b.dataset.v=c;
    b.onclick=()=>{
      app.querySelectorAll('.opt').forEach(o=>{o.disabled=true;if(o.dataset.v===answer)o.classList.add('ok')});
      if(c!==answer)b.classList.add('no');
      done(c===answer);
    };
  });
}
function done(good){
  const {i}=S.qs[S.n];
  S.res.push(good);if(!good)S.wrong.push(i);
  el('p',good?'أحسنت، إجابة صحيحة.':'إجابة غير صحيحة. الصواب:');
  if(!good)el('div',S.v[i+(S.qs[S.n].type==='next'?1:0)],'q');
  el('button',S.n+1<S.qs.length?'السؤال التالي':'عرض النتيجة','main full').onclick=()=>{S.n++;S.n<S.qs.length?ask():end()};
}
function ask(){
  app.innerHTML='';
  const {i,type}=S.qs[S.n],aya=S.v[i];
  el('p','سورة '+S.key.split('|')[1]+'، السؤال '+(S.n+1)+' من '+S.qs.length);
  const d=el('div','','dots');S.qs.forEach((_,k)=>el('i','',k<S.res.length?(S.res[k]?'ok':'no'):'',d));
  const everything=Object.values(all()).join('|').split('|');
  if(type==='next'){
    el('p','ما الآية التي تأتي بعد الآية '+(i+1)+'؟');el('div',aya,'q');
    const pool=S.v.length>4?S.v:everything;
    choices(S.v[i+1],pool);
  }else if(type==='word'){
    const w=aya.split(' '),k=Math.random()*w.length|0,answer=w[k];
    el('p','اختر الكلمة الناقصة من الآية '+(i+1));
    el('div',w.map((x,j)=>j===k?'ـــــــ':x).join(' '),'q');
    choices(answer,S.v.join(' ').split(' ').concat(mix(everything.join(' ').split(' ')).slice(0,4)));
  }else{
    el('p','اضغط الكلمات بالترتيب لتكوين الآية '+(i+1));
    const out=el('div','','q'),bank=el('div'),words=aya.split(' '),picked=[];
    let shuffled=mix(words);if(shuffled.join(' ')===aya)shuffled.reverse();
    shuffled.forEach(x=>{const b=el('button',x,'w',bank);b.onclick=()=>{
      b.disabled=true;b.style.opacity=.3;picked.push({x,b});out.textContent=picked.map(p=>p.x).join(' ');
      if(picked.length===words.length){undo.remove();done(out.textContent===aya)}
    }});
    const undo=el('button','تراجع','full');
    undo.onclick=()=>{const p=picked.pop();if(p){p.b.disabled=false;p.b.style.opacity=1;out.textContent=picked.map(q=>q.x).join(' ')}};
  }
  el('button','إنهاء والعودة للسور','full').onclick=home;
}
function end(){
  app.innerHTML='';
  const good=S.res.filter(Boolean).length;
  if(!S.only)stats.best[S.key]=Math.max(stats.best[S.key]||0,Math.round(good*100/S.res.length));
  if(stats.day!==day()){stats.streak=stats.day===day(1)?stats.streak+1:1;stats.day=day()}
  save();
  el('h1','نتيجتك: '+good+' من '+S.res.length);
  el('p',good===S.res.length?'ما شاء الله، لم تخطئ في أي سؤال.':'راجع هذه الآيات ثم أعد الاختبار:');
  [...new Set(S.wrong)].sort((a,b)=>a-b).forEach(i=>el('div',S.v[i]+' ('+(i+1)+')'+(S.v[i+1]?' '+S.v[i+1]+' ('+(i+2)+')':''),'q'));
  if(S.wrong.length)el('button','اختبرني في أخطائي فقط','main full').onclick=()=>start(S.key,S.mode,[...new Set(S.wrong)]);
  el('button','أعد الاختبار','full').onclick=()=>start(S.key,S.mode);
  el('button','اختر سورة أخرى','full').onclick=home;
}
home();
if('serviceWorker' in navigator)navigator.serviceWorker.register('sw.js');
