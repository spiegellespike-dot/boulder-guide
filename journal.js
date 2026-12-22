// Use local calendar dates at the point of entry, UTC only for calendar arithmetic.
const journal=(()=>{
 const grades=['未定级','VB' ,...Array.from({length:19},(_,i)=>'V'+i)]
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

 const q=s=>document.querySelector(s)
 const preview=q('#reportImage'), identity=q('#identity')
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
 const goal=()=>[1,2,3,4,5,6,7].includes(+val('goal'))?+val('goal'):3

 let offline=false,loaded=false,locked=false,hasChanges=false,rerender=false,shownDate=''
 const urls=new Map()
 const btn=(op,label,cls='')=>'<button type="button" class="'+cls+'" data-op="'+op+'">'+label+'</button>'
 function release(){
  urls.forEach(url=>URL.revokeObjectURL(url))
  urls.clear()
 }
 async function paint(img){
  if(!img.isConnected||img.hasAttribute('src'))return
  const profile=device.profile?.id
  try{
   const file=await device.photo(img.dataset.src)
   if(!img.isConnected||!file||img.hasAttribute('src')||profile!==device.profile?.id)return
   const url=URL.createObjectURL(file)
   urls.set(img,url)
   img.src=url
  }catch{img.alt='照片不可用'}
 }
 function mount(){
  shownDate=today()
  for(const [node,url] of urls)if(!node.isConnected){URL.revokeObjectURL(url);urls.delete(node)}
  q('#main').querySelectorAll('img[data-src]').forEach(paint)
 }
 function photo(id){
  if(!device.records.some(r=>r.photos.includes(id)))return
  preview.innerHTML='<div class="jflex"><b>攀岩照片</b><button data-op="closePoster" aria-label="关闭">'+icon('close')+'</button></div><img alt="攀岩照片">'
  const img=preview.querySelector('img')
  img.dataset.src=id
  paint(img)
  if(!preview.open)preview.showModal()
 }
 preview.addEventListener('close',()=>{preview.replaceChildren();mount()})
 motion.cancelOnBack(preview,()=>motion.dismiss(preview))
 motion.cancelOnBack(identity,()=>{if(!locked)motion.dismiss(identity)})
 function leave(reset){
  if(reset){
   V18Session.leave()
   if(identity.open)identity.close()
   if(preview.open)preview.close()
  }
  release()
 }
 function refresh(){
  if(q('dialog[open]')){rerender=true;return}
  rerender=false
  if(!q('.circlePage')||!q('.fcBody')||circleIdentity!==cloud.member()?.uid)render(false)
 }
 function saved(item,deleted=false){
  if(item)health.saved(item)
  navigator.storage?.persist?.().catch(()=>{})
  if(deleted&&routeName()==='detail')location.replace('#history')
  else if(!deleted&&['detail','history','heat','reports'].includes(routeName()))refresh()
  else if(routeName()!=='home')location.hash='home'
  else {refresh();window.scrollTo(0,0)}
  toast(deleted?'记录已删除，报告已更新':'打卡已保存，报告已更新',!deleted&&cloud.member()?item?.id:null,!deleted)
 }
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
   health.reset()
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

 document.addEventListener('change',e=>{
  const el=e.target
  if(el.id==='backupFile'&&el.files.length){backup(el.files[0]);el.value=''}
 })
 document.addEventListener('click',e=>{
  const b=e.target.closest('[data-op]')
  if(!b||locked||b.closest('#sessionEditor,[data-leaving]'))return
  if(!device.ready)return toast(device.problem||'正在打开档案')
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

   case 'import':q('#backupFile').click();break
   case 'export':backup();break
   case 'closePoster':motion.dismiss(preview);break
  }
 })
 async function sync(){
  if(!loaded||locked||q('dialog[open]')||V18Session.busy())return
  if(hasChanges){
   hasChanges=false
   try{await device.reload()}catch(e){toast(e.message);return}
   refresh()
  }else if(shownDate!==today()||rerender)refresh()
 }
 async function start(){
  try{sessionStorage.removeItem('v18.session')}catch{}
  await device.init()
  loaded=true
  if(device.ready)cloud.start()
  refresh()
  motion.reveal(q('#main'),0,8)
  device.onchange=()=>{hasChanges=true;sync()}
  window.addEventListener('storage',e=>{
   if(device.ready&&e.key?.startsWith(pref('')))refresh()
  })
  document.addEventListener('visibilitychange',()=>{if(!document.hidden)sync()})
  document.addEventListener('close',()=>{if(rerender||hasChanges)setTimeout(sync,50)},true)
  setInterval(()=>{if(!document.hidden)sync()},1000)
 }
 return {read,write,goal,today,esc,sorted,grades,styles,val,set,refresh,photo,saved,leave,mount,offlineReady,start,
  writeDate,pad,pretty,duration,week,periods,shift,range,mondayIndex,aggregate,ready:()=>loaded,requestUpdate(){rerender=true}}
})()
