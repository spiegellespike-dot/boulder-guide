// 岩友之间只交换本周汇总。昵称需单独填写，不读取档案名。
const partners=(()=>{
 const escape=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const validName=s=>typeof s==='string'&&s===s.trim()&&s.length>0&&s.length<=20&&!/[\u0000-\u001f\u007f-\u009f\u200b\u200e\u200f\u2028-\u202e\u2066-\u2069\ufeff]/.test(s)
 const key=()=> 'boulder-guide.team.v1.'+week.id
 let week

 function card(alias,s){
  return `目标V18 · ${alias}
${s.from} 至 ${s.to}
打卡 ${s.visits} 次 · ${s.minutes} 分钟
完攀 ${s.sent}/${s.lines} 条 · 周目标 ${s.days}/${s.goal} 天`
 }
 function parse(text){
  if(typeof text!=='string'||text.length>300)return null
  const m=text.trim().match(/^目标V18\s*·\s*([^\r\n]{1,20})\r?\n(\d{4}-\d\d-\d\d) 至 (\d{4}-\d\d-\d\d)\r?\n打卡 (\d{1,8}) 次 · (\d{1,8}) 分钟\r?\n完攀 (\d{1,8})\/(\d{1,8}) 条 · 周目标 ([0-7])\/([1-7]) 天$/)
  if(!m||!validName(m[1]))return null
  const [,alias,from,to]=m,[visits,minutes,sent,lines,days,goal]=m.slice(4).map(Number)
  if(days>visits||visits>minutes||sent>lines||(!days&&(visits||minutes||lines)))return null
  return {alias,from,to,visits,minutes,sent,lines,days,goal}
 }
 const current=s=>s&&s.from===week.from&&s.to===week.to
 function load(){
  const saved=JSON.parse(localStorage.getItem(key())||'{}')
  const alias=validName(saved?.alias)?saved.alias:''
  const friends=Array.isArray(saved?.cards)?saved.cards.slice(0,9).map(parse).filter(current):[]
  return {alias,friends}
 }
 function save({alias,friends}){
  localStorage.setItem(key(),JSON.stringify({alias,cards:friends.map(s=>card(s.alias,s))}))
 }
 function row(s,mine=false){
  const done=s.days>=s.goal
  return `<li class="teamRow${mine?' teamSelf':''}">
   <div class="teamIdentity"><strong>${mine?'我':escape(s.alias)}</strong>
    ${mine?'':`<button type="button" data-team-remove="${escape(s.alias)}" aria-label="移除 ${escape(s.alias)} 的周报">移除</button>`}</div>
   <div class="teamProgress"><div><b>${s.days} / ${s.goal} 天</b>${done?'<span>达标</span>':''}</div>
    <div class="teamTrack"><i style="width:${Math.min(100,100*s.days/s.goal)}%"></i></div></div>
   <div class="teamStats">${s.visits} 次 · ${s.minutes} 分钟 · 完攀 ${s.sent}/${s.lines} 条</div>
  </li>`
 }
 function view({id,from,to,days,visits,minutes,sent,lines,goal}){
  week={id,from,to,days,visits,minutes,sent,lines,goal}
  let alias='',friends=[],error=false
  try{({alias,friends}=load())}catch{error=true}
  return `<div class="teamIntro"><div><h1>岩友小队</h1>
   <p>${escape(from)} 至 ${escape(to)}</p></div>
   <img src="assets/flow.webp" alt=""></div>
   <section class="teamBoard" aria-label="本周目标进度">
    <h2>本周进度 <small>${friends.length+1} 人</small></h2>
    <ul>${row(week,true)}${friends.map(s=>row(s)).join('')}</ul>
    ${error?'<p role="alert">无法读取本机小队，请检查浏览器存储权限。仍可复制自己的周报。</p>':
     !friends.length?'<p>把周报发到群里，再粘贴岩友的周报，一起看看各自离目标还有多远。</p>':''}
   </section>
   <div class="teamForms">
    <form id="teamShare">
     <h2><label for="teamAlias">分享我的周报</label></h2>
     <input id="teamAlias" placeholder="输入分享昵称" aria-label="分享昵称" maxlength="20" value="${escape(alias)}" autocomplete="off" required>
     <textarea readonly id="teamPreview" aria-label="待分享的周报" rows="4">${escape(card(alias||'你的昵称',week))}</textarea>
     <button class="btn dark">复制周报</button>
    </form>
    <form id="teamAdd">
     <h2><label for="teamPaste">添加岩友周报</label></h2>
     <textarea id="teamPaste" maxlength="300" placeholder="把岩友发来的整段周报粘贴到这里" rows="5" required></textarea>
     <p>最多添加 9 位岩友。同名周报可更新。</p>
     <button class="btn dark">加入本周对比</button>
    </form>
   </div>
   <p class="teamPrivacy">只分享上方预览中的文字。岩友周报保存在当前浏览器的本机档案里，不会自动同步。每周一重新收集。</p>`
 }
 async function copy(form){
  const input=form.querySelector('#teamAlias'), alias=input.value.trim()
  if(!validName(alias)){input.focus();return toast('请填写 1 至 20 个字符的分享昵称')}
  const output=form.querySelector('#teamPreview')
  output.value=card(alias,week)
  try{save({...load(),alias})}catch{/* 存储不可用时仍允许手动分享 */}
  try{
   await navigator.clipboard.writeText(output.value)
   toast('周报已复制，可以粘贴到群里了')
  }catch{
   output.focus()
   output.select()
   output.setSelectionRange(0,output.value.length)
   toast('请长按选中的周报，手动复制')
  }
 }
 function change(text,remove){
  try{
   const data=load(),list=data.friends
   if(remove){
    if(!confirm(`移除 ${remove} 的本周周报？`))return
    data.friends=list.filter(s=>s.alias!==remove)
   }else{
    const s=parse(text)
    if(!s)return toast('周报格式不完整，请粘贴整段「目标V18」周报')
    if(!current(s))return toast('这份周报的日期与本周不符')
    if(s.alias===data.alias)return toast('这是你的分享昵称，请使用不同的昵称区分岩友')
    const index=list.findIndex(f=>f.alias===s.alias)
    if(index>=0){
     if(!confirm(`更新 ${s.alias} 的本周周报？`))return
     list[index]=s
    }else{
     if(list.length>=9)return toast('已添加 9 位岩友，请先移除一位')
     list.push(s)
    }
   }
   save(data)
  }catch{return toast('小队保存失败，请检查浏览器存储权限和剩余空间')}
  render(false)
  toast(remove?'已移除周报':'本周进度已更新')
 }
 document.addEventListener('input',e=>{
  if(e.target.id==='teamAlias')document.getElementById('teamPreview').value=card(e.target.value.trim()||'你的昵称',week)
 })
 document.addEventListener('submit',e=>{
  if(!['teamShare','teamAdd'].includes(e.target.id))return
  e.preventDefault()
  if(e.target.id==='teamShare')copy(e.target)
  else change(e.target.querySelector('#teamPaste').value)
 })
 document.addEventListener('click',e=>{
  const button=e.target.closest('.teamPage [data-team-remove]')
  if(button)change(null,button.dataset.teamRemove)
 })
 return {view}
})()
