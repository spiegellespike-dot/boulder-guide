// Supabase browser client. The only static key allowed here is a publishable key.
// Sessions are per browser profile and origin. No passwords or invite codes are stored.
const cloud=(()=>{
 const {url,key}=v18Project
 const enabled=/^https:\/\/[a-z0-9-]+\.supabase\.co$/.test(url)&&/^sb_publishable_[\w-]+$/.test(key)
 const $=s=>document.querySelector(s)
 const dialog=$('#cloudPanel')
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('"','&quot;').replaceAll('<','&lt;').replaceAll('>','&gt;')
 const eq=(a,b)=>JSON.stringify(a)===JSON.stringify(b)
 const pics=rows=>new Set(rows.flatMap(r=>r.photos))
 const prefix='v18-sync:'+url+':'
 const storageKey=id=>prefix+id
 const userOf=s=>s?.user?.app_metadata?.v18_name
 const accountOk=s=>s?.user?.app_metadata?.v18===true&&/^[a-z0-9_]{3,24}$/.test(userOf(s))&&/^[a-z0-9-]{1,128}$/i.test(s.user.id)
 const activeId=()=>device.profile?.id
 function session(id=activeId()){
  try{
   const k=storageKey(id)
   const s=JSON.parse(sessionStorage.getItem(k)||localStorage.getItem(k)||'null')
   return accountOk(s)&&s.access_token&&s.refresh_token?s:null
  }catch{return null}
 }
 function forget(id){
  sessionStorage.removeItem(storageKey(id))
  localStorage.removeItem(storageKey(id))
  if(id===activeId())window.dispatchEvent(new Event('v18-session'))
 }
 function remember(id,s,persist){
  if(!accountOk(s)||!s.access_token||!s.refresh_token)throw Error('这个账号未获得小队邀请。')
  const k=storageKey(id)
  const data=JSON.stringify({user:{id:s.user.id,app_metadata:s.user.app_metadata},access_token:s.access_token,refresh_token:s.refresh_token,
   expires_at:s.expires_at||Math.floor(Date.now()/1000)+(s.expires_in||3600),persist})
  const target=persist?localStorage:sessionStorage
  try{
   target.setItem(k,data)
   ;(persist?sessionStorage:localStorage).removeItem(k)
  }catch{throw Error('无法保存登录状态，请检查浏览器存储权限。')}
 }
 async function request(path,{method='POST',body,token,blob=false,upload=false}={}){
  if(!enabled)throw Error('云端服务还没有配置。')
  const headers={apikey:key}
  if(token)headers.Authorization='Bearer '+token
  if(upload&&(!(body instanceof Blob)||body.type!=='image/jpeg'||body.size>1000000))throw Error('照片必须压缩到 1 MB 以内。')
  if(upload){headers['Content-Type']='image/jpeg';headers['x-upsert']='false'}
  else if(body!==undefined){headers['Content-Type']='application/json';body=JSON.stringify(body)}
  const ctrl=new AbortController()
  const timeout=setTimeout(()=>ctrl.abort(),upload||blob?35000:15000)
  try{
   const res=await fetch(url+path,{method,headers,body,signal:ctrl.signal,redirect:'error',cache:'no-store',credentials:'omit',referrerPolicy:'no-referrer'})
   if(res.ok&&blob){
    const pic=await res.blob()
    if(pic.size>1048576||pic.size<4||pic.type!=='image/jpeg')throw Error('云端照片格式不正确，请检查备份。')
    return pic
   }
   const data=await res.json().catch(()=>null)
   if(res.ok)return data
   const code=data?.code||data?.error_code||data?.error
   const auth=path.startsWith('/auth/')
   let message='连接失败（'+res.status+'），请稍后重试。'
   if(res.status===429)message='请求过于频繁，请稍后再试。'
   else if(path.includes('v18-join'))message=({403:'邀请码无效、已用过或与用户名不符。',409:'账号已存在，请直接登录。',400:'请检查用户名、邀请码和密码格式。'})[res.status]||'暂时无法完成注册，请稍后再试。'
   else if(auth&&path.includes('password')&&[400,401].includes(res.status))message='用户名或密码有误，请重新输入。'
   else if(res.status===401||res.status===403)message='登录已过期或无权访问，请重新登录。'
   else if(path.startsWith('/storage/'))message='照片同步失败。请检查网络及云端可用空间。'
   else if(res.status===409)message='另一台设备刚刚更新了记录，正在重新合并。'
   throw Object.assign(Error(message),{status:res.status,code})
  }catch(e){
   if(e.name==='AbortError'||e instanceof TypeError)throw Error('无法连接云端。可继续在本机打卡，联网后重试。')
   throw e
  }finally{clearTimeout(timeout)}
 }
 const withLock=(name,task)=>navigator.locks?navigator.locks.request(prefix+name,task):task()
 const validFor=(id,s)=>s&&id===activeId()&&s.user.id===device.link?.uid&&userOf(s)===device.link?.name
 function verify(id,s){
  if(!validFor(id,s)||session(id)?.user.id!==s.user.id)throw Error('档案已切换或登录已失效。')
 }
 async function fresh(id,invalid){
  return withLock('refresh:'+id,async()=>{
   const s=session(id)
   verify(id,s)
   if(s.expires_at>Date.now()/1000+60&&s.access_token!==invalid)return s
   try{
    const next=await request('/auth/v1/token?grant_type=refresh_token',{body:{refresh_token:s.refresh_token}})
    verify(id,s)
    if(next.user?.id!==s.user.id)throw Error('请重新登录原账号。')
    remember(id,next,s.persist)
    return next
   }catch(e){
    if([400,401,403].includes(e.status)&&session(id)?.refresh_token===s.refresh_token){
     forget(id)
     throw Error('登录过期，请重新登录后同步。')
    }
    throw e
   }
  })
 }
 function client(id){
  return async(path,options={})=>{
   const s=await fresh(id)
   try{return await request(path,{...options,token:s.access_token})}
   catch(e){
    if(e.status!==401)throw e
    const retry=await fresh(id,s.access_token)
    return request(path,{...options,token:retry.access_token})
   }
  }
 }
 let running=false,loginBusy=false,armed=false,timer,backoff=0,state='',notice='',dirty=false
 function brief(){
  if(!enabled)return '仅存本机，记得导出备份'
  const id=activeId()
  if(!device.link)return '当前仅存本机'
  if(!validFor(id,session(id)))return '已退出 · 登录后继续同步'
  if(!navigator.onLine)return '离线记录中 · 联网后同步'
  if(state)return state
  if(!eq(device.link.base,device.records))return '已存本机 · 等待同步'
  return '云端同步已开启'
 }
 function update(){
  if(!device.ready)return
  const count=$('#cloudCount')
  if(count)count.textContent=device.records.length+' 次打卡 · '+pics(device.records).size+' 张照片'
  document.querySelectorAll('[data-sync-status]').forEach(el=>{
   const status=brief()
   if(status.startsWith('正在'))el.innerHTML=holds.html(status,true)
   else el.textContent=status
  })
  const note=$('#cloudNote')
  if(note){
   if(loginBusy&&notice.startsWith('正在'))note.innerHTML=holds.html(notice,true)
   else note.textContent=notice
  }
  if(dialog.open){
   dialog.querySelectorAll('button:not([data-cloud=close])').forEach(el=>el.disabled=loginBusy||running)
   const el=$('#cloudStamp')
   if(el)el.textContent=lastTime()
  }
 }
 function say(message,details=''){
  state=message
  notice=details
  update()
 }
 function lastTime(){
  let stamp
  try{stamp=+localStorage.getItem(prefix+'stamp:'+activeId())}catch{}
  return stamp?'上次同步 '+new Date(stamp).toLocaleString('zh-CN',{month:'numeric',day:'numeric',hour:'2-digit',minute:'2-digit'}):'尚未完成首次同步'
 }
 function plan(ms=600){
  clearTimeout(timer)
  if(!armed||!enabled||!device.ready||!validFor(activeId(),session())||!navigator.onLine)return
  timer=setTimeout(()=>run(),ms)
 }
 function changed(){
  if(!enabled)return
  state='';notice='';backoff=0
  update()
  plan()
 }
 function editable(){return !document.querySelector('dialog[open]:not(#cloudPanel)')&&!document.hidden}
 async function exchange(id){
  const link=device.link,revision=device.revision,local=device.records,s=session(id)
  verify(id,s)
  const call=client(id)
  const check=()=>{
   verify(id,s)
   if(device.revision!==revision||!editable())throw Object.assign(Error('待本机操作完成后继续'),{defer:true})
  }
  check()
  const snap=await call('/rest/v1/rpc/v18_read',{body:{}})
  check()
  if(!Number.isSafeInteger(snap?.version)||snap.version<link.version)throw Error('云端版本异常，已停止合并。请先导出本机备份。')
  const remote=device.validateCloud(snap.records)
  const {records,conflicts}=reconcile(link.base,local,remote)
  const wanted=pics(records),there=pics(remote),here=pics(local),files=new Map()
  const bucket='v18-photos',path='/storage/v1/object/',dir=link.uid+'/'
  const need=[...wanted].filter(key=>!here.has(key)||!there.has(key))
  // Track pending objects before network writes. If the page closes after an
  // upload or an acknowledged delete, the next successful merge can clean up.
  const cleanup=prefix+'cleanup:'+id
  let pending=[]
  try{
   const saved=JSON.parse(localStorage.getItem(cleanup)||'[]')
   pending=[...new Set([...saved,...pics(link.base),...there,...need])].filter(k=>/^[a-f0-9]{32}$/.test(k)&&(!wanted.has(k)||!there.has(k)))
   if(pending.length)localStorage.setItem(cleanup,JSON.stringify(pending))
   else localStorage.removeItem(cleanup)
  }catch{throw Error('无法保存照片同步状态，请先检查浏览器存储空间。')}
  let done=0
  for(const key of need){
   check()
   say('正在同步照片 '+(++done)+' / '+need.length)
   const name=bucket+'/'+dir+key+'.jpg'
   if(!here.has(key)){
    files.set(key,await call(path+'authenticated/'+name,{method:'GET',blob:true}))
   }else{
    let body=await device.photo(key)
    if(!body)throw Error('本机照片缺失，请检查原有备份。')
    // Older backups can contain JPEGs up to 1 MiB.
    if(body.size>1000000)body=await device.compressPhoto(body)
    check()
    try{await call(path+name,{body,upload:true})}
    catch(e){
     if(!['Duplicate','ResourceAlreadyExists','KeyAlreadyExists'].includes(e.code)&&e.status!==409)throw e
     const other=await call(path+'authenticated/'+name,{method:'GET',blob:true})
     const a=new Uint8Array(await body.arrayBuffer()),b=new Uint8Array(await other.arrayBuffer())
     if(a.length!==b.length||a.some((v,i)=>v!==b[i]))throw Error('发现同名照片，已停止同步。请导出备份。')
    }
   }
  }
  check()
  let version=snap.version
  if(!eq(records,remote)){
   const response=await call('/rest/v1/rpc/v18_write',{body:{expected:version,items:records}})
   if(response?.version!==version+1)throw Error('云端没有确认写入，稍后会重新核对。')
   version=response.version
  }
  check()
  const updated=!eq(local,records)
  if(updated||link.version!==version||!eq(link.base,records)){
   await device.syncCommit({id,revision,records,files,link:{...link,version,base:records}})
   if(updated)dirty=true
  }
  verify(id,s)
  try{localStorage.setItem(prefix+'stamp:'+id,String(Date.now()))}catch{}
  try{
   pending=pending.filter(k=>!wanted.has(k))
   while(pending.length){
    localStorage.setItem(cleanup,JSON.stringify(pending))
    await call(path+bucket,{method:'DELETE',body:{prefixes:pending.splice(0,100).map(key=>dir+key+'.jpg')}})
   }
   localStorage.removeItem(cleanup)
  }catch{return '记录已同步，旧照片将在下次同步时重试清理。'}
  return conflicts?'有 '+conflicts+' 条记录在两台设备上同时修改，已保留改动，请核对。':''
 }

 function flush(){
  if(!dirty||document.querySelector('dialog[open]'))return
  dirty=false
  journal.refresh()
 }
 async function run(manual=false){
  clearTimeout(timer)
  if(!enabled||!armed||!validFor(activeId(),session()))return
  if(!navigator.onLine)return say('离线记录中','联网后将自动继续。')
  if(running||loginBusy||!editable())return plan(2500)
  running=true
  const id=activeId()
  say('正在同步…')
  try{
   const info=await withLock('sync:'+id,async()=>{
    for(let i=0;i<3;i++){
     try{return await exchange(id)}
     catch(e){if(e.status!==409||i===2)throw e}
    }
   })
   if(id!==activeId())return
   backoff=0
   say('已同步',info)
   if(info&&!dialog.open)toast(info)
  }catch(e){
   if(id!==activeId())return
   if(e.defer){say('等待同步');plan(2500)}
   else{
    say('同步未完成',e.message)
    if(!manual||validFor(id,session()))plan(Math.min(300000,10000*2**Math.min(backoff++,5)))
   }
  }finally{
   running=false
   if(dialog.open&&!validFor(activeId(),session()))draw()
   update()
   flush()
  }
 }
 const action=(name,title,cls='')=>`<button type="button" data-cloud="${name}" class="${cls}">${title}</button>`
 function section(){
  if(!enabled)return ''
  return `<button type="button" class="cloudCard" data-cloud="open"><div><b>${device.link?'我的云端账号':'登录与云同步'}</b><small data-sync-status>${esc(brief())}</small></div>${icon('next')}</button>`
 }
 function draw(join=false){
  const linked=device.link,signed=validFor(activeId(),session()),me=device.profile
  dialog.innerHTML=`<div class="editBar jflex"><h2 id="cloudTitle">${signed?'我的云同步':'账号与同步'}</h2><button type="button" data-cloud="close" aria-label="关闭">${icon('close')}</button></div>
   <div class="editBody">
   <div class="cloudLead"><div><b>${esc(me.name)}</b><small>本机档案 · <span id="cloudCount">${device.records.length} 次打卡 · ${pics(device.records).size} 张照片</span></small></div>${icon('journal')}</div>
   ${signed?`<div class="cloudUser"><b>@${esc(linked.name)}</b><strong data-sync-status>${esc(brief())}</strong></div>
    <small id="cloudStamp">${lastTime()}</small>
    <p>私密打卡、线路、笔记和照片会随账号同步。主动发布到朋友圈的内容会单独保存。离线时先保存在本机，下次联网打开时继续同步。删除也会同步。</p>
    ${action('sync','立即同步','btn dark')}
    ${session()?.user.app_metadata.v18_role==='admin'?`<details class="inviteTools"><summary>管理员 · 邀请岩友</summary>
     <form id="newInvite"><label>为岩友预留用户名<input name="handle" required autocomplete="off" autocapitalize="none" pattern="[a-z0-9_]{3,24}" placeholder="3–24 位小写字母、数字或下划线"></label>
     <small>最多 10 人。邀请码 7 天内有效，仅用一次。重新生成后原邀请码失效。</small>
     <button class="btn dark">生成个人邀请码</button></form>
     <div id="inviteInfo" role="status"></div></details>`:''}
    ${action('logout','退出此账号','btn')}
    <small>退出会停止本机同步，保留本机记录。共用此设备的人仍能查看。</small>`:
    `${linked?`<p>请登录 <b>@${esc(linked.name)}</b> 继续同步。要使用其他账号，请先切换或新建本机档案。</p>`:
    `<div class="cloudTabs">${action('login','登录',join?'':'on')}${action('join','凭邀请注册',join?'on':'')}</div>`}
    <form id="cloudAuth" data-mode="${join?'join':'login'}" method="post">
     <label>用户名<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" maxlength="24" minlength="3" required placeholder="3–24 位字母、数字或下划线" ${linked?'readonly value="'+esc(linked.name)+'"':''}></label>
     ${join?'<label>个人邀请码<input name="invite" required maxlength="72" autocomplete="off" spellcheck="false" placeholder="由小队管理员提供"></label>':''}
     <label>${join?'设置密码':'密码'}<input type="password" name="password" required autocomplete="${join?'new-password':'current-password'}" minlength="8" placeholder="至少 8 个字符"></label>
     <label class="ack"><input type="checkbox" name="remember"><span>这是我的私人设备，保持登录</span></label>
     <label class="ack"><input type="checkbox" name="accept" required><span>我确认这个档案属于我，同意将其中的打卡、笔记和照片同步至 Supabase 新加坡项目。修改和删除也会同步，共用设备的人能查看本机记录。</span></label>
     <button class="btn hot" type="submit">${join?'注册并同步':'登录并同步'}</button>
    </form>`}
    <div id="cloudNote" role="status"></div>
    <div class="checkCloud">${action('check','检测云端连接')}<span id="checkResult" role="status"></span></div>
   </div>`
  update()
  dialog.scrollTop=0
 }
 async function login(form){
  if(loginBusy||running)return
  const fields=form.elements
  const join=form.dataset.mode==='join',name=fields.username.value.trim().toLowerCase()
  const password=fields.password.value,invite=fields.invite?.value.trim()
  const persist=fields.remember.checked,id=activeId(),revision=device.revision
  if(!fields.accept.checked)return
  if(!/^[a-z0-9_]{3,24}$/.test(name))return say('','用户名只支持 3–24 位英文字母、数字或下划线。')
  if(new TextEncoder().encode(password).length>72)return say('','密码不能超过 72 字节。')
  if(join&&!/^[a-f0-9]{32}$/i.test(invite.replace(/[\s-]/g,'')))return say('','请填写完整的 32 位个人邀请码。')
  loginBusy=true
  say('',join?'正在注册…':'正在登录…')
  let registered=false
  try{
   if(join){
    await request('/functions/v1/v18-join',{body:{name,password,invite}})
    registered=true
   }
   const s=await request('/auth/v1/token?grant_type=password',{body:{email:name+'@members.v18.example.com',password}})
   if(!form.isConnected||!dialog.open||activeId()!==id||device.revision!==revision)return
   if(!accountOk(s)||userOf(s)!==name)throw Error('这个账号未获得小队邀请。')
   const uid=s.user.id
   const other=device.linkedProfile(uid)
   if(other&&other.id!==id)throw Error('请先切换到本机档案「'+other.name+'」再登录。')
   if(device.link&&device.link.uid!==uid)throw Error('该档案已绑定其他账号，请切换本机档案。')
   if(!device.link){
    if(device.records.length&&!confirm('确认将「'+device.profile.name+'」中的 '+device.records.length+' 次打卡和 '+pics(device.records).size+' 张照片与 @'+name+' 合并？该档案以后只能同步到这个账号。')){
     if(registered)draw()
     return say('',registered?'注册已完成。暂未同步，可稍后登录。':'已取消，记录未上传。')
    }
    await device.syncCommit({id,revision,link:{uid,name,version:0,base:[]},records:device.records})
   }
   if(id!==activeId())return
   remember(id,s,persist)
   changed()
   dirty=true
   draw()
  }catch(e){
   if(registered)draw()
   say('',(registered?'注册成功，请直接登录。':'')+e.message)
  }finally{
   loginBusy=false
   update()
  }
  if(validFor(id,session(id)))await run(true)
 }
 async function logout(){
  const id=activeId(),s=session()
  if(!s||!confirm('退出当前账号？将停止同步，打卡和照片仍保留在这个浏览器。'))return
  loginBusy=true
  clearTimeout(timer)
  forget(id)
  dirty=true
  say('','正在退出…')
  try{await request('/auth/v1/logout?scope=local',{token:s.access_token});say('','已退出账号。')}
  catch{say('','已退出本机。未能通知云端注销这次登录。')}
  finally{loginBusy=false;draw()}
 }
 async function probe(el){
  const start=performance.now()
  el.innerHTML=holds.html('检测中…',true)
  try{
   const settings=await request('/auth/v1/settings',{method:'GET'})
   if(!settings?.external)throw Error()
   el.textContent='认证服务可达 · '+Math.round(performance.now()-start)+' ms'
  }catch{el.textContent='暂时连不上认证服务，请切换网络再试。'}
 }
 async function inviteUser(form){
  if(loginBusy||running)return
  const handle=form.elements.handle.value.trim()
  const out=$('#inviteInfo')
  if(!/^[a-z0-9_]{3,24}$/.test(handle)||!confirm('为 @'+handle+' 生成邀请码？如已邀请过该用户名，原邀请码将失效。'))return
  loginBusy=true
  update()
  out.innerHTML=holds.html('正在生成…',true)
  try{
   const result=await client(activeId())('/rest/v1/rpc/v18_new_invite',{body:{handle}})
   if(!/^[a-f0-9]{32}$/.test(result?.invite))throw Error('生成失败，请重试。')
   out.innerHTML=`<label>@${esc(handle)} 的邀请码<input readonly aria-label="岩友邀请码" value="${result.invite}"></label><small>只发给本人。关闭后无法再次查看。</small>`
   out.querySelector('input').select()
  }catch(e){out.textContent=({409:'该用户名已完成注册。',422:'小队名额已满。',403:'需要管理员权限。'})[e.status]||e.message}
  finally{loginBusy=false;update()}
 }
 dialog.addEventListener('close',()=>{dialog.replaceChildren();flush()})
 motion.cancelOnBack(dialog,()=>{if(!loginBusy)motion.dismiss(dialog)})
 dialog.addEventListener('submit',e=>{e.preventDefault();if(dialog.hasAttribute('data-leaving'))return;if(e.target.id==='newInvite')inviteUser(e.target);else login(e.target)})
 document.addEventListener('click',async e=>{
  const b=e.target.closest('[data-cloud]')
  if(!enabled||!b||loginBusy||!device.ready||b.closest('[data-leaving]'))return
  switch(b.dataset.cloud){
   case 'open':
    $('#identity').close()
    draw()
    dialog.showModal()
    update()
    break
   case 'close':motion.dismiss(dialog);break
   case 'join':case 'login':notice='';draw(b.dataset.cloud==='join');motion.reveal($('#cloudAuth'));break
   case 'sync':await run(true);break
   case 'logout':await logout();break
   case 'check':await probe($('#checkResult'));break
  }
 })
 function start(){
  if(!enabled)return
  armed=true
  changed()
  window.addEventListener('online',changed)
  window.addEventListener('offline',update)
  window.addEventListener('storage',e=>{
   if(e.key===null||e.key===storageKey(activeId())){
    window.dispatchEvent(new Event('v18-session'))
    changed()
    if(dialog.open&&!loginBusy&&!running)draw()
   }
  })
  document.addEventListener('visibilitychange',()=>{if(!document.hidden){flush();plan(800)}})
  document.addEventListener('close',()=>{if(dirty)setTimeout(flush,50)},true)
 }
 function member(){
  const id=activeId(),s=session(id)
  return validFor(id,s)?{uid:s.user.id,name:userOf(s),role:s.user.app_metadata.v18_role}:null
 }
 async function call(path,options){
  const id=activeId(),s=session(id)
  verify(id,s)
  const result=await client(id)(path,options)
  verify(id,s)
  return result
 }
 return {enabled,section,brief,start,changed,member,call}
})()
