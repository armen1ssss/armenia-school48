const toggle=document.querySelector('.menu-toggle'),nav=document.querySelector('.nav');toggle?.addEventListener('click',()=>{nav.classList.toggle('open');toggle.setAttribute('aria-expanded',nav.classList.contains('open'))});
const slides=[...document.querySelectorAll('.slide')];let current=0;function show(n){if(!slides.length)return;slides[current].classList.remove('active');current=(n+slides.length)%slides.length;slides[current].classList.add('active')}document.querySelector('.next')?.addEventListener('click',()=>show(current+1));document.querySelector('.prev')?.addEventListener('click',()=>show(current-1));setInterval(()=>show(current+1),6500);
document.querySelectorAll('a[href^="#"]').forEach(a=>a.onclick=()=>nav?.classList.remove('open'));
// Close mobile menu after any navigation action
nav?.querySelectorAll('a').forEach(a=>a.addEventListener('click',()=>nav.classList.remove('open')));
// Every content photograph leads to the school's Instagram; logo remains a home link.
document.querySelectorAll('main img').forEach(img=>{
 if(img.closest('a')) return;
 img.setAttribute('role','link'); img.setAttribute('tabindex','0'); img.setAttribute('aria-label',(img.alt||'Фотография')+' — открыть Instagram');
 const openInstagram=()=>window.open('https://instagram.com/armenian_community48','_blank','noopener');
 img.addEventListener('click',openInstagram); img.addEventListener('keydown',e=>{if(e.key==='Enter'||e.key===' '){e.preventDefault();openInstagram()}});
});

/* Blocks below are (re)built from content.json by content.js.
   They are initialised once content is ready (event 'content-ready'),
   with a delayed fallback for the static HTML if content.js is missing. */
function initNewsSlider(){
 const slider=document.querySelector('.news-slider'); if(!slider)return;
 const slides=[...slider.querySelectorAll('.news-slide')], thumbs=[...slider.querySelectorAll('.news-thumb')];let cur=0,timer;
 if(!slides.length)return;
 function showSlide(n){cur=(n+slides.length)%slides.length;slides.forEach((s,i)=>s.classList.toggle('active',i===cur));thumbs.forEach((t,i)=>t.classList.toggle('active',i===cur));}
 function start(){clearInterval(timer);timer=setInterval(()=>showSlide(cur+1),3400)}
 thumbs.forEach((t,i)=>t.addEventListener('click',()=>{showSlide(i);start()}));
 slider.addEventListener('mouseenter',()=>clearInterval(timer));slider.addEventListener('mouseleave',start);slider.addEventListener('focusin',()=>clearInterval(timer));slider.addEventListener('focusout',start);
 // The thumbnail strip moves independently from the featured slide.
 const strip=document.querySelector('.news-thumbs');
 if(strip){
  let direction=1,stripTimer;
  function move(){const step=(strip.querySelector('.news-thumb')?.getBoundingClientRect().width||180)+12;const end=strip.scrollWidth-strip.clientWidth;if(end<=2)return;if(strip.scrollLeft>=end-3)direction=-1;if(strip.scrollLeft<=3)direction=1;strip.scrollBy({left:direction*step,behavior:'smooth'})}
  function startStrip(){clearInterval(stripTimer);stripTimer=setInterval(move,4500)}
  strip.addEventListener('mouseenter',()=>clearInterval(stripTimer));strip.addEventListener('mouseleave',startStrip);strip.addEventListener('touchstart',()=>clearInterval(stripTimer),{passive:true});strip.addEventListener('touchend',startStrip,{passive:true});startStrip();
  // Dedicated full-width preview rail arrows.
  function step(dir){const card=strip.querySelector('.news-thumb');if(!card)return;strip.scrollBy({left:dir*(card.getBoundingClientRect().width+16),behavior:'smooth'})}
  document.querySelector('.preview-prev')?.addEventListener('click',()=>step(-1));
  document.querySelector('.preview-next')?.addEventListener('click',()=>step(1));
 }
 start();
}
function initVideoCarousel(){
 const section=document.querySelector('.video-section');if(!section)return;
 const slides=[...section.querySelectorAll('.video-slide')];if(!slides.length)return;let active=0,inView=false;
 slides.forEach(slide=>{const v=slide.querySelector('video');if(!v)return;const orient=()=>{slide.classList.toggle('is-portrait',v.videoHeight>v.videoWidth);slide.classList.toggle('is-landscape',v.videoWidth>=v.videoHeight)};v.addEventListener('loadedmetadata',orient);if(v.readyState>=1)orient()});
 function stopAll(){slides.forEach(s=>{s.querySelector('video')?.pause();s.querySelectorAll('iframe').forEach(f=>{try{f.contentWindow.postMessage(JSON.stringify({type:'player:pause',data:{}}),'https://rutube.ru')}catch(e){}})})}
 function render(n){stopAll();active=(n+slides.length)%slides.length;slides.forEach((s,i)=>s.classList.toggle('active',i===active));const counter=section.querySelector('.video-count b');if(counter)counter.textContent=String(active+1).padStart(2,'0');if(inView&&active===0)slides[0].querySelector('video')?.play().catch(()=>{})}
 section.querySelector('.video-prev')?.addEventListener('click',()=>render(active-1));section.querySelector('.video-next')?.addEventListener('click',()=>render(active+1));
 new IntersectionObserver(entries=>{inView=entries[0].isIntersecting&&entries[0].intersectionRatio>=.45;if(inView&&active===0){slides[0].querySelector('video')?.play().catch(()=>{})}else stopAll()},{threshold:[0,.45,.7]}).observe(section);
}
window.initDynamicBlocks=function(){
 if(window.__dynamicBlocksInit)return; window.__dynamicBlocksInit=true;
 initNewsSlider(); initVideoCarousel();
};
document.addEventListener('content-ready',()=>window.initDynamicBlocks());
(function contentWatchdog(){
 const started=Date.now();
 const iv=setInterval(()=>{
  if(window.__dynamicBlocksInit){clearInterval(iv);return}
  if(window.__siteContent||Date.now()-started>3000){window.initDynamicBlocks();clearInterval(iv)}
 },250);
})();
