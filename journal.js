// Use local calendar dates at the point of entry, UTC only for calendar arithmetic.
const journal=(()=>{
 const key='boulder-guide.sessions.v1'
 const grades=['未定级','VB',...Array.from({length:19},(_,i)=>'V'+i)]
 const styles=['平衡线','力量线','动态线','协调线','技术线','耐力线','仰角线','板壁线','屋檐线','综合线','自定义']
 const periods=['周','月','年']
 const week=['一','二','三','四','五','六','日']
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const pad=n=>String(n).padStart(2,'0')
 const iso=d=>d.toISOString().slice(0,10)
 function today(){
  const d=new Date()
  return [d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
 }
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
  const recap=list.length?`平均每次 ${duration(Math.round(minutes/list.length))}，共尝试 ${attempts} 次。${peak.name}攀岩时间最长，累计 ${duration(peak.minutes)}。`:''
  return {list,rows,from,to,title,bars,grade,style,metrics,recap,minutes,attempts}
 }
 let anchor=today(),kind=0,report
 const q=s=>document.querySelector(s)
 const editor=q('#sessionEditor'),preview=q('#reportImage')
 const fits=(s,n)=>typeof s==='string'&&s.length<=n
 const whole=(v,max)=>Number.isInteger(v)&&v>=1&&v<=max
 const validDate=v=>fits(v,10)&&/^\d{4}-\d\d-\d\d$/.test(v)&&v>='1900-01-01'&&Number.isFinite(+date(v))&&iso(date(v))===v
 function valid(item){
  return item&&fits(item.id,64)&&/^[a-zA-Z0-9-]+$/.test(item.id)&&validDate(item.date)&&whole(item.minutes,1440)&&fits(item.gym,60)&&fits(item.note,1000)&&
    Array.isArray(item.routes)&&item.routes.length>0&&item.routes.every(r=>r&&grades.includes(r.grade)&&fits(r.style,24)&&r.style.trim()&&fits(r.name,60)&&whole(r.tries,999)&&typeof r.sent==='boolean')
 }
 function checked(data){
  if(!Array.isArray(data)||!data.every(valid)||new Set(data.map(r=>r.id)).size!==data.length)throw Error('记录格式有误或日期超前')
  return data
 }
 function guest(){return checked(JSON.parse(localStorage.getItem(key)??'[]'))}
 function read(){return accounts.signed?checked(accounts.user?.records):guest()}
 async function write(data){
  checked(data)
  if(accounts.signed)return accounts.save(data)
  localStorage.setItem(key,JSON.stringify(data))
 }
 async function migrate(){
  const who=accounts.user
  if(!who)return
  const local=guest()
  const byId=new Map(who.records.map(r=>[r.id,r]))
  const additions=local.filter(r=>!byId.has(r.id))
  const conflicts=local.filter(r=>byId.has(r.id)&&JSON.stringify(byId.get(r.id))!==JSON.stringify(r))
  if(!confirm('确认将 '+additions.length+' 条访客打卡移入 '+who.name+'？已同步的记录将从访客模式移除。请确认这些记录都属于你。'+(conflicts.length?'有 '+conflicts.length+' 条同编号但内容不同的记录会保留在本机。':'')))return
  if(additions.length)await write([...additions,...who.records])
  if(JSON.stringify(guest())===JSON.stringify(local))localStorage.setItem(key,JSON.stringify(conflicts))
  if(additions.length)anchor=additions.map(r=>r.date).sort().pop()
  refresh()
  toast('已移入 '+additions.length+' 条打卡')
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
   <div class="rowActions" data-id="${item.id}">${btn('edit','编辑')}${btn('delete','删除')}</div>
  </section>`
 }
 function view(){
  if(accounts.signed&&!accounts.user)return '<h1>攀岩打卡</h1>'+accounts.status(0)
  let all
  try{all=read()}catch{
   return '<h1>攀岩打卡</h1><p>无法读取本地打卡数据。请检查浏览器存储权限和设备日期，原记录未被修改。</p>'
  }
  report=aggregate(all,anchor,kind)
  const r=report,now=today()
  let localCount=0
  if(accounts.user){try{localCount=guest().length}catch{}}
  return `<div class="jflex logHead"><h1>攀岩打卡</h1>${btn('new',plus+'记一次','btn hot')}</div>
  ${accounts.status(localCount)}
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
  <div class="distGrid">${distribution('难度分布',r.grade)}${distribution('线路类型',r.style)}</div>
  <small class="rule">每条线路记录计一次，同一条线多次尝试请填在「尝试次数」中。完攀率按完攀条数占所有线路记录的比例计算，未定级不计入最高等级。</small>`:
  `<section class="blankLog"><img src="assets/kit.webp" alt=""><h2>${all.length?'这'+periods[kind]+'没有打卡记录':'记下你的第一条线'}</h2>
  <p>${all.length?'切换报告日期，或打开下方的全部记录。':'试了几次 V3 平衡线？记录这次攀岩，周报、月报和年报会自动生成。'}</p>
  ${all.length?btn('all','查看全部记录','btn dark'):btn('new','开始打卡','btn dark')}</section>`}
  ${all.length?`<section id="entries"><div class="jflex"><h2>打卡记录</h2><select aria-label="记录范围" id="scope"><option value="period">报告期内（${r.list.length}）</option><option value="all">全部记录（${all.length}）</option></select></div>
  <div class="entries">${r.list.map(historyEntry).join('')||'<p>此期间暂无记录。</p>'}</div></section>`:''}
  <aside class="backups"><b>我的打卡数据</b><p>${accounts.user?'已登录账号的打卡保存在云端，可在其他设备登录后查看。':'访客打卡仅保存在当前浏览器。清除网站数据或更换设备前请导出备份。'}导入只添加新记录，已有记录不会被覆盖。</p>
  ${all.length?btn('export','导出备份'):''}${btn('import','导入备份')}<input id="backupFile" type="file" accept=".json,application/json" hidden></aside>`
 }
 const choices=(items,value)=>items.map(s=>`<option ${s===value?'selected':''}>${s}</option>`).join('')
 function routeForm(r={grade:'未定级',style:'',tries:1,name:'',sent:false}){
  const custom=r.style&&!styles.includes(r.style)
  return `<fieldset class="routeEdit"><div class="jflex"><b></b>${btn('remove','移除')}</div>
   <div class="fields"><label>难度<select name="grade">${choices(grades,r.grade)}</select></label>
   <label>类型<select name="style" required><option value="">选择类型</option>${choices(styles,custom?'自定义':r.style)}</select></label></div>
   <label ${custom?'':'hidden'}>自定义类型<input name="other" maxlength="24" ${custom?'required':''} value="${custom?esc(r.style):''}"></label>
   <label>线路名称或标记（选填）<input name="routeName" maxlength="60" placeholder="例如 3 号墙蓝点" value="${esc(r.name)}"></label>
   <div class="fields"><label>尝试次数<input type="number" inputmode="numeric" name="tries" min="1" max="999" required value="${r.tries}"></label>
   <label>结果<select name="sent">${choices(['未完攀','完攀'],r.sent?'完攀':'未完攀')}</select></label></div></fieldset>`
 }
 function numberRoutes(){
  const sets=editor.querySelectorAll('.routeEdit')
  sets.forEach((el,i)=>{
   el.querySelector('b').textContent='线路 '+(i+1)
   el.querySelector('button').hidden=sets.length===1
  })
 }
 let original=null
 function openEditor(item){
  original=item
  editor.innerHTML=`<form id="sessionForm">
   <div class="jflex editBar"><h2 id="editTitle">${item?'编辑打卡':'记录攀岩'}</h2><button type="button" data-op="cancel" aria-label="取消">${icon('close')}</button></div>
   <div class="editBody">
   <div class="fields"><label>攀岩日期<input name="date" type="date" required min="1900-01-01" max="${today()}" value="${item?.date||today()}"></label>
   <label>时长（分钟）<input type="number" name="minutes" inputmode="numeric" required min="1" max="1440" placeholder="例如 90" value="${item?.minutes??''}"></label></div>
   <div class="presets">${[60,90,120,150].map(v=>`<button type="button" data-min="${v}">${v} 分钟</button>`).join('')}</div>
   <label>岩馆（选填）<input name="gym" maxlength="60" value="${esc(item?.gym||'')}"></label>
   <div id="routes">${item?item.routes.map(routeForm).join(''):routeForm()}</div>
   ${btn('add',plus+'再加一条线路','addLine')}
   <label>本次笔记（选填）<textarea name="note" maxlength="1000" rows="2" placeholder="哪里卡住了？下次想试什么解法？">${esc(item?.note||'')}</textarea></label>
   </div>
   <div class="editFoot"><div role="alert"></div><button type="submit" class="btn hot">${item?'保存修改':'保存打卡'}</button></div></form>`
  numberRoutes()
  editor.showModal()
  editor.scrollTop=0
 }
 function exitForm(){
  if(editor.open)editor.close()
  original=null
  editor.innerHTML=''
 }
 function leave(){
  exitForm()
  preview.close()
  preview.replaceChildren()
  report=null
 }
 function refresh(){
  if(!q('.journal'))return
  q('.journal').innerHTML=view()
 }
 async function saveSession(form){
  const value=(node,k)=>node.querySelector('[name="'+k+'"]').value.trim()
  const get=k=>value(form,k)
  const item={
   id:original?.id||crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-'),
   date:get('date'),minutes:+get('minutes'),gym:get('gym'),note:get('note'),
   routes:[...form.querySelectorAll('.routeEdit')].map(field=>{
    const v=k=>value(field,k)
    return {grade:v('grade'),style:v('style')==='自定义'?v('other'):v('style'),name:v('routeName'),tries:+v('tries'),sent:v('sent')==='完攀'}
   })
  }
  const fail=msg=>form.querySelector('[role=alert]').textContent=msg
  if(!valid(item)||item.date>today())return fail('请检查日期、时长和每条线路的类型。')
  try{
   const latest=read()
   if(original&&JSON.stringify(latest.find(r=>r.id===item.id))!==JSON.stringify(original))return fail('这条记录已在其他页面更改，请关闭并刷新后再编辑。')
   await write([item,...latest.filter(r=>r.id!==item.id)])
  }catch(e){return fail(accounts.signed?e.message:'保存失败，请检查浏览器存储权限和剩余空间。')}
  anchor=item.date
  exitForm()
  refresh()
  window.scrollTo(0,0)
  toast('打卡已保存，报告已更新')
 }
 editor.addEventListener('submit',async e=>{
  e.preventDefault()
  const submit=e.target.querySelector('[type=submit]')
  if(submit.disabled)return
  submit.disabled=true
  submit.textContent='保存中…'
  try{await saveSession(e.target)}
  finally{submit.disabled=false;submit.textContent='保存打卡'}
 })
 editor.addEventListener('change',e=>{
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
 async function restore(file){
  if(!file)return
  const owner=accounts.user?.name
  let backup
  try{
   backup=JSON.parse(await file.text())
   if(backup.format!==key||backup.records.some(r=>r.date>today()))throw Error()
   checked(backup.records)
  }catch{return alert('备份无法识别，请选择本站导出的 JSON 文件，并检查日期。')}
  try{
   if(accounts.user?.name!==owner)return
   const all=read(),ids=new Set(all.map(s=>s.id))
   const added=backup.records.filter(s=>!ids.has(s.id))
   if(!added.length)return toast('没有需要添加的新记录')
   if(!confirm('将添加 '+added.length+' 次打卡，跳过 '+(backup.records.length-added.length)+' 条已有记录。确认导入吗？'))return
   await write([...added,...all])
   anchor=added.map(s=>s.date).sort().pop()
   refresh()
   toast('已导入 '+added.length+' 次打卡')
  }catch(e){alert(accounts.signed?e.message:'导入失败，请检查存储空间。')}
 }
 function showHistory(scope){
  const list=scope==='all'?read().sort((a,b)=>b.date.localeCompare(a.date)):report.list
  q('#scope').value=scope
  q('.entries').innerHTML=list.map(historyEntry).join('')||'<p>此期间暂无记录。</p>'
 }
 document.addEventListener('change',e=>{
  const el=e.target
  if(el.id==='backupFile'){restore(el.files[0]);el.value=''}
  if(el.id==='scope')showHistory(el.value)
  if(el.id==='jump'&&validDate(el.value)&&el.value<=today()){anchor=el.value;refresh()}
 })
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-op],[data-min]')
  if(!b)return
  if(b.dataset.min){q('#sessionForm [name=minutes]').value=b.dataset.min;return}
  const id=b.parentElement.dataset.id
  switch(b.dataset.op){
   case 'new': openEditor(null);break
   case 'edit': {
    const item=read().find(r=>r.id===id)
    if(item)openEditor(item)
    else refresh()
    break
   }
   case 'delete': {
    const scope=q('#scope').value
    const item=read().find(r=>r.id===id)
    if(!item)return refresh()
    if(!confirm('删除 '+pretty(item.date)+' 的这次打卡及其中的 '+item.routes.length+' 条线路？'))return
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
   case 'cancel': exitForm();break
   case 'add':
    q('#routes').insertAdjacentHTML('beforeend',routeForm())
    numberRoutes()
    q('#routes').lastElementChild.scrollIntoView({block:'center'})
    break
   case 'remove': b.closest('fieldset').remove();numberRoutes();break
   case 'period': kind=+b.dataset.index;refresh();break
   case 'today': anchor=today();refresh();break
   case 'prev':case 'next':{
    const next=range(anchor,kind,b.dataset.op==='prev'?-1:1)[0]
    anchor=next<'1900-01-01'?'1900-01-01':next
    refresh()
    break
   }
   case 'bar':{
    const cell=report.bars[b.dataset.index]
    q('#barValue').textContent=cell.name+' · '+duration(cell.minutes)
    b.parentElement.querySelectorAll('button').forEach(btn=>btn.setAttribute('aria-pressed',b===btn))
    break
   }
   case 'all':showHistory('all');q('#entries').scrollIntoView();break
   case 'import':q('#backupFile').click();break
   case 'export':download(new Blob([JSON.stringify({format:key,records:read()},null,2)],{type:'application/json'}),'目标V18-打卡备份-'+today()+'.json');break
   case 'poster':poster(report);break
   case 'closePoster':preview.close();break
  }
 })
 window.addEventListener('storage',e=>{if(e.key===key||e.key===null)refresh()})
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
  text(r.style.slice(0,3).map(g=>g.name+' '+g.count+' 条').join('   '),32,624,18,navy,600,464)
  text('共 '+r.attempts+' 次尝试',32,671,16,'#546584',500)
  text('目标V18   /   室内抱石',342,671,15,navy,700,170)
  const image=canvas.toDataURL('image/png')
  preview.innerHTML=`<div class="jflex"><b>长按图片保存或分享</b>${btn('closePoster',icon('close'))}</div><img src="${image}" alt="${r.title}攀岩${periods[kind]}报"><a class="btn dark" href="${image}" download="目标V18-${r.from}-${periods[kind]}报.png">下载报告图片</a>`
  preview.querySelector('button').setAttribute('aria-label','关闭图片')
  preview.showModal()
  preview.scrollTop=0
 }
 return {view,leave,refresh,migrate}
})()
