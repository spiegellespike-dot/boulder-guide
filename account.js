const accounts=(()=>{
 const endpoint='https://v18-sync-341226.axialbrush32.chatgpt.site/api/v1'
 const sessionKey='v18.session'
 const dialog=document.querySelector('#identity'),profile=document.querySelector('#profile')
 let token='',current=null,busy=false,loading=false,failure='',handle=0
 try{token=sessionStorage.getItem(sessionKey)||''}catch{}
 function remember(v){
  token=v
  try{if(v)sessionStorage.setItem(sessionKey,v);else sessionStorage.removeItem(sessionKey)}catch{}
 }
 function repaint(){
  profile.textContent=current?current.name[0].toUpperCase():token?'账号':'登录'
  profile.title=current?current.name+' · 账号设置':'登录或注册'
  profile.setAttribute('aria-label',profile.title)
  profile.classList.toggle('avatar',!!current)
  journal.refresh()
 }
 async function request(action,fields={},ticket=token){
  const controller=new AbortController()
  const timer=setTimeout(()=>controller.abort(),20000)
  let res,body
  try{
   res=await fetch(endpoint,{method:'POST',body:JSON.stringify({action,token:ticket,...fields}),credentials:'omit',redirect:'error',cache:'no-store',signal:controller.signal})
   body=await res.json()
  }catch{throw Error('无法连接账号服务，请检查网络后重试。')}
  finally{clearTimeout(timer)}
  if(res.status===401&&ticket&&ticket===token){
   remember('')
   current=null;failure='';handle++
   journal.leave()
   dialog.close()
   repaint()
   toast('登录已失效，请重新登录')
  }
  if(!res.ok)throw Error(body.error||'请求失败，请稍后重试。')
  return body
 }
 async function proof(name,password){
  const enc=new TextEncoder()
  const key=await crypto.subtle.importKey('raw',enc.encode(password),'PBKDF2',false,['deriveBits'])
  const raw=await crypto.subtle.deriveBits({name:'PBKDF2',hash:'SHA-256',salt:enc.encode('v18-login-v1:'+name),iterations:600000},key,256)
  return [...new Uint8Array(raw)].map(b=>b.toString(16).padStart(2,'0')).join('')
 }
 function signOut(){
  const old=token
  remember('')
  handle++;current=null;failure='';loading=false
  dialog.close()
  journal.leave()
  repaint()
  if(old)request('logout',{},old).catch(()=>toast('已在本机退出，未能连接服务器。'))
 }
 async function sync(manual=false){
  if(!token||busy||loading)return
  const n=++handle
  loading=true
  if(manual){failure='';repaint()}
  try{
   const data=await request('load')
   if(n!==handle)return
   const changed=!current||current.revision!==data.revision||!!failure
   current=data
   failure=''
   if(manual)toast('已同步最新打卡')
   if(changed||manual)repaint()
  }catch(e){
   if(n===handle){failure=e.message;repaint()}
  }finally{if(handle===n)loading=false}
 }
 async function save(records){
  if(!current||!token)throw Error('请先登录。')
  if(busy)throw Error('正在保存上一条记录，请稍等。')
  busy=true
  const n=++handle
  loading=false
  try{
   const {revision}=await request('save',{records,revision:current.revision})
   if(n!==handle)throw Error('账号已切换，请重新确认记录。')
   current={...current,records,revision}
   failure=''
  }catch(e){
   if(n===handle)failure=e.message
   throw e
  }finally{busy=false}
 }
 const link=(action,text)=>`<button type="button" data-auth="${action}">${text}</button>`
 function status(localCount){
  if(!token)return `<div class="authStatus"><span>访客模式 · 打卡仅保存在此浏览器</span>${link('login','登录 / 注册')}</div>`
  if(!current)return `<div class="authStatus"><span>${failure?'同步失败，请检查网络。':'正在读取账号记录…'}</span>${failure?link('sync','重试')+link('logout','退出'):''}</div>`
  return `<div class="authStatus"><span><b>${current.name}</b> · ${failure?'同步未完成':'账号已同步'}</span>${link('sync','刷新记录')}</div>
   ${failure?'<p class="syncWarning">上次同步未完成。请检查网络并刷新记录，核对后再继续编辑。</p>':''}
   ${current.initial?`<div class="authStatus warning"><span>当前仍在使用初始密码</span>${link('password','修改密码')}</div>`:''}
   ${localCount?`<div class="authStatus"><span>此浏览器有 ${localCount} 条访客打卡</span>${link('migrate','移入此账号')}</div>`:''}`
 }
 const msg=m=>{const alert=dialog.querySelector('[role=alert]');if(alert)alert.textContent=m}
 const pass=(label,field,auto='new-password')=>`<label>${label}<input name="${field}" type="password" autocomplete="${auto}" required minlength="8" maxlength="128" placeholder="至少 8 位"></label>`
 function panel(mode){
  const title={login:'登录',register:'注册',password:'修改密码',account:'我的账号',admin:'账号管理'}[mode]
  let content=''
  if(mode==='login'||mode==='register'||mode==='password'){
   const change=mode==='password',login=mode==='login'
   content=`<form id="authForm" data-mode="${mode}">
   ${change?`<input name="username" autocomplete="username" value="${current.name}" readonly hidden>${pass('原密码','old','current-password')}`:
    '<label>用户名<input name="username" autocomplete="username" autocapitalize="none" spellcheck="false" pattern="[a-zA-Z0-9_]{3,32}" required maxlength="32" placeholder="3–32 位字母、数字或下划线"></label>'}
   ${pass(change?'新密码':'密码','password',login?'current-password':'new-password')}
   ${login?'':pass('确认密码','again')}
   <p role="alert"></p><button class="btn dark" type="submit">${change?'保存新密码':login?'登录':'注册并登录'}</button>
   </form>
   <div class="authSwitch">${change?link('account','返回我的账号'):login?link('register','没有账号？立即注册'):link('login','已有账号？去登录')}</div>
   <small>${change?'修改成功后，所有设备都需要重新登录。':'登录后打卡记录跟随账号同步。请使用独立密码，访客记录需要手动移入。'}</small>`
  }else if(mode==='account'){
   content=`<div class="userBadge"><b>${current.name}</b><small>${current.role==='admin'?'系统管理员':'普通用户'} · ${current.records.length} 次打卡</small></div>
   ${current.initial?'<p class="syncWarning">建议尽快修改初始密码。</p>':''}
   <div class="accountList">${link('journal','我的打卡和报告')}${link('password','修改密码')}${current.role==='admin'?link('admin','账号管理'):''}${link('logout','退出登录')}</div>
   <small>打卡数据与账号同步。收藏、课程进度及训练计划笔记仍保存在当前浏览器。</small>`
  }else{
   content=`<small>管理员可以停用或恢复普通账号，不能在这里查看他人的打卡和笔记。</small><p role="alert"></p><div id="userList">读取中…</div>${link('account','返回我的账号')}`
  }
  dialog.innerHTML=`<div class="jflex"><h2 id="identityTitle">${title}</h2><button type="button" aria-label="关闭账号窗口" data-auth="close">${icon('close')}</button></div>${content}`
  if(!dialog.open)dialog.showModal()
  dialog.scrollTop=0
  dialog.querySelector('input:not([hidden])')?.focus()
 }
 function users(list){
  const el=dialog.querySelector('#userList')
  if(!el)return
  el.innerHTML=list.map(u=>`<div class="jflex"><div><b>${u.name}</b><small>${u.role==='admin'?'系统管理员':u.active?'普通用户':'已停用'}</small></div>
   ${u.role==='user'?`<button data-auth="access" data-user="${u.name}" data-active="${!u.active}">${u.active?'停用':'恢复'}</button>`:''}</div>`).join('')
 }
 let sending=false
 dialog.addEventListener('cancel',e=>{if(sending)e.preventDefault()})
 dialog.addEventListener('close',()=>{if(!dialog.open)dialog.replaceChildren()})
 dialog.addEventListener('submit',async e=>{
  e.preventDefault()
  if(sending)return
  const form=e.target,mode=form.dataset.mode
  const fields=new FormData(form),name=fields.get('username').toLowerCase(),password=fields.get('password')
  if(mode!=='login'&&fields.get('again')!==password)return msg('两次输入的密码不同。')
  if(mode!=='login'&&password.trim().length<8)return msg('请使用至少 8 位非首尾空格的密码。')
  if(mode==='password'&&password===fields.get('old'))return msg('请使用不同于原密码的新密码。')
  const submit=form.querySelector('[type=submit]')
  const original=submit.textContent
  sending=true;submit.disabled=true;submit.textContent='请稍候…';msg('')
  try{
   const next=await proof(name,password)
   if(mode==='password'){
    await request('password',{proof:await proof(name,fields.get('old')),next})
    remember('')
    signOut()
    panel('login')
    msg('密码已更新，请重新登录。')
    return
   }
   const result=await request(mode,{name,proof:next},'')
   const data=await request('load',{},result.token)
   remember(result.token)
   current=data;failure='';handle++
   dialog.close()
   repaint()
   if(location.hash!=='#log')location.hash='log'
   toast(mode==='login'?'已登录 '+name:'账号已创建')
  }catch(err){msg(err.message)}
  finally{sending=false;submit.disabled=false;submit.textContent=original}
 })
 document.addEventListener('click',async e=>{
  const button=e.target.closest('[data-auth]')
  if(!button||sending)return
  const mode=button.dataset.auth
  if(busy)return toast('正在同步，请稍等')
  try{
   switch(mode){
    case 'open':
     if(token&&!current){
      await sync()
      if(token&&!current){
       if(confirm('账号数据暂时无法加载，是否退出此账号？'))signOut()
       return
      }
     }
     panel(current?'account':'login')
     break
    case 'close': dialog.close();break
    case 'logout':signOut();toast('已退出登录');break
    case 'journal':dialog.close();location.hash='log';sync();break
    case 'sync':await sync(true);break
    case 'migrate':await journal.migrate();break
    case 'admin':
     panel('admin')
     users((await request('users')).users)
     break
    case 'access':{
     const name=button.dataset.user,active=button.dataset.active==='true'
     if(!confirm('确认'+(active?'恢复':'停用')+'账号 '+name+'？'))return
     button.disabled=true
     users((await request('access',{name,active})).users)
     break
    }
    default: panel(mode)
   }
  }catch(e){if(dialog.open)msg(e.message);else alert(e.message)}
  finally{button.disabled=false}
 })
 function start(){
  repaint()
  sync()
  const onReturn=()=>{if(document.visibilityState==='visible'&&location.hash==='#log'&&!document.querySelector('dialog[open]'))sync()}
  window.addEventListener('hashchange',onReturn)
  document.addEventListener('visibilitychange',onReturn)
  window.addEventListener('pageshow',e=>{if(e.persisted)onReturn()})
 }
 return {start,status,save,get signed(){return !!token},get user(){return current}}
})()
