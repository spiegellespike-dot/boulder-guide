// The feed lives only in the active view. Diary IDs and notes never enter an RPC.
const circle=(()=>{
 const esc=s=>String(s??'').replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 function uuid(){
  if(crypto.randomUUID)return crypto.randomUUID()
  const bytes=crypto.getRandomValues(new Uint8Array(16))
  bytes[6]=bytes[6]&15|64
  bytes[8]=bytes[8]&63|128
  return Array.from(bytes,(n,i)=>([4,6,8,10].includes(i)?'-':'')+n.toString(16).padStart(2,'0')).join('')
 }
 const same=uid=>!!uid&&cloud.member()?.uid===uid
 const storage='/storage/v1/object/',bucket='v18-circle'
 const path=(uid,key)=>{
  if(!/^[0-9a-f-]{36}$/i.test(uid)||!/^[0-9a-f]{32}$/.test(key))throw Error('照片地址无效。')
  return uid+'/'+key+'.jpg'
 }
 async function rpc(uid,action,payload={}){
  if(!same(uid))throw Error('账号已切换，请重新打开朋友圈。')
  if(!navigator.onLine)throw Error('当前处于离线状态，请联网后重试。')
  try{return await cloud.call('/rest/v1/rpc/v18_circle',{method:'POST',body:{action,payload}})}
  catch(e){
   if(e.code==='PT404')throw Error('动态或评论已删除，请刷新朋友圈。')
   if(e.code==='PT409')throw Error('上一次提交可能已成功，请刷新朋友圈确认。')
   if(e.code==='PT400')throw Error('请检查提交的内容，再试一次。')
   throw e
  }
 }
 async function removePhotos(uid,keys){
  if(!keys.length)return true
  if(!same(uid))return false
  try{
   await cloud.call(storage+bucket,{method:'DELETE',body:{prefixes:keys.map(k=>path(uid,k))}})
   return true
  }catch{return false}
 }
 const marks={
  heart:'M20 5c-2.7-2.7-6.1-1.3-8 1-1.9-2.3-5.3-3.7-8-1C-.3 9.3 3.2 15 12 21c8.8-6 12.3-11.7 8-16Z',
  refresh:'M20 6v5h-5m5 0a8 8 0 1 0-1.5 6',
  lock:'M7 10V7a5 5 0 0 1 10 0v3M6 10h12a2 2 0 0 1 2 2v7a2 2 0 0 1-2 2H6a2 2 0 0 1-2-2v-7a2 2 0 0 1 2-2ZM12 14v3',
  chat:'M3 20l1-4a9 8.5 0 1 1 4 3ZM8 11.5h.1m3.9 0h.1m3.9 0h.1',
  pen:'M4 16 16 4q2-2 4 0t0 4L8 20l-5 1ZM14 6l4 4'
 }
 const glyph=key=>`<svg aria-hidden="true" viewBox="0 0 24 24" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"><path d="${marks[key]}"/></svg>`
 const avatarHolds=[
  ['杏橙','#ffeadb','#ff8843','M10 22Q7 14 21 10T38 19L35 31Q33 38 24 36L14 33Q9 32 10 22Z'],
  ['雾蓝','#e2edff','#76a0ff','M10 28Q11 14 25 10Q35 7 37 24T22 36Q9 36 10 28Z'],
  ['薄荷','#d9f6ef','#44c9a6','M9 21Q6 12 21 12L33 11Q42 13 36 26L30 35Q23 40 15 33Z'],
  ['柠黄','#fff3d1','#ffc538','M10 21Q7 13 15 11T30 13Q42 20 37 30T18 36Q10 34 10 21Z'],
  ['丁香','#efe7ff','#b49afa','M9 24Q9 7 22 10T39 26Q42 36 24 36T9 24Z'],
  ['珊瑚','#ffe4e6','#ff7985','M12 13Q16 6 32 12T37 33Q34 39 21 36T12 13Z']
 ]
 function avatar(i){
  const [,bg,fg,shape]=avatarHolds[i]||avatarHolds[0]
  return `<svg class="fcAvatar" viewBox="0 0 48 48" aria-hidden="true"><rect width="48" height="48" rx="16" fill="${bg}"/><path d="${shape}" fill="${fg}"/><path d="M18 21v2m12-2v2m-10 5q4 4 8 0" fill="none" stroke="#14213f" stroke-width="2.4" stroke-linecap="round"/><circle cx="21" cy="15" r="1.5" fill="#14213f" opacity=".28"/></svg>`
 }
 function when(at){
  const d=new Date(at),mins=Math.floor((Date.now()-d)/60000)
  if(mins<1)return '刚刚'
  if(mins<60)return mins+' 分钟前'
  const now=new Date(),pad=n=>String(n).padStart(2,'0')
  const date=now.toDateString()===d.toDateString()?'今天':(d.getFullYear()===now.getFullYear()?'':d.getFullYear()+' 年 ')+(d.getMonth()+1)+' 月 '+d.getDate()+' 日'
  return date+' '+pad(d.getHours())+':'+pad(d.getMinutes())
 }
 function statsCard(s){
  if(!s)return ''
  return `<div class="fcStats"><div>${icon('journal')}${esc(s.date).replaceAll('-','.')}${s.gym?' · '+esc(s.gym):''}</div>
   <div><span><b>${esc(s.minutes)}</b> 分钟</span><span><b>${esc(s.lines)}</b> 条线路</span><span>完攀 <b>${esc(s.sent)}</b> 条</span></div></div>`
 }
 const photoButton=i=>`<button data-fc="zoom" data-index="${i}" aria-label="查看第 ${i+1} 张照片"><span>加载中</span></button>`
 function reactions(p,uid){
  const liked=p.likes.some(u=>u.uid===uid)
  const names=new Map(p.comments.map(c=>[c.id,c.author.nickname]))
  return `<div class="fcTools">
    ${p.author.uid===uid?'<button data-fc="delete">删除</button>':''}
    <button data-fc="like" aria-pressed="${liked}">${glyph('heart')}${liked?'已赞':'赞'}</button>
    <button data-fc="comment">${glyph('chat')}评论</button></div>
   ${p.likes.length||p.comments.length?`<div class="fcReplies">
     ${p.likes.length?`<div class="fcLikes">${glyph('heart')}<span>${p.likes.map(u=>esc(u.nickname)).join('、')}</span></div>`:''}
     ${p.comments.map(c=>`<div class="fcReply" data-id="${esc(c.id)}"><button data-fc="reply" title="回复 ${esc(c.author.nickname)}"><b>${esc(c.author.nickname)}</b>${c.replyTo?' 回复 <b>'+esc(names.get(c.replyTo)||'已删除的评论')+'</b>':''}  ${esc(c.text)}</button>${c.author.uid===uid?'<button data-fc="uncomment" aria-label="删除这条评论">删除</button>':''}</div>`).join('')}
    </div>`:''}`
 }
 function card(p,uid){
  return `<article data-post="${esc(p.id)}" class="fcCard">
   <div class="fcByline">${avatar(p.author.avatar)}<div><b>${esc(p.author.nickname)}</b><time datetime="${esc(p.at)}">${when(p.at)}</time></div></div>
   ${p.text?`<div class="fcText">${esc(p.text)}</div>`:''}
   ${p.photos.length?`<div class="fcPics fcN${p.photos.length}">${p.photos.map((_,i)=>photoButton(i)).join('')}</div>`:''}
   ${statsCard(p.stats)}<div class="fcSocial">${reactions(p,uid)}</div></article>`
 }
 function empty(title,text,action=''){
  return `<div class="fcBlank"><img src="assets/flow.webp" alt=""><h2>${title}</h2><p>${esc(text)}</p>${action}</div>`
 }
 const login='<button class="fcPrimary" data-cloud="open">登录或加入小队</button>'
 function view(){
  const member=cloud.member()
  return `<div class="fcHead"><div><h1>朋友圈</h1><small>${glyph('lock')}仅限受邀小队成员可见</small></div>
    ${member?`<button class="fcPrimary" data-fc="new">${icon('camera')}发动态</button>`:''}</div>
   <div class="fcBody">${member?'':empty('和岩友分享这一刻','晒一张完攀照，或聊聊今天卡住的那一步。登录后就能看到大家的动态。',login)}</div>`
 }
 let feed=null,panel=null,viewer=null
 const active=s=>s===feed&&same(s.uid)&&s.root.isConnected
 function leave(){
  viewer?.close()
  panel?.dispose()
  if(!feed)return
  feed.observer?.disconnect()
  feed.root.parentElement?.removeEventListener('click',onClick)
  feed.root.replaceChildren()
  for(const url of feed.urls.values())URL.revokeObjectURL(url)
  feed=null
 }
 // Only read private JPEGs as they enter the viewport. A refresh keeps images still in use.
 async function loadImage(s,button){
  if(!active(s)||button.disabled||!button.isConnected)return
  const p=s.posts.get(button.closest('[data-post]').dataset.post)
  const key=path(p.author.uid,p.photos[Number(button.dataset.index)])
  button.disabled=true
  button.innerHTML=holds.html('',true)
  try{
   if(!s.urls.has(key)){
    const blob=await cloud.call(storage+'authenticated/'+bucket+'/'+key,{method:'GET',blob:true})
    if(!active(s)||!button.isConnected)return
    s.urls.set(key,URL.createObjectURL(blob))
   }
   const img=new Image()
   img.alt='攀岩照片'
   img.src=s.urls.get(key)
   button.replaceChildren(img)
  }catch{
   button.innerHTML=glyph('refresh')+'重新加载'
  }finally{button.disabled=false}
 }
 function repaint(s){
  const needed=new Set()
  for(const p of s.posts.values())for(const k of p.photos)needed.add(path(p.author.uid,k))
  for(const [k,url] of s.urls)if(!needed.has(k)){URL.revokeObjectURL(url);s.urls.delete(k)}
  s.observer?.disconnect()
  s.root.innerHTML=`<div class="fcBar">
    <button data-fc="profile" title="修改昵称和头像" aria-label="修改昵称和头像">${avatar(s.me.avatar)}<b>${esc(s.me.nickname)}</b>${glyph('pen')}</button>
    <button data-fc="refresh">${glyph('refresh')}刷新</button></div>
    <div class="fcList">${s.posts.size?[...s.posts.values()].map(p=>card(p,s.uid)).join(''):empty('小队的第一条动态','从今天的打卡里选几张照片，或写一句想和大家分享的话。','<a href="#home">去看我的打卡 '+icon('next')+'</a>')}</div>
    ${s.next?'<button class="fcMore" data-fc="more">加载更多</button>':''}`
  for(const button of s.root.querySelectorAll('[data-fc="zoom"]')){
   if(s.observer)s.observer.observe(button)
   else loadImage(s,button)
  }
 }
 async function load(s,more=false){
  const revision=++s.revision
  const initial=!s.me
  if(initial)s.root.innerHTML='<div class="fcWait">'+holds.html('正在加载动态…')+'</div>'
  const trigger=s.root.querySelector(more?'[data-fc="more"]':'[data-fc="refresh"]')
  if(trigger){trigger.disabled=true;trigger.innerHTML=holds.html(more?'加载中…':'',true)}
  try{
   const result=await rpc(s.uid,'feed',{before:more?s.next:null,limit:10})
   if(!active(s)||revision!==s.revision||result.me.uid!==s.uid)return
   if(!more&&result.cleanup?.length)removePhotos(s.uid,result.cleanup)
   s.me=result.me
   s.next=result.next
   if(!more)s.posts.clear()
   for(const p of result.posts)s.posts.set(p.id,p)
   repaint(s)
   if(initial)motion.reveal(s.root)
  }catch(e){
   if(!active(s)||revision!==s.revision)return
   if(!s.me)s.root.innerHTML=empty(navigator.onLine?'暂时没能加载动态':'暂时离线',navigator.onLine?e.message:'连接网络后，就能继续看动态和发照片了。','<button class="fcPrimary" data-fc="refresh">重新加载</button>')
   else{repaint(s);toast(e.message)}
  }
 }
 function mount(){
  const root=document.querySelector('.circlePage .fcBody'),member=cloud.member()
  if(!member||!root)return
  const s=feed={root,uid:member.uid,posts:new Map(),urls:new Map(),revision:0}
  if('IntersectionObserver' in window)s.observer=new IntersectionObserver(entries=>{
   for(const e of entries)if(e.isIntersecting){s.observer.unobserve(e.target);loadImage(s,e.target)}
  },{rootMargin:'240px'})
  root.parentElement.addEventListener('click',onClick)
  load(s)
 }

 function gallery(urls,index){
  if(!urls.length)return
  const dialog=viewer=document.createElement('dialog')
  dialog.className='fcViewer'
  dialog.setAttribute('aria-label','查看大图')
  dialog.innerHTML=`<button aria-label="关闭">${icon('close')}</button><img alt="攀岩照片"><div><button aria-label="上一张">${icon('prev')}</button><span aria-live="polite"></span><button aria-label="下一张">${icon('next')}</button></div>`
  function show(delta){
   index=(index+delta+urls.length)%urls.length
   dialog.querySelector('img').src=urls[index]
   if(delta)motion.reveal(dialog.querySelector('img'),delta*18,0)
   dialog.querySelector('span').textContent=(index+1)+' / '+urls.length
  }
  const [close,prev,next]=dialog.querySelectorAll('button')
  if(urls.length===1)dialog.querySelector('div').hidden=true
  prev.onclick=()=>show(-1)
  next.onclick=()=>show(1)
  close.onclick=()=>motion.dismiss(dialog)
  motion.cancelOnBack(dialog,close.onclick)
  dialog.onclick=e=>{if(e.target===dialog)motion.dismiss(dialog)}
  dialog.onkeydown=e=>{if(e.key==='ArrowLeft')show(-1);if(e.key==='ArrowRight')show(1)}
  let start
  dialog.ontouchstart=e=>{start=e.touches.length===1?e.touches[0]:null}
  dialog.ontouchend=e=>{
   if(!start)return
   const end=e.changedTouches[0],dx=end.clientX-start.clientX
   if(Math.abs(dx)>Math.max(50,Math.abs(end.clientY-start.clientY)))show(dx>0?-1:1)
  }
  dialog.onclose=()=>{dialog.remove();if(viewer===dialog)viewer=null}
  document.body.append(dialog)
  show(0)
  dialog.showModal()
 }
 function form(uid,title,html,submitLabel,submit,cleanup=()=>{}){
  panel?.dispose()
  const el=document.createElement('dialog')
  el.className='fcDialog'
  el.setAttribute('aria-labelledby','fcTitle')
  el.innerHTML=`<form><div class="fcFormTop"><button type="button" data-cancel>取消</button><h2 id="fcTitle">${esc(title)}</h2><button class="fcPrimary" type="submit">${submitLabel}</button></div>
    <div class="fcInner">${html}<div class="fcError" role="alert"></div></div></form>`
  const q=selector=>el.querySelector(selector)
  const current=()=>panel===d&&same(uid)&&el.open
  let released=false
  function release(){
   if(released)return
   released=true
   cleanup()
  }
  function dispose(){
   if(panel!==d)return
   panel=null
   el.close()
   el.remove()
   release()
  }
  function busy(label){
   d.pending=!!label
   for(const b of el.querySelectorAll('button,textarea,input'))b.disabled=d.pending
   const button=q('[type=submit]')
   if(label)button.innerHTML=holds.html(label.startsWith('上传')?label.slice(3):'',true)
   else button.textContent=submitLabel
   button.setAttribute('aria-label',label||submitLabel)
  }
  function error(text){
   const node=q('.fcError')
   node.textContent=text
   if(text)node.scrollIntoView({block:'nearest'})
  }
  const d=panel={el,q,current,busy,error,dispose}
  const cancel=()=>{
   if(d.pending)return
   // Start discarding unpublished uploads immediately, even if the tab is closed mid-exit.
   release()
   motion.dismiss(el,dispose)
  }
  q('[data-cancel]').onclick=cancel
  motion.cancelOnBack(el,cancel)
  el.onclose=dispose
  q('form').onsubmit=async e=>{
   e.preventDefault()
   if(!current()||d.pending||el.hasAttribute('data-leaving'))return
   busy('稍候…')
   error('')
   try{
    const after=await submit(d)
    if(!current())return
    await motion.dismiss(el,()=>{
     const notify=current()
     dispose()
     if(notify)after?.()
    })
   }catch(e){
    if(current()){busy('');error(e.message)}
   }
  }
  document.body.append(el)
  el.showModal()
  return d
 }
 function profile(s){
  let selected=s.me.avatar
  const d=form(s.uid,'朋友圈资料',`<div class="fcHolds">${avatarHolds.map(([name],i)=>`<button type="button" aria-label="${name}头像" aria-pressed="${i===selected}">${avatar(i)}</button>`).join('')}</div>
   <label>昵称<input maxlength="24" type="text" autocomplete="off" value="${esc(s.me.nickname)}"></label>
   <small>昵称和头像会显示在你发过的动态、点赞和评论中。</small>`,'保存',async d=>{
    const nickname=d.q('input').value.trim()
    if(!nickname)throw Error('请输入一个昵称。')
    await rpc(s.uid,'profile',{nickname,avatar:selected})
    return ()=>load(s)
   })
  const choices=d.el.querySelectorAll('.fcHolds button')
  choices.forEach((b,i)=>b.onclick=()=>{
   choices[selected].setAttribute('aria-pressed','false')
   selected=i
   b.setAttribute('aria-pressed','true')
  })
 }
 function updatePost(s,p){
  if(!active(s))return
  const article=s.root.querySelector('[data-post="'+CSS.escape(p.id)+'"]')
  if(article)article.querySelector('.fcSocial').innerHTML=reactions(p,s.uid)
 }
 function comment(s,p,reply){
  const id=uuid()
  form(s.uid,reply?'回复评论':'写评论',`${reply?`<div class="fcQuote"><b>${esc(reply.author.nickname)}</b> ${esc(reply.text)}</div>`:''}<textarea maxlength="300" rows="3" autofocus placeholder="${reply?'回复 '+esc(reply.author.nickname):'说点什么…'}" aria-label="评论"></textarea>`,'发送',async d=>{
   const text=d.q('textarea').value.trim()
   if(!text)throw Error('请先填写评论。')
   await rpc(s.uid,'comment',{id,post:p.id,text,replyTo:reply?.id||null})
   return ()=>{
    p.comments.push({id,author:s.me,text,replyTo:reply?.id||null})
    updatePost(s,p)
    toast('已发送')
   }
  })
 }
 function confirmDelete(s,p,c){
  const title=c?'删除评论':'删除动态'
  form(s.uid,title,`<p>${c?'确认删除这条评论吗？':'动态、配图和评论都会从朋友圈移除。你的打卡会保留。'}</p>`,'删除',async()=>{
   await rpc(s.uid,c?'uncomment':'delete',{id:c?.id||p.id})
   const complete=c||await removePhotos(s.uid,p.photos)
   return ()=>{
    if(c){
     p.comments=p.comments.filter(r=>r.id!==c.id)
     for(const r of p.comments)if(r.replyTo===c.id)r.replyTo=null
     updatePost(s,p)
    }else{
     s.posts.delete(p.id)
     repaint(s)
    }
    toast(complete?'已删除':'动态已删除，云端配图未能清理')
   }
  })
 }
 async function onClick(event){
  const b=event.target.closest('button[data-fc]'),s=feed
  if(!b||!s||!active(s)||b.disabled)return
  const a=b.dataset.fc
  if(a==='new')return compose()
  if(a==='refresh'||a==='more')return load(s,a==='more')
  if(a==='profile')return profile(s)
  const article=b.closest('[data-post]'),p=s.posts.get(article?.dataset.post)
  if(!p)return
  const c=p.comments.find(r=>r.id===b.closest('[data-id]')?.dataset.id)
  if(a==='zoom'){
   const img=b.querySelector('img')
   if(!img)return loadImage(s,b)
   const images=[...article.querySelectorAll('.fcPics img')]
   return gallery(images.map(el=>el.src),images.indexOf(img))
  }
  if(a==='comment'||a==='reply'&&c)return comment(s,p,c)
  if(a==='delete'&&p.author.uid===s.uid||a==='uncomment'&&c?.author.uid===s.uid)return confirmDelete(s,p,c)
  if(a==='like'){
   const on=!p.likes.some(u=>u.uid===s.uid)
   b.disabled=true
   try{
    await rpc(s.uid,'like',{id:p.id,on})
    if(!active(s))return
    p.likes=on?[...p.likes,s.me]:p.likes.filter(u=>u.uid!==s.uid)
    updatePost(s,p)
    if(on)motion.pop(article.querySelector('[data-fc="like"] svg'))
   }catch(e){if(active(s))toast(e.message)}
   finally{b.disabled=false}
  }
 }

 function compose(item=null){
  const uid=cloud.member()?.uid
  if(!uid){
   toast('登录小队账号后，就能分享动态')
   document.querySelector('[data-cloud="open"]')?.click()
   return
  }
  if(!navigator.onLine){toast('当前处于离线状态，请联网后再分享');return}
  if(item){
   item=device.records.find(r=>r.id===item.id)
   if(!item){toast('请在当前档案中重新选择打卡');return}
  }
  const stats=item?{date:item.date,minutes:item.minutes,lines:item.routes.length,sent:item.routes.filter(r=>r.sent).length}:null
  const gym=item?.gym.trim()
  const selected=[],local=[],uploads=new Set(),id=uuid()
  const d=form(uid,'发动态',`<textarea maxlength="1000" rows="4" placeholder="分享今天的攀岩瞬间…" aria-label="动态文字"></textarea>
    <div class="fcSelection"></div><input type="file" accept="image/*" multiple hidden>
    <small>最多 4 张，上传前自动压缩至每张 1 MB 以内。</small>
    ${stats?`<div class="fcOptions">
     ${item.photos.length?`<b>从这次打卡选照片</b><div class="fcLocal"></div>`:''}
     <label><input data-stats type="checkbox" checked>带上打卡数据</label>
     ${gym?`<label><input data-gym type="checkbox">显示岩馆 · ${esc(gym)}</label>`:''}
     <div class="fcPreview"></div>
     <small>打卡笔记和线路名称不会随动态发布。</small>
    </div>`:''}
    <div class="fcLock">${glyph('lock')}仅限受邀小队成员可见</div>`,'发布',publish,dispose)
  const {q}=d
  function dispose(){
   for(const img of [...selected,...local])URL.revokeObjectURL(img.url)
   // Unreferenced uploads only. Storage policies protect photos already attached to posts.
   if(uploads.size)removePhotos(uid,[...uploads])
  }
  function sharing(){
   return stats&&q('[data-stats]').checked?{...stats,...(q('[data-gym]')?.checked?{gym}:{})}:null
  }
  function preview(){
   if(gym)q('[data-gym]').closest('label').hidden=!q('[data-stats]').checked
   q('.fcPreview').innerHTML=statsCard(sharing())
  }
  async function publish(){
   const text=q('textarea').value.trim(),stats=sharing()
   if(!text&&!selected.length&&!stats)throw Error('写点内容，或添加照片、打卡数据再发布。')
   if(!navigator.onLine)throw Error('请在联网后再发布。')
   for(const [i,img] of selected.entries()){
    if(img.uploaded)continue
    if(!d.current())return
    d.busy('上传 '+(i+1)+'/'+selected.length)
    const key=uuid().replaceAll('-','')
    uploads.add(key)
    await cloud.call(storage+bucket+'/'+path(uid,key),{method:'POST',body:img.blob,upload:true})
    if(!d.current()){removePhotos(uid,[key]);return}
    img.uploaded=key
   }
   const photos=selected.map(img=>img.uploaded)
   d.busy('发布中')
   await rpc(uid,'post',{id,text,photos,stats})
   for(const key of photos)uploads.delete(key)
   return ()=>{
    toast('已分享到朋友圈')
    if(feed&&active(feed))load(feed)
   }
  }
  function discard(i){
   const [img]=selected.splice(i,1)
   URL.revokeObjectURL(img.url)
   draw()
  }
  function draw(){
   const grid=q('.fcSelection')
   grid.innerHTML=selected.map((img,i)=>`<div><button type="button" data-preview aria-label="预览第 ${i+1} 张照片"><img src="${esc(img.url)}" alt=""></button><button type="button" data-remove aria-label="移除第 ${i+1} 张照片">${icon('close')}</button></div>`).join('')+
    (selected.length<4?`<button type="button" data-add aria-label="添加照片">${icon('plus')}</button>`:'')
   grid.querySelectorAll('[data-preview]').forEach((b,i)=>b.onclick=()=>gallery(selected.map(img=>img.url),i))
   grid.querySelectorAll('[data-remove]').forEach((b,i)=>b.onclick=()=>discard(i))
   if(q('[data-add]'))q('[data-add]').onclick=()=>q('[type=file]').click()
   if(!item?.photos.length)return
   drawLocal()
  }
  function drawLocal(){
   const choices=q('.fcLocal')
   choices.innerHTML=local.map(img=>`<button type="button" aria-pressed="${selected.some(pic=>pic.local===img)}" aria-label="选择打卡照片 ${img.index+1}"><img src="${esc(img.url)}" alt="">${icon('check')}</button>`).join('')
   choices.querySelectorAll('button').forEach((b,i)=>b.onclick=()=>{
    if(d.pending)return
    const index=selected.findIndex(pic=>pic.local===local[i])
    if(index===-1)add([local[i].blob],local[i])
    else discard(index)
   })
  }
  async function add(files,local=null){
   const count=Math.min(4-selected.length,files.length)
   d.busy('处理中')
   d.error('')
   try{
    for(const file of files.slice(0,count)){
     const blob=await device.compressPhoto(file)
     if(!d.current())return
     if(blob.type!=='image/jpeg'||blob.size>1000000)throw Error('照片压缩失败，请换一张照片。')
     selected.push({blob,url:URL.createObjectURL(blob),local})
    }
    if(count<files.length)d.error('每条动态最多 4 张照片。')
   }catch(e){if(d.current())d.error(e.message)}
   finally{if(d.current()){draw();d.busy('')}}
  }
  q('[type=file]').onchange=e=>{
   const files=Array.from(e.target.files)
   e.target.value=''
   add(files)
  }
  draw()
  if(!stats)return
  q('.fcOptions').onchange=preview
  preview()
  if(item.photos.length)Promise.all(item.photos.map(key=>device.photo(key))).then(images=>{
   if(!d.current())return
   images.forEach((blob,index)=>{if(blob)local.push({index,url:URL.createObjectURL(blob),blob})})
   if(local.length<images.length)d.error('部分打卡照片暂时无法读取。')
   drawLocal()
  }).catch(()=>{if(d.current())d.error('暂时无法读取打卡照片。')})
 }
 return {view,mount,leave,compose}
})()
