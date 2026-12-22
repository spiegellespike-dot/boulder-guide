// 本机档案按浏览器隔离。云端关联和同步基线与本地打卡一起原子提交。
const device=(()=>{
 const legacyKey='boulder-guide.sessions.v1', format='boulder-guide.sessions.v2'
 const dbName='boulder-guide.device.v1', profileLimit=10, photoLimit=9
 const fresh=()=>Array.from(crypto.getRandomValues(new Uint8Array(16)),b=>b.toString(16).padStart(2,'0')).join('')
 let db,active=null,profiles=[],opening,channel,problem='',legacyIssue='',epoch=0,saving=false
 const drafts=new Map(),linkedProfiles=new Map()
 const idOK=id=>typeof id==='string'&&/^[a-f0-9]{32}$/.test(id)
 const requireValid=(ok,message='记录格式不正确，请检查备份文件。')=>{if(!ok)throw Error(message)}
 const short=(s,n)=>typeof s==='string'&&s.length<=n
 const count=(v,n)=>Number.isInteger(v)&&v>0&&v<=n
 const ids=rows=>new Set(rows.flatMap(r=>r.photos))
 function cleanName(raw){
  const name=typeof raw==='string'?raw.trim():''
  requireValid(name&&name.length<=24&&!/[\x00-\x1f\x7f]/.test(name),'请填写 1 至 24 个字符的档案名。')
  return name
 }
 function cleanRoute(r){
  requireValid(r&&short(r.grade,4)&&/^(未定级|VB|V[0-9]|V1[0-8])$/.test(r.grade)&&
   short(r.style,24)&&r.style.trim()&&short(r.name,60)&&count(r.tries,999)&&typeof r.sent==='boolean')
  requireValid(r.note===undefined||short(r.note,300))
  return {grade:r.grade,style:r.style,name:r.name,tries:r.tries,sent:r.sent,...(r.note?{note:r.note}:{})}
 }
 function clean(rows){
  requireValid(Array.isArray(rows))
  const seen=new Set()
  return Array.from(rows,s=>{
   requireValid(s&&short(s.id,64)&&/^[a-zA-Z0-9-]+$/.test(s.id)&&!seen.has(s.id))
   seen.add(s.id)
   requireValid(short(s.date,10)&&/^\d{4}-\d\d-\d\d$/.test(s.date)&&s.date>='1900-01-01'&&
    Number.isFinite(Date.parse(s.date))&&new Date(s.date).toISOString().slice(0,10)===s.date)
   requireValid(count(s.minutes,1440)&&short(s.gym,60)&&short(s.note,1000)&&Array.isArray(s.routes))
   const photos=s.photos===undefined?[]:s.photos
   requireValid(Array.isArray(photos)&&photos.length<=photoLimit&&Array.from(photos).every(idOK)&&new Set(photos).size===photos.length,'每次打卡最多保存 9 张不同的照片。')
   requireValid(s.startTime===undefined||short(s.startTime,5)&&/^([01]\d|2[0-3]):[0-5]\d$/.test(s.startTime))
   const noteRoute=s.noteRoute??s.linked
   requireValid(noteRoute===undefined||Number.isInteger(noteRoute)&&noteRoute>=0&&noteRoute<s.routes.length)
   return {id:s.id,date:s.date,minutes:s.minutes,gym:s.gym,note:s.note,routes:Array.from(s.routes,cleanRoute),photos:photos.slice(),
    ...(s.startTime?{startTime:s.startTime}:{}),...(noteRoute!==undefined?{noteRoute}:{})}
  })
 }
 function validateCloud(rows){
  try{return clean(rows)}
  catch{throw Error('云端记录格式有误，本机记录未被覆盖。')}
 }
 function validateLink(link){
  requireValid(link&&short(link.uid,128)&&/^[a-zA-Z0-9_-]+$/.test(link.uid)&&
   short(link.name,128)&&link.name.trim()&&!/[\x00-\x1f\x7f]/.test(link.name)&&
   Number.isSafeInteger(link.version)&&link.version>=0,'云端档案信息有误，请重新登录。')
  return {uid:link.uid,name:link.name,version:link.version,base:validateCloud(link.base)}
 }
 function friendly(e){
  if(e?.name==='QuotaExceededError')return Error('浏览器空间不足。请先导出备份，再清理空间或减少照片。')
  if(e?.name==='Error')return e
  return Error('无法读写本机存储。请在常用浏览器中打开，并检查网站存储权限和可用空间。')
 }
 function openDB(){
  return new Promise((resolve,reject)=>{
   const req=indexedDB.open(dbName,1)
   req.onupgradeneeded=()=>{
    req.result.createObjectStore('profiles',{keyPath:'id'})
    req.result.createObjectStore('images')
    req.result.createObjectStore('prefs')
   }
   req.onerror=()=>reject(req.error)
   req.onblocked=()=>reject(Error('请关闭其他已打开的本网站页面，再刷新重试。'))
   req.onsuccess=()=>{
    const connection=req.result
    connection.onversionchange=()=>{connection.close();problem='本机记录已升级，请刷新页面。'}
    resolve(connection)
   }
  })
 }
 const request=req=>new Promise((resolve,reject)=>{
  req.onsuccess=()=>resolve(req.result)
  req.onerror=()=>reject(req.error)
 })
 // No network, image decoding or timers inside IndexedDB transactions.
 async function tx(stores,mode,run){
  try{
   const t=db.transaction(stores,mode)
   let result,reason
   return await new Promise((resolve,reject)=>{
    t.oncomplete=()=>reason?reject(reason):resolve(result)
    t.onabort=()=>reject(reason||t.error)
    run(store=>t.objectStore(store)).then(value=>result=value).catch(e=>{
     reason=e
     try{t.abort()}catch{reject(e)}
    })
   })
  }catch(e){throw friendly(e)}
 }
 function notify(){
  try{channel?.postMessage(active.id)}catch{}
 }
 function discardPhotos(){
  epoch++
  drafts.clear()
 }
 function update(all,next){
  profiles=all.sort((a,b)=>a.order-b.order).map(({id,name})=>({id,name}))
  linkedProfiles.clear()
  for(const {id,name,link} of all)if(link)linkedProfiles.set(link.uid,{id,name})
  if(active?.id!==next.id)discardPhotos()
  active=next
  return api.profile
 }
 function legacy(){
  try{
   const raw=localStorage.getItem(legacyKey)
   return raw?clean(JSON.parse(raw)):[]
  }catch{
   legacyIssue='旧版访客记录未能自动导入，原数据已保留。可以导入旧版 JSON 备份。'
   return []
  }
 }
 async function choose(op,arg){
  requireValid(!saving,'打卡正在保存，请稍等。')
  const owner=active?.id
  const [all,next]=await tx(['profiles','prefs'],op==='reload'?'readonly':'readwrite',async store=>{
   const users=store('profiles'),prefs=store('prefs')
   const list=await request(users.getAll())
   const selected=op==='init'?await request(prefs.get('selected')):op==='select'?arg:owner
   let next=list.find(u=>u.id===selected)
   if(op==='init'&&!next)next=list[0]
   if(op==='create'||op==='rename'||!list.length&&op==='init'){
    const name=op==='init'?'我':cleanName(arg)
    requireValid(!list.some(u=>(op!=='rename'||u.id!==owner)&&u.name.toLowerCase()===name.toLowerCase()),'此档案名已被使用。')
    if(op==='rename'){
     requireValid(next,'原档案不可用，请刷新。')
     next.name=name
    }else{
     requireValid(list.length<profileLimit,'本机最多支持 10 个档案。')
     next={name,id:fresh(),order:list.length,revision:0,records:op==='init'?legacy():[]}
     list.push(next)
    }
    users.put(next)
   }
   requireValid(next,'没有找到这个档案，请刷新重试。')
   if(op!=='reload')prefs.put(next.id,'selected')
   return [list,next]
  })
  const result=update(all,next)
  if(op==='create'||op==='rename')notify()
  return result
 }
 async function boot(){
  try{
   db=await openDB()
   await choose('init')
   try{
    channel=new BroadcastChannel(dbName)
    channel.onmessage=e=>api.onchange?.({id:e.data,active:e.data===active.id})
   }catch{} // Older browsers still have revision checks.
  }catch(e){problem=friendly(e).message}
  return api
 }
 const init=()=>opening??=boot()
 function snapshot(){
  requireValid(active&&!problem,problem||'正在打开本机档案，请稍等。')
  return active
 }
 function checkOwner(owner){
  requireValid(active?.id===owner.id&&active?.revision===owner.revision,'当前档案已经更新，请重新操作。')
 }
 async function commit(rows,files,owner,link=null){
  checkOwner(owner)
  requireValid(!saving,'上一条打卡正在保存，请稍等。')
  saving=true
  try{
   const records=clean(rows)
   const after=ids(records)
   const saved=await tx(['profiles','images'],'readwrite',async store=>{
    const users=store('profiles'),images=store('images')
    // During sync, check all profile bindings within this same write transaction.
    // A second tab may have linked a different profile since the remote request.
    const all=link?await request(users.getAll()):null
    const latest=all?all.find(p=>p.id===owner.id):await request(users.get(owner.id))
    checkOwner(owner)
    requireValid(latest?.revision===owner.revision,'其他页面已修改了打卡。请刷新后重新编辑，原记录未被覆盖。')
    if(link){
     requireValid(!latest.link||latest.link.uid===link.uid,'此档案已绑定其他账号，请切换本机档案。')
     requireValid(!all.some(p=>p.id!==owner.id&&p.link?.uid===link.uid),'该账号已绑定其他本机档案，请刷新后切换档案。')
     requireValid(!latest.link||latest.link.version<=link.version,'云端版本已更新，请重新同步。')
     if(JSON.stringify(latest.link)===JSON.stringify(link)&&JSON.stringify(latest.records)===JSON.stringify(records))return null
     latest.link=link
    }
    const before=ids(latest.records)
    for(const id of after){
     if(before.has(id))continue
     requireValid(files.has(id),'照片已失效，请重新选择。')
     images.add(files.get(id),[owner.id,id])
    }
    for(const id of before)if(!after.has(id))images.delete([owner.id,id])
    latest.records=records
    latest.revision++
    users.put(latest)
    return latest
   })
   if(saved&&active.id===saved.id){
    active=saved
    if(link)linkedProfiles.set(link.uid,{id:saved.id,name:saved.name})
    if(files===drafts)discardPhotos()
    notify()
   }
  }finally{saving=false}
 }
 function photo(id){
  const owner=snapshot()
  if(!idOK(id))return Promise.resolve(null)
  if(drafts.has(id))return Promise.resolve(drafts.get(id))
  return tx(['images'],'readonly',async store=>(await request(store('images').get([owner.id,id])))||null)
 }
 async function loadImage(blob){
  const url=URL.createObjectURL(blob)
  try{
   const img=new Image()
   await new Promise((resolve,reject)=>{
    img.onload=resolve
    img.onerror=()=>reject(Error('无法读取照片，请改用 JPG、PNG 或 WebP 格式。'))
    img.src=url
   })
   requireValid(img.naturalWidth>0&&img.naturalHeight>0,'无法读取这张照片。')
   return img
  }finally{URL.revokeObjectURL(url)}
 }
 async function compressPhoto(file){
  requireValid(file instanceof Blob&&file.size>0&&file.size<=40*1024*1024,'请选择小于 40 MB 的照片。')
  requireValid(!file.type||/^image\/(jpeg|pjpeg|png|heif|heic|avif|webp|gif)$/i.test(file.type),'请选用 JPG、PNG 或 WebP 等照片格式。')
  const img=await loadImage(file)
  // Re-render to remove EXIF, GPS and unsupported formats before saving.
  const canvas=document.createElement('canvas')
  try{
   const w=img.naturalWidth,h=img.naturalHeight
   for(const [limit,quality] of [[1600,.8],[1360,.73],[1100,.67],[800,.62]]){
    const scale=Math.min(1,limit/Math.max(w,h))
    canvas.width=Math.max(1,Math.round(w*scale))
    canvas.height=Math.max(1,Math.round(h*scale))
    const ctx=canvas.getContext('2d')
    requireValid(ctx,'浏览器暂时无法处理照片。')
    ctx.fillStyle='#fff'
    ctx.fillRect(0,0,canvas.width,canvas.height)
    ctx.drawImage(img,0,0,canvas.width,canvas.height)
    const jpeg=await new Promise(resolve=>canvas.toBlob(resolve,'image/jpeg',quality))
    if(jpeg?.type==='image/jpeg'&&jpeg.size>0&&jpeg.size<=1000000)return jpeg
   }
   throw Error('照片压缩失败，请换一张较小的照片。')
  }finally{canvas.width=canvas.height=1}
 }
 // A collapsed timer can reattach a draft from this tab without re-encoding.
 // Only trust JPEG objects produced by our own compression path.
 const prepared=new WeakSet()
 async function addPhoto(file){
  const session=epoch
  snapshot()
  const jpeg=prepared.has(file)?file:await compressPhoto(file)
  requireValid(session===epoch,'档案或编辑状态已变化，请重新选择照片。')
  prepared.add(jpeg)
  const id=fresh()
  drafts.set(id,jpeg)
  return id
 }
 const prefix='data:image/jpeg;base64,'
 const encode=file=>new Promise((resolve,reject)=>{
  const reader=new FileReader()
  reader.onload=()=>resolve(reader.result)
  reader.onerror=()=>reject(Error('照片读取失败，备份没有生成。'))
  reader.readAsDataURL(file)
 })
 async function backup(){
  const owner=snapshot()
  const records=clean(owner.records)
  // One photo per JSON line lets a phone process a large backup progressively.
  const meta=JSON.stringify({format,name:owner.name,records})
  const parts=[meta.slice(0,-1)+',"photos":[\n']
  for(const id of ids(records)){
   checkOwner(owner)
   const file=await photo(id)
   requireValid(file,'档案中的照片缺失，请检查记录后再备份。')
   const pair=JSON.stringify([id,await encode(file)])
   parts.push(new Blob([parts.length===1?'':',',pair,'\n']))
  }
  checkOwner(owner)
  return new Blob([...parts,']}'],{type:'application/json'})
 }
 // Locate newlines before decoding UTF-8 so chunk boundaries are safe for Chinese.
 async function* lines(file){
  let begin=0
  for(let pos=0;pos<file.size;pos+=1024*1024){
   const bytes=new Uint8Array(await file.slice(pos,pos+1024*1024).arrayBuffer())
   for(let at=bytes.indexOf(10);at!==-1;at=bytes.indexOf(10,at+1)){
    yield await file.slice(begin,pos+at).text()
    begin=pos+at+1
   }
  }
  if(begin<file.size)yield await file.slice(begin).text()
 }
 async function decode(encoded){
  const err='备份中含有无效的照片，请重新导出备份。'
  requireValid(short(encoded,1400000)&&encoded.startsWith(prefix),err)
  let data
  try{data=atob(encoded.slice(prefix.length))}catch{throw Error(err)}
  const bytes=new Uint8Array(data.length)
  for(let i=0;i<data.length;i++)bytes[i]=data.charCodeAt(i)
  return checkedJPEG(bytes,err)
 }
 async function checkedJPEG(bytes,err){
  const size=bytes.length
  requireValid(size<=1024*1024&&bytes[0]===255&&bytes[1]===216&&bytes[2]===255&&bytes[size-2]===255&&bytes[size-1]===217,err)
  // Read the JPEG SOF before handing the file to the image decoder.
  let validSize=false
  for(let p=2;bytes[p]===255&&p+9<bytes.length;){
   const marker=bytes[p+1],size=bytes[p+2]*256+bytes[p+3]
   if(size<2||marker===218||p+2+size>bytes.length)break
   if([192,193,194].includes(marker)){
    validSize=count(bytes[p+5]*256+bytes[p+6],1600)&&count(bytes[p+7]*256+bytes[p+8],1600)
    break
   }
   p+=2+size
  }
  requireValid(validSize,err)
  const blob=new Blob([bytes],{type:'image/jpeg'})
  const image=await loadImage(blob)
  requireValid(Math.max(image.naturalHeight,image.naturalWidth)<=1600,err)
  return blob
 }
 async function syncCommit({id,revision,link,records,files=new Map()}){
  const owner={id,revision}
  checkOwner(owner)
  const next=validateLink(link),rows=validateCloud(records)
  const current=ids(snapshot().records),incoming=new Map()
  const err='云端照片缺失或损坏，本机记录未被覆盖。'
  // Decode downloaded images outside IndexedDB. Never consume unsaved editor drafts.
  for(const key of ids(rows)){
   if(current.has(key))continue
   const file=files.get(key)
   requireValid(file instanceof Blob&&file.size>0&&file.size<=1024*1024,err)
   incoming.set(key,await checkedJPEG(new Uint8Array(await file.arrayBuffer()),err))
  }
  await commit(rows,incoming,owner,next)
 }
 const previews=new WeakMap()
 async function preview(file){
  const owner=snapshot()
  requireValid(file instanceof Blob&&file.size,'请选择本站导出的备份文件。')
  try{
   const stream=lines(file)
   const first=(await stream.next()).value
   const packed=first.endsWith(',"photos":[')
   const meta=JSON.parse(packed?first+']}':await file.text())
   requireValid([format,legacyKey].includes(meta.format))
   const name=meta.format===format?cleanName(meta.name):'旧版打卡'
   const records=clean(meta.records)
   const expected=ids(records)
   if(meta.format===legacyKey)requireValid(expected.size===0)
   const existing=new Set(owner.records.map(s=>s.id))
   const additions=records.filter(s=>!existing.has(s.id))
   const needed=ids(additions),files=new Map(),remap=new Map()
   async function accept(pair){
    requireValid(Array.isArray(pair)&&pair.length===2&&expected.delete(pair[0]))
    const photo=await decode(pair[1])
    if(needed.has(pair[0])){
     const id=fresh()
     files.set(id,photo)
     remap.set(pair[0],id)
    }
   }
   if(packed){
    const length=expected.size
    for(let i=0;i<length;i++){
     const row=(await stream.next()).value
     requireValid(typeof row==='string'&&(!i||row.startsWith(',')))
     await accept(JSON.parse(i?row.slice(1):row))
    }
    requireValid((await stream.next()).value?.trim()===']}'&&(await stream.next()).done)
   }else if(meta.format===format){
    requireValid(Array.isArray(meta.photos)&&meta.photos.length===expected.size)
    for(const pair of meta.photos)await accept(pair)
   }
   requireValid(expected.size===0,'备份文件缺少照片，未导入。')
   for(const item of additions)item.photos=item.photos.map(id=>remap.get(id))
   checkOwner(owner)
   const info={name,count:records.length,added:additions.length,photoCount:ids(records).size}
   previews.set(info,{owner,files,additions})
   return info
  }catch(e){
   if(e?.name==='Error')throw e
   throw Error('无法读取备份，请选择本站导出的完整 JSON 文件。')
  }
 }
 async function restore(info){
  requireValid(previews.has(info),'请重新选择备份文件。')
  const {owner,files,additions}=previews.get(info)
  checkOwner(owner)
  if(additions.length)await commit([...additions,...owner.records],files,owner)
  previews.delete(info)
  return additions.length
 }
 const api={
  init,create:name=>choose('create',name),select:id=>choose('select',id),
  rename:name=>choose('rename',name),reload:()=>choose('reload'),
  save:rows=>commit(rows,drafts,snapshot()),compressPhoto,addPhoto,photo,discardPhotos,backup,preview,restore,
  validateCloud,syncCommit,
  linkedProfile(uid){const p=linkedProfiles.get(uid);return p?{...p}:null},
  get revision(){return active?.revision??0},
  get link(){return active?.link??null},
  onchange:null,
  get ready(){return !!active&&!problem},
  get problem(){return problem},
  get legacyIssue(){return legacyIssue},
  get profile(){return active?{id:active.id,name:active.name}:null},
  get profiles(){return profiles.slice()},
  get records(){return active?.records??[]}
 }
 return api
})()
