// Use local calendar dates at the point of entry, UTC only for calendar arithmetic.
const journal=(()=>{
 const grades=['未定级','VB',...Array.from({length:19},(_,i)=>'V'+i)]
 const styles=['平衡线','力量线','动态线','协调线','技术线','耐力线','仰角线','板壁线','屋檐线','综合线','自定义']
 const periods=['周','月','年']
 const week=['一','二','三','四','五','六','日']
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const pad=n=>String(n).padStart(2,'0')
 const iso=d=>d.toISOString().slice(0,10)
 function writeDate(d){
  return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
 }
 const today=()=>writeDate(new Date())
 const date=s=>new Date(s+'T00:00Z')
 const shift=(s,n)=>iso(new Date(+date(s)+n*86400000))
 const mondayIndex=s=>(date(s).getUTCDay()+6)%7
 function range(anchor,kind,offset=0){
  const d=date(anchor),y=d.getUTCFullYear(),m=d.getUTCMonth()
  if(kind===0){
   const start=shift(anchor,offset*7-mondayIndex(anchor))
   return [start,shift(start,6)]
  }
  const start=kind===1?Date.UTC(y,m+offset,1):Date.UTC(y+offset,0,1)
  const next=kind===1?Date.UTC(y,m+offset+1,1):Date.UTC(y+offset+1,0,1)
  return [iso(new Date(start)),iso(new Date(next-86400000))]
 }
 const pretty=s=>s.slice(0,4)+'年'+Number(s.slice(5,7))+'月'+Number(s.slice(8))+'日'
 const duration=n=>n<60?n+' 分钟':Math.floor(n/60)+' 小时'+(n%60?' '+n%60+' 分':'')
 const total=(items,k)=>items.reduce((sum,r)=>sum+r[k],0)
 function aggregate(records,anchor,kind){
  const [from,to]=range(anchor,kind)
  const list=records.filter(item=>item.date>=from&&item.date<=to).sort((a,b)=>b.date.localeCompare(a.date))
  const rows=list.flatMap(s=>s.routes)
  const completed=rows.filter(r=>r.sent)
  const minutes=total(list,'minutes'),days=new Set(list.map(s=>s.date)).size
  const rate=rows.length?Math.round(100*completed.length/rows.length)+'%':'—'
  const max=grades[Math.max(0,...new Set(completed.map(r=>grades.indexOf(r.grade))))]||'未定级'
  const title=kind===0?from.replaceAll('-','.')+' – '+to.slice(from.slice(0,4)===to.slice(0,4)?5:0).replaceAll('-','.'):
   kind===1?from.slice(0,4)+' 年 '+Number(from.slice(5,7))+' 月':from.slice(0,4)+' 年'
  const bars=Array.from({length:kind===2?12:kind===1?Number(to.slice(-2)):7},(_,i)=>{
   const stamp=kind===2?from.slice(0,5)+pad(i+1):shift(from,i)
   const name=kind===2?(i+1)+'月':pretty(stamp)
   const label=kind===0?'周'+week[i]:String(i+1)
   return {stamp,name,label,minutes:0}
  })
  list.forEach(s=>{
   const cell=bars.find(b=>s.date.startsWith(b.stamp))
   cell.minutes+=s.minutes
  })
  function group(k){
   const counts=new Map()
   for(const row of rows){
    const cell=counts.get(row[k])||{name:row[k],count:0,sent:0}
    cell.count++
    if(row.sent)cell.sent++
    counts.set(row[k],cell)
   }
   return [...counts.values()].sort((a,b)=>k==='grade'?grades.indexOf(a.name)-grades.indexOf(b.name):b.count-a.count)
  }
  const grade=group('grade'),style=group('style')
  const peak=bars.reduce((a,b)=>b.minutes>a.minutes?b:a)
  const attempts=total(rows,'tries')
  const best=max==='未定级'?'—':max
  const metrics=[['攀岩时长',duration(minutes)],['到馆次数',list.length+' 次'],['攀岩天数',days+' 天'],['完攀 / 线路',completed.length+' / '+rows.length],['完攀率',rate],['最高完攀',best]]
  const recap=list.length?`平均每次 ${duration(Math.round(minutes/list.length))}${rows.length?`，共尝试 ${attempts} 次`:''}。${peak.name}攀岩时间最长，累计 ${duration(peak.minutes)}。`:''
  return {list,rows,from,to,title,bars,grade,style,metrics,recap,minutes,attempts}
 }
 let anchor=today(),kind=0,report
 const q=s=>document.querySelector(s)
 const editor=q('#sessionEditor'),preview=q('#reportImage')

 const identity=q('#identity')
 const read=()=>device.records
 const write=async data=>{await device.save(data);cloud.changed()}
 const sorted=()=>[...read()].sort((a,b)=>b.date.localeCompare(a.date))
 const pref=k=>'v18.'+device.profile.id+'.'+k
 function val(k){try{return localStorage.getItem(pref(k))}catch{return null}}
 function set(k,v){
  try{
   if(v===null)localStorage.removeItem(pref(k))
   else localStorage.setItem(pref(k),String(v))
   return true
  }catch{toast('请允许浏览器使用本地存储');return false}
 }
 const goal=()=>[1,2,3,4,5,6,7].includes(+val('goal'))?+val('goal'):2
 const timer=()=>Number(val('timer'))||0
 const elapsed=()=>Math.max(0,Math.floor((Date.now()-timer())/1000))
 function tick(){
  const output=q('#elapsed')
  if(!output)return
  const s=elapsed()
  output.textContent=[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':')
 }
 let selected='',limit=5,offline=false,hasChanges=false,loaded=false,shownDate=''
 function heatPreview(all,now){
  const start=shift(now,-mondayIndex(now)-13*7),daily=new Map()
  for(const s of all){
   if(s.date>=start&&s.date<=now)daily.set(s.date,(daily.get(s.date)||0)+s.minutes)
  }
  const cells=Array.from({length:98},(_,i)=>{
   const date=shift(start,i),color=heatmap.colors[heatmap.level(daily.get(date)||0)]
   return `<i style="background:${date>now?'transparent':color}"></i>`
  }).join('')
  return `<a href="#me" class="heatPreview">
   <div><b>攀岩热力图</b><small>近 14 周 · 攀岩 ${daily.size} 天</small></div>
   <span aria-hidden="true">${cells}</span>${icon('next')}</a>`
 }
 let savedDay
 function myPage(){
  const all=read(),me=cloud.member(),focus=savedDay
  savedDay=null
  return `<div class="myIntro"><div><h1>我的攀岩</h1>
   <small>${esc(device.profile.name)} · 累计打卡 ${all.length} 次</small></div>
   ${btn('profile',icon('user')+'切换档案','profileLink')}</div>
   ${heatmap.view(all,today(),null,focus)}
   <section class="sideLinks meLinks">
    <a href="#reports">${icon('graph')}<div><b>成长报告</b><small>周报、月报、年报和全部记录</small></div>${icon('next')}</a>
    ${cloud.enabled?`<button data-cloud="open">${icon('cloud')}<div><b>${me?'@'+esc(me.name):'登录或注册'}</b><small data-sync-status>${esc(cloud.brief())}</small></div>${icon('next')}</button>`:''}
    <button data-op="profile">${icon('journal')}<div><b>档案与备份</b><small>本机档案、导入和导出打卡</small></div>${icon('next')}</button>
    <a href="#saved">${icon('bookmark')}<div><b>课程收藏</b><small>已学完 ${state.done.length} / 18 节</small></div>${icon('next')}</a>
   </section>`
 }
 const btn=(op,label,cls='')=>`<button type="button" class="${cls}" data-op="${op}">${label}</button>`
 const plus='<svg aria-hidden="true" viewBox="0 0 24 24" stroke="currentColor" stroke-width="2.4" stroke-linecap="round"><path d="M12 5v14M5 12h14"/></svg>'
 function barsHtml(bars){
  const peak=Math.max(1,...bars.map(b=>b.minutes))
  return `<div class="bars bars${kind}">${bars.map((b,i)=>{
   const show=kind!==1||i===0||(i+1)%5===0
   return `<button data-op="bar" data-index="${i}" aria-label="${b.name}，${duration(b.minutes)}" aria-pressed="false">
    <span class="track"><i style="height:${b.minutes/peak*100}%"></i></span>
    <span>${show?b.label:''}</span></button>`
  }).join('')}</div>`
 }
 function distribution(label,items){
  const peak=Math.max(1,...items.map(v=>v.count))
  return `<section class="dist"><div class="jflex"><h2>${label}</h2><small>完攀 / 线路</small></div>
   ${items.map(g=>`<div class="distRow"><b>${esc(g.name)}</b><span><i style="width:${g.count/peak*100}%"><em style="width:${g.sent/g.count*100}%"></em></i></span><div>${g.sent} / ${g.count}</div></div>`).join('')}</section>`
 }
 function historyEntry(item){
  return `<section class="entry"><div class="jflex"><b>${pretty(item.date)} · 周${week[mondayIndex(item.date)]}</b><strong>${duration(item.minutes)}</strong></div>
   ${item.gym?`<div class="gym">${esc(item.gym)}</div>`:''}
   ${item.routes.map(r=>`<div class="routeLine"><b>${r.grade}</b><span>${esc(r.style)}${r.name?`<small>${esc(r.name)}</small>`:''}</span><small>${r.tries} 次</small><em class="${r.sent?'sent':''}">${r.sent?'完攀':'未完攀'}</em></div>`).join('')}
   ${item.note?`<p class="note">${esc(item.note)}</p>`:''}
   ${thumbs(item.photos)}
   <div class="rowActions" data-id="${item.id}">${btn('share',icon('share')+'分享到朋友圈')}${btn('edit','编辑')}${btn('delete','删除')}</div>
  </section>`
 }

 function diary(){
  const now=today(),all=sorted(),weekData=aggregate(all,now,0)
  const {minutes}=weekData,days=weekData.bars.filter(b=>b.minutes>0).length
  const visits=weekData.list.length,sent=weekData.rows.filter(r=>r.sent).length,lines=weekData.rows.length
  const here=weekData.bars[mondayIndex(now)].minutes
  if(!weekData.bars.some(b=>b.stamp===selected))selected=''
  const list=selected?all.filter(s=>s.date===selected):all
  const running=timer()
  const streak=days>=goal()
  const remind=all.length>=5&&Date.now()-Number(val('backup'))>30*86400000
  return `<div class="dailyGrid"><section class="welcome">
   <img src="assets/${here?'flow':'intro'}.webp" alt="" fetchpriority="high">
   <div class="todayDate">${Number(now.slice(5,7))} 月 ${Number(now.slice(-2))} 日<span>星期${week[mondayIndex(now)]}</span></div>
   <h1>${running?'攀岩计时中':here?'今天已打卡':'今天爬了吗'}<i>${running||here?'。':'？'}</i></h1>
   <p>${running?'<time id="elapsed"></time>':here?'今天共爬了 '+duration(here):all.length?'累计打卡 '+all.length+' 次 · '+duration(total(all,'minutes')):'从第一条线开始记录。'}</p>
   <div class="dailyActions">${running?btn('finish',icon('check')+'结束打卡','btn hot')+btn('reset','放弃计时','btn pale'):btn('new',plus+'记一次','btn hot')+btn('time',icon('clock')+'开始计时','btn pale')}</div>
  </section>
  <section class="weekPanel">
   <div class="jflex"><h2>本周攀岩</h2><label class="goal ${streak?'met':''}">${streak?'已达标 · ':''}目标 ${days} / ${goal()} 天
    <select id="goal" aria-label="每周攀岩目标天数">${week.map((_,i)=>`<option value="${i+1}" ${i+1===goal()?'selected':''}>每周 ${i+1} 天</option>`).join('')}</select></label></div>
   <div class="weekInside">
   <div class="calendar">${weekData.bars.map((b,i)=>`<button type="button" data-op="day" data-day="${b.stamp}" aria-pressed="${selected===b.stamp}" class="${b.stamp===now?'now ':''}${b.minutes?'climbed':''}" ${b.stamp>now?'disabled':''} aria-label="${b.name}，${b.minutes?duration(b.minutes):'暂无打卡'}"><span>${week[i]}</span><b>${Number(b.stamp.slice(-2))}</b></button>`).join('')}</div>
   <a class="dailyStats" href="#reports"><div><small>攀岩次数</small><b>${visits}<em>次</em></b></div><div><small>总时长</small><b>${minutes>=60?Math.floor(minutes/60)+'<em>时</em>':''}${minutes<60||minutes%60?minutes%60+'<em>分</em>':''}</b></div><div><small>完攀 / 线路</small><b>${sent}<em>/</em>${lines}</b></div>${icon('next')}</a>
   </div>
  </section></div>
  ${device.legacyIssue?`<p role="alert">${esc(device.legacyIssue)}</p>`:''}
  ${remind?`<button class="remind" data-op="profile">已记录 ${all.length} 次，给日记和照片做个备份吧 ${icon('next')}</button>`:''}
  <div class="lowerGrid">
   <section id="entries"><div class="jflex"><h2>${selected?pretty(selected):'最近打卡'}</h2>${selected?btn('recent','看全部'):`<a href="#reports">成长报告 ${icon('next')}</a>`}</div>
    <div class="entries">${list.length?list.slice(0,limit).map(historyEntry).join(''):`<div class="firstLog"><img src="assets/kit.webp" alt=""><div><b>${selected?'这一天还没有打卡':'留下第一条攀岩记录'}</b><p>${selected?'补记这一天的攀岩时长。':'选好时长就能保存，线路和照片可以后补。'}</p>${btn('backfill',selected?'补记当天':'开始记录')}</div></div>`}</div>
    ${list.length>limit?btn('more','显示更多记录','addLine'):''}
   </section>
   <aside class="homeAside">
    ${heatPreview(all,now)}
    <div class="sideLinks">
    <a href="#circle">${icon('team')}<div><b>朋友圈</b><small>和岩友分享照片与近况</small></div>${icon('next')}</a>
    <button data-op="profile">${icon('cloud')}<div><b>档案与备份</b><small data-sync-status>${esc(cloud.brief())}</small></div>${icon('next')}</button>
    <a href="#learn">${icon('book')}<div><b>抱石课堂</b><small>18 节分级动画课</small></div>${icon('next')}</a>
    </div>
   </aside>
  </div>`
 }
 function view(page){
  if(!device.ready)return device.problem?`<h1>我的攀岩日记</h1><p>${esc(device.problem)}</p>`:`<div class="holdStart">${holds.html('正在打开攀岩日记…')}</div>`
  if(page==='me')return myPage()
  if(page!=='reports')return diary()
  const all=read(),now=today()
  const r=report=aggregate(all,anchor,kind)
  return `<a href="#me" class="backMe">${icon('prev')} 我的攀岩</a><div class="jflex logHead"><h1>成长报告</h1>${btn('new',plus+'记一次','btn hot')}</div>
  <div class="jflex periodHead"><div class="tabs">${periods.map((p,i)=>`<button data-op="period" data-index="${i}" aria-pressed="${i===kind}">${p}报</button>`).join('')}</div>
   <div class="dateNav">
   <button aria-label="上一${periods[kind]}" data-op="prev" ${r.from<='1900-01-01'?'disabled':''}>${icon('prev')}</button>
   <label>${r.title}<input type="date" value="${anchor}" id="jump" min="1900-01-01" max="${now}" aria-label="选择报告中的日期"></label>
   <button aria-label="下一${periods[kind]}" data-op="next" ${r.to>=now?'disabled':''}>${icon('next')}</button>
   ${r.to<now?btn('today','本'+periods[kind]):''}
   </div>
  </div>
  ${r.list.length?`<section class="summaryCard"><div class="jflex"><h2>攀岩${periods[kind]}报</h2>${btn('poster','生成分享图','posterBtn')}</div>
  <div class="stats">${r.metrics.map(([k,v])=>`<div><span>${k}</span><strong>${v}</strong></div>`).join('')}</div>
  <p>${r.recap}</p></section>
  <section class="trend"><div class="jflex"><h2>${kind===2?'每月':'每日'}时长</h2><small id="barValue" aria-live="polite">点选柱形查看时长</small></div>${barsHtml(r.bars)}</section>
  ${r.rows.length?`<div class="distGrid">${distribution('难度分布',r.grade)}${distribution('线路类型',r.style)}</div>
  <small class="rule">每条线路记录计一次，同一条线多次尝试请填在「尝试次数」中。完攀率按完攀条数占所有线路记录的比例计算，未定级不计入最高等级。</small>`:'<p>编辑打卡添加线路后，就能看到难度分布和完攀率。</p>'}`:
  `<section class="blankLog"><img src="assets/kit.webp" alt=""><h2>${all.length?'这'+periods[kind]+'没有打卡记录':'记下你的第一条线'}</h2>
  <p>${all.length?'切换报告日期，或打开下方的全部记录。':'试了几次 V3 平衡线？记录这次攀岩，周报、月报和年报会自动生成。'}</p>
  ${all.length?btn('all','查看全部记录','btn dark'):btn('new','开始打卡','btn dark')}</section>`}
  ${kind===2?heatmap.view(all,now,Number(r.from.slice(0,4))):''}
  ${all.length?`<section id="entries"><div class="jflex"><h2>打卡记录</h2><select aria-label="记录范围" id="scope"><option value="period">报告期内（${r.list.length}）</option><option value="all">全部记录（${all.length}）</option></select></div>
  <div class="entries">${r.list.map(historyEntry).join('')||'<p>此期间暂无记录。</p>'}</div></section>`:''}
  `
 }
 const choices=(items,value)=>items.map(s=>`<option ${s===value?'selected':''}>${s}</option>`).join('')
 function routeForm(r={grade:'未定级',style:'',tries:1,name:'',sent:false}){
  const custom=r.style&&(!styles.includes(r.style)||r.style==='自定义')
  return `<fieldset class="routeEdit"><div class="jflex"><b></b>${btn('remove','移除')}</div>
   <div class="fields"><label>难度<select name="grade">${choices(grades,r.grade)}</select></label>
   <label>类型<select name="style" required><option value="">选择类型</option>${choices(styles,custom?'自定义':r.style)}</select></label></div>
   <label ${custom?'':'hidden'}>自定义类型<input name="other" maxlength="24" ${custom?'required':''} value="${custom?esc(r.style):''}"></label>
   <label>线路名称或标记（选填）<input name="routeName" maxlength="60" placeholder="例如 3 号墙蓝点" value="${esc(r.name)}"></label>
   <div class="fields"><div class="tryField">尝试次数<div class="stepper"><button type="button" data-op="minus" aria-label="少一次">−</button><input aria-label="尝试次数" type="number" inputmode="numeric" name="tries" min="1" max="999" required value="${r.tries}"><button type="button" data-op="plus" aria-label="多一次">＋</button></div></div>
   <label>结果<select name="sent">${choices(['未完攀','完攀'],r.sent?'完攀':'未完攀')}</select></label></div></fieldset>`
 }
 function numberRoutes(){
  const sets=editor.querySelectorAll('.routeEdit')
  sets.forEach((el,i)=>{
   el.querySelector('b').textContent='线路 '+(i+1)
  })
 }

 let original=null,pics=[],finishing=null,picking=false,locked=false
 const urls=new Map()
 function thumbs(ids,editable=false){
  if(!ids?.length)return ''
  return `<div class="thumbs">${ids.map((id,i)=>`<div><button type="button" data-op="photo" aria-label="查看照片 ${i+1}"><img data-src="${id}" alt="攀岩照片 ${i+1}"></button>${editable?`<button type="button" data-op="removePhoto" aria-label="移除照片 ${i+1}" data-index="${i}">${icon('close')}</button>`:''}</div>`).join('')}</div>`
 }
 function release(node){
  for(const [img,url] of urls)if(!img.isConnected||node.contains(img)){
   URL.revokeObjectURL(url)
   urls.delete(img)
  }
 }
 function paint(node){
  node.querySelectorAll('img[data-src]').forEach(async img=>{
   try{
    const file=await device.photo(img.dataset.src)
    if(!img.isConnected||!file)return
    const url=URL.createObjectURL(file)
    urls.set(img,url)
    img.src=url
   }catch{img.alt='照片不可用'}
  })
 }
 function drawPics(){
  const area=q('#pics')
  release(area)
  area.innerHTML=thumbs(pics,true)
  paint(area)
  q('#photoChoice').hidden=pics.length===4
  q('#photoCount').textContent=pics.length+' / 4'
 }
 async function chooseImages(input){
  if(!input.files.length||picking)return
  const files=[...input.files]
  input.value=''
  const n=4-pics.length,alert=q('#sessionForm [role=alert]')
  picking=true
  input.disabled=true
  alert.innerHTML=holds.html('正在本机压缩照片…',true)
  try{
   for(const file of files.slice(0,n)){
    const id=await device.addPhoto(file)
    if(!input.isConnected)return
    pics.push(id)
   }
   alert.textContent=files.length>n?'每次最多 4 张，只保留了前 4 张。':''
  }catch(err){alert.textContent=err.message}
  finally{
   picking=false
   input.disabled=false
   if(input.isConnected)drawPics()
  }
 }
 function quickRoutes(){
  const list=[],seen=new Set()
  for(const {grade,style} of [...sorted().slice(0,10).flatMap(s=>s.routes),{grade:'V3',style:'平衡线'},{grade:'V2',style:'技术线'},{grade:'V4',style:'力量线'}]){
   const label=grade+' '+style
   if(!seen.has(label)&&style!=='自定义'){
    list.push(`<button type="button" data-op="quick" data-grade="${grade}" data-style="${esc(style)}">${esc(label)}</button>`)
    seen.add(label)
   }
   if(list.length===3)break
  }
  return list.join('')
 }
 function unfinished(last){
  const rows=last?.routes.filter(r=>!r.sent)||[]
  if(!rows.length)return ''
  return `<details class="retry"><summary>上次没爬完的线（${rows.length}）</summary><div class="chips">${rows.map(r=>`<button type="button" data-op="quick" data-grade="${r.grade}" data-style="${esc(r.style)}" data-mark="${esc(r.name)}">＋ ${r.grade} ${esc(r.style)} ${esc(r.name)}</button>`).join('')}</div></details>`
 }
 function openEditor(item=null,day=today(),start=0){
  if(!device.ready)return toast(device.problem||'档案还在加载中')
  if(editor.open)return
  original=item
  finishing=start
  pics=[...item?.photos||[]]
  const mins=item?.minutes??(start?Math.min(1440,Math.max(1,Math.round(elapsed()/60))):'')
  const gym=item?.gym??sorted()[0]?.gym??''
  editor.innerHTML=`<form id="sessionForm">
   <div class="jflex editBar"><h2 id="editTitle">${item?'编辑打卡':start?'结束计时':'记录攀岩'}</h2><button type="button" data-op="cancel" aria-label="取消">${icon('close')}</button></div>
   <div class="editBody">
   ${start?`<small>${elapsed()>86400?'计时超过一天，请核实时长。':''}保存后结束计时，取消可继续。</small>`:''}
   <div class="fields"><label>攀岩日期<input name="date" type="date" required min="1900-01-01" max="${today()}" value="${item?.date||day}"></label>
   <label>时长（分钟）<input type="number" name="minutes" inputmode="numeric" required min="1" max="1440" placeholder="例如 90" value="${mins}"></label></div>
   <div class="presets">${[60,90,120,150].map(v=>`<button type="button" data-min="${v}" aria-pressed="${v===mins}">${v} 分钟</button>`).join('')}</div>
   <label>岩馆（选填）<input name="gym" maxlength="60" placeholder="下次会自动填上" value="${esc(gym)}"></label>
   <div class="extras"><b>线路（选填）</b><small>点一下快速添加</small></div>
   <div class="chips">${quickRoutes()}</div>
   ${!item&&day===today()?unfinished(sorted()[0]):''}
   <div id="routes">${item?item.routes.map(routeForm).join(''):''}</div>
   ${btn('add',plus+'添加线路','addLine')}
   <div class="extras"><b>现场照片</b><small id="photoCount"></small></div>
   <div id="pics"></div>
   <label id="photoChoice">${icon('camera')} 添加照片 · 每张自动压至 1 MB 内<input type="file" id="pickPhotos" accept="image/*" multiple></label>
   <label>本次笔记（选填）<textarea name="note" maxlength="1000" rows="2" placeholder="哪里卡住了？下次想试什么解法？">${esc(item?.note||'')}</textarea></label>
   </div>
   <div class="editFoot"><div role="alert"></div><button type="submit" class="btn hot">${item?'保存修改':'保存打卡'}</button></div></form>`
  drawPics()
  numberRoutes()
  const fields=()=>JSON.stringify([[...new FormData(q('#sessionForm'))],pics])
  const initial=fields()
  motion.pullEditor(editor,()=>!locked&&!picking&&!editor.hasAttribute('data-leaving'),()=>{
   if(fields()!==initial&&!confirm('放弃还没保存的打卡修改？'))return false
   dismissEditor()
   return true
  })
  editor.showModal()
  editor.scrollTop=0
 }
 function exitForm(){
  if(editor.open)editor.close()
  editor.style.removeProperty('translate')
  release(editor)
  original=null
  editor.innerHTML=''
  device.discardPhotos()
 }
 function dismissEditor(){
  if(!locked)return motion.dismiss(editor,exitForm)
 }
 motion.cancelOnBack(editor,dismissEditor)
 motion.cancelOnBack(identity,()=>{if(!locked)motion.dismiss(identity)})
 motion.cancelOnBack(preview,()=>motion.dismiss(preview))
 function leave(){
  if(editor.open&&!locked)exitForm()
  if(identity.open)identity.close()
  if(preview.open)preview.close()
  preview.replaceChildren()
  release(q('#main'))
  report=null
 }
 function mount(){
  shownDate=today()
  const me=cloud.member(),account=q('#profile')
  account.innerHTML=icon('user')+'<span>'+esc(me?.name||(cloud.enabled?'登录':device.profile?.name||'我'))+'</span>'
  account.setAttribute('aria-label',me?'账号与云同步 '+me.name:'登录与云同步')
  if(!cloud.enabled){delete account.dataset.cloud;account.dataset.op='profile';account.setAttribute('aria-label','档案与备份')}
  tick()
  paint(q('#main'))
 }
 function refresh(){
  if(q('.journal')||q('.circlePage')&&circleIdentity!==cloud.member()?.uid)render(false)
  else mount()
 }
 async function saveSession(form){
  const value=(node,k)=>node.querySelector('[name="'+k+'"]').value.trim()
  const get=k=>value(form,k)
  const item={
   id:original?.id||crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
   date:get('date'),minutes:+get('minutes'),gym:get('gym'),note:get('note'),
   photos:pics.slice(),routes:[...form.querySelectorAll('.routeEdit')].map(field=>{
    const v=k=>value(field,k)
    return {grade:v('grade'),style:v('style')==='自定义'?v('other'):v('style'),name:v('routeName'),tries:+v('tries'),sent:v('sent')==='完攀'}
   })
  }
  const fail=msg=>form.querySelector('[role=alert]').textContent=msg
  if(item.date>today()||item.routes.some(r=>!r.style))return fail('请检查日期、时长和每条线路的类型。')
  try{
   const latest=read()
   if(original&&JSON.stringify(latest.find(r=>r.id===item.id))!==JSON.stringify(original))return fail('这条记录已在其他页面更改，请关闭并刷新后再编辑。')
   if(finishing&&timer()!==finishing)return fail('计时已在其他页面更改，请重新打开打卡。')
   await write([item,...latest.filter(r=>r.id!==item.id)])
  }catch(e){return fail(e.message)}
  if(finishing&&timer()===finishing)set('timer',null)
  finishing=null
  selected=''
  limit=5
  anchor=item.date
  if(q('.mePage'))savedDay=item.date
  navigator.storage?.persist?.().catch(()=>{})
  await motion.dismiss(editor,exitForm)
  if(!q('.journal'))location.hash='home'
  else refresh()
  window.scrollTo(0,0)
  if(cloud.member())toast('打卡已保存',item.id,true)
  else toast('打卡已保存，报告已更新',null,true)
 }
 editor.addEventListener('submit',async e=>{
  e.preventDefault()
  const submit=e.target.querySelector('[type=submit]')
  if(submit.disabled||picking||locked||editor.hasAttribute('data-leaving'))return
  locked=true
  submit.disabled=true
  const label=submit.textContent
  submit.innerHTML=holds.html('保存中…',true)
  try{await saveSession(e.target)}
  finally{locked=false;submit.disabled=false;submit.textContent=label}
 })
 editor.addEventListener('change',e=>{
  if(e.target.id==='pickPhotos')return chooseImages(e.target)
  if(e.target.name!=='style')return
  const el=e.target.closest('fieldset').querySelector('[name=other]')
  el.required=e.target.value==='自定义'
  el.parentElement.hidden=!el.required
 })
 function download(blob,name){
  const a=document.createElement('a')
  a.href=URL.createObjectURL(blob)
  a.download=name
  document.body.appendChild(a)
  a.click()
  a.remove()
  setTimeout(()=>URL.revokeObjectURL(a.href),60000)
 }

 function profilePanel(){
  const me=device.profile,profiles=device.profiles
  identity.innerHTML=`<div class="jflex editBar"><h2 id="identityTitle">${cloud.enabled?'档案与云同步':'本机档案与备份'}</h2><button type="button" data-op="closeProfile" aria-label="关闭">${icon('close')}</button></div>
   <div class="editBody">
   ${cloud.section()}
   <p>${device.link?'本机档案已关联 @'+esc(device.link.name)+'。':'打卡和照片默认只保存在这个浏览器。'}清除数据或换手机前，请先导出备份。</p>
   <div class="profileList">${profiles.map(p=>`<button data-op="choose" data-user="${p.id}" aria-pressed="${me.id===p.id}">${esc(p.name)} ${me.id===p.id?icon('check'):''}</button>`).join('')}</div>
   <div class="manage">${btn('rename','修改名字')}${profiles.length<10?btn('create','＋ 新建档案'):''}</div>
   <form id="nameForm" hidden><label><span></span><input name="nick" required maxlength="24" autocomplete="off" placeholder="输入昵称"></label><button type="submit" class="btn dark">确定</button></form>
   <small>本机最多 10 个档案。共用设备的人都能切换查看，无需密码。</small>
   <div class="backupBlock"><b>${esc(me.name)} · ${read().length} 次打卡</b>
   <p>备份包含本档案的打卡、笔记和照片，请妥善保存。可导入旧版 JSON，已存在的记录会跳过。周目标仅留在本机，朋友圈动态不包含在备份中。</p>
   <div class="jflex"><button class="btn dark" data-op="export" ${read().length?'':'disabled'}>导出备份</button>${btn('import','导入备份','btn pale')}</div>
   <input id="backupFile" type="file" accept=".json,application/json" hidden></div>
   <div class="offlineInfo"><b id="offlineStatus">${offline?'已可离线打开':'离线资源尚未就绪'}</b><p>可从浏览器菜单添加到主屏幕。请固定用同一入口记录，别用无痕模式。</p></div>
   <div role="status" id="fileStatus"></div>
   </div>`
  if(!identity.open)identity.showModal()
  identity.scrollTop=0
 }
 function offlineReady(){
  offline=true
  if(q('#offlineStatus'))q('#offlineStatus').textContent='已可离线打开'
 }
 async function changeProfile(op,value){
  if(locked)return
  locked=true
  try{
   await device[op](value)
   cloud.changed()
   selected=''
   anchor=today()
   limit=5
   identity.close()
   refresh()
   toast('档案已更新')
  }catch(e){q('#fileStatus').textContent=e.message}
  finally{locked=false}
 }
 identity.addEventListener('submit',e=>{
  e.preventDefault()
  changeProfile(e.target.dataset.mode,e.target.elements.nick.value)
 })
 async function backup(file){
  if(locked)return
  const status=q('#fileStatus')
  locked=true
  try{
   if(file){
    status.innerHTML=holds.html('正在检查备份…',true)
    const info=await device.preview(file)
    if(!info.added){status.textContent='没有需要添加的新记录。';return}
    if(!confirm('将备份中的 '+info.added+' 次打卡添加到「'+device.profile.name+'」，跳过 '+(info.count-info.added)+' 条已有记录。确认导入？')){
     status.textContent='已取消导入。'
     return
    }
    await device.restore(info)
    cloud.changed()
    identity.close()
    refresh()
    toast('已导入 '+info.added+' 次打卡')
   }else{
    status.innerHTML=holds.html('正在打包本机记录…',true)
    download(await device.backup(),'目标V18-'+device.profile.name.replace(/[^\p{L}\p{N}_-]/gu,'_')+'-'+today()+'.json')
    set('backup',Date.now())
    q('.remind')?.remove()
    status.textContent='备份已生成，请确认文件保存成功。'
   }
  }catch(err){status.textContent=err.message}
  finally{locked=false}
 }
 function showHistory(scope){
  const list=scope==='all'?sorted():report.list
  q('#scope').value=scope
  const entries=q('.entries')
  release(entries)
  entries.innerHTML=list.map(historyEntry).join('')||'<p>此期间暂无记录。</p>'
  paint(entries)
 }
 document.addEventListener('change',e=>{
  const el=e.target
  if(el.id==='backupFile'&&el.files.length){backup(el.files[0]);el.value=''}
  if(el.id==='scope')showHistory(el.value)
  if(el.id==='goal'){set('goal',el.value);refresh()}
  if(el.id==='jump'&&el.validity.valid&&el.value&&el.value<=today()){anchor=el.value;refresh()}
 })
 editor.addEventListener('input',e=>{
  if(e.target.name==='minutes')editor.querySelectorAll('[data-min]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.min===e.target.value))
 })
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-op],[data-min],[data-heat-add]')
  if(!b||locked||b.closest('[data-leaving]'))return
  if(b.dataset.min){
   const field=q('#sessionForm [name=minutes]')
   field.value=b.dataset.min
   field.dispatchEvent(new Event('input',{bubbles:true}))
   return
  }
  if(!device.ready)return toast(device.problem||'正在打开档案')
  if(b.dataset.heatAdd)return openEditor(null,b.dataset.heatAdd)
  const id=b.parentElement.dataset.id
  switch(b.dataset.op){
   case 'profile':profilePanel();break
   case 'closeProfile':motion.dismiss(identity);break
   case 'choose':changeProfile('select',b.dataset.user);break
   case 'rename':case 'create':{
    const form=q('#nameForm'),rename=b.dataset.op==='rename'
    form.hidden=false
    form.dataset.mode=b.dataset.op
    form.querySelector('span').textContent=rename?'修改档案名':'新建本机档案'
    form.elements.nick.value=rename?device.profile.name:''
    form.elements.nick.focus()
    form.elements.nick.select()
    break
   }
   case 'recent':selected='';refresh();motion.reveal(q('#entries'));break
   case 'day':{
    const date=b.dataset.day
    if(!read().some(r=>r.date===date)){
     motion.pop(b.querySelector('b'))
     openEditor(null,date)
     break
    }
    selected=selected===date?'':date
    refresh()
    motion.reveal(q('#entries'))
    if(selected)motion.scroll(q('#entries'))
    break
   }
   case 'more':limit+=10;refresh();break
   case 'time':if(!timer())set('timer',Date.now());refresh();motion.reveal(q('.dailyActions'));break
   case 'reset':if(confirm('确定放弃这次计时？')){set('timer',null);refresh()}break
   case 'backfill':if(timer()&&!selected)openEditor(null,writeDate(new Date(timer())),timer());else openEditor(null,selected||today());break
   case 'new':case 'finish':
    if(timer())openEditor(null,writeDate(new Date(timer())),timer())
    else openEditor()
    break
   case 'removePhoto':if(!picking){pics.splice(+b.dataset.index,1);drawPics()}break
   case 'photo':{
    const img=b.querySelector('img')
    if(!img.src)return
    preview.innerHTML=`<div class="jflex"><b>攀岩照片</b><button type="button" data-op="closePoster" aria-label="关闭">${icon('close')}</button></div><img alt="攀岩照片">`
    preview.querySelector('img').src=img.src
    preview.showModal()
    break
   }
   case 'share':{
    const item=read().find(r=>r.id===id)
    if(item)circle.compose(item)
    else refresh()
    break
   }
   case 'edit': {
    const item=read().find(r=>r.id===id)
    if(item)openEditor(item)
    else refresh()
    break
   }
   case 'delete': {
    const scope=q('#scope')?.value
    const item=read().find(r=>r.id===id)
    if(!item)return refresh()
    if(!confirm('删除 '+pretty(item.date)+' 的这次打卡及其中的 '+item.routes.length+' 条线路？已发布的朋友圈动态需单独删除。'+(device.link?'联网登录后，这一删除会同步到其他设备。':'')))return
    try{
     const all=read()
     if(JSON.stringify(all.find(r=>r.id===id))!==JSON.stringify(item))throw Error()
     await write(all.filter(r=>r.id!==id))
     refresh()
     if(scope==='all'&&q('#scope'))showHistory(scope)
     toast('记录已删除，报告已更新')
    }catch{alert('未删除，请刷新并确认最新记录。')}
    break
   }
   case 'cancel': dismissEditor();break
   case 'plus':case 'minus':{
    const field=b.parentElement.querySelector('input')
    field.value=Math.max(1,Math.min(999,Number(field.value)+(b.dataset.op==='plus'?1:-1)))
    break
   }
   case 'quick':
   case 'add':
    q('#routes').insertAdjacentHTML('beforeend',routeForm(b.dataset.grade?{grade:b.dataset.grade,style:b.dataset.style,tries:1,sent:false,name:b.dataset.mark||''}:undefined))
    numberRoutes()
    motion.reveal(q('#routes').lastElementChild)
    motion.scroll(q('#routes').lastElementChild,'center')
    break
   case 'remove': b.closest('fieldset').remove();numberRoutes();break
   case 'period':{
    const direction=Math.sign(+b.dataset.index-kind)
    if(direction){kind=+b.dataset.index;refresh();motion.reveal(q('.summaryCard,.blankLog'),direction*12,0)}
    break
   }
   case 'today': anchor=today();refresh();break
   case 'prev':case 'next':{
    const next=range(anchor,kind,b.dataset.op==='prev'?-1:1)[0]
    anchor=next<'1900-01-01'?'1900-01-01':next
    refresh()
    motion.reveal(q('.summaryCard,.blankLog'),b.dataset.op==='prev'?-12:12,0)
    break
   }
   case 'bar':{
    const cell=report.bars[b.dataset.index]
    q('#barValue').textContent=cell.name+' · '+duration(cell.minutes)
    b.parentElement.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',b===btn))
    break
   }
   case 'all':showHistory('all');motion.scroll(q('#entries'),'start');break

   case 'import':q('#backupFile').click();break
   case 'export':backup();break
   case 'poster':poster(report);break
   case 'closePoster':motion.dismiss(preview);break
  }
 })
 async function sync(){
  if(!loaded||locked||q('dialog[open]'))return
  if(hasChanges){
   hasChanges=false
   try{await device.reload()}catch(e){toast(e.message);return}
   refresh()
  }else if(shownDate!==today()){
   anchor=today()
   refresh()
  }
 }
 async function start(){
  try{sessionStorage.removeItem('v18.session')}catch{}
  await device.init()
  loaded=true
  if(device.ready)cloud.start()
  const opening=!!q('.holdStart')
  refresh()
  if(opening)motion.reveal(q('#main'),0,8)
  device.onchange=()=>{hasChanges=true;sync()}
  window.addEventListener('storage',e=>{
   if(device.ready&&(e.key===pref('timer')||e.key===pref('goal'))&&!editor.open&&!identity.open&&!preview.open)refresh()
  })
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
  setInterval(()=>{if(!document.hidden){tick();sync()}},1000)
 }
 // The share card intentionally omits gym names, route names and notes.
 function poster(r){
  const canvas=document.createElement('canvas')
  canvas.width=1080;canvas.height=1410
  const ctx=canvas.getContext('2d'),navy='#14213f',orange='#ff762f'
  ctx.scale(2,2)
  function rect(x,y,w,h,color,radius=0){
   ctx.fillStyle=color
   ctx.beginPath()
   if(ctx.roundRect)ctx.roundRect(x,y,w,h,radius)
   else ctx.rect(x,y,w,h)
   ctx.fill()
  }
  function text(str,x,y,size,col=navy,bold=600,width=472){
   ctx.font=bold+' '+size+'px -apple-system, BlinkMacSystemFont, "PingFang SC","Microsoft YaHei",sans-serif'
   ctx.fillStyle=col
   ctx.fillText(str,x,y,width)
  }
  rect(0,0,540,705,'#f1f6ff')
  rect(0,0,540,183,navy)
  text('目标V18',32,44,18,orange,800)
  text('攀岩'+periods[kind]+'报',32,96,36,'white',800)
  text(r.title,32,128,17,'#ccdbf5')
  ;[42,68,92].forEach((h,i)=>rect(380+32*i,119-h,23,h,[orange,'#ffbf49','#829efd'][i],10))
  rect(24,155,492,194,'white',22)
  r.metrics.forEach(([label,value],i)=>{
   const x=45+158*(i%3),y=190+86*Math.floor(i/3)
   text(label,x,y,15,'#505f77',500)
   text(value,x,y+34,23,navy,800,146)
  })
  text(kind===2?'每月攀岩时长':'每日攀岩时长',32,394,19)
  const peak=Math.max(...r.bars.map(b=>b.minutes)),step=474/r.bars.length
  text('峰值 '+duration(peak),330,394,15,navy,500,175)
  r.bars.forEach((b,i)=>{
   const x=33+step*i,w=Math.min(32,step*.75),h=Math.max(4,105*b.minutes/peak)
   rect(x+(step-w)/2,521-h,w,h,b.minutes?orange:'#d5def0',5)
   if(kind!==1||i===0||(i+1)%5===0){
    ctx.textAlign='center';text(b.label,x+step/2,544,13,navy,500);ctx.textAlign='left'
   }
  })
  text('常练类型',32,590,17)
  text(r.style.slice(0,3).map(g=>g.name+' '+g.count+' 条').join('   ')||'暂未记录线路',32,624,18,navy,600,464)
  text('共 '+r.attempts+' 次尝试',32,671,16,'#546584',500)
  text('目标V18   /   室内抱石',342,671,15,navy,700,170)
  const image=canvas.toDataURL('image/png')
  preview.innerHTML=`<div class="jflex"><b>长按图片保存或分享</b>${btn('closePoster',icon('close'))}</div><img src="${image}" alt="${r.title}攀岩${periods[kind]}报"><a class="btn dark" href="${image}" download="目标V18-${r.from}-${periods[kind]}报.png">下载报告图片</a>`
  preview.querySelector('button').setAttribute('aria-label','关闭图片')
  preview.showModal()
  preview.scrollTop=0
 }
 return {view,leave,refresh,start,mount,offlineReady}
})()
