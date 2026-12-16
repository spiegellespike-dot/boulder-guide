const $ = s => document.querySelector(s)
const main = $('#main'), finder = $('#finder'), input = $('#finder input')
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
$('.dock').innerHTML=[['home','home','首页'],['circle','team','朋友圈'],null,['learn','book','课堂'],['me','user','我的']].map(v=>v?'<a href="#'+v[0]+'">'+icon(v[1])+v[2]+'</a>':'<button data-op="new" aria-label="记一次攀岩">'+icon('plus')+'</button>').join('')
$('#search').innerHTML=icon('search')
$('#saved').innerHTML=icon('bookmark')+'<span>我的收藏</span>'
$('#close').innerHTML=icon('close')
const terms=[
 ['抱石','Bouldering','在较低的墙面上无绳攀爬一段短线路。地面铺有保护垫，仍需先学下攀和落地。',1],
 ['难度等级','V Grade','V 级是常见抱石难度标记，通常数字越大越难。各馆定级有差异，先看当地的分级表。',1],
 ['起步与完攀','Start / Top','依照标记建立起始姿势，再按馆规稳定控制终点。许多岩馆要求双手控制最后一个岩点。',4],
 ['解法','Beta','完成一条线的手脚顺序和身体动作。分享解法前，先问对方想不想听。',17],
 ['难点','Crux','最关键或最难通过的动作或片段。不同身高和动作习惯的人可能卡在不同位置。',16],
 ['大把手','Jug','手指能较深地扣进去的岩点，适合初学者练习脚法和重心转移。',6],
 ['斜面点','Sloper','缺少明显抓边的圆弧或斜面岩点，接触面积和受力方向都很重要。',9],
 ['体积块','Volume','固定在墙上的大型立体造型，可以改变墙面角度。能否直接抓踩以岩馆规定为准。',11],
 ['旗式','Flagging','伸出不承重的腿当配重，控制身体向一侧转开的趋势。',8],
 ['开门','Barn Door','失去一个支点后，身体像一扇门一样绕着其他支点向外转开。',8],
 ['脚跟钩挂','Heel Hook','用鞋跟勾住合适的岩点并回拉，辅助移动或稳定身体。',12],
 ['仰角墙','Overhang','上方向攀爬者一侧倾出的墙面。移动时需要留意脚点是否持续受力。',13],
 ['死点','Deadpoint','借身体上移速度接近零的短暂时机接住下一岩点。',14],
 ['项目线','Project','需要多次尝试、分段练习才有机会完攀的目标线路。',16]
]
const plans=[
 [['第一次进馆',1,'跟教练完成安全培训，指认落地区，练习低位下攀。'],['脚下有声吗',5,'找一条简单线，挑四个脚点练轻放。'],['独立读线',4,'预演前三步，再试爬并比较实际顺序。']],
 [['身体朝向',7,'选一段熟悉的直壁动作，对比正面和侧身。'],['控制开门',8,'练简单横移，对比自由腿收起和伸出。'],['换脚衔接',10,'在宽脚点完成换脚，再平稳接上下一步。']],
 [['仰角控制',13,'观察出手前后的脚尖压力，记录掉脚时机。'],['节奏变化',15,'跟教练在低位拆分一组连续动作，再串联。'],['项目复盘',16,'分析一处难点，验证一种调整，记录结果。']]
]
let state={saved:[],done:[],tasks:[],notes:{}}
try{Object.assign(state,JSON.parse(localStorage.getItem('yanxu-v1')))}catch{}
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
function save(){
 try{localStorage.setItem('yanxu-v1',JSON.stringify(state))}
 catch{toast('浏览器存储不可用，本次记录仅在当前页面有效')}
}
function toggle(list,id){
 if(list.includes(id)) list.splice(list.indexOf(id),1)
 else list.push(id)
 save()
}
let slide=0,filter=-1,plan=0
const slides=[
 ['intro','室内抱石，','从入门到精通','18 节分级课程，跟着动画拆解每一个动作。',1],
 ['flow','找到重心，','让动作更轻盈','用转髋和旗式控制摆动，在移动中保持平衡。',7],
 ['move','读懂难点，','突破你的极限','从仰角发力到动态协调，找到适合自己的解法。',13]
]
function banner(){
 let [photo,a,b,sub,id]=slides[slide]
 let next=slide===0&&state.done.length&&courses.find(c=>!state.done.includes(c.id))
 return `<div class="hero hero${slide}">
 <div class="wrap inside"><div class="copy">
 <div class="eyebrow">INDOOR BOULDERING</div>
 <h1>${a}<br>${b}<i></i></h1>
 <p>${sub}</p>
 <div class="actions"><a class="btn hot" href="#lesson/${next?next.id:id}">${icon('book')}${next?'继续学习':'开始学习'}</a><a class="btn glass" href="#path">${icon('map')}学习路线</a></div>
 </div>
 <img class="coverArt" src="assets/${photo}.webp" alt=""><div class="dots">${slides.map((s,i)=>`<button data-slide="${i}" aria-label="第 ${i+1} 张" aria-pressed="${i===slide}"></button>`).join('')}</div>
 <div class="controls"><button aria-label="上一张" data-slide="${(slide+2)%3}">${icon('prev')}</button><button aria-label="下一张" data-slide="${(slide+1)%3}">${icon('next')}</button></div>
 </div></div>`
}
function tabs(type,current){
 return `<div class="tabs">${(type==='plan'?levels:['全部',...levels]).map((l,i)=>{
 let value=type==='plan'?i:i-1
 return `<button data-${type}="${value}" aria-pressed="${value===current}">${l}</button>`
 }).join('')}</div>`
}
function bookmark(id){
 let active=state.saved.includes(id)
 return `<button class="pin" aria-label="${active?'取消收藏':'收藏'}${courses[id-1].title}" data-save="${id}" aria-pressed="${active}">${icon('bookmark')}</button>`
}
const photo=c=>`<img src="assets/${c.img}.webp" alt="">`
function grid(list){
 return `<div class="grid">${list.map(c=>`<article><a href="#lesson/${c.id}">
 <div class="thumb">${demos.poster(c.id)}<span class="badge">${levels[c.level]}</span></div>
 <h3>${c.title}</h3><div class="meta">${c.tag} <span>·</span> ${state.done.includes(c.id)?'已学完':'动画讲解'}</div></a>
 ${bookmark(c.id)}</article>`).join('')}</div>`
}
function row(c){
 return `<a class="row" href="#lesson/${c.id}">${photo(c)}<div><b>${c.title}</b><small>${levels[c.level]} · ${c.tag}${state.done.includes(c.id)?' · 已学完':''}</small></div>${icon('next')}</a>`
}
function home(){
 const picks=[[1,5,8,13],[1,2,3,5],[7,9,10,11],[13,14,15,16]][filter+1]
 return `<section id="slider" aria-label="推荐专题">${banner()}</section>
 <section class="wrap explore"><div class="heading"><h2>探索课程</h2>${tabs('filter',filter)}<a class="more" href="#library/${filter}">查看全部 ${icon('next')}</a></div>
 ${grid(picks.map(id=>courses[id-1]))}
 <div class="feature"><img loading="lazy" src="assets/kit.webp" alt=""><div><h2>下一次去岩馆，练什么？</h2><p>选好阶段，每次专注一个动作，记下你的练习心得。</p><a class="btn light" href="#plan">查看训练计划</a></div></div></section>`
}
const intro=(title,sub)=>`<h1>${title}</h1><p class="lead">${sub}</p>`
function path(){
 return intro('学习路线',`已学完 ${state.done.length} / 18 节 · 进度保存在本浏览器`)+levels.map((l,i)=>`<section class="panel"><h2>${l}</h2><p>${stages[i]}</p>${courses.filter(c=>c.level===i).map(row).join('')}</section>`).join('')
}
function doneButton(id){
 const done=state.done.includes(id)
 return `<button class="btn ${done?'dark':'hot'}" data-done="${id}" aria-pressed="${done}">${icon('check')}${done?'已学完':'标记学完'}</button>`
}
function lesson(c){
 const g=guide[c.id-1]
 return `<a class="more" href="#library/${c.level}">${icon('prev')} ${levels[c.level]}课程</a>
 <div class="lessonTitle"><h1>${c.title}</h1>${bookmark(c.id)}</div><p class="lead">${c.intro}</p>
 ${demos.markup(c.id)}
 <div class="safety">动画为简化示意。请先参加岩馆安全培训，确认落地区和下攀路径。${c.level===2||c.id===12?'请在教练指导下练习。':''}<a href="#safety">安全须知</a></div>
 <div class="reading">
 <h2>${g.heading}</h2><p>${g.scene}</p>
 ${c.steps.map((s,i)=>{const [t,p]=s.split('｜');return `<h2 class="step"><em>${i+1}</em>${t}</h2><p>${p}</p><p>${g.notes[i]}</p>`}).join('')}
 <h2>常见问题</h2>
 ${g.errors.map(([q,a])=>`<div class="mistake"><h3>${q}</h3><p>${a}</p></div>`).join('')}
 <div class="panel fieldwork"><h3>到馆练习</h3><p>${c.drill}</p><p>${g.practice}</p><h3>课后自检</h3><p>${c.check}</p></div>
 <section class="quiz"><h2>试试看</h2><p>${g.quiz[0]}</p>
 ${g.quiz.slice(1,4).map((v,i)=>`<button data-answer="${i}" aria-pressed="false"><b>${'ABC'[i]}</b>${v}</button>`).join('')}
 <p id="explain" role="status"></p></section>
 </div>
 <div class="end">${doneButton(c.id)}
 <a class="more" href="${c.id===18?'#path':'#lesson/'+(c.id+1)}">${c.id===18?'查看学习进度':'下一课'} ${icon('next')}</a></div>`
}
function training(){
 return intro('训练计划','每个阶段安排三次到馆练习，按恢复情况分开完成。')+tabs('plan',plan)+
 `<p>每次先热身，选择容易控制的低位线路，尝试之间充分休息。疼痛或动作失控时停止。首次到馆请先完成安全培训。</p>`+
 plans[plan].map(([title,id,sub],i)=>`<section class="panel"><label class="tick"><input type="checkbox" data-task="${id}" ${state.tasks.includes(id)?'checked':''}><b>第 ${i+1} 次 · ${title}</b></label><p>${sub}</p>
 ${row(courses[id-1])}<textarea data-note="${id}" aria-label="第 ${i+1} 次训练记录" rows="2" maxlength="1500" placeholder="记下线路、卡点和下次想试的动作…"></textarea></section>`).join('')+'<small>勾选和笔记自动保存在本浏览器。</small>'
}
function term(t){
 return `<details><summary>${t[0]} <small>${t[1]}</small>${icon('next')}</summary><p>${t[2]}</p>${row(courses[t[3]-1])}</details>`
}
function safety(){
 return intro('安全须知','本网站用于课前预习和课后复盘。请向岩馆教练现场学习安全操作。')+`<h2>上墙前</h2><p>即使有保护垫，坠落仍可能导致严重伤害。参加岩馆安全培训，现场学习下攀与落地。清空口袋，移走垫上物品，先热身。检查自己与邻线的落地区是否重叠。</p>
 <h2>攀爬和等待</h2><p>避免进入他人下方和可能摆到的区域。预留体力，尽量沿大点下攀到低处再离墙。没有把握就及时退出，请工作人员协助。出现疼痛立即停止。</p>
 <h2>延伸阅读</h2><p>卡通插画和场景配图由 AI 生成。动画是简化示意，标记和箭头用于提示观察位置，不代表精确的受力数据或安全距离。以下英文资料可供查阅。</p>
 <div class="refs"><a href="https://www.theclimbinghangar.com/terms-and-conditions">The Climbing Hangar · 抱石安全规则</a>
 <a href="https://www.theclimbinghangar.com/knowledge-basic-technique/indoor-climbing-wall-etiquette">The Climbing Hangar · 岩馆礼仪</a>
 <a href="https://www.rei.com/learn/expert-advice/climbing-techniques.html">REI · 脚法与平衡技术</a>
 <a href="https://www.climbstrong.com/resource-posts/fundamental-skills-precision-execution-and-balance">Climb Strong · 精准度与平衡练习</a>
 <a href="https://www.climbing.com/skills/why-to-train-dynamic-climbing/">Climbing · 动态与死点时机</a>
 <a href="https://www.climbstrong.com/resource-posts/boulder-strength-skill-sessions">Climb Strong · 分项练习与复盘</a></div>`
}

let circleIdentity
function sectionOf(page){
 return ['','home','log'].includes(page)?'home':['team','circle'].includes(page)?'circle':['me','reports'].includes(page)?'me':'learn'
}
function render(reset=true){
 circle.leave()
 journal.leave()
 circleIdentity=cloud.member()?.uid
 const [page,arg]=location.hash.slice(1).split('/')
 if(page==='library'&&reset) filter=levels[+arg]?+arg:-1
 let html='',cls='wrap page narrow'
 switch(page){
 case 'team':case 'circle':
 cls='wrap page circlePage'
 html=circle.view()
 break
 case 'me':case 'reports':case 'log':case 'home':case '':
 cls='wrap page journal '+(page==='reports'?'reportPage':page==='me'?'mePage':'diary')
 html=journal.view(page)
 break
 case 'library':
 cls='wrap page'
 html=intro('课程库','18 节室内抱石课，按阶段选择你的练习。')+tabs('filter',filter)+grid(courses.filter(c=>filter<0||c.level===filter))
 break
 case 'saved':
 cls='wrap page'
 html=intro('我的收藏','收藏和学习进度保存在当前浏览器。')+(state.saved.length?grid(state.saved.map(id=>courses[id-1])):'<div class="empty"><h2>还没有收藏课程</h2><p>点击课程右上角的书签，就能在这里找到它。</p><a class="btn dark" href="#library">浏览课程</a></div>')
 break
 case 'terms': html=intro('抱石词典','点开词条查看含义和相关课程。')+terms.map(term).join('');break
 case 'plan': html=training();break
 case 'lesson': html=courses[+arg-1]?lesson(courses[+arg-1]):path();break
 case 'path': html=path();break
 case 'safety': html=safety();break
 default: cls='';html='<div class="learning"><a href="#library">课程库</a><a href="#path">学习路线</a><a href="#plan">训练计划</a><a href="#terms">抱石词典</a></div>'+home()
 }
 main.className=cls
 main.innerHTML=html
 journal.mount()
 if(main.classList.contains('circlePage'))circle.mount()
 demos.bind()
 document.querySelectorAll('[data-note]').forEach(el=>el.value=state.notes[el.dataset.note]||'')
 const active=sectionOf(page)
 document.querySelectorAll('nav a,#saved').forEach(el=>{
  const here=el.hash==='#'+active||(el.id==='saved'&&page==='saved')
  el.classList.toggle('active',here)
  if(here)el.setAttribute('aria-current','page')
  else el.removeAttribute('aria-current')
 })
 document.title=(active==='home'?'攀岩日记':main.querySelector('h1')?.textContent||'抱石课堂')+' · 目标V18'
 if(reset){window.scrollTo(0,0);main.focus({preventScroll:true})}
}
function results(){
 const q=input.value.trim().toLowerCase()
 const list=courses.filter(c=>JSON.stringify([levels[c.level],c.title,c.tag,c.intro,c.steps,c.drill,guide[c.id-1]]).toLowerCase().includes(q))
 const matches=terms.filter(t=>t.join(' ').toLowerCase().includes(q))
 $('#results').innerHTML=q?(list.map(row).join('')+matches.map(term).join('')||'<p>没有找到匹配内容，试试「重心」或「脚法」。</p>'):'<h3>推荐课程</h3>'+[0,4,7,12].map(i=>row(courses[i])).join('')
 finder.scrollTop=0
}
function changeSlide(n){
 const forward=n===(slide+1)%slides.length
 slide=n
 $('#slider').innerHTML=banner()
 motion.reveal($('.coverArt'),forward?14:-14,0)
 motion.reveal($('#slider .copy'))
}
let start
main.addEventListener('touchstart',e=>{start=e.target.closest('#slider')?e.touches[0]:null},{passive:true})
main.addEventListener('touchend',e=>{
 if(!start)return
 const dx=e.changedTouches[0].clientX-start.clientX
 if(Math.abs(dx)>55&&Math.abs(dx)>Math.abs(e.changedTouches[0].clientY-start.clientY))changeSlide((slide+(dx<0?1:2))%3)
 start=null
})
document.addEventListener('click',e=>{
 const b=e.target.closest('button')
 if(finder.open&&e.target.closest('a'))finder.close()
 else if(e.target===finder)motion.dismiss(finder)
 if(!b)return
 const d=b.dataset
 if('answer' in d){
  const g=guide[+$('.demo').dataset.demo-1]
  const right=+d.answer===g.answer
  document.querySelectorAll('[data-answer]').forEach(btn=>btn.setAttribute('aria-pressed',btn===b))
  $('#explain').textContent=(right?'答对了。':'再想一想。')+g.quiz[4]
  $('#explain').classList.toggle('correct',right)
 }
 if(b.id==='search'){input.value='';results();finder.showModal();input.focus()}
 if(b.id==='close')motion.dismiss(finder)
 if('slide' in d)changeSlide(+d.slide)
 if('filter' in d||'plan' in d){
 if('filter' in d){
 filter=+d.filter
 if(location.hash.startsWith('#library'))history.replaceState(null,'','#library/'+filter)
 }else plan=+d.plan
 render(false)
 }
 if('save' in d){
 const id=+d.save
 toggle(state.saved,id)
 if(location.hash==='#saved')render(false)
 else b.outerHTML=bookmark(id)
 toast(state.saved.includes(id)?'已加入我的收藏':'已取消收藏')
 }
 if('done' in d){
 const id=+d.done
 toggle(state.done,id)
 b.outerHTML=doneButton(id)
 toast(state.done.includes(id)?'进度已更新 · '+state.done.length+' / 18':'已取消学完标记')
 }
})
main.addEventListener('input',e=>{
 const d=e.target.dataset
 if(d.task)toggle(state.tasks,+d.task)
 if(d.note){state.notes[d.note]=e.target.value;save()}
})
input.addEventListener('input',results)
window.addEventListener('v18-session',()=>{
 if(circleIdentity===cloud.member()?.uid)return
 circleIdentity=cloud.member()?.uid
 if(main.classList.contains('circlePage'))render(false)
 else {
  circle.leave()
  journal.mount()
 }
})
motion.cancelOnBack(finder,()=>motion.dismiss(finder))
window.addEventListener('hashchange',()=>{
 if(location.hash!=='#home')$('#toast').replaceChildren()
 const from=$('.dock a.active')?.hash.slice(1)||'home'
 const to=sectionOf(location.hash.slice(1).split('/')[0])
 motion.navigate(()=>render(),from,to)
})
render()
journal.start()
if('serviceWorker' in navigator&&location.protocol!=='file:'){
 navigator.serviceWorker.register('./sw.js').then(()=>navigator.serviceWorker.ready).then(()=>journal.offlineReady()).catch(()=>{})
}
