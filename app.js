const $ = s => document.querySelector(s)
const main = $('#main')
const icons={
 home:'<path d="M3 10 12 3l9 7v9a2 2 0 0 1-2 2h-5v-7h-4v7H5a2 2 0 0 1-2-2z"/>',
 share:'<path d="M7 7 12 2l5 5M12 3v12M6 10H4v9q0 2 2 2h12q2 0 2-2v-9h-2"/>',
 cloud:'<path d="M6 18a5 5 0 1 1 0-10 7 7 0 0 1 13 2 4 4 0 1 1 0 8z"/>',
 journal:'<rect x="4" y="4" width="16" height="17" rx="3"/><path d="M8 2v4m8-4v4M4 9h16M9 15l2 2 4-4"/>',
 graph:'<path d="M4 4v16h16M9 15v-4m5 4V5m5 10V8"/>',
 team:'<circle cx="9" cy="8" r="4"/><path d="M2 20v-1a7 6 0 0 1 14 0v1m0-16a4 4 0 0 1 0 8m2 2q4 1 4 6"/>',
 plus:'<path d="M12 5v14M5 12h14"/>',
 clock:'<circle cx="12" cy="13.5" r="8.5"/><path d="M10 2h4m-2 0v3m7 2 1.5-1.5M12 9v5l3 1"/>',
 user:'<circle cx="12" cy="8" r="4"/><path d="M4 21a8 7 0 0 1 16 0"/>',
 camera:'<path d="M3 7h4l2-3h6l2 3h4q1 0 1 2v9q0 2-2 2H4q-2 0-2-2V9q0-2 1-2Z"/><circle cx="12" cy="13" r="4"/>',
 search:'<circle cx="10.6" cy="10.6" r="7.6"/><path d="m16.4 16.4 5 5"/>',
 bookmark:'<path d="M6 3h12a1 1 0 0 1 1 1v17l-7-4.6L5 21V4a1 1 0 0 1 1-1Z"/>',
 menu:'<path d="M3 8h18M3 16h18"/>',close:'<path d="m5 5 14 14M19 5 5 19"/>',
 next:'<path d="m9 5 7 7-7 7"/>',prev:'<path d="m15 5-7 7 7 7"/>',
 book:'<path d="M12 6Q7 3 2 5v14q5-2 10 1 5-3 10-1V5q-5-2-10 1v14"/>',
 map:'<path d="m2 6 7-3 6 3 7-3v15l-7 3-6-3-7 3zM9 3v15m6-12v15"/>',
 check:'<path d="m4 12 5 5L20 6"/>',
 play:'<path d="M6 4.8q0-2.3 2.1-1l12 7q2 1.2 0 2.4l-12 7Q6 21.5 6 19.2Z" fill="currentColor" stroke="none"/>'
}
const icon = key=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linejoin="round" stroke-linecap="round">${icons[key]}</svg>`
Object.assign(icons,{
 trend:'<path d="M2 18 10 10l4 4 8-9m-6 0h6v6"/>',
 route:'<circle cx="5" cy="19" r="3"/><circle cx="19" cy="5" r="3"/><path d="M7.3 16.7l9.4-9.4"/>',
 grid:'<rect x="3" y="3" width="7" height="7" rx="1.4"/><rect x="14" y="3" width="7" height="7" rx="1.4"/><rect x="3" y="14" width="7" height="7" rx="1.4"/><rect x="14" y="14" width="7" height="7" rx="1.4"/>',
 heat:Array.from({length:9},(_,i)=>'<rect x="'+(2+i%3*7.5)+'" y="'+(2+Math.floor(i/3)*7.5)+'" width="5.4" height="5.4" fill="currentColor" stroke="none" rx="1.2" opacity="'+[1,.54,.9,.36,.72,.5,.9,.32,.73][i]+'"/>').join(''),
 lock:'<rect x="5" y="10" width="14" height="11" rx="2"/><path d="M8 10V7a4 4 0 0 1 8 0v3m-4 2v4"/>',
 target:'<circle cx="12" cy="12" r="10"/><circle cx="12" cy="12" r="6"/><circle cx="12" cy="12" r="2"/>',
 download:'<path d="M12 2v13m-5-5 5 5 5-5M3 15v4q0 2 2 2h14q2 0 2-2v-4"/>',
 down:'<path d="m5 9 7 7 7-7"/>',
 grip:'<path d="M3 6h18M3 12h18M3 18h18"/>',
 medal:'<circle cx="12" cy="9" r="6.5"/><path d="M8 14 6 22l6-3 6 3-2-8"/>'
})
const tabs=[['home','home','首页'],['reports','trend','成长'],['learn','book','课堂'],['me','user','我的']]
$('.dock').innerHTML=tabs.map(([id,key,label])=>'<a href="#'+id+'">'+icon(key)+label+'</a>').join('')
let toastTimer
function toast(msg,shareId,saved=false){
 const box=$('#toast')
 box.textContent=msg
 if(saved){
  const mark=document.createElement('span')
  mark.className='savedMark'
  mark.innerHTML=icon('check')
  box.prepend(mark)
 }
 if(shareId){
  const id=device.profile.id,uid=cloud.member()?.uid
  const action=document.createElement('button')
  action.type='button'
  action.textContent='分享到朋友圈'
  action.onclick=()=>{
   box.replaceChildren()
   if(id!==device.profile.id||uid!==cloud.member()?.uid)return
   const item=device.records.find(s=>s.id===shareId)
   if(item)circle.compose(item)
  }
  box.append(action)
 }
 clearTimeout(toastTimer)
 toastTimer=setTimeout(()=>box.replaceChildren(),shareId?4600:1900)
}

let circleIdentity
const paths=['home','reports','learn','me','circle','history','heat','detail','goals','privacy','share']
function routeName(){
 const p=location.hash.slice(1).split('/')[0]
 return !p||p==='log'?'home':p==='team'?'circle':paths.includes(p)?p:'learn'
}
function sectionOf(page){
 return ['detail','heat','history','share'].includes(page)?'reports':['privacy','circle','goals'].includes(page)?'me':page
}
function render(reset=true){
 const page=routeName(),active=sectionOf(page)
 const arg=location.hash.split('/')[1]||''
 journal.leave(reset)
 circle.leave()
 circleIdentity=cloud.member()?.uid
 document.body.dataset.view=page
 $('.dock').hidden=!tabs.some(t=>t[0]===page)
 main.className=page==='circle'?'wrap page circlePage':'health'
 if(!journal.ready())main.innerHTML='<div class="holdStart">'+holds.html('正在打开目标V18…')+'</div>'
 else if(page==='circle')main.innerHTML='<a class="circleBack" href="#me">'+icon('prev')+'我的</a>'+circle.view()
 else main.innerHTML=health.view(page,arg,reset||!!main.querySelector('.holdStart'))
 journal.mount()
 if(journal.ready()&&page==='circle')circle.mount()
 for(const a of document.querySelectorAll('.dock a')){
  const activeTab=a.hash==='#'+active
  a.classList.toggle('active',activeTab)
  if(activeTab)a.setAttribute('aria-current','page')
  else a.removeAttribute('aria-current')
 }
 document.title=(page==='home'?'攀岩日记':main.querySelector('h1')?.textContent||'抱石日记')+' · 目标V18'
 if(reset){window.scrollTo(0,0);main.focus({preventScroll:true})}
}
window.addEventListener('v18-session',()=>{
 if(circleIdentity===cloud.member()?.uid)return
 circleIdentity=cloud.member()?.uid
 circle.leave()
 if(!document.querySelector('dialog[open]'))render(false)
 else journal.requestUpdate()
})
// Toolbar and browser Back pop the same entry, including a filtered history list.
if(!history.state?.v18)history.replaceState({v18:true},'')
window.addEventListener('hashchange',e=>{
 if(location.hash!=='#home')$('#toast').replaceChildren()
 const from=$('.dock a.active')?.hash.slice(1)||'home'
 const to=sectionOf(routeName())
 const parent=new URL(e.oldURL).hash||'#home'
 if(!history.state?.v18)history.replaceState({v18:true,parent},'')
 health.enter(parent)
 motion.navigate(()=>render(),from,to)
})

render()
journal.start()
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>journal.offlineReady()).catch(()=>{})
}
