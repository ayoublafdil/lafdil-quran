/* تحميل النص القرآني بالرسم العثماني وإدارة واجهة القراءة */
const QURAN_API="https://api.alquran.cloud/v1/quran/quran-uthmani";
const digits="٠١٢٣٤٥٦٧٨٩";
const shell=document.querySelector(".mushaf-shell");
const surahName=document.getElementById("surahName"),surahMeta=document.getElementById("surahMeta");
const quranText=document.getElementById("quranText"),basmala=document.getElementById("basmala");
const errorMessage=document.getElementById("errorMessage"),surahSelect=document.getElementById("surahSelect");
const toolsToggle=document.getElementById("toolsToggle"),toolsPanel=document.getElementById("toolsPanel");
const fontSizeValue=document.getElementById("fontSizeValue");
let surahs=[],fontSize=30;
function toArabicDigits(n){return String(n).replace(/\d/g,d=>digits[Number(d)]);}

/* عرض السورة مع رقم الآية داخل زخرفة */
function renderSurah(number){
 const surah=surahs.find(s=>s.number===Number(number));if(!surah)return;
 surahName.textContent=surah.name;
 surahMeta.textContent=surah.numberOfAyahs+" آية • "+(surah.revelationType==="Meccan"?"مكية":"مدنية");
 // البسملة لا تظهر في التوبة، وهي آية بالفعل في الفاتحة.
 basmala.hidden=surah.number===9||surah.number===1;
 quranText.replaceChildren();
 const fragment=document.createDocumentFragment();
 surah.ayahs.forEach(ayah=>{
  const verse=document.createElement("span");verse.className="ayah";verse.textContent=ayah.text+" ";
  const marker=document.createElement("span");marker.className="ayah-number";
  marker.setAttribute("aria-label","الآية "+ayah.numberInSurah);marker.textContent="۝"+toArabicDigits(ayah.numberInSurah);
  verse.appendChild(marker);verse.append(" ");fragment.appendChild(verse);
 });
 quranText.appendChild(fragment);shell.scrollTo({top:0,behavior:"smooth"});surahSelect.value=String(surah.number);
}

/* تحميل جميع السور من واجهة بيانات القرآن */
async function loadQuran(){
 try{
  const response=await fetch(QURAN_API);if(!response.ok)throw new Error("Network response error");
  const result=await response.json();if(result.code!==200||!result.data?.surahs)throw new Error("Quran data unavailable");
  surahs=result.data.surahs;surahSelect.replaceChildren();
  surahs.forEach(s=>{const option=document.createElement("option");option.value=s.number;option.textContent=s.number+" - "+s.name;surahSelect.appendChild(option);});
  surahSelect.disabled=false;
  const requested=Number(new URLSearchParams(location.search).get("surah"))||1;
  renderSurah(Math.min(Math.max(requested,1),114));
 }catch(error){
  quranText.hidden=true;errorMessage.hidden=false;surahName.textContent="تعذر تحميل المصحف";
  surahMeta.textContent="تحقق من اتصال الإنترنت";console.error(error);
 }
}

/* فتح لوحة الأدوات وإغلاقها */
function setToolsOpen(open){toolsPanel.hidden=!open;toolsToggle.setAttribute("aria-expanded",String(open));}
toolsToggle.addEventListener("click",()=>setToolsOpen(toolsPanel.hidden));
document.getElementById("closeTools").addEventListener("click",()=>setToolsOpen(false));
surahSelect.addEventListener("change",e=>renderSurah(e.target.value));

/* تكبير وتصغير الخط */
function setFontSize(size){fontSize=Math.max(22,Math.min(44,size));document.documentElement.style.setProperty("--font-size",fontSize+"px");fontSizeValue.value=fontSize;}
document.getElementById("fontDown").addEventListener("click",()=>setFontSize(fontSize-2));
document.getElementById("fontUp").addEventListener("click",()=>setFontSize(fontSize+2));

/* التبديل بين الورق الفاتح والوضع الليلي */
const themeToggle=document.getElementById("themeToggle");
themeToggle.addEventListener("click",()=>{
 const night=document.body.classList.toggle("night");
 themeToggle.textContent=night?"☀ الوضع النهاري":"☾ الوضع الليلي";
 document.querySelector('meta[name="theme-color"]').content=night?"#121212":"#FAF6EB";
});
loadQuran();