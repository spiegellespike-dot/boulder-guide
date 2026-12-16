const heatmap=(()=>{
 const colors=['#edf0f4','#ffd9c4','#ffab7b','#ff6429','#d64213']
 const level=minutes=>Math.max(0,Math.min(4,Math.ceil(minutes/60)))
 const esc=s=>String(s).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;').replaceAll('"','&quot;')
 const pad=n=>String(n).padStart(2,'0')
 const duration=n=>n<60?n+' 分钟':Math.floor(n/60)+' 小时'+(n%60?' '+n%60+' 分':'')
 const weekdays='一二三四五六日'
 // Use calendar dates, independent of the browser's time zone and DST.
 const offset=date=>(new Date(date+'T00:00Z').getUTCDay()+6)%7
 const shift=(date,n)=>new Date(Date.parse(date)+86400000*n).toISOString().slice(0,10)
 const label=date=>`${+date.slice(5,7)} 月 ${+date.slice(8)} 日 · 周${weekdays[offset(date)]}`
 const arrow=direction=>`<svg aria-hidden="true" viewBox="0 0 20 20"><path d="${direction<0?'M12 5l-5 5 5 5':'M8 5l5 5-5 5'}" fill="none" stroke="currentColor" stroke-width="1.8" stroke-linecap="round" stroke-linejoin="round"/></svg>`
 let serial=0

 function view(records,today,initialYear,focusDay){
  const id='heatmap-'+(++serial), current=+today.slice(0,4)
  let year=Number(initialYear??focusDay?.slice(0,4)),mode='minutes',selected=''
  if(!Number.isInteger(year)||year<1900||year>current)year=current
  const days=new Map()
  for(const item of records){
   if(item.date>today)continue
   if(!days.has(item.date))days.set(item.date,{minutes:0,items:[]})
   const day=days.get(item.date)
   day.minutes+=item.minutes
   day.items.push(item)
  }

  function summary(){
   let count=0,visits=0,minutes=0
   selected=''
   for(const [date,day] of days){
    if(+date.slice(0,4)!==year)continue
    count++
    visits+=day.items.length
    minutes+=day.minutes
    if(date>selected)selected=date
   }
   if(focusDay&&days.has(focusDay)&&+focusDay.slice(0,4)===year)selected=focusDay
   focusDay=null
   if(!selected)selected=year===current?today:year+'-12-31'
   const time=(minutes>=60?`${Math.floor(minutes/60)}<small>时</small>`:'')+
    (minutes<60||minutes%60?`${minutes%60}<small>分</small>`:'')
   return `<div>攀岩天数<b>${count}<small>天</small></b></div>
    <div>打卡次数<b>${visits}<small>次</small></b></div>
    <div>累计时长<b aria-label="${duration(minutes)}">${time}</b></div>`
  }

  function detail(){
   const day=days.get(selected)
   const date=`<b>${label(selected)}</b>`
   if(!day)return `<div class="hm-line">${date}<button type="button" data-heat-add="${selected}">＋ ${selected===today?'去打卡':'补打卡'}</button></div>`
   const routes=day.items.flatMap(item=>item.routes)
   const sent=routes.filter(r=>r.sent).length
   return `<div class="hm-line">${date}<span>${day.items.length} 次 · ${duration(day.minutes)}${routes.length?` · 完攀 ${sent}/${routes.length} 条`:''}</span></div>`+
    day.items.map(item=>`<div class="hm-session" data-id="${esc(item.id)}">
     <div><strong>${esc(item.gym||'未填写岩馆')}</strong>${day.items.length>1?` · ${duration(item.minutes)}`:''}
      ${item.routes.length?`<div class="hm-routes">${item.routes.slice(0,3).map(r=>`${esc(r.grade)} ${esc(r.style)}${r.sent?' ✓':''}`).join(' · ')}${item.routes.length>3?` 等 ${item.routes.length} 条`:''}</div>`:''}
      ${item.note?`<div class="hm-note">${esc(item.note)}</div>`:''}</div>
     <button type="button" data-op="edit">编辑</button>
    </div>`).join('')
  }

  function calendar(){
   const first=year+'-01-01', last=year+'-12-31', start=offset(first)
   const weeks=Math.ceil((start+(Date.parse(last)-Date.parse(first))/86400000+1)/7)
   let cells='',months=''
   for(let date=first,index=start;date<=last;date=shift(date,1),index++){
    if(date.endsWith('-01')){
     const month=+date.slice(5,7)
     const end=month===12?weeks:Math.floor((index+new Date(Date.UTC(year,month,0)).getUTCDate())/7)
     months+=`<div style="grid-column:${Math.floor(index/7)+1} / ${end+1}"><span>${month}月</span></div>`
    }
    const day=days.get(date),future=date>today,on=date===selected
    const name=label(date)+(future?'，尚未到来':day?`，${day.items.length} 次，${duration(day.minutes)}`:'，未打卡')
    const color=colors[day?(mode==='minutes'?level(day.minutes):Math.min(day.items.length,4)):0]
    cells+=`<button type="button" data-heat-date="${date}" title="${name}" aria-label="${name}" aria-pressed="${on}" tabindex="${on?0:-1}" ${future?'disabled':''} style="--hm-color:${color}"></button>`
   }
   return `<div class="hm-scroller">
    <div class="hm-weeks" style="--hm-weeks:${weeks}">
     <div class="hm-months" aria-hidden="true">${months}</div>
     <div class="hm-days">${'<span></span>'.repeat(start)}${cells}</div>
    </div>
   </div>`
  }

  function yearOptions(){
   return Array.from({length:current-1899},(_,i)=>`<option value="${current-i}" ${year===current-i?'selected':''}>${current-i} 年</option>`).join('')
  }
  function monthOptions(){
   return '<option value="" disabled selected>跳至月份</option>'+
    Array.from({length:year===current?Number(today.slice(5,7)):12},(_,i)=>`<option value="${pad(i+1)}">${i+1} 月</option>`).join('')
  }

  function mount(){
   const root=document.getElementById(id)
   if(!root)return
   const q=s=>root.querySelector(s)
   function reveal(){
    const box=q('.hm-scroller'),cell=q('[data-heat-date][aria-pressed=true]')
    // On narrow screens fit a whole number of weeks, without shrinking touch targets.
    const min=parseFloat(getComputedStyle(root).getPropertyValue('--hm-cell'))||24
    const count=Math.max(1,Math.floor(box.clientWidth/min))
    const pitch=box.clientWidth/count
    root.style.setProperty('--hm-pitch',pitch+'px')
    q('.hm-hint').textContent=box.scrollWidth>box.clientWidth?'左右滑动 · 点选日期':'点选日期查看打卡'
    // Keep horizontal navigation local, even when the card is below the fold.
    box.scrollLeft=cell.offsetLeft-Math.floor(count/2)*pitch
   }
   function choose(date,focus=false){
    const cell=q(`[data-heat-date="${date}"]`)
    if(!cell||cell.disabled)return
    const old=q('[data-heat-date][aria-pressed=true]')
    old.setAttribute('aria-pressed','false')
    old.tabIndex=-1
    selected=date
    cell.setAttribute('aria-pressed','true')
    cell.tabIndex=0
    q('.hm-detail').innerHTML=detail()
    if(focus)cell.focus({preventScroll:true})
   }
   function changeYear(next){
    if(next<1900||next>current)return
    year=next
    q('.hm-year select').value=year
    q('[data-heat-year="-1"]').disabled=year===1900
    q('[data-heat-year="1"]').disabled=year===current
    q('.hm-jump select').innerHTML=monthOptions()
    q('.hm-totals').innerHTML=summary()
    q('.hm-calendar').innerHTML=calendar()
    q('.hm-detail').innerHTML=detail()
    reveal()
   }
   root.addEventListener('change',event=>{
    const el=event.target
    if(el.matches('.hm-year select'))changeYear(+el.value)
    if(el.matches('.hm-jump select')&&el.value){
     const prefix=year+'-'+el.value+'-'
     const latest=[...days.keys()].filter(d=>d.startsWith(prefix)).sort().pop()
     choose(latest||(today.startsWith(prefix)?today:prefix+'01'))
     el.value=''
     reveal()
    }
   })
   root.addEventListener('click',event=>{
    const button=event.target.closest('button')
    if(!button||button.disabled)return
    const {heatDate,heatMode,heatYear}=button.dataset
    if(heatDate)choose(heatDate)
    if(heatYear)changeYear(year+Number(heatYear))
    if(heatMode&&heatMode!==mode){
     mode=heatMode
     root.querySelectorAll('[data-heat-mode]').forEach(b=>b.setAttribute('aria-pressed',b===button))
     const left=q('.hm-scroller').scrollLeft
     q('.hm-calendar').innerHTML=calendar()
     q('.hm-scroller').scrollLeft=left
    }
   })
   root.addEventListener('keydown',event=>{
    if(!event.target.matches('[data-heat-date]'))return
    const step={ArrowUp:-1,ArrowDown:1,ArrowLeft:-7,ArrowRight:7}[event.key]
    if(!step)return
    event.preventDefault()
    choose(shift(selected,step),true)
    reveal()
   })
   reveal()
   if(window.ResizeObserver){
    let width=root.clientWidth
    const observer=new ResizeObserver(()=>{
     if(!root.isConnected)observer.disconnect()
     else if(width!==root.clientWidth){width=root.clientWidth;reveal()}
    })
    observer.observe(root)
   }
  }

  queueMicrotask(mount)
  return `<section id="${id}" class="heatmap" aria-label="攀岩热力图">
   <div class="hm-head"><h2>攀岩热力图</h2>
    ${initialYear==null?`<div class="hm-year"><button type="button" data-heat-year="-1" aria-label="上一年" ${year===1900?'disabled':''}>${arrow(-1)}</button>
     <select aria-label="热力图年份">${yearOptions()}</select>
     <button type="button" data-heat-year="1" aria-label="下一年" ${year===current?'disabled':''}>${arrow(1)}</button></div>`:`<span class="hm-fixed-year">${year} 年</span>`}
   </div>
   <div class="hm-totals">${summary()}</div>
   <div class="hm-toolbar">
    <div class="hm-switch" role="group" aria-label="热力图统计方式">
     <button type="button" data-heat-mode="minutes" aria-pressed="true">时长</button>
     <button type="button" data-heat-mode="visits" aria-pressed="false">次数</button>
    </div>
    <div class="hm-jump"><select aria-label="跳至月份">${monthOptions()}</select>${arrow(1)}</div>
   </div>
   <div class="hm-chart">
    <div class="hm-weekdays" aria-hidden="true">${[...weekdays].map((s,i)=>`<span>${i%2?'':s}</span>`).join('')}</div>
    <div class="hm-calendar">${calendar()}</div>
   </div>
   <div class="hm-foot"><span class="hm-hint">点选日期查看打卡</span>
    <div class="hm-legend">少${colors.map(c=>`<i style="background:${c}"></i>`).join('')}多</div>
   </div>
   <div class="hm-detail" aria-live="polite">${detail()}</div>
  </section>`
 }
 return {view,level,colors}
})()
