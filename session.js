/* The sheet owns one unsaved session. Only saveRecord crosses the journal write boundary. */
window.V18Session=(()=>{
 'use strict'
 const sheet=document.getElementById('sessionEditor')
 const $=s=>sheet.querySelector(s)
 const esc=s=>journal.esc(String(s??''))
 const clone=data=>JSON.parse(JSON.stringify(data))
 const pad=n=>String(n).padStart(2,'0')
 const formatDate=d=>[d.getFullYear(),pad(d.getMonth()+1),pad(d.getDate())].join('-')
 const displayDate=(date,long=false)=>{
  if(!date)return '选择日期'
  const d=new Date(date+'T12:00:00')
  const year=d.getFullYear()===new Date().getFullYear()?'':d.getFullYear()+' 年 '
  return year+`${d.getMonth()+1} 月 ${d.getDate()} 日 ${long?'星期':'周'}${'日一二三四五六'[d.getDay()]}`
 }
 const uid=()=>crypto.randomUUID?.()||Array.from(crypto.getRandomValues(new Uint32Array(4))).join('-')
 const photoLimit=9
 const grades=['V1','V2','V3','V4','V5']
 const styles=['平衡线','力量线','技术线','动态线','协调线']
 const marks={
  rock:'<circle cx="5" cy="19" r="3"/><circle cx="19" cy="5" r="3"/><path d="M7.5 16.5l9-9"/>',
  pin:'<path d="M20 10c0 5-8 12-8 12S4 15 4 10a8 8 0 1 1 16 0Z"/><circle cx="12" cy="10" r="2.5" fill="currentColor" stroke="none"/>',
  date:'<rect x="2.7" y="4" width="18.6" height="17.5" rx="3"/><path d="M3 9h18M7 2v4m10-4v4M8 13h.2m3.7 0h.2m3.7 0h.2M8 17h.2m3.7 0h.2"/>',
  watch:'<circle cx="12" cy="13.5" r="8.4"/><path d="M10 2h4m-2 0v3m6.2 2.6 1.9-1.9M12 9v4.5"/><circle cx="12" cy="13.5" r=".9"/>',
  pause:'<path stroke-width="4" d="M7 5v14M17 5v14"/>',
  undo:'<path d="M8 3 2 9l6 6M3 9h12a6 6 0 0 1 0 12h-4"/>',
  edit:'<path d="m16 4 4 4M4 16 18 2l4 4L8 20l-5 1z"/>',
  down:'<path d="m5 9 7 7 7-7"/>',
  addphoto:'<path d="M14 5h-4L8 8H4a2 2 0 0 0-2 2v9a2 2 0 0 0 2 2h15a2 2 0 0 0 2-2v-8M19 2v6m-3-3h6" stroke-width="1.65"/><circle cx="11.5" cy="14" r="3.7" stroke-width="1.65"/>'
 }
 const glyph=k=>marks[k]?`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="2.1" stroke-linecap="round" stroke-linejoin="round">${marks[k]}</svg>`:icon(k)
 const button=(op,label,cls='',attrs='')=>`<button type="button" class="${cls}" data-sx="${op}" ${attrs}>${label}</button>`
 const each=(list,render)=>list.map(render).join('')
 const check=()=>`<i class="sxCheck">${glyph('check')}</i>`
 const heading=(title,after='')=>`<div class="sxHeading"><h3>${title}</h3>${after}</div>`
 const card=(body,cls='')=>`<div class="sxCard ${cls}">${body}</div>`
 const back=(text='取消')=>button('back',text)
 const done=()=>button('done','完成')
 const title=(name,left=back(),right='')=>`<div class="editBar">${left||'<span></span>'}<h2 id="editTitle">${name}</h2>${right||'<span></span>'}</div>`
 const foot=(label,cls='')=>`<div class="editFoot"><div role="alert"></div><button type="submit" class="sxPrimary ${cls}">${label}</button></div>`
 const sessionGym=()=>journal.sorted()[0]?.gym||''
 const gymSuggestions=()=>`<datalist id="sxGyms">${each([...new Set(journal.sorted().map(r=>r.gym).filter(Boolean))].slice(0,10),s=>`<option value="${esc(s)}"></option>`)}</datalist>`
 const gymField=s=>`<input name="gym" aria-label="岩馆" maxlength="60" list="sxGyms" placeholder="填写岩馆" value="${esc(s.gym)}">${gymSuggestions()}`
 const stage=(top,body,action)=>`${top}<div class="sxBody">${body}</div>${action}`
 const busy=()=>!!ctx&&(ctx.saving||ctx.picking||sheet.hasAttribute('data-leaving'))
 const urls=new Set()
 // Only the compressed JPEGs of a collapsed timer stay in this tab. No images
 // go into localStorage or another profile's editable record.
 const parked=new Map()
 let ctx=null
 function error(message){
  const alert=$('[role=alert]')
  if(alert)alert.textContent=message
  else toast(message)
  return false
 }
 function release(){
  for(const url of urls)URL.revokeObjectURL(url)
  urls.clear()
 }
 function showPhotos(){
  sheet.querySelectorAll('img[data-pic]').forEach(async img=>{
   try{
    const file=await device.photo(img.dataset.pic)
    if(!img.isConnected||!file)return
    const url=URL.createObjectURL(file)
    urls.add(url)
    img.src=url
   }catch{img.alt='照片暂不可用'}
  })
 }
 function zoomPhoto(img){
  if(!img?.src)return
  const zoom=document.createElement('dialog')
  zoom.id='sxZoom'
  zoom.setAttribute('aria-label','攀岩照片')
  zoom.innerHTML=`<button type="button" aria-label="关闭照片">${glyph('close')}</button><img alt="攀岩照片">`
  sheet.append(zoom)
  zoom.querySelector('img').src=img.src
  zoom.onclick=()=>motion.dismiss(zoom)
  zoom.onclose=()=>zoom.remove()
  zoom.showModal()
 }
 function photoField(label,cls=''){
  return `<label class="sxPicker ${cls}" id="photoChoice">${glyph('addphoto')}${label}<input type="file" accept="image/*" id="pickPhotos" aria-label="添加照片" multiple></label>`
 }
 function photos(list,full=false){
  return `<div class="sxPhotos${full?' sxWide':''}">${each(list,(id,i)=>`<div>
   ${button('zoom',`<img data-pic="${esc(id)}" alt="照片 ${i+1}">`,'sxThumb',`aria-label="查看照片 ${i+1}"`)}
   ${button('unpick',glyph('close'),'sxX',`data-i="${i}" aria-label="移除照片 ${i+1}"`)}
   </div>`)}${list.length<photoLimit?photoField(full?'添加照片':''):''}</div>`
 }
 function activePhotos(){return (ctx.notes||ctx.route||ctx.item).photos}
 async function pick(input){
  const c=ctx,files=Array.from(input.files)
  if(!files.length||busy())return
  input.value=''
  const list=activePhotos()
  const left=photoLimit-list.length
  c.picking=true
  input.disabled=true
  $('[role=alert]').innerHTML=holds.html('正在压缩照片…',true)
  let message=files.length>left?`本次最多 ${photoLimit} 张，只添加前 ${left} 张。`:''
  try{
   for(const file of files.slice(0,left)){
    const id=await device.addPhoto(file)
    if(ctx!==c)return
    if(c.clock)c.files.set(id,await device.photo(id))
    list.push(id)
   }
  }catch(e){message=e.message}
  finally{
   c.picking=false
   if(ctx===c){
    paint(0)
    if(message)error(message)
   }
  }
 }
 function routeLabel(r,i,compact=false){
  return button('route',`${compact?'':glyph('rock')}<strong>${esc(r.grade)}</strong>
   <span>${esc(r.style)}${r.name?`<small>${esc(r.name)}</small>`:''}</span>
   <b class="${r.sent?'sxSent':''}">${r.sent?(compact?'已':check())+'完攀':'未完攀'}</b>${compact?'':glyph('next')}`,
   `sxLine sxRoute${compact?' sxCompact':''}`,`data-i="${i}"`)
 }
 function manual(s){
  const presets=[60,90,120,150].map(v=>button('duration',v+' 分','',`data-min="${v}" aria-pressed="${s.minutes===v}"`)).join('')
  const top=card(`
   <label class="sxLine sxDate">${glyph('date')}日期<span>${displayDate(s.date)}</span>${glyph('next')}
   <input name="date" aria-label="攀岩日期" type="date" required min="1900-01-01" max="${journal.today()}" value="${esc(s.date)}"></label>
   <label class="sxLine sxTime">${glyph('watch')}时长<input name="minutes" aria-label="攀岩时长（分钟）" type="number" inputmode="numeric" required min="1" max="1440" value="${s.minutes}"><span>分钟</span></label>
   <div class="sxGrid presets">${presets}</div>
   <label class="sxLine sxGym">${glyph('pin')}岩馆${gymField(s)}${glyph('next')}</label>`)
  const used=new Set()
  const suggested=[...journal.sorted().slice(0,10).flatMap(item=>item.routes),
   {grade:'V2',style:'技术线'},{grade:'V3',style:'平衡线'},{grade:'V4',style:'力量线'}]
  const shortcuts=suggested.filter(r=>{
   const key=r.grade+' '+r.style
   if(used.has(key)||r.style.length>4||r.grade==='未定级')return false
   used.add(key)
   return true
  }).slice(0,3)
  const retry=!ctx.original&&s.date===journal.today()?journal.sorted()[0]?.routes.filter(r=>!r.sent)||[]:[]
  ctx.shortcuts=shortcuts.concat(retry)
  const chip=(r,i)=>button('shortcut',`＋${esc(r.grade)} ${esc(r.style.replace(/线$/,''))}`,'',`data-i="${i}"`)
  const routes=card(`<div id="routes">${each(s.routes,(r,i)=>routeLabel(r,i))}</div>
   <div class="sxShortcuts">${each(shortcuts,chip)}</div>
   ${retry.length?`<details class="sxRetry"><summary>上次未完攀的线路（${retry.length}）</summary>${each(retry,(r,i)=>button('shortcut',`${esc(r.grade)} · ${esc(r.style)} ${esc(r.name)}`,'',`data-i="${shortcuts.length+i}"`))}</details>`:''}`)
  const note=card(`${photos(s.photos)}
   <div class="sxNoteRow"><textarea name="note" rows="1" maxlength="1000" aria-label="训练笔记" placeholder="写下今天的感受…">${esc(s.note)}</textarea>
   ${button('notes',glyph('edit'),'','aria-label="编辑照片与笔记"')}</div>`)
  return stage(title(ctx.original?'编辑打卡':'记录攀岩'),
   top+heading('攀爬线路',button('add',glyph('plus')+'添加线路'))+routes+
   heading('照片与笔记',button('notes',glyph('next'),'','aria-label="打开照片与笔记"'))+note+
   (ctx.original?button('delete','删除本次打卡','sxDelete'):''),
   foot(ctx.clock?'返回总结':ctx.original?'保存修改':'保存打卡'))
 }
 const choices=(list,value,op,format=v=>v)=>each(list,(v,i)=>button(op,format(v),'',`data-i="${i}" aria-pressed="${value===v}"`))
 function gradePicker(g,fast=false){
  const count=fast?4:5
  const other=!grades.slice(0,count).includes(g)
  return `<div class="sxGrid sxGrades">${choices(grades.slice(0,count),g,'grade')}
   <label class="sxMore ${other?'sxOn':''}">${other?esc(g):fast?'V5+':'更多'}
   <select name="grade" aria-label="更多难度"><option disabled ${other?'':'selected'}>选择难度</option>
   ${each(journal.grades.filter(v=>!grades.slice(0,count).includes(v)),v=>`<option ${v===g?'selected':''}>${esc(v)}</option>`)}</select></label></div>`
 }
 const palette={'蓝':'#007aff','红':'#ea4134','绿':'#02b78e','黑':'#141414','橙':'#ff9500','白':'#dedee6','黄':'#f6cb2d','紫':'#af38f6'}
 function routeEditor(r){
  const editing=ctx.index>=0
  const custom=!styles.includes(r.style)
  const head=card(`<div class="sxLine sxGradeLabel">${glyph('rock')}线路难度<strong>${esc(r.grade)}</strong></div>${gradePicker(r.grade)}`)
  const style=card(`<div class="sxGrid sxTypes">${choices(styles,r.style,'style',s=>s.slice(0,-1))}
   ${button('custom','自定义','',`aria-pressed="${custom}"`)}</div>
   ${custom?`<input name="other" aria-label="自定义类型" required maxlength="24" list="sxStyles" placeholder="例如 屋檐线" value="${esc(r.style)}">
    <datalist id="sxStyles">${each(journal.styles.filter(s=>s!=='自定义'&&!styles.includes(s)),s=>`<option value="${esc(s)}"></option>`)}</datalist>`:''}`)
  const fields=card(`<label class="sxLine">线路名称<span class="sxName"><i ${palette[r.name[0]]?`style="background:${palette[r.name[0]]}"`:'hidden'}></i><input name="routeName" maxlength="60" value="${esc(r.name)}" placeholder="例如 蓝色 07" aria-label="线路名称"></span>${glyph('next')}</label>
   <div class="sxLine">尝试次数<label class="sxTries"><input name="tries" aria-label="尝试次数" type="number" inputmode="numeric" min="1" max="999" required value="${r.tries}">次</label>
    <span class="sxStepper">${button('minus','−','','aria-label="少一次"')}${button('plus','＋','','aria-label="多一次"')}</span></div>
   <label class="sxLine">已完攀<input type="checkbox" role="switch" name="sent" aria-label="已完攀" ${r.sent?'checked':''}></label>`,'sxFields')
  const added=r.photos.length-ctx.item.photos.length
  const notes=card(`<div class="sxNoteRow"><textarea name="routeNote" rows="1" aria-label="线路笔记" maxlength="300" placeholder="下次想试什么动作？">${esc(r.note)}</textarea>
   ${r.photos.length<photoLimit?photoField(added?'+'+added:'','sxInline'):''}</div>
   ${added?'<small class="sxHint">照片将保存到本次打卡，可在照片与笔记中调整。</small>':''}`)
  return stage(title(editing?'编辑线路':'添加线路',back(),done()),head+heading('线路类型')+style+fields+
   heading('线路笔记')+notes+(editing?button('remove','移除线路','sxDelete'):''),foot('保存线路'))
 }
 function notesEditor(n){
  const s=ctx.item,link=s.routes[n.noteRoute]
  const ref=link?`${glyph('rock')}<strong>${esc(link.grade)}</strong><b>${esc(link.style)}</b><span>${link.tries} 次尝试</span><b class="${link.sent?'sxSent':''}">${link.sent?'完攀':'未完攀'}</b>`:'选择线路'
  const linked=s.routes.length?heading('关联线路')+card(`<label class="sxLine sxLink">${ref}${glyph('next')}
   <select name="noteRoute" aria-label="关联线路"><option value="">不关联</option>${each(s.routes,(r,i)=>`<option value="${i}" ${i===n.noteRoute?'selected':''}>${i+1} · ${esc(r.grade)} ${esc(r.style)} ${esc(r.name)}</option>`)}</select></label>`):''
  return stage(title('照片与笔记',back(),done()),
   `<div class="sxContext">${displayDate(s.date).split(' 周')[0]}${s.gym?' · '+esc(s.gym):''}</div>`+
   heading('本次照片',`<span>${n.photos.length} / ${photoLimit}</span>`)+
   card(`${photos(n.photos,true)}<small class="sxHint">上传时每张自动压缩至 1 MB 以内</small>`)+heading('训练笔记')+
   card(`<label class="sxPad"><textarea name="note" rows="3" maxlength="1000" aria-label="训练笔记" placeholder="写下今天的感受…">${esc(n.note)}</textarea>${glyph('edit')}</label>`)+linked,
   foot('保存照片与笔记'))
 }
 function stats(s,done=false){
  const sent=s.routes.filter(r=>r.sent),count=s.routes.length
  const best=sent.reduce((top,r)=>journal.grades.indexOf(r.grade)>journal.grades.indexOf(top)?r.grade:top,journal.grades[0])
  const rows=done?[[`${sent.length} <small>/ ${count}</small>`,'完攀线路'],[count?Math.round(100*sent.length/count)+'%':'—','完攀率']]:[[count,'尝试线路'],[sent.length,'已完攀']]
  rows.push([best===journal.grades[0]?'—':best,'最高完攀'])
  return `<div class="sxMetrics">${each(rows,([v,label])=>`<div><strong>${v}</strong>${label}</div>`)}</div>`
 }
 const elapsed=c=>Math.max(0,Math.floor((c.clock.spent+(c.clock.at?Math.max(0,Date.now()-c.clock.at):0))/1000))
 const displayClock=s=>[Math.floor(s/3600),Math.floor(s/60)%60,s%60].map(pad).join(':')
 function tick(){
  const el=$('#elapsed')
  if(el&&ctx?.clock)el.textContent=displayClock(elapsed(ctx))
 }
 function timerView(s){
  const run=!!ctx.clock.at
  const head=`<div class="editBar sxTimerTitle"><h2 id="editTitle">${button('back',(run?'攀岩中':'已暂停')+glyph('down'),'','aria-label="收起计时"')}</h2>
   <label class="sxVenue"><i></i>${gymField(s)}</label></div>`
  const clock=card(`<div class="sxClock"><time id="elapsed">${displayClock(elapsed(ctx))}</time>${button('pause',glyph(run?'pause':'play'),'sxPause',`aria-label="${run?'暂停计时':'继续计时'}"`)}</div>
   ${stats(s)}${!run?`<div class="sxPaused">${button('back','收起计时')}${button('abandon','放弃本次攀岩')}</div>`:''}`)
  const picker=card(`${gradePicker(ctx.grade,true)}
   <div class="sxGrid sxQuickType">${choices(styles.slice(0,4),ctx.style,'style',s=>s.slice(0,-1))}</div>
   <div class="sxGrid sxResult">${button('sent',glyph('check')+'完攀')}${button('tried','未完攀')}</div>`)
  const count=s.routes.length
  const recent=count?`<div aria-live="polite">${each([...s.routes].reverse().slice(0,ctx.all?count:2),(r,i)=>routeLabel(r,count-1-i,true))}</div>`:'<div class="sxEmpty">选好难度和类型，点完攀或未完攀记一条线</div>'
  return stage(head,clock+heading('快速记线',button('add','自定义'+glyph('next')))+picker+
   heading('刚刚记录',button('undo',glyph('undo')+'撤销','',count?'':'disabled'))+
   card(recent)+(count>2?button('all',ctx.all?'收起线路':`查看全部 ${count} 条线路`,'sxAll'):''),
   foot('结束本次攀岩','sxEnd'))
 }
 function weekProgress(s){
  const monday=new Date(s.date+'T12:00:00')
  monday.setDate(monday.getDate()-(monday.getDay()+6)%7)
  const start=formatDate(monday)
  monday.setDate(monday.getDate()+6)
  const end=formatDate(monday)
  const days=new Set([s.date,...journal.read().map(r=>r.date).filter(d=>d>=start&&d<=end)]).size
  const goal=journal.goal()
  const reached=days>=goal
  const label=s.date===journal.today()?'本周目标':'当周目标'
  return card(`<div class="sxGoal"><span>${reached?check():glyph('date')}${label}${reached?'已达成':''}</span><b><strong>${days}</strong> / ${goal} 天</b></div>
   <div class="sxProgress"><i style="width:${Math.min(100,100*days/goal)}%"></i></div>`)
 }
 function summary(s){
  const groups=new Map()
  s.routes.forEach(r=>groups.set(r.grade,(groups.get(r.grade)||0)+1))
  const rows=journal.grades.filter(k=>groups.has(k))
  const max=Math.max(...groups.values(),1)
  const duration=button('details',`${s.minutes>=60?`<strong>${Math.floor(s.minutes/60)}</strong> 小时 `:''}${s.minutes%60?`<strong>${s.minutes%60}</strong> 分钟`:''}${glyph('next')}`,'sxDuration','aria-label="修改日期、时长或线路"')
  const dist=rows.length?each(rows,k=>`<div class="sxBar"><span>${esc(k)}</span><i style="width:${100*groups.get(k)/max}%"></i><b>${groups.get(k)}</b></div>`):'<div class="sxEmpty">本次未记录线路</div>'
  return stage(title('本次总结',back(glyph('prev')+'返回'),button('share',glyph('share'),'','aria-label="分享本次总结"')),
   weekProgress(s)+
   `<div class="sxSummaryGym"><label>${gymField(s)}</label><div>${displayDate(s.date,true)}</div></div>`+
   card(`<h3 class="sxOrange">${glyph('watch')}攀岩时长</h3>${duration}${stats(s,true)}`,'sxSummaryStats')+
   (elapsed(ctx)>86400?'<div class="sxHint">计时超过一天，请核对并调整时长。</div>':'')+
   heading('难度分布')+card(button('details',dist,'sxDist','aria-label="编辑打卡明细"'))+
   card(button('notes',`${glyph('camera')}照片与笔记<span>${s.photos.length?s.photos.length+' 张':s.note?'编辑':'添加'}</span>${glyph('next')}`,'sxLine sxAddNotes')),
   foot('保存并完成'))
 }
 function share(){
  const {minutes,routes,date}=ctx.item
  const text=`目标V18 · ${date} 抱石 ${minutes} 分钟${routes.length?`，完攀 ${routes.filter(r=>r.sent).length}/${routes.length} 条` : ''}`
  const fallback=()=>window.prompt('复制本次总结分享给朋友',text)
  if(navigator.share)navigator.share({text}).catch(e=>{if(e.name!=='AbortError')fallback()})
  else fallback()
 }
 function paint(dir=1,offset){
  release()
  const {page,item,route,notes}=ctx
  const content=page==='route'?routeEditor(route):page==='notes'?notesEditor(notes):
   page==='timer'?timerView(item):page==='summary'?summary(item):manual(item)
  const previous=sheet.scrollTop
  sheet.dataset.stage=page
  sheet.innerHTML=`<form id="sessionForm" autocomplete="off">${content}</form>`
  sheet.scrollTop=offset??(dir?0:previous)
  if(dir&&sheet.open)motion.reveal($('.sxBody'),dir*14,0)
  motion.pullEditor(sheet,()=>!busy(),()=>{
   if(backPage())return true
   return false
  })
  showPhotos()
 }
 function openSub(page,index=-1,preset){
  ctx.parentPage=ctx.page
  ctx.parentScroll=sheet.scrollTop
  ctx.page=page
  const {item}=ctx
  if(page==='route'){
   ctx.index=index
   ctx.route={grade:ctx.grade,style:ctx.style,name:'',sent:true,tries:1,note:'',...preset,...item.routes[index],photos:[...item.photos]}
  }else{
   ctx.notes={photos:[...item.photos],note:item.note,noteRoute:item.noteRoute}
  }
  ctx.beforeSub=JSON.stringify(ctx.route||ctx.notes)
  paint()
 }
 function applySub(remove=false){
  const {item,route,index,notes}=ctx
  if(route){
   if(remove){
    if(!confirm('移除这条线路？'))return false
    item.routes.splice(index,1)
    if(item.noteRoute===index)delete item.noteRoute
    else if(item.noteRoute>index)item.noteRoute--
   }else{
    const out={grade:route.grade,style:route.style.trim(),name:route.name.trim(),tries:route.tries,sent:route.sent}
    if(!out.style)return error('请填写线路类型')
    if(!Number.isInteger(out.tries)||out.tries<1||out.tries>999)return error('尝试次数为 1 到 999 次')
    if(route.note?.trim())out.note=route.note.trim()
    const pos=index<0?item.routes.length:index
    item.routes[pos]=out
    if(route.photos.length>item.photos.length){
     item.photos=route.photos
     item.noteRoute=pos
    }
   }
  }else if(notes){
   item.photos=notes.photos
   item.note=notes.note
   if(notes.noteRoute==null)delete item.noteRoute
   else item.noteRoute=notes.noteRoute
  }
  return true
 }
 function closeSub(committed=false){
  if(ctx.direct)return dismiss()
  const after=ctx.page==='route'&&ctx.index<0&&committed
  ctx.route=ctx.notes=null
  ctx.page=ctx.parentPage
  if(committed&&ctx.page!=='edit')storeTimer()
  paint(-1,ctx.parentScroll)
  if(after)revealNew()
 }
 function revealNew(){
  const row=ctx.page==='timer'?$('.sxRoute'):$('#routes button:last-child')
  if(row){motion.reveal(row);motion.scroll(row)}
 }
 function applyDuration(value){
  ctx.item.minutes=Number(value)||0
  sheet.querySelectorAll('[data-min]').forEach(b=>b.setAttribute('aria-pressed',b.dataset.min===value))
 }
 function finishTimer(){
  const clock=ctx.clock
  clock.resume=!!clock.at
  pause()
  ctx.item.minutes=Math.min(1440,Math.max(1,Math.round(elapsed(ctx)/60)))
  ctx.page='summary'
  storeTimer()
  paint()
 }
 function pause(){
  const clock=ctx.clock
  if(clock.at)clock.spent+=Math.max(0,Date.now()-clock.at)
  clock.at=0
 }
 function backPage(){
  if(!ctx||busy())return false
  if(ctx.route||ctx.notes){
   if(changedSub()&&!confirm('放弃本页未保存的修改？'))return false
   const direct=ctx.direct
   closeSub()
   return direct
  }
  if(ctx.page==='edit'&&ctx.clock){
   ctx.item=ctx.beforeEdit
   ctx.page='summary'
   paint(-1)
   return false
  }
  if(ctx.page==='summary'){
   if(ctx.clock.resume)ctx.clock.at=Date.now()
   ctx.page='timer'
   storeTimer()
   paint(-1)
   return false
  }
  if(ctx.clock){
   if(!storeTimer()&&!confirm('当前草稿未能更新，仍要关闭吗？'))return false
   if(ctx.item.photos.length&&!confirm('未保存的照片只保留在当前标签页。刷新或关闭页面后需要重新选择。收起计时？'))return false
  }else if(changed()&&!confirm('放弃尚未保存的打卡修改？'))return false
  dismiss()
  return true
 }
 const changedSub=()=>!!(ctx.route||ctx.notes)&&JSON.stringify(ctx.route||ctx.notes)!==ctx.beforeSub
 function changed(){
  return ctx&&(!ctx.clock&&JSON.stringify(ctx.item)!==ctx.first||changedSub()||ctx.clock&&
   (ctx.item.photos.length||ctx.page==='edit'&&JSON.stringify(ctx.beforeEdit)!==JSON.stringify(ctx.item)))
 }
 const stamp=()=>device.ready?Number(journal.val('timer'))||0:0
 const running=()=>stamp()>0
 function activeTimer(c){
  return !c.clock||c.clock.start===stamp()&&c.raw===journal.val('timerDraft')
 }
 function storeTimer(){
  if(!ctx.clock)return true
  if(!activeTimer(ctx))return error('计时已在其他页面更新。请收起并重新打开。')
  const item={...ctx.item,photos:[]}
  const raw=JSON.stringify({clock:ctx.clock,item,summary:ctx.page==='summary'})
  if(!journal.set('timerDraft',raw))return error('计时草稿暂时无法更新，请先保存打卡。')
  ctx.raw=raw
  return true
 }
 function clearTimer(c){
  if(c.clock&&activeTimer(c)){
   parked.delete(c.owner)
   journal.set('timerDraft',null)
   journal.set('timer',null)
  }
 }
 async function restorePhotos(c){
  const saved=parked.get(c.owner)
  if(!saved)return
  if(saved.start!==c.clock.start){parked.delete(c.owner);return}
  c.picking=true
  $('[role=alert]').innerHTML=holds.html('正在恢复照片…',true)
  try{
   for(const file of saved.files){
    const id=await device.addPhoto(file)
    if(ctx!==c)return
    c.files.set(id,file)
    c.item.photos.push(id)
   }
   parked.delete(c.owner)
   paint(0)
  }catch{
   if(ctx===c)error('部分照片未能恢复，请在照片与笔记中检查。')
  }finally{c.picking=false}
 }
 function exit(){
  if(!ctx)return
  if(ctx.clock&&activeTimer(ctx)&&!ctx.saving&&!ctx.picking){
   const files=ctx.item.photos.map(id=>ctx.files.get(id)).filter(Boolean)
   if(files.length)parked.set(ctx.owner,{start:ctx.clock.start,files})
   else parked.delete(ctx.owner)
  }
  clearInterval(ctx.interval)
  ctx=null
  release()
  if(sheet.open)sheet.close()
  sheet.style.removeProperty('translate')
  sheet.replaceChildren()
  device.discardPhotos()
 }
 async function dismiss(refresh=true){
  const timed=ctx.clock
  await motion.dismiss(sheet,exit)
  if(timed&&refresh)journal.refresh()
 }
 async function saveRecord(deleted=false){
  const c=ctx
  const item=clone(c.item)
  if(!deleted){
   if(!item.date||item.date>journal.today()||item.date<'1900-01-01')return error('请检查攀岩日期')
   if(!Number.isInteger(item.minutes)||item.minutes<1||item.minutes>1440)return error('时长应为 1 到 1440 分钟')
   item.gym=item.gym.trim()
   item.note=item.note.trim()
  }
  if(c.owner!==device.profile?.id)return error('当前档案已切换，请重新打开打卡。')
  if(!activeTimer(c))return error('计时已在其他页面更改，请重新打开打卡。')
  const all=journal.read(),before=all.find(r=>r.id===item.id)
  if(JSON.stringify(before||null)!==JSON.stringify(c.original))return error('这条记录已在其他页面更改，请刷新后再编辑。')
  const next=all.filter(r=>r.id!==item.id)
  if(!deleted)next.unshift(item)
  c.saving=true
  const submit=$('[type=submit]'),label=submit.textContent
  submit.disabled=true
  submit.innerHTML=holds.html(deleted?'删除中…':'保存中…',true)
  try{
   await journal.write(next)
  }catch(e){
   c.saving=false
   submit.disabled=false
   submit.textContent=label
   return error(e.message)
  }
  clearTimer(c)
  if(ctx===c)await dismiss(false)
  journal.saved(item,deleted)
 }
 function submit(){
  if(!ctx||busy())return
  if(ctx.route||ctx.notes){
   if(!applySub())return
   if(ctx.direct)return saveRecord()
   return closeSub(true)
  }
  if(ctx.page==='timer')return finishTimer()
  if(ctx.page==='edit'&&ctx.clock){
   ctx.page='summary'
   storeTimer()
   return paint(-1)
  }
  saveRecord()
 }
 function editor(day){
  return {id:uid(),date:day,minutes:90,gym:sessionGym(),routes:[],photos:[],note:''}
 }
 function ready(){
  if(!device.ready){toast(device.problem||'档案还在加载中');return false}
  return !ctx&&!sheet.open
 }
 function present(){
  sheet.showModal()
  sheet.scrollTop=0
  if(document.activeElement?.matches('input,textarea,select'))document.activeElement.blur()
  if(ctx.clock)ctx.interval=setInterval(tick,500)
 }
 function open(item=null,day=journal.today(),options={}){
  if(!ready())return
  const record=item?clone(item):editor(day)
  ctx={original:item,item:record,owner:device.profile.id,first:JSON.stringify(record),page:'edit',grade:'V3',style:'平衡线'}
  if(item&&(options.notes||Number.isInteger(options.route)&&item.routes[options.route])){
   ctx.direct=true
   openSub(options.notes?'notes':'route',options.route)
  }else paint()
  present()
 }
 function timer(){
  if(!ready())return
  if(!stamp()&&!journal.set('timer',Date.now()))return
  const start=stamp(),d=new Date(start)
  const raw=journal.val('timerDraft')
  let parsed=null
  try{parsed=JSON.parse(raw)}catch{}
  let clock={start,at:start,spent:0},item=editor(formatDate(d)),page='timer'
  item.startTime=pad(d.getHours())+':'+pad(d.getMinutes())
  if(parsed?.clock?.start===start){
   try{
    if(!Number.isFinite(parsed.clock.at)||!Number.isFinite(parsed.clock.spent))throw Error()
    item=device.validateCloud([parsed.item])[0]
    item.photos=[]
    clock=parsed.clock
    if(parsed.summary)page='summary'
   }catch{
    return toast('计时草稿无法读取，请检查浏览器存储。')
   }
  }
  ctx={original:null,item,owner:device.profile.id,page,grade:'V3',style:'平衡线',clock,raw,files:new Map()}
  paint()
  present()
  storeTimer()
  restorePhotos(ctx)
 }
 function removeRoute(){
  if(!applySub(true))return
  if(ctx.direct)return saveRecord()
  closeSub(true)
 }
 function addFast(sent){
  const {item,grade,style}=ctx
  item.routes.push({grade,style,sent,name:'',tries:1})
  paint(0)
  revealNew()
  storeTimer()
 }
 function choose(route,field,value){
  route[field]=value
  paint(0)
  motion.pop($(`[data-sx="${field}"][aria-pressed=true]`)||$('.sxMore.sxOn'))
 }
 function leave(){
  if(ctx&&!ctx.saving)exit()
 }
 function action(b){
  const {item,route}=ctx
  const i=Number(b.dataset.i)
  switch(b.dataset.sx){
   case 'back':return backPage()
   case 'done':return $('#sessionForm').requestSubmit()
   case 'duration':{
    const minutes=$('[name=minutes]')
    minutes.value=b.dataset.min
    applyDuration(minutes.value)
    break
   }
   case 'add':return openSub('route')
   case 'route':return openSub('route',i)
   case 'notes':return openSub('notes')
   case 'remove':return removeRoute()
   case 'shortcut':{
    const {grade,style,name}=ctx.shortcuts[i]
    item.routes.push({grade,style,name:name||'',sent:true,tries:1})
    paint(0)
    revealNew()
    break
   }
   case 'grade':return choose(route||ctx,'grade',grades[i])
   case 'style':return choose(route||ctx,'style',styles[i])
   case 'custom':
    if(styles.includes(route.style)){
     route.style=''
     paint(0)
    }
    return $('[name=other]').focus()
   case 'minus':case 'plus':
    route.tries=Math.max(1,Math.min(999,route.tries+(b.dataset.sx==='plus'?1:-1)))
    $('[name=tries]').value=route.tries
    return motion.pop($('[name=tries]'))
   case 'unpick':
    activePhotos().splice(i,1)
    return paint(0)
   case 'zoom':return zoomPhoto(b.querySelector('img'))
   case 'pause':
    if(ctx.clock.at)pause()
    else ctx.clock.at=Date.now()
    paint(0)
    motion.pop($('.sxPause'))
    return storeTimer()
   case 'sent':case 'tried':return addFast(b.dataset.sx==='sent')
   case 'undo':
    if(item.routes.length){
     if(item.noteRoute===item.routes.length-1)delete item.noteRoute
     item.routes.pop()
     paint(0)
     motion.reveal($('.sxMetrics'))
     storeTimer()
    }
    break
   case 'all':
    ctx.all=!ctx.all
    return paint(0)
   case 'abandon':
    if(confirm('放弃计时和本次尚未保存的线路、照片与笔记？')){
     clearTimer(ctx)
     dismiss()
    }
    break
   case 'share':return share()
   case 'details':
    ctx.beforeEdit=clone(item)
    ctx.page='edit'
    return paint()
   case 'delete':
    if(confirm('删除 '+displayDate(ctx.original.date)+' 的打卡、线路、照片和笔记？'+(device.link?'联网登录后，删除会同步到其他设备。':'')+'朋友圈里已发布的动态会保留。'))saveRecord(true)
  }
 }
 sheet.addEventListener('click',e=>{
  const b=e.target.closest('[data-sx]')
  if(ctx&&b&&!busy())action(b)
 })
 sheet.addEventListener('submit',e=>{e.preventDefault();submit()})
 sheet.addEventListener('input',e=>{
  if(!ctx||busy())return
  const {item,notes,route}=ctx
  const {name,value,checked}=e.target
  switch(name){
   case 'date':
    item.date=value
    $('.sxDate span').textContent=displayDate(value)
    break
   case 'minutes':applyDuration(value);break
   case 'gym':
    item.gym=value
    if(ctx.page==='timer'||ctx.page==='summary')storeTimer()
    break
   case 'note':(notes||item).note=value;break
   case 'routeNote':route.note=value;break
   case 'routeName':{
    route.name=value
    const dot=$('.sxName i')
    dot.hidden=!palette[value[0]]
    if(!dot.hidden)dot.style.background=palette[value[0]]
    break
   }
   case 'other':route.style=value;break
   case 'tries':route.tries=Number(value);break
   case 'sent':route.sent=checked;break
  }
 })
 sheet.addEventListener('change',e=>{
  if(!ctx||busy())return
  const field=e.target
  if(field.id==='pickPhotos')return pick(field)
  if(field.name==='grade')return choose(ctx.route||ctx,'grade',field.value)
  if(field.name==='noteRoute'){
   ctx.notes.noteRoute=field.value===''?undefined:Number(field.value)
   paint(0)
  }
 })
 motion.cancelOnBack(sheet,backPage)
 window.addEventListener('beforeunload',e=>{
  if(parked.size||changed()){e.preventDefault();e.returnValue=''}
 })
 return {open,timer,running,leave,busy}
})()
