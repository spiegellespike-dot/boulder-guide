// A 版界面。存储、同步、训练统计均由 journal 与原数据层处理。
const health=(()=>{
 const {esc:e,goal,today,pretty,duration,week,periods,shift,range,mondayIndex,aggregate,grades,val,set,read,sorted,pad}=journal
 const q=s=>document.querySelector(s)
 const short=d=>pretty(d).slice(5)
 const dayName=d=>short(d)+'　星期'+week[mondayIndex(d)]
 const sent=s=>s.routes.filter(r=>r.sent).length
 const highest=rows=>grades[rows.reduce((n,r)=>r.sent?Math.max(n,grades.indexOf(r.grade)):n,0)]||'—'
 const best=rows=>highest(rows)==='未定级'?'—':highest(rows)
 const gym=s=>e(s.gym||'室内抱石')
 const link=s=>'#detail/'+s.id
 const sum=(items,prop)=>items.reduce((n,r)=>n+r[prop],0)
 const colors=['#a637f5','#007aff','#09bda8','#ff9500','#5856d6','#7bba3a','#2099ba','#d47d30','#545469']
 let anchor=today(),kind=0,heatDay='',heatMode=0,historyFilter={},settings=null,lastHash='',owner='',shareJob=0
 const fallback=href=>/^#(home|reports|me|detail|history|goals|privacy|share|heat)(\/[\w-]+){0,2}$/.test(history.state?.parent)?history.state.parent:href
 const returnTo=href=>{
  if(history.state?.v18&&history.state.parent)history.back()
  else location.replace(href)
 }
 const heading=(name,right='')=>`<div class="a-head"><h1>${name}</h1>${right}</div>`
 const title=(name,right='')=>`<div class="a-sub"><h2>${name}</h2>${right}</div>`
 const toolbar=(name,to,right='')=>`<div class="a-toolbar"><a href="${fallback(to)}" aria-label="返回">${icon('prev')}</a><h1>${name}</h1>${right||'<span></span>'}</div>`
 const hot=(op,text,attrs='')=>`<button type="button" data-act="${op}" ${attrs}>${text}</button>`
 const tick=()=>`<i class="a-ok">${icon('check')}</i>`
 const tab=(items,active,name)=>`<div class="a-tabs">${items.map((v,i)=>hot(name,v,`aria-pressed="${i===active}" data-i="${i}"`)).join('')}</div>`
 const more=()=>`<span class="a-arrow">${icon('next')}</span>`
 const metric=(value,unit,label,color='')=>`<div class="a-metric ${color}"><strong>${value}</strong>${unit?`<small>${unit}</small>`:''}<span>${label}</span></div>`
 const count=(n,unit)=>`<strong>${n}</strong><small>${unit}</small>`
 const time=n=>`<div class="a-value">${n>=60?count(Math.floor(n/60),'小时'):''}${n<60||n%60?count(n%60,'分钟'):''}</div>`
 const timeLabel=(name='攀岩时长')=>`<b class="a-label a-warm">${icon('clock')}${name}</b>`
 const lineLabel=(name='完攀线路')=>`<b class="a-label a-purple">${icon('route')}${name}</b>`
 const sendRatio=(n,total)=>`<div class="a-value"><strong>${n}</strong><small>/ ${total} 条</small></div>`
 const empty=msg=>`<div class="a-blank">${msg}</div>`
 function reset(){
  owner=device.profile?.id
  anchor=today();kind=0;heatDay='';heatMode=0;historyFilter={};settings=null
 }
 function stats(day=anchor,index=kind){
  const r=aggregate(read(),day,index)
  r.days=new Set(r.list.map(s=>s.date)).size
  r.sent=r.rows.filter(x=>x.sent).length
  r.percent=r.rows.length?Math.round(100*r.sent/r.rows.length):0
  r.rate=r.rows.length?r.percent+'%':'—'
  r.best=best(r.rows)
  return r
 }
 function preference(key,def){
  try{return JSON.parse(val(key))??def}catch{return def}
 }
 const cards={minutes:['攀岩时长','clock','orange'],sent:['完攀线路','route','purple'],heat:['攀岩热力图','heat','teal'],best:['最高完攀难度','medal','purple'],types:['线路类型分布','graph','blue']}
 function order(){
  const ids=preference('summary',['minutes','sent','heat'])
  return Array.isArray(ids)?[...new Set(ids.filter(id=>Object.hasOwn(cards,id)))]:['minutes','sent','heat']
 }
 function heatRow(now=today()){
  const amounts=new Map()
  for(const r of read())amounts.set(r.date,(amounts.get(r.date)||0)+r.minutes)
  return `<a class="a-card a-heatRow" href="#heat/${now}"><b class="a-label"><span class="a-teal">${icon('heat')}</span>攀岩热力图</b><span class="a-mosaic" aria-hidden="true">${Array.from({length:27},(_,i)=>`<i data-level="${level(amounts.get(shift(now,i-26))||0,true)}"></i>`).join('')}</span>${more()}</a>`
 }
 function bars(r,mini=false){
  const yearly=kind===2&&!mini
  const cells=yearly?r.bars.filter(b=>b.stamp<=today().slice(0,7)):r.bars
  const max=Math.max(1,...cells.map(b=>b.minutes))
  return `<div class="${mini?'a-spark':'a-chart'}${yearly?' a-year':''}">${cells.map((b,i)=>{
   const mark=`<i style="--pct:${b.minutes?Math.max(7,b.minutes/max*100):0}%" class="${b.minutes?'':'mutedBar'}"></i>`
   if(mini)return mark
   return hot('point',`<span>${mark}</span><small>${yearly?(i+1)+(cells.length<=7?'月':''):week[i]}</small>`,`data-day="${b.stamp}" data-min="${b.minutes}" aria-label="${b.name} ${duration(b.minutes)}"`)
  }).join('')}</div>`
 }
 function home(){
  const now=today(),r=stats(now,0),done=r.days>=goal(),running=V18Session.running()
  const side='本周'+more()
  const views={
   minutes:()=>`<a href="#reports/week" class="a-card a-summary"><div><div class="a-flex">${timeLabel()}<span>${side}</span></div>${time(r.minutes)}</div>${bars(r,true)}</a>`,
   sent:()=>`<a href="#reports/week" class="a-card a-summary"><div><div class="a-flex">${lineLabel()}<span>${side}</span></div>${sendRatio(r.sent,r.rows.length)}</div><div class="a-ring" style="--score:${r.percent}%"><b>${r.rate}</b></div></a>`,
   heat:()=>heatRow(),
   best:()=>`<a class="a-card a-peak" href="#reports/week">${lineLabel('本周最高完攀')}<strong>${r.best}</strong></a>`,
   types:()=>typeCard(r)
  }
  return `${heading(`目标V18<small>${dayName(now)}</small>`,`<a class="a-avatar" aria-label="我的" href="#me">${icon('user')}</a>`)}
  <section class="a-card a-week">
   <a href="#goals" class="a-flex a-goal">${done?tick():''}<b>本周目标${done?'已达成':''}</b><span><strong>${r.days}</strong> / ${goal()} 天</span></a>
   <div class="a-calendar">${r.bars.map((b,i)=>hot('day',`<span>${week[i]}</span><b>${Number(b.stamp.slice(-2))}</b>`,`data-day="${b.stamp}" aria-label="${pretty(b.stamp)}${b.minutes?'，已打卡':'，打卡'}" class="${b.minutes?'logged':''} ${now===b.stamp?'today':''}" ${b.stamp>now?'disabled':''}`)).join('')}</div>
   <div class="a-actions">${hot('record',icon('plus')+'记一次')}${hot('timer',icon('clock')+(running?'继续计时':'开始计时'))}</div>
  </section>
  ${title('摘要','<a href="#goals">编辑</a>')}
  <div class="a-deck">${order().map(k=>views[k]()).join('')||empty('点「编辑」添加想看的摘要')}</div>`
 }
 function typeCard(r){
  if(!r.rows.length)return `<div class="a-card">${empty('添加线路后查看类型分布')}</div>`
  const groups=r.style.slice(0,6)
  if(r.style.length>6)groups.push({name:'其他',count:sum(r.style.slice(6),'count')})
  let offset=0
  const gradient=groups.map(({count},i)=>{
   const start=offset
   offset+=count/r.rows.length*100
   return `${colors[i]} ${start}% ${offset}%`
  }).join(',')
  return `<div class="a-card a-types"><div class="a-donut" style="--stops:${gradient}"><span><strong>${r.rows.length}</strong>条线路</span></div><div>${groups.map((g,i)=>`<div class="a-flex"><i style="background:${colors[i]}"></i>${e(g.name)}<b>${g.count}</b></div>`).join('')}</div></div>`
 }
 function milestones(r){
  const days=[...new Set(r.list.map(x=>x.date))].sort(),n=days.length
  const goalDay=n>=10?n-n%10:n>=5?5:n?1:0
  const first=r.list.slice().reverse().find(x=>best(x.routes)===r.best)
  const row=(ico,name,date)=>`<a href="#heat/${date}" class="a-flex">${ico}<b>${name}</b><span>${short(date)}</span></a>`
  return `<div class="a-card a-rows">${r.best!=='—'&&first?row(lineLabel(''),'本年首次完攀 '+r.best,first.date):''}${n?row(`<span class="a-teal">${icon('journal')}</span>`,'累计攀岩 '+goalDay+' 天',days[goalDay-1]):empty('本年还没有记录')}</div>`
 }
 function reports(){
  const r=stats(),year=kind===2,month=kind===1
  const label=kind?r.title:((r.from.slice(0,4)!==today().slice(0,4)?r.from.slice(0,4)+'年':'')+short(r.from)+' — '+short(r.to))
  const statsRow=`<a href="#history/${r.from}/${r.to}" class="a-stats">${metric(r.days,'天','攀岩天数')}${metric(r.sent,year?'条':'/ '+r.rows.length,'完攀线路')}${metric(year?r.best:r.rate,'',year?'最高完攀':'完攀率')}</a>`
  return `${heading('成长',`<a class="a-share" href="#share" aria-label="分享${periods[kind]}报">${icon('share')}</a>`)}
   ${tab(['周报','月报','年报'],kind,'period')}
   <div class="a-dates">${hot('shift',icon('prev'),`aria-label="上一${periods[kind]}" data-dir="-1" ${r.from<='1900-01-01'?'disabled':''}`)}<label>${label}<input type="date" aria-label="跳转日期" id="jump" value="${anchor}" max="${today()}" min="1900-01-01"></label>${hot('shift',icon('next'),`aria-label="下一${periods[kind]}" data-dir="1" ${r.to>=today()?'disabled':''}`)}</div>
   <section class="a-card a-trend">
    <div class="a-flex">${timeLabel(year?'累计攀岩时长':'攀岩时长')}${!kind&&r.days>=goal()?'<b class="a-teal a-flex">'+tick()+'目标达成</b>':''}</div>
    ${time(r.minutes)}${month?statsRow:bars(r)}
   </section>
   ${month?'':`<div class="a-card a-statcard">${statsRow}</div>`}
   ${kind===0?title('本周打卡',`<a href="#history">全部记录${more()}</a>`)+`<div class="a-card a-rows">${r.list.map(x=>`<a href="${link(x)}" class="a-flex"><span class="a-purple">${icon('route')}</span><b>${short(x.date)}</b><b>${x.minutes} 分钟</b><b>${sent(x)} / ${x.routes.length}</b>${more()}</a>`).join('')||empty('这周还没有记录　'+hot('record','记一次'))}</div>`:year?title('年度里程碑')+milestones(r):title('线路类型')+typeCard(r)+`<a class="a-card a-peak" href="#history/${r.from}/${r.to}">${lineLabel('本月最高完攀')}<strong>${r.best}</strong></a>`}
   ${heatRow(r.to>today()?today():r.to)}
   ${r.list.length?`<details class="a-card a-dist"><summary>更多统计 · 到馆 ${r.list.length} 次</summary><p>${e(r.recap)}</p>${[r.grade,r.style].map((groups,i)=>groups.length?`<h3>${i?'线路类型':'难度分布'} · 完攀 / 线路</h3>`+groups.map(g=>`<div class="a-flex"><b>${e(g.name)}</b><meter min="0" max="${g.count}" value="${g.sent}"></meter>${g.sent} / ${g.count}</div>`).join(''):'').join('')}</details>`:''}`
 }


 function stamps(s){
  if(!s.startTime)return ''
  const [h,m]=s.startTime.split(':').map(Number),end=h*60+m+s.minutes
  return `　${s.startTime} – ${end>=1440?'次日 ':''}${pad(Math.floor(end/60)%24)}:${pad(end%60)}`
 }
 const sessionStats=s=>`<div class="a-stats">${metric(s.minutes,'分钟','攀岩时长','a-warm')}${metric(sent(s),'/'+s.routes.length+' 条','完攀','a-purple')}${metric(best(s.routes),'','最高难度')}</div>`
 const valid=day=>/^\d{4}-\d\d-\d\d$/.test(day)&&day>='1900-01-01'&&day<=today()&&Number.isFinite(Date.parse(day))&&new Date(day).toISOString().slice(0,10)===day
 function level(n,byMinutes){
  return byMinutes?Math.min(4,Math.ceil(n/60)):Math.min(4,n)
 }
 function heat(){
  const day=heatDay||today(),y=+day.slice(0,4),start=y+'-01-01',first=shift(start,-mondayIndex(start))
  const stop=y===+today().slice(0,4)?today():y+'-12-31'
  const all=sorted(),daily=new Map(),weeks=new Set()
  for(const s of all){
   weeks.add(shift(s.date,-mondayIndex(s.date)))
   if(s.date>=start&&s.date<=stop){
    if(!daily.has(s.date))daily.set(s.date,[])
    daily.get(s.date).push(s)
   }
  }
  let streak=0,stamp=shift(stop,-mondayIndex(stop))
  if(!weeks.has(stamp)&&stop===today())stamp=shift(stamp,-7)
  while(weeks.has(stamp)){streak++;stamp=shift(stamp,-7)}
  const cells=[],labels=[]
  for(let i=0;;i+=7){
   const date=shift(first,i)
   if(date>stop)break
   const month=Array.from({length:7},(_,j)=>shift(date,j)).find(d=>d.endsWith('-01')&&d<=stop)
   labels.push(`<span>${month?Number(month.slice(5,7))+'月':''}</span>`)
   for(let j=0;j<7;j++){
    const t=shift(date,j),items=daily.get(t)||[],minutes=sum(items,'minutes')
    if(t<start||t>stop){cells.push('<i></i>');continue}
    const l=level(heatMode?minutes:items.length,heatMode)
    cells.push(hot('heat-day','',`aria-label="${pretty(t)}，${items.length} 次，${duration(minutes)}" aria-pressed="${t===day}" data-level="${l}" data-day="${t}"`))
   }
  }
  const sessions=daily.get(day)||[]
  return `${toolbar('攀岩热力图','#reports')}${tab(['打卡天数','攀岩时长'],heatMode,'heat-mode')}
  <div class="a-card a-heat">
   <div class="a-flex"><b class="a-label"><span class="a-teal">${icon('journal')}</span>${y} 年</b>
   <div>${hot('year',icon('prev'),`aria-label="上一年" data-dir="-1" ${y<=1900?'disabled':''}`)}${hot('year',icon('next'),`aria-label="下一年" data-dir="1" ${stop===today()?'disabled':''}`)}</div></div>
   <div class="a-flex">${heatMode?time(sum([...daily.values()].flat(),'minutes')):`<div class="a-value">${count(daily.size,'天')}</div>`}<small>${streak?'连续 '+streak+' 周有打卡':'选一天查看记录'}</small></div>
   <div class="a-scroll" tabindex="0"><div class="a-matrix" style="--weeks:${labels.length}"><div>${labels.join('')}</div><div class="a-cells">${cells.join('')}</div></div></div>
   <div class="a-legend"><span>${heatMode?'每天累计时长':'每天打卡次数'}</span>少${[1,2,3,4].map(i=>`<i data-level="${i}"></i>`).join('')}多</div>
  </div>
  ${title(short(day),'<a href="#history">全部记录</a>')}
  ${sessions.map(s=>`<a class="a-card a-session" href="${link(s)}"><b class="a-flex"><span class="a-teal">${icon('journal')}</span>${gym(s)}${more()}</b><p>周${week[mondayIndex(day)]}${stamps(s)}</p>${sessionStats(s)}
   ${s.photos[0]?`<img data-src="${s.photos[0]}" alt="本次照片">`:''}<div class="a-see">查看打卡详情${icon('next')}</div></a>`).join('')}
  ${hot('record',icon('plus')+(sessions.length?'当天再记一次':'补记这天的攀岩'),`data-day="${day}" class="a-primary"`)}`
 }
 function historyRows(){
  const {from,to,month,grade,type,search}=historyFilter
  const list=sorted().filter(s=>(month?s.date.startsWith(month):!from||s.date>=from&&s.date<=to)&&
    ((!grade&&!type)||s.routes.some(r=>(!grade||r.grade===grade)&&(!type||r.style===type)))&&
    (!search||[s.gym,s.note,...s.routes.flatMap(r=>[r.grade,r.style,r.name,r.note])].join(' ').toLowerCase().includes(search.trim().toLowerCase())))
  const groups=new Map()
  for(const s of list){
   const key=s.date.slice(0,7)
   if(!groups.has(key))groups.set(key,[])
   groups.get(key).push(s)
  }
  return [...groups].map(([key,items])=>title((key.slice(0,4)!==today().slice(0,4)?key.slice(0,4)+' 年 ':'')+Number(key.slice(-2))+' 月',`<small>${new Set(items.map(s=>s.date)).size} 天 · ${duration(sum(items,'minutes'))}</small>`)+
   `<div class="a-card a-list">${items.map(s=>`<a href="${link(s)}"><b>${Number(s.date.slice(-2))}<small> 日</small></b>${s.photos.length?`<img data-src="${s.photos[0]}" alt="">`:`<i>${icon('route')}</i>`}
    <div><b>${gym(s)}</b><small>${s.minutes} 分钟 · 完攀 ${sent(s)}/${s.routes.length} 条</small></div>${more()}</a>`).join('')}</div>`).join('')||empty('没有符合条件的打卡')
 }
 function historyPage(){
  const f=historyFilter
  const select=(k,def,values)=>`<select data-filter="${k}" aria-label="${def}"><option value="">${def}</option>${values.map(v=>`<option value="${e(v)}" ${f[k]===v?'selected':''}>${k==='month'&&v?v.slice(0,4)+' 年 '+Number(v.slice(-2))+' 月':e(v)}</option>`).join('')}</select>`
  return `${toolbar('历史打卡','#reports','<a href="#heat" aria-label="攀岩热力图">'+icon('journal')+'</a>')}
  <label class="a-search">${icon('search')}<input type="search" value="${e(f.search||'')}" placeholder="搜索岩馆、线路或笔记" aria-label="搜索打卡" maxlength="120"></label>
  <div class="a-filters">${select('month','全部月份',[...new Set(sorted().map(r=>r.date.slice(0,7)))])}
  ${select('grade','难度',grades)}${select('type','类型',[...new Set(read().flatMap(r=>r.routes.map(x=>x.style)))])}</div>
  ${f.from?hot('clear',`${pretty(f.from)} — ${short(f.to)}　×`,'class="a-range"'):''}
  <div id="resultsA">${historyRows()}</div>
  <a class="a-card a-see" href="#heat">${icon('journal')} 查看攀岩热力图</a>`
 }
 function detail(id){
  const s=read().find(r=>r.id===id)
  if(!s)return toolbar('打卡详情','#history')+empty('找不到这次打卡')+'<a class="a-see" href="#history">返回历史打卡</a>'
  const count=s.routes.length
  return `${toolbar('打卡详情','#history',hot('edit','编辑'))}
   <h2 class="a-gym">${gym(s)}</h2><p class="a-stamp">${dayName(s.date)}${stamps(s)}</p>
   <div class="a-card a-statcard">${sessionStats(s)}</div>
   ${title('照片与笔记',hot('notes',s.note||s.photos.length?'编辑':'添加'))}
   ${s.note||s.photos.length?`<div class="a-card a-notes"><div>${s.photos.map(id=>hot('photo',`<img data-src="${id}" alt="攀岩照片">`,`data-id="${id}"`)).join('')}</div>
    ${s.note?`<p>${e(s.note)}</p>`:''}${s.noteRoute!=null?`<small>关联线路　${e(s.routes[s.noteRoute].grade+' '+s.routes[s.noteRoute].style)}</small>`:''}</div>`:''}
   ${title('线路明细',`<small>共 ${count} 条</small>`)}
   <div class="a-card a-list a-lines">${s.routes.map((r,i)=>hot('edit',`<b>${e(r.grade)}</b><span>${e(r.style)}</span><small>${r.tries} 次尝试</small><span class="${r.sent?'a-teal':''}">${r.sent?tick()+'完攀':'未完攀'}</span>${more()}${r.name||r.note?`<p>${e([r.name,r.note].filter(Boolean).join(' · '))}</p>`:''}`,`data-i="${i}"`)).join('')||empty('暂未记录线路')}${count>3?hot('expand','展开全部 '+count+' 条'+icon('down'),'class="a-see"'):''}</div>
   ${hot('circle',icon('share')+'分享到朋友圈','class="a-primary"')}`
 }


 const option=(glyph,c,label,attrs,info='')=>{
  const tag=attrs.startsWith('href')?'a':'button'
  return `<${tag} ${attrs}><i class="a-ico a-${c}">${icon(glyph)}</i><b>${label}</b><small>${info}</small>${more()}</${tag}>`
 }
 function me(){
  const r=stats(today(),2),member=cloud.member(),name=member?.name||device.profile.name
  const acct=cloud.enabled?'data-cloud="open"':'data-op="profile"'
  return `${heading('我的')}
   <div class="a-card a-account"><button ${acct}><span class="a-avatar">${icon('user')}</span><span><b>${e(name)}</b><small>${member?'云端账号':cloud.enabled?'登录或注册':'本机档案'}</small></span>
    <span class="a-sync"><span class="a-teal">${icon('cloud')}</span><small data-sync-status>${e(cloud.brief())}</small></span></button>
    <a href="#reports/year" class="a-stats">${metric(r.days,'天','今年打卡')}${metric(r.sent,'条','今年完攀')}${metric(r.best,'','最高难度')}</a></div>
   ${title('我的记录')}<div class="a-card a-settings">
    ${option('book','blue','历史打卡','href="#history"')}
    ${option('journal','teal','攀岩热力图','href="#heat"')}
    ${option('graph','purple','我的周报','href="#reports/week"')}
    ${option('team','blue','朋友圈','href="#circle"')}
   </div>
   ${title('偏好设置')}<div class="a-card a-settings">
    ${option('target','blue','每周目标','href="#goals"',goal()+' 天')}
    ${option('grid','purple','首页摘要','href="#goals"')}
    ${option('lock','teal','数据与隐私','href="#privacy"')}
   </div>`
 }
 function settingsRows(){
  const row=(id,on)=>{
   const [name,key,color]=cards[id]
   return `<div class="a-opt" data-card="${id}">${hot('toggle-card',`<span class="a-check">${on?icon('check'):''}</span><i class="a-${color}">${icon(key)}</i>${name}`,`aria-pressed="${on}"`)}${on?hot('move',icon('grip'),`class="a-move" aria-label="调整${name}顺序，点按向上移动或拖动"`):''}</div>`
  }
  const more=Object.keys(cards).filter(k=>!settings.ids.includes(k))
  return `<div class="a-card a-settings" id="activeCards">${settings.ids.map(id=>row(id,true)).join('')||empty('从下方添加摘要')}</div>${more.length?title('更多指标')+'<div class="a-card a-settings">'+more.map(id=>row(id,false)).join('')+'</div>':''}`
 }
 function goals(){
  settings??={n:goal(),ids:order()}
  return `${toolbar('目标与首页','#me',hot('save-goals','完成'))}
   ${title('每周目标')}
   <div class="a-card a-step"><b class="a-label"><span class="a-teal">${icon('journal')}</span>每周攀岩天数</b>
    <div>${hot('step','−','data-dir="-1" aria-label="减少一天"')}<b><strong id="goalDays">${settings.n}</strong> 天</b>${hot('step','+','data-dir="1" aria-label="增加一天"')}</div>
    <small>同一天多次打卡，只计为 1 天。</small></div>
   ${title('首页摘要')}<p class="a-hint">拖动右侧图标调整顺序，轻点可上移。</p>
   <div id="cardPrefs">${settingsRows()}</div>
   ${hot('save-goals','保存设置','class="a-primary"')}`
 }
 const shareFlags=()=>['gym','photos','note'].map(key=>val('share.'+key)==='1')
 function privacy(){
  const flags=shareFlags()
  return `${toolbar('数据与隐私','#me')}${title('账号同步')}
   <div class="a-card a-settings">
   ${option('cloud','teal','同步状态',cloud.enabled?'data-cloud="open"':'data-op="profile"',`<span data-sync-status>${e(cloud.brief())}</span>`)}
   ${option('user','blue','当前档案','data-op="profile"',e(device.profile.name))}</div>
   <p class="a-hint">${cloud.member()?'在另一台设备上登录同一网站账号即可同步打卡。':'未同步的记录仅保存在此浏览器。换设备前，请先登录同步或备份。'}</p>
   ${title('分享偏好')}<div class="a-card a-settings">${['显示岩馆名称','显示攀岩照片','显示训练笔记'].map((s,i)=>`<label>${s}<input type="checkbox" role="switch" data-share-pref="${['gym','photos','note'][i]}" ${flags[i]?'checked':''}></label>`).join('')}</div>
   <p class="a-hint">只影响报告分享图，不会更改原始记录。</p>
   <a href="#share/week" class="a-card a-see">${icon('share')}预览周报分享图${more()}</a>
   ${title('照片')}<div class="a-card a-settings"><div><span class="a-blue">${icon('camera')}</span>上传前自动压缩<small>每张 ≤ 1 MB</small></div></div>
   <button class="a-card a-see" data-op="profile">档案与备份${more()}</button>`
 }
 function share(){
  const flags=shareFlags()
  const hidden=['岩馆','照片','笔记'].filter((_,i)=>!flags[i])
  return `${toolbar('分享'+periods[kind]+'报','#reports','<a href="#privacy">设置</a>')}
  <div id="poster">${holds.html('正在制作分享图…')}</div>
  <p class="a-private">${icon('lock')}${hidden.length?'已隐藏'+hidden.join('、'):'分享前请核对岩馆、照片和笔记'}</p>
  <div class="a-actions a-share-actions"><a id="downloadReport">${icon('download')}保存图片</a>${hot('share-file','分享给朋友','disabled')}</div>`
 }
 async function poster(job){
  const r=stats(),flags=shareFlags(),s=q('#poster')
  const subtitle=kind?r.title:short(r.from)+' – '+short(r.to)
  const extra=[]
  if(flags[0])extra.push([...new Set(r.list.map(x=>x.gym).filter(Boolean))].join(' · '))
  if(flags[2])extra.push(r.list.find(x=>x.note)?.note?.replace(/\s+/g,' ')||'')
  const photo=flags[1]&&r.list.find(x=>x.photos.length)?.photos[0]
  let img
  if(photo)try{
   const file=await device.photo(photo)
   if(file)img=await createImageBitmap(file)
  }catch{}
  if(job!==shareJob||!s?.isConnected){img?.close();return}
  const canvas=document.createElement('canvas'),scale=3
  const lines=extra.filter(Boolean),h=458+lines.length*27+(img?145:0)
  canvas.width=360*scale;canvas.height=h*scale
  const ctx=canvas.getContext('2d')
  ctx.scale(scale,scale)
  const teal='#00b69e',gray='#686870',ink='#09090b',orange='#ff9500',violet='#a336f5'
  const rect=(x,y,w,h,c)=>{ctx.fillStyle=c;ctx.fillRect(x,y,w,h)}
  function label(str,x,y,size,fill=ink,weight=600,width=316){
   ctx.font=`${weight} ${size}px -apple-system,BlinkMacSystemFont,"PingFang SC","Microsoft YaHei",sans-serif`
   ctx.fillStyle=fill
   if(ctx.measureText(str).width>width*1.4){
    while(str.length&&ctx.measureText(str+'…').width>width)str=str.slice(0,-1)
    str+='…'
   }
   ctx.fillText(str,x,y,width)
  }
  function check(x,y,on){
   if(!on)return rect(x-6,y-1,12,2,'#c4c4c9')
   ctx.fillStyle=teal;ctx.beginPath();ctx.arc(x,y,12,0,2*Math.PI);ctx.fill()
   ctx.beginPath();ctx.moveTo(x-5,y);ctx.lineTo(x-1,y+4);ctx.lineTo(x+6,y-4);ctx.strokeStyle='white';ctx.lineWidth=3;ctx.lineCap='round';ctx.lineJoin='round';ctx.stroke()
  }
  rect(0,0,360,h,'white')
  ctx.fillStyle=teal;ctx.beginPath();ctx.ellipse(33,32,16,10,-.66,0,Math.PI*2);ctx.fill()
  ctx.beginPath();ctx.fillStyle='white';ctx.arc(37,29,3.4,0,2*Math.PI);ctx.fill()
  label('目标V18',56,40,20)
  ctx.textAlign='right';label(subtitle,340,40,14,gray,500,165);ctx.textAlign='left'
  label('我的抱石'+periods[kind]+'报',20,96,32)
  if(kind===0){
   check(33,132,r.days>=goal())
   label(r.days>=goal()?'本周目标达成':`本周攀岩 ${r.days} / ${goal()} 天`,55,139,19,teal)
   ctx.textAlign='center'
   r.bars.forEach((b,i)=>{const x=33+i*49;label(week[i],x,183,14,gray);check(x,209,b.minutes>0)})
   ctx.textAlign='left'
  }else{
   label('最高完攀  '+r.best,22,134,18,teal)
   const max=Math.max(1,...r.bars.map(b=>b.minutes))
   r.bars.forEach((b,i)=>{const ht=Math.max(2,64*b.minutes/max),w=320/r.bars.length;rect(20+i*w,222-ht,w*.72,ht,b.minutes?orange:'#e8e9ee')})
  }
  rect(18,242,324,1,'#ececf1');rect(18,342,324,1,'#ececf1');rect(180,257,1,178,'#ececf1')
  const mins=r.minutes
  ;[[r.days+'','天','打卡',teal],[mins>=60?(mins/60).toFixed(1).replace(/\.0$/,''):String(mins),mins>=60?'小时':'分钟','攀岩时长',orange],[String(r.sent),'/ '+r.rows.length+' 条','完攀线路',violet],[r.rate,'','完攀率',ink]].forEach(([v,u,name,c],i)=>{
   const x=i%2?202:24,y=i<2?302:403
   const size=v.length>3?33:43
   label(v,x,y,size,c,750,u?79:136)
   label(u,x+Math.min(79,ctx.measureText(v).width)+5,y,16,gray,500,56)
   label(name,x,y+26,15,gray,500)
  })
  lines.forEach((str,i)=>label(str,22,468+i*27,15,gray,500))
  if(img){
   const w=316,h=128,k=Math.max(w/img.width,h/img.height)
   ctx.drawImage(img,(img.width-w/k)/2,(img.height-h/k)/2,w/k,h/k,22,454+lines.length*27,w,h)
   img.close()
  }
  const result=new Image()
  result.src=canvas.toDataURL('image/png')
  result.alt=`${subtitle}，打卡${r.days}天，攀岩${duration(r.minutes)}，完攀${r.sent}条`
  s.replaceChildren(result)
  const dl=q('#downloadReport'),btn=q('[data-act="share-file"]')
  dl.href=result.src
  dl.download=`目标V18-${r.from}-${periods[kind]}报.png`
  canvas.toBlob(blob=>{
   if(!blob||!s.isConnected||job!==shareJob)return
   btn.disabled=false
   btn.onclick=async()=>{
    try{
     const data={files:[new File([blob],dl.download,{type:'image/png'})]}
     if(navigator.canShare?.(data))await navigator.share(data)
     else {dl.click();toast('请保存图片后分享给朋友')}
    }catch(err){if(err.name!=='AbortError')toast('请长按分享图保存')}
   }
  })
 }


 function refresh(){
  render(false)
  motion.reveal(q('.health'),0,6)
 }
 function showDay(day){
  heatDay=day
  const scroll=q('.a-scroll'),x=scroll?.scrollLeft
  render(false)
  if(scroll&&q('.a-scroll')){
   q('.a-scroll').scrollLeft=x
   motion.pop(q('.a-cells [aria-pressed=true]'))
   motion.reveal(q('.a-session'))
  }
 }
 function changeCards(){
  q('#cardPrefs').innerHTML=settingsRows()
  motion.reveal(q('#activeCards'))
 }
 let drag=null,suppress=false
 document.addEventListener('pointerdown',ev=>{
  const handle=ev.target.closest('.a-move')
  if(!handle||!ev.isPrimary)return
  suppress=false
  const row=handle.parentElement
  drag={handle,row,start:ev.clientY,index:settings.ids.indexOf(row.dataset.card),id:ev.pointerId}
  handle.setPointerCapture(ev.pointerId)
 })
 document.addEventListener('pointermove',ev=>{
  if(!drag||ev.pointerId!==drag.id)return
  const {row,start}=drag,delta=ev.clientY-start
  if(Math.abs(delta)<5&&!suppress)return
  suppress=true
  row.classList.add('lifted')
  row.style.translate='0 '+delta+'px'
  const rows=[...q('#activeCards').children]
  drag.to=Math.min(rows.length-1,Math.max(0,drag.index+Math.round(delta/row.offsetHeight)))
  rows.forEach((node,i)=>{
   if(node!==row)node.style.translate='0 '+(i<drag.index&&i>=drag.to?100:i>drag.index&&i<=drag.to?-100:0)+'%'
  })
 })
 function drop(ev){
  if(!drag||ev.pointerId!==drag.id)return
  const {index,to}=drag
  drag=null
  if(!suppress)return
  if(ev.type==='pointerup'&&to!=null)settings.ids.splice(to,0,settings.ids.splice(index,1)[0])
  changeCards()
 }
 document.addEventListener('pointerup',drop)
 document.addEventListener('pointercancel',drop)
 const historyRefresh=()=>{q('#resultsA').innerHTML=historyRows();journal.mount()}
 document.addEventListener('input',ev=>{
  if(ev.target.matches('.a-search input')){historyFilter.search=ev.target.value;historyRefresh()}
 })
 document.addEventListener('change',ev=>{
  const t=ev.target
  if(t.id==='jump'&&valid(t.value)){anchor=t.value;refresh()}
  if(t.dataset.filter){
   historyFilter[t.dataset.filter]=t.value
   if(t.dataset.filter==='month'){historyFilter.from=null;q('.a-range')?.remove()}
   historyRefresh()
  }
  if(t.dataset.sharePref&&!set('share.'+t.dataset.sharePref,t.checked?'1':'0'))t.checked=!t.checked
 })
 document.addEventListener('click',ev=>{
  const previous=ev.target.closest('.a-toolbar a[aria-label="返回"],.circleBack')
  if(previous&&!ev.metaKey&&!ev.ctrlKey){
   ev.preventDefault()
   returnTo(previous.hash)
   return
  }
  const btn=ev.target.closest('[data-act]')
  if(!btn||btn.disabled)return
  const {act,day,i,dir}=btn.dataset
  const s=read().find(r=>r.id===location.hash.split('/')[1])
  switch(act){
   case 'day':{
    motion.pop(btn.querySelector('b'))
    const sessions=read().filter(r=>r.date===day)
    if(!sessions.length)V18Session.open(null,day)
    else location.hash=sessions.length===1?link(sessions[0]):'#heat/'+day
    break
   }
   case 'record':V18Session.open(null,day||today());break
   case 'timer':V18Session.timer();break
   case 'edit':case 'notes':if(s)V18Session.open(s,s.date,{route:i!=null?+i:undefined,notes:act==='notes'});break
   case 'expand':btn.parentElement.classList.add('showAll');btn.remove();break
   case 'circle':if(s)circle.compose(s);break
   case 'photo':journal.photo(btn.dataset.id);break
   case 'step':
    settings.n=Math.min(7,Math.max(1,settings.n+Number(dir)))
    q('#goalDays').textContent=settings.n
    motion.pop(q('#goalDays'))
    break
   case 'toggle-card':case 'move':{
    if(act==='move'&&suppress&&ev.detail){suppress=false;return}
    const id=btn.closest('[data-card]').dataset.card,index=settings.ids.indexOf(id)
    if(index<0)settings.ids.push(id)
    else{
     if(act==='toggle-card'&&settings.ids.length===1)return toast('请至少保留一项摘要')
     settings.ids.splice(index,1)
     if(act==='move')settings.ids.splice(index===0?settings.ids.length:index-1,0,id)
    }
    changeCards();break
   }
   case 'save-goals':
    if(set('goal',settings.n)&&set('summary',JSON.stringify(settings.ids))){
     returnTo('#home')
     toast('设置已保存',null,true)
    }
    break
   case 'clear':historyFilter={};refresh();break
   case 'period':
    kind=+i
    if(location.hash!=='#reports')history.replaceState(history.state,'','#reports')
    refresh();break
   case 'shift':{
    const d=range(anchor,kind,Number(dir))[0]
    if(valid(d)){anchor=d;refresh()}
    break
   }
   case 'point':toast((day.length===7?Number(day.slice(-2))+' 月':short(day))+' · '+duration(+btn.dataset.min));break
   case 'heat-day':showDay(day);break
   case 'year':{
    const target=+heatDay.slice(0,4)+Number(dir)
    heatDay=sorted().find(s=>s.date.startsWith(target+'-'))?.date||(target===+today().slice(0,4)?today():target+'-12-31')
    refresh()
    requestAnimationFrame(scrollHeat)
    break
   }
   case 'heat-mode':heatMode=+i;showDay(heatDay);break
  }
 })
 function scrollHeat(){
  const cell=q('.a-cells [aria-pressed=true]'),area=q('.a-scroll')
  if(area&&cell)area.scrollLeft+=cell.getBoundingClientRect().left-area.getBoundingClientRect().left-area.clientWidth/2
 }
 function view(page,arg,fresh){
  const job=++shareJob
  if(!device.ready)return empty(e(device.problem||'档案暂不可用，请刷新重试'))
  if(owner!==device.profile.id)reset()
  if(fresh||!q('.health')?.children.length){
   if(page==='goals')settings=null
   if(page==='history'&&!lastHash.startsWith('#detail/')){
    const to=location.hash.split('/')[2]
    historyFilter=valid(arg)&&/^\d{4}-\d\d-\d\d$/.test(to)?{from:arg,to}:{}
   }
   if(page==='reports'&&arg&&!/^#(share|heat|history|detail)/.test(lastHash)){kind=arg==='year'?2:0;anchor=today()}
   if(page==='share'&&arg==='week'){kind=0;anchor=today()}
   if(page==='reports'&&(lastHash==='#home'||!lastHash)&&!arg){anchor=today();kind=0}
  }
  switch(page){
   case 'home':return home()
   case 'reports':return reports()
   case 'me':return me()
   case 'goals':return goals()
   case 'privacy':return privacy()
   case 'history':return historyPage()
   case 'detail':return detail(arg)
   case 'heat':
    if(fresh||!heatDay)heatDay=valid(arg)?arg:sorted()[0]?.date||today()
    requestAnimationFrame(scrollHeat)
    return heat()
   case 'share':
    requestAnimationFrame(()=>{if(job===shareJob)poster(job).catch(()=>{if(job===shareJob&&q('#poster'))q('#poster').textContent='生成失败，请重试'})})
    return share()
   default:return heading('抱石课堂')+'<p class="a-placeholder">内容待更新</p>'
  }
 }
 return {view,reset,enter(hash){lastHash=hash},saved(s){anchor=s.date;heatDay=s.date}}

})()
