(() => {
'use strict';
const API='https://api.alquran.cloud/v1';
const $=s=>document.querySelector(s);
const $$=s=>Array.from(document.querySelectorAll(s));
const store={get(k,d){try{const v=localStorage.getItem('rafiq:'+k);return v===null?d:JSON.parse(v)}catch{return d}},set(k,v){try{localStorage.setItem('rafiq:'+k,JSON.stringify(v))}catch{toast('تعذر الحفظ على هذا الجهاز.')}}};
const state={surahs:[],surah:null,ayahs:[],current:0,points:store.get('points',0),streak:0,bestStreak:store.get('bestStreak',0),challenge:{items:[],index:0,score:0,locked:false},hifz:[],audioUrl:null,searchTimer:null};
const RECITERS={'ar.alafasy':'مشاري العفاسي','ar.husary':'محمود خليل الحصري','ar.minshawi':'محمد صديق المنشاوي','ar.abdulbasitmurattal':'عبد الباسط عبد الصمد','ar.mahermuaiqly':'ماهر المعيقلي','ar.abdullahbasfar':'عبد الله بصفر'};
const POEMS=[
{poet:'المتنبي',title:'على قدر أهل العزم',source:'ديوان المتنبي؛ شرح أدبي مبسط',audioSource:'https://www.al-mutanabbi.com/poem/272',verses:[
['عَلَى قَدْرِ أَهْلِ العَزْمِ تَأْتِي العَزَائِمُ','وَتَأْتِي عَلَى قَدْرِ الكِرَامِ المَكَارِمُ','الأعمال العظيمة تحتاج إلى أصحاب همم عالية، والكرم الحقيقي يظهر في عظمة النفوس.'],
['وَتَعْظُمُ فِي عَيْنِ الصَّغِيرِ صِغَارُهَا','وَتَصْغُرُ فِي عَيْنِ العَظِيمِ العَظَائِمُ','ضعيف الهمة يضخم الصعاب، أما صاحب العزم فيرى المشكلات قابلة للتجاوز.']
]},
{poet:'المتنبي',title:'واحرّ قلباه ممن قلبه شبم',source:'ديوان المتنبي؛ شرح أدبي مبسط',audioSource:'https://www.al-mutanabbi.com/poem/269',verses:[
['وَاحَرَّ قَلْبَاهُ مِمَّنْ قَلْبُهُ شَبِمُ','وَمَنْ بِجِسْمِي وَحَالِي عِنْدَهُ سَقَمُ','يعبّر الشاعر عن ألم عاطفي عميق، بينما من يشكو إليه بارد الشعور لا يشاركه معاناته.'],
['مَا لِي أُكَتِّمُ حُبّاً قَدْ بَرَى جَسَدِي','وَتَدَّعِي حُبَّ سَيْفِ الدَّوْلَةِ الأُمَمُ','يتساءل عن جدوى كتمان محبته ووفائه، ويقارن ذلك بما يعلنه الناس من حبهم للممدوح.']
]},
{poet:'المتنبي',title:'الخيل والليل والبيداء تعرفني',source:'ديوان المتنبي؛ من قصيدة مدح سيف الدولة',verses:[
['الخَيْلُ وَاللَّيْلُ وَالبَيْدَاءُ تَعْرِفُنِي','وَالسَّيْفُ وَالرُّمْحُ وَالقِرْطَاسُ وَالقَلَمُ','يجمع الشاعر بين الفروسية والكتابة، ويقول إن ميادين الحرب والأدب تشهد له.'],
['صَحِبْتُ فِي الفَلَوَاتِ الوَحْشَ مُنْفَرِداً','حَتَّى تَعَجَّبَ مِنِّي القُورُ وَالأَكَمُ','يصوّر طول أسفاره ووحدته في الصحراء حتى كأن الجبال والتلال تعجبت من صبره.']
]},
{poet:'الإمام الشافعي',title:'دع الأيام تفعل ما تشاء',source:'الموسوعة الشعرية؛ ديوان الإمام الشافعي',audioSource:'https://poetry.dct.gov.ae/poems/8696-%D8%AF%D9%8E%D8%B9%D9%90-%D8%A7%D9%84%D8%A3%D9%8E%D9%8A%D9%8E%Dّام-%D8%AA%D9%8E%D9%81%D9%92%D8%B9%D9%8E%D9%84-%D9%85%Dَ%D8%A7-%D8%AA%D9%8E%D8%B4%D8%A7%D8%A1',verses:[
['دَعِ الأَيَّامَ تَفْعَلُ مَا تَشَاءُ','وَطِبْ نَفْساً إِذَا حَكَمَ القَضَاءُ','يدعو إلى السكينة والرضا عند وقوع ما لا يستطيع الإنسان تغييره.'],
['وَلَا تَجْزَعْ لِحَادِثَةِ اللَّيَالِي','فَمَا لِحَوَادِثِ الدُّنْيَا بَقَاءُ','لا تجعل المصائب تكسرك؛ فالأحوال متقلبة ولا يدوم حال على حال.'],
['وَكُنْ رَجُلاً عَلَى الأَهْوَالِ جَلْداً','وَشِيمَتُكَ السَّمَاحَةُ وَالوَفَاءُ','كن ثابتاً أمام الشدائد، واجعل الكرم والوفاء من أخلاقك الدائمة.']
]},
{poet:'الإمام الشافعي',title:'إذا المرء لا يرعاك إلا تكلفاً',source:'ديوان الإمام الشافعي؛ مع التنبيه إلى اختلاف نسبة بعض الأبيات',audioSource:'https://www.aldiwan.net/poem24737.html',verses:[
['إِذَا المَرْءُ لَا يَرْعَاكَ إِلَّا تَكَلُّفاً','فَدَعْهُ وَلَا تُكْثِرْ عَلَيْهِ التَّأَسُّفَا','إذا كانت المودة مصطنعة ومجهدة، فلا تتعلق بعلاقة لا تقوم على الصدق.'],
['فَفِي النَّاسِ أَبْدَالٌ وَفِي التَّرْكِ رَاحَةٌ','وَفِي القَلْبِ صَبْرٌ لِلْحَبِيبِ وَلَوْ جَفَا','قد يجد المرء صحبة صادقة أخرى، ويحتاج إلى الصبر عند فتور المودة.']
]},
{poet:'الإمام الشافعي',title:'أتهزأ بالدعاء وتزدريه',source:'ديوان الإمام الشافعي؛ شرح مبسط',verses:[
['أَتَهْزَأُ بِالدُّعَاءِ وَتَزْدَرِيهِ','وَمَا تَدْرِي بِمَا صَنَعَ الدُّعَاءُ','ينبّه إلى عدم الاستهانة بالدعاء؛ فقد يكون له أثر لا يراه الإنسان في الحال.'],
['سِهَامُ اللَّيْلِ لَا تُخْطِي وَلَكِنْ','لَهَا أَمَدٌ وَلِلْأَمَدِ انْقِضَاءُ','يشبّه الدعاء بسهم يصيب في الوقت الذي يقدّره الله، لا بالضرورة فوراً.']
]},
{poet:'عنترة بن شداد',title:'معلقة عنترة بن شداد',source:'المعلقات؛ النص المحقق في تسجيل العفاسي',audioVideoId:'XfGclerFayk',verses:[
['هَلْ غَادَرَ الشُّعَرَاءُ مِنْ مُتَرَدَّمِ','أَمْ هَلْ عَرَفْتَ الدَّارَ بَعْدَ تَوَهُّمِ','يتساءل عنترة هل ترك الشعراء السابقون معنى لم يقولوه، ثم ينتقل إلى استحضار آثار الديار.'],
['يَا دَارَ عَبْلَةَ بِالجَوَاءِ تَكَلَّمِي','وَعِمِي صَبَاحاً دَارَ عَبْلَةَ وَاسْلَمِي','يخاطب ديار عبلة تحيةً، ويجعل المكان شاهداً على حبه وذكرياته.'],
['وَلَقَدْ ذَكَرْتُكِ وَالرِّمَاحُ نَوَاهِلٌ','مِنِّي وَبِيضُ الهِنْدِ تَقْطُرُ مِنْ دَمِي','يقول إنه تذكر محبوبته وسط المعركة، في صورة تجمع الحب والشجاعة.']
]},
{poet:'عنترة بن شداد',title:'لا يحمل الحقد من تعلو به الرتب',source:'نسبة متداولة إلى عنترة، ولم أتحقق من ثبوتها في الديوان؛ تُعرض بوصفها منسوبة لا مؤكدة',verses:[
['لَا يَحْمِلُ الحِقْدَ مَنْ تَعْلُو بِهِ الرُّتَبُ','وَلَا يَنَالُ العُلَا مَنْ طَبْعُهُ الغَضَبُ','يربط رفعة الإنسان بسعة صدره وضبط انفعاله، لا بالضغينة.'],
['وَمَنْ يَكُنْ عَبْداً لِلْعَصَا لَا يُلَامُ','إِذَا مَا أَتَاهُ مِنْهَا مَا يُعَاقِبُهُ','يستعمل صورة العبد والعصا للتنبيه إلى أن الخضوع الدائم يعرّض صاحبه للأذى؛ وتختلف رواية هذا البيت ونسبته في المصادر.']
]},
{poet:'امرؤ القيس',title:'قفا نبك من ذكرى حبيب ومنزل',source:'ديوان امرئ القيس؛ دار صادر، ومصادر شرح المعلقات',audioVideoId:'Al-6T_4jpbY',verses:[
['قِفَا نَبْكِ مِنْ ذِكْرَى حَبِيبٍ وَمَنْزِلِ','بِسِقْطِ اللِّوَى بَيْنَ الدَّخُولِ فَحَوْمَلِ','يطلب من صاحبيه الوقوف عند آثار الديار والبكاء على ذكرى الأحبة الراحلين.'],
['فَتُوضِحَ فَالمِقْرَاةِ لَمْ يَعْفُ رَسْمُهَا','لِمَا نَسَجَتْهَا مِنْ جَنُوبٍ وَشَمْأَلِ','يصف بقايا آثار الديار التي لم تمحها الرياح الجنوبية والشمالية.'],
['تَرَى بَعَرَ الآرَامِ فِي عَرَصَاتِهَا','وَقِيعَانِهَا كَأَنَّهُ حَبُّ فُلْفُلِ','يصف المكان بعد رحيل أهله، ويشبّه آثار الظباء بحب الفلفل الصغير.']
]},
{poet:'امرؤ القيس',title:'ألا عم صباحاً أيها الطلل البالي',source:'ديوان امرئ القيس؛ شرح أدبي مبسط',verses:[
['أَلَا عِمْ صَبَاحاً أَيُّهَا الطَّلَلُ البَالِي','وَهَلْ يَعِمَنْ مَنْ كَانَ فِي العُصُرِ الخَالِي','يحيّي آثار الديار القديمة، متسائلاً عن أهلها الذين مضوا.'],
['وَهَلْ يَعِمَنْ مَنْ كَانَ أَحْدَثُ عَهْدِهِ','ثَلَاثِينَ شَهْراً فِي ثَلَاثَةِ أَحْوَالِ','يستحضر طول الزمن الذي مرّ على المكان وما يحمله من ذكريات.']
]},
{poet:'امرؤ القيس',title:'مكرّ مفرّ مقبل مدبر معاً',source:'معلقة امرئ القيس؛ وصف الفرس',verses:[
['مِكَرٍّ مِفَرٍّ مُقْبِلٍ مُدْبِرٍ مَعاً','كَجُلْمُودِ صَخْرٍ حَطَّهُ السَّيْلُ مِنْ عَلِ','يصف فرسه بسرعة حركته وقوته، كصخرة عظيمة دفعها السيل من مكان مرتفع.'],
['كَأَنَّ عَلَى المَتْنَيْنِ مِنْهُ إِذَا انْتَحَى','مَدَاكَ عَرُوسٍ أَوْ صَلَايَةَ حَنْظَلِ','يشبّه لمعان ظهر الفرس وصلابته بأشياء ملساء مصقولة.']
]}
];
function toast(message){const node=$('#toast');node.textContent=message;node.classList.add('show');clearTimeout(toast.timer);toast.timer=setTimeout(()=>node.classList.remove('show'),2600)}
async function getJSON(url){const r=await fetch(url);if(!r.ok)throw new Error('HTTP '+r.status);const j=await r.json();if(j.code&&j.code!==200)throw new Error(j.status||'API error');return j.data}
function escapeHTML(s){return String(s).replace(/[&<>"']/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;',"'":'&#39;'}[c]))}
function setPoints(n){state.points=Math.max(0,n);store.set('points',state.points);$('#points-total').textContent=state.points;$('#challenge-points').textContent=state.points}
function switchView(name){$$('.view-panel').forEach(x=>x.classList.toggle('active',x.id==='view-'+name));$$('.nav-link').forEach(x=>x.classList.toggle('active',x.dataset.view===name));const titles={reader:['مجلس التلاوة','اقرأ بتأنٍّ، واستمع بقلبك، وداوم على المراجعة.'],hifz:['مختبر تثبيت الحفظ','استدعاء نشط وتكرار متباعد لبناء حفظ راسخ.'],challenge:['التحديات القرآنية','تحديات قصيرة تعينك على المراجعة.'],poetry:['ديوان الشعر العربي','من عيون الشعر العربي الفصيح.']};$('#view-title').textContent=titles[name][0];$('#view-subtitle').textContent=titles[name][1];if(name==='poetry'&&!$('#poetry-list').children.length)renderPoetry()}
function persistPosition(){if(!state.surah||!state.ayahs[state.current])return;const p={surah:state.surah.number,ayah:state.ayahs[state.current].number,name:state.surah.name};store.set('position',p);$('#last-position-label').textContent='سورة '+p.name+' · آية '+p.ayah}
function renderAyahs(){const root=$('#ayah-list');root.innerHTML='';state.ayahs.forEach((a,i)=>{const span=document.createElement('span');span.className='ayah-unit'+(i===state.current?' current':'');span.dataset.index=i;span.textContent=a.text+' ';span.addEventListener('click',()=>{state.current=i;highlightCurrent();persistPosition();$('#audio-title').textContent=state.surah.name+' · الآية '+a.number;openTafsir(a)});root.append(span);const no=document.createElement('span');no.className='ayah-number';no.textContent='۞ '+a.number+' ';root.append(no)});highlightCurrent()}
function highlightCurrent(){ $$('.ayah-unit').forEach((n,i)=>n.classList.toggle('current',i===state.current));const active=$('.ayah-unit.current');if(active)active.scrollIntoView({behavior:'smooth',block:'center'})}
async function loadSurah(number,ayahToSelect=1){try{$('#ayah-list').innerHTML='<div class="loading-state">جارٍ تحميل آيات السورة...</div>';const data=await getJSON(API+'/surah/'+number+'/quran-uthmani');state.surah=data;state.ayahs=data.ayahs;state.current=Math.max(0,Math.min(state.ayahs.length-1,ayahToSelect-1));$('#surah-select').value=String(number);$('#hifz-surah-select').value=String(number);$('#current-surah-name').textContent=data.name;$('#ayah-count').textContent=data.numberOfAyahs;$('#mushaf-surah-title').textContent='سُورَةُ '+data.name.replace('سُورَةُ ','');$('#mushaf-surah-meta').textContent=(data.revelationType==='Meccan'?'مكية':'مدنية')+' · '+data.numberOfAyahs+' آية';$('#basmala').hidden=number===1||number===9;renderAyahs();persistPosition();$('#audio-title').textContent=data.name+' · الآية '+state.ayahs[state.current].number}catch(e){$('#ayah-list').innerHTML='<div class="empty-state">تعذر تحميل السورة. تحقق من اتصال الإنترنت ثم حاول مجدداً.</div>';toast('تعذر جلب بيانات القرآن')}}
async function initSurahs(){try{state.surahs=await getJSON(API+'/surah');const fill=sel=>{sel.innerHTML='';state.surahs.forEach(s=>sel.add(new Option(String(s.number).padStart(3,'0')+' — '+s.name,s.number)))};fill($('#surah-select'));fill($('#hifz-surah-select'));const pos=store.get('position',null);await loadSurah(pos?.surah||1,pos?.ayah||1)}catch(e){$('#surah-select').innerHTML='<option>تعذر الاتصال بالخدمة</option>';$('#ayah-list').innerHTML='<div class="empty-state">لا يمكن تحميل القرآن الآن. أعد المحاولة بعد التحقق من الإنترنت.</div>'}}
function renderSearchResults(items){const root=$('#search-results');root.hidden=false;root.innerHTML='';if(!items.length){root.textContent='لا توجد نتائج مطابقة.';return}items.slice(0,50).forEach(x=>{const d=document.createElement('div');d.className='search-result';d.innerHTML='<strong>'+escapeHTML(x.surah.name)+' · الآية '+x.numberInSurah+'</strong><div>'+escapeHTML(x.text)+'</div>';d.onclick=async()=>{root.hidden=true;switchView('reader');await loadSurah(x.surah.number,x.numberInSurah)};root.append(d)})}
async function searchQuran(){const q=$('#quran-search').value.trim();if(q.length<2){toast('اكتب حرفين على الأقل للبحث');return}$('#search-results').hidden=false;$('#search-results').textContent='جارٍ البحث في القرآن...';try{const data=await getJSON(API+'/search/'+encodeURIComponent(q)+'/all/ar');renderSearchResults(data.matches||[])}catch(e){$('#search-results').textContent='تعذر البحث حالياً؛ حاول مرة أخرى.'}}
async function openTafsir(ayah){document.body.classList.add('drawer-open');$('#tafsir-drawer').setAttribute('aria-hidden','false');$('#tafsir-ayah').textContent=ayah.text;$('#tafsir-text').textContent='جارٍ تحميل التفسير الميسر...';try{const d=await getJSON(API+'/ayah/'+ayah.number+'/ar.muyassar');$('#tafsir-text').textContent=d.text}catch(e){$('#tafsir-text').textContent='لم تتوفر بيانات التفسير من الخدمة حالياً. راجع التفسير الميسر المطبوع لمجمع الملك فهد.'}}
function closeDrawer(){document.body.classList.remove('drawer-open');$('#tafsir-drawer').setAttribute('aria-hidden','true')}
function getAudioUrl(ayah,edition){const base='https://cdn.islamic.network/quran/audio/128/'+edition+'/'+ayah.number+'.mp3';return base}
async function playCurrent(){if(!state.ayahs.length)return;const a=state.ayahs[state.current],edition=$('#reciter-select').value,audio=$('#audio-element');if(!audio.src||state.audioUrl!==getAudioUrl(a,edition)){state.audioUrl=getAudioUrl(a,edition);audio.src=state.audioUrl}audio.playbackRate=Number($('#audio-speed').value);try{await audio.play();$('#audio-play').textContent='Ⅱ';$('#audio-title').textContent=state.surah.name+' · الآية '+a.number;$('#audio-reciter-name').textContent=RECITERS[edition]||edition;highlightCurrent();persistPosition()}catch(e){toast('تعذر تشغيل التلاوة لهذا القارئ أو الآية')}}
function stepAudio(delta){if(!state.ayahs.length)return;let next=state.current+delta;if(next>=state.ayahs.length){if($('#repeat-surah').checked)next=0;else{toast('انتهت السورة');return}}if(next<0)next=0;state.current=next;state.audioUrl=null;highlightCurrent();persistPosition();playCurrent()}
function wordsForAyah(ayah,level,index){const words=ayah.text.split(/\s+/);const count=level==='first'?words.length-1:Math.floor(words.length*Number(level)/100);const ids=new Set();while(ids.size<count&&ids.size<words.length-1)ids.add(1+Math.floor(Math.random()*Math.max(1,words.length-1)));return words.map((w,i)=>ids.has(i)?'<span class="hidden-word" tabindex="0" role="button" aria-label="كلمة مخفية" data-word="'+escapeHTML(w)+'">ــــــــ</span>':escapeHTML(w)).join(' ')}
async function startHifz(){const n=Number($('#hifz-surah-select').value||1),level=$('#hide-level').value;try{const d=await getJSON(API+'/surah/'+n+'/quran-uthmani');state.hifz=d.ayahs;const root=$('#hifz-content');root.innerHTML='';d.ayahs.forEach(a=>{const card=document.createElement('article');card.className='hifz-ayah';card.innerHTML='<small>الآية '+a.numberInSurah+'</small><div class="hifz-text">'+wordsForAyah(a,level,a.numberInSurah)+'</div><div class="self-rate"><button class="mastered">متقن · +5</button><button class="review">يحتاج مراجعة</button></div>';card.querySelectorAll('.hidden-word').forEach(w=>{const reveal=()=>{w.textContent=w.dataset.word;w.classList.add('revealed')};w.addEventListener('click',reveal);w.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();reveal()}})});card.querySelector('.mastered').onclick=()=>rateAyah(n,a.numberInSurah,true,card);card.querySelector('.review').onclick=()=>rateAyah(n,a.numberInSurah,false,card);root.append(card)})}catch(e){toast('تعذر تحميل السورة للمراجعة')}}
function rateAyah(surah,ayah,mastered,card){const ratings=store.get('ratings',{}),key=surah+':'+ayah;if(ratings[key]?.mastered){toast('سبق تسجيل إتقان هذه الآية');return}ratings[key]={mastered:mastered,date:Date.now(),nextReview:Date.now()+(mastered?86400000*3:3600000)};store.set('ratings',ratings);if(mastered){setPoints(state.points+5);toast('أحسنت! أضيفت 5 نقاط')}else toast('أُضيفت إلى قائمة المراجعة');card.classList.add('rated');card.querySelectorAll('button').forEach(b=>b.disabled=true)}
function challengePool(range){const list=state.surahs.filter(s=>range!=='juzamma'||s.number>=78);return list}
async function startChallenge(){if(!state.surahs.length){toast('انتظر تحميل قائمة السور');return}const pool=challengePool($('#challenge-range').value);try{const picked=pool[Math.floor(Math.random()*pool.length)];const d=await getJSON(API+'/surah/'+picked.number+'/quran-uthmani');const verses=d.ayahs.filter((a,i)=>i<d.ayahs.length-1);const chosen=[];for(let i=0;i<Math.min(10,verses.length);i++){const a=verses[Math.floor(Math.random()*verses.length)];if(!chosen.some(x=>x.number===a.number))chosen.push(a)}state.challenge={items:chosen.map(a=>({surah:d,ayah:a,next:d.ayahs[a.numberInSurah]})),index:0,score:0,locked:false,streak:0};renderChallengeQuestion()}catch(e){toast('تعذر إعداد التحدي')}}
function renderChallengeQuestion(){const c=state.challenge,root=$('#challenge-content');if(c.index>=c.items.length){root.innerHTML='<div class="empty-state"><h3>انتهى التحدي</h3><p>إجابات صحيحة: '+c.score+' من '+c.items.length+'</p><button class="gold-button" id="challenge-again">تحدٍّ جديد</button></div>';$('#challenge-again').onclick=startChallenge;return}const item=c.items[c.index];root.innerHTML='<p>السؤال '+(c.index+1)+' من '+c.items.length+' · سورة '+escapeHTML(item.surah.name)+'</p><div class="challenge-question">'+escapeHTML(item.ayah.text)+'</div><p>ما الآية التالية؟</p><div id="answer-options"></div>';const options=[item.next.text];const distractors=item.surah.ayahs.filter(a=>a.numberInSurah!==item.next.numberInSurah).map(a=>a.text).filter(t=>!options.includes(t));distractors.sort(()=>Math.random()-.5);while(options.length<4&&distractors.length)options.push(distractors.pop());options.sort(()=>Math.random()-.5).forEach(text=>{const b=document.createElement('button');b.className='answer-option';b.textContent=text;b.onclick=()=>answerChallenge(b,text===item.next.text);$('#answer-options').append(b)})}
function answerChallenge(button,correct){const c=state.challenge;if(c.locked)return;c.locked=true;$$('.answer-option').forEach(b=>{b.disabled=true;if(b.textContent===c.items[c.index].next.text)b.classList.add('correct')});if(correct){button.classList.add('correct');c.score++;c.streak++;setPoints(state.points+10)}else{button.classList.add('wrong');c.streak=0}state.bestStreak=Math.max(state.bestStreak,c.streak);store.set('bestStreak',state.bestStreak);$('#challenge-streak').textContent=c.streak;$('#best-streak').textContent=state.bestStreak;const msg=document.createElement('p');msg.textContent=correct?'إجابة صحيحة! +10 نقاط':'ليست الإجابة الصحيحة، حاول في السؤال التالي.';$('#challenge-content').append(msg);const next=document.createElement('button');next.className='gold-button';next.textContent='السؤال التالي';next.onclick=()=>{c.index++;c.locked=false;renderChallengeQuestion()};$('#challenge-content').append(next)}
function renderPoetry(filter='all'){
  const root=$('#poetry-list');
  root.innerHTML='';
  POEMS.filter(p=>filter==='all'||p.poet===filter).forEach((p,pi)=>{
    const card=document.createElement('article');
    card.className='poetry-card';
    const heading=document.createElement('h3');
    heading.textContent=p.title;
    const poet=document.createElement('span');
    poet.className='poet-name';
    poet.textContent=p.poet;
    card.append(heading,poet);
    p.verses.forEach((v,i)=>{
      const verse=document.createElement('div');
      verse.className='poem-verse';
      verse.dataset.verse=pi+'-'+i;
      const first=document.createElement('span');
      const second=document.createElement('span');
      first.textContent=v[0];
      second.textContent=v[1];
      verse.append(first,second);
      card.append(verse);
      const explain=document.createElement('p');
      explain.className='verse-explain';
      explain.textContent='الشرح: '+v[2];
      card.append(explain);
    });
    if(p.audioVideoId){
      const audioTitle=document.createElement('p');
      audioTitle.className='poem-audio-note';
      audioTitle.textContent='إلقاء بشري مسجّل';
      const frame=document.createElement('iframe');
      frame.className='poem-video';
      frame.src='https://www.youtube-nocookie.com/embed/'+encodeURIComponent(p.audioVideoId);
      frame.title='إلقاء بشري لقصيدة '+p.title;
      frame.loading='lazy';
      frame.allow='accelerometer; autoplay; clipboard-write; encrypted-media; gyroscope; picture-in-picture; web-share';
      frame.referrerPolicy='strict-origin-when-cross-origin';
      frame.allowFullscreen=true;
      card.append(audioTitle,frame);
    }else if(p.audioSource){
      const audioLink=document.createElement('a');
      audioLink.className='poem-audio-link';
      audioLink.href=p.audioSource;
      audioLink.target='_blank';
      audioLink.rel='noopener noreferrer';
      audioLink.textContent='استمع إلى تسجيل بشري من المصدر';
      card.append(audioLink);
    }else{
      const unavailable=document.createElement('p');
      unavailable.className='poem-audio-note';
      unavailable.textContent='لم نعثر بعد على تسجيل بشري موثوق لهذه القصيدة تحديداً.';
      card.append(unavailable);
    }
    const source=document.createElement('p');
    source.className='source-note';
    source.textContent='المرجع: '+p.source+'. الشرح تعليمي موجز، وقد تختلف روايات بعض الأبيات ونسبتها.';
    card.append(source);
    root.append(card);
  });
}
function initTheme(){const dark=store.get('dark',false);document.body.classList.toggle('dark',dark);$('#theme-toggle').textContent=dark?'☀':'☾';$('#theme-toggle').onclick=()=>{const value=!document.body.classList.contains('dark');document.body.classList.toggle('dark',value);store.set('dark',value);$('#theme-toggle').textContent=value?'☀':'☾'}}
function bindEvents(){$$('.nav-link').forEach(b=>b.onclick=()=>switchView(b.dataset.view));$('#menu-toggle').onclick=()=>$('.main-nav').classList.toggle('menu-open');$('#surah-select').onchange=e=>loadSurah(Number(e.target.value));$('#search-button').onclick=searchQuran;$('#quran-search').addEventListener('keydown',e=>{if(e.key==='Enter')searchQuran()});$('#quran-search').addEventListener('input',()=>{clearTimeout(state.searchTimer);state.searchTimer=setTimeout(()=>{if($('#quran-search').value.trim().length>=3)searchQuran()},650)});$('#resume-reading').onclick=()=>{const p=store.get('position',null);if(p)loadSurah(p.surah,p.ayah);else toast('لم يتم حفظ موضع قراءة بعد')};$('#show-tafsir-current').onclick=()=>{if(state.ayahs[state.current])openTafsir(state.ayahs[state.current])};$('#close-drawer').onclick=closeDrawer;$('#drawer-backdrop').onclick=closeDrawer;$('#audio-play').onclick=()=>{const a=$('#audio-element');if(a.paused)playCurrent();else a.pause()};$('#audio-prev').onclick=()=>stepAudio(-1);$('#audio-next').onclick=()=>stepAudio(1);$('#audio-speed').onchange=()=>{$('#audio-element').playbackRate=Number($('#audio-speed').value)};$('#reciter-select').onchange=()=>{state.audioUrl=null;if(!$('#audio-element').paused)playCurrent();$('#audio-reciter-name').textContent=RECITERS[$('#reciter-select').value]};$('#audio-element').onended=()=>{if(state.current<state.ayahs.length-1)stepAudio(1);else if($('#repeat-surah').checked){state.current=0;playCurrent()}else{$('#audio-play').textContent='▶'}};$('#audio-element').onpause=()=>$('#audio-play').textContent='▶';$('#audio-element').onplay=()=>$('#audio-play').textContent='Ⅱ';$('#start-hifz').onclick=startHifz;$('#start-challenge').onclick=startChallenge;$('#poet-filters').onclick=e=>{const b=e.target.closest('[data-poet]');if(!b)return;$$('.filter-chip').forEach(x=>x.classList.toggle('active',x===b));renderPoetry(b.dataset.poet)};initTheme()}
async function init(){bindEvents();setPoints(state.points);$('#best-streak').textContent=state.bestStreak;$('#challenge-streak').textContent='0';const pos=store.get('position',null);if(pos)$('#last-position-label').textContent='سورة '+pos.name+' · آية '+pos.ayah;await initSurahs()}
document.addEventListener('DOMContentLoaded',init);
})();