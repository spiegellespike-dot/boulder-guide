// Keep motion separate from loading and persistence. Nothing here gates a request.
const motion=(()=>{
 const reduced=matchMedia('(prefers-reduced-motion: reduce)')
 const phone=matchMedia('(max-width: 760px)')
 const enabled=()=>!reduced.matches&&!document.hidden
 const ease='cubic-bezier(.2,.8,.23,1)'
 const effects=new WeakMap()
 function play(node,frames,duration=240){
  if(!node?.animate||!enabled())return
  effects.get(node)?.cancel()
  effects.set(node,node.animate(frames,{duration,easing:ease}))
 }
 function reveal(node,dx=0,dy=9){
  play(node,[{opacity:.28,transform:'translate('+dx+'px,'+dy+'px)'},{opacity:1,transform:'none'}],260)
 }
 function pop(node){
  play(node,[{transform:'scale(.85)'},{transform:'scale(1.09)',offset:.46},{transform:'scale(1)'}],300)
 }
 const scroll=(node,block='nearest')=>node?.scrollIntoView({block,behavior:enabled()?'smooth':'auto'})

 // Only an actual navigation transitions the viewport. The toolbar and dock stay put.
 let current=null
 function stop(){
  current?.skipTransition()
 }
 function navigate(draw,from,to){
  stop()
  if(!enabled()||document.querySelector('dialog[open]'))return draw()
  if(!document.startViewTransition){
   draw()
   reveal(document.getElementById('main'),0,12)
   return
  }
  const order=['home','reports','learn','me']
  const dir=Math.sign(order.indexOf(to)-order.indexOf(from))
  const root=document.documentElement
  root.dataset.flow=dir<0?'back':dir>0?'next':'detail'
  // Snapshot only the outgoing page. The destination is live DOM throughout
  // its entrance, so a fast tap on a date (or a field) is never swallowed.
  root.dataset.departing=''
  const hash=location.hash
  const transition=current=document.startViewTransition(()=>{
   if(location.hash!==hash||current!==transition)return
   delete root.dataset.departing
   draw()
  })
  transition.ready.catch(err=>{
   // Rotation or the mobile keyboard can invalidate a viewport snapshot.
   if(err.name==='InvalidStateError'&&current===transition&&location.hash===hash)
    reveal(document.getElementById('main'),0,10)
  })
  const finish=()=>{
   if(transition===current){
    current=null
    delete root.dataset.departing
    delete root.dataset.flow
   }
  }
  transition.finished.then(finish,finish)
 }
 window.addEventListener('v18-session',stop)
 document.addEventListener('keydown',stop,true)
 document.addEventListener('beforetoggle',e=>{if(e.target.matches('dialog'))stop()},true)

 // A short press remains perceptible even if down and up land in one frame.
 let press=null
 const deadlines=new WeakMap()
 function release(e){
  if(!press||press.id!==e.pointerId)return
  const {el,time}=press
  press=null
  clearTimeout(deadlines.get(el))
  const delay=e.type==='pointerup'?Math.max(0,80-(performance.now()-time)):0
  deadlines.set(el,setTimeout(()=>el.removeAttribute('data-pressed'),delay))
 }
 document.addEventListener('pointerdown',e=>{
  stop()
  if(!enabled()||!e.isPrimary||e.button!==0)return
  const el=e.target.closest('button:enabled,a[href],summary,#photoChoice')
  if(!el||el.matches('.hm-days button,.bars button,.brand'))return
  clearTimeout(deadlines.get(el))
  el.setAttribute('data-pressed','')
  press={id:e.pointerId,el,time:performance.now(),x:e.clientX,y:e.clientY}
 },true)
 document.addEventListener('pointermove',e=>{
  if(press&&Math.hypot(e.clientX-press.x,e.clientY-press.y)>10)release(e)
 },{passive:true,capture:true})
 for(const type of ['pointercancel','pointerup'])document.addEventListener(type,release,true)

 // Keep the real dialog modal until the exit completes. A forced close (navigation
 // or sign-out) always cleans up immediately, including during the exit animation.
 const exits=new WeakMap()
 function dismiss(el,done=()=>el.close()){
  if(!el.open)return Promise.resolve()
  if(exits.has(el))return exits.get(el)
  if(!enabled()||!el.getAnimations){done();return Promise.resolve()}
  // If a user immediately goes back, reverse from the current visual position.
  const style=getComputedStyle(el)
  el.style.setProperty('--start-pose',style.transform)
  el.style.setProperty('--start-opacity',style.opacity)
  el.style.setProperty('--start-shade',getComputedStyle(el,'::backdrop').opacity)
  el.dataset.leaving=''
  const exit=el.getAnimations().find(a=>a.animationName==='sheetOut'||a.animationName==='panelOut')
  const finish=()=>{
   for(const prop of ['--start-pose','--start-opacity','--start-shade'])el.style.removeProperty(prop)
   delete el.dataset.leaving
   exits.delete(el)
   if(el.open)done()
  }
  if(!exit){finish();return Promise.resolve()}
  const result=exit.finished.then(finish,finish)
  exits.set(el,result)
  return result
 }
 // Let Escape / the Android back button follow the same path as the header close.
 function cancelOnBack(el,close){
  el.addEventListener('cancel',e=>{
   if(e.defaultPrevented)return
   e.preventDefault()
   close()
  })
 }
 // Pull down on the editor title only. A short pull springs back, and editing
 // or scrolling in the body never starts a dismissal.
 function pullEditor(el,canClose,close){
  const title=el.querySelector('.editBar')
  let start=null,offset=0
  title.addEventListener('pointerdown',e=>{
   if(!phone.matches||!e.isPrimary||e.button!==0||e.target.closest('button')||!canClose())return
   start={id:e.pointerId,y:e.clientY}
   title.setPointerCapture(e.pointerId)
  })
  title.addEventListener('pointermove',e=>{
   if(start?.id!==e.pointerId)return
   offset=Math.max(0,e.clientY-start.y)
   if(enabled())el.style.translate='0 '+offset+'px'
  })
  function end(e){
   if(start?.id!==e.pointerId)return
   start=null
   const dismissed=e.type==='pointerup'&&offset>Math.min(120,el.clientHeight*.22)&&canClose()&&close()
   if(offset&&!dismissed){
    el.style.removeProperty('translate')
    if(enabled())el.animate?.([{translate:'0 '+offset+'px'},{translate:'0 0'}],{duration:220,easing:ease})
   }
   offset=0
  }
  for(const type of ['pointerup','pointercancel','lostpointercapture'])title.addEventListener(type,end)
 }
 return {navigate,reveal,pop,scroll,dismiss,cancelOnBack,pullEditor}
})()
