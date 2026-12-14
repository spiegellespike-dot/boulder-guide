// Four annotated beats per lesson. The same drawing also supplies each course thumbnail.
const demos=(()=>{
 const ink='#172342',blue='#4270eb',orange='#ff762f',gold='#ffcc35',skin='#ffcea0',gray='#aabbd1'
 const backgrounds=['#dfedff','#d8f5eb','#ffead5','#e8e7ff']
 const clamp=n=>Math.min(1,Math.max(0,n))
 const line=(x,y,u,v,col=ink,w=3,dash='')=>`<path d="M${x} ${y}L${u} ${v}" stroke="${col}" stroke-width="${w}" stroke-dasharray="${dash}"/>`
 const dot=(x,y,r,col,stroke='none',width=2)=>`<circle cx="${x}" cy="${y}" r="${r}" fill="${col}" stroke="${stroke}" stroke-width="${width}"/>`
 const path=(d,fill,stroke=ink,w=3)=>`<path d="${d}" stroke="${stroke}" stroke-width="${w}" fill="${fill}"/>`
 const group=(x,y,angle,body,s=1)=>`<g transform="translate(${x} ${y}) rotate(${angle}) scale(${s})">${body}</g>`
 const ring=(x,y,r=24)=>dot(x,y,r,'none','#fff',7)+dot(x,y,r,'none',ink,2.5)
 function arrow(x,y,u,v,col=ink){
  return line(x,y,u,v,col,4)+group(u,v,Math.atan2(v-y,u-x)*180/Math.PI,path('M-10 -7L1 0L-10 7', 'none',col,4))
 }
 function hold(x,y,col,angle=0,size=1){
  return group(x,y,angle,path('M-21 3Q-22 -8 -9 -10Q10 -14 19 -5Q26 5 11 10Q-18 16 -21 3Z',col)+dot(2,0,2.4,ink)+line(-13,-4,-7,-6,'#fff9',3),size)
 }
 function trail(points,progress,col=blue,dash=''){
  let d=''
  for(let i=1;i<points.length;i++){
   const [x,y]=points[i-1],[u,v]=points[i],f=clamp(progress*(points.length-1)-i+1)
   if(f>0)d+=line(x,y,x+f*(u-x),y+f*(v-y),col,6,dash)
  }
  return d
 }
 function route(id,a,b,c){
  const pts=[[120,245],[172,193],[216,134],[315,109],[350,46]]
  let decor=[[90,99],[260,52],[348,196],[189,247],[402,118],[75,183]].map(([x,y],i)=>hold(x,y,gray,i*46,.78)).join('')
  const nodes=(list,col,turn=0)=>list.map(([x,y],i)=>hold(x,y,col,turn+i*23,.98)).join('')
  const high=(point)=>ring(...point,28)
  if(id===2){
   let other=[[370,242],[306,188],[220,84],[166,47]]
   return `<path d="M60 265H420" stroke="${ink}" stroke-width="4"/><path d="M74 258L115 176H350L393 258Z" opacity="${b*.45}" fill="${orange}"/>`+trail(pts,1,blue)+trail(other,a,orange)+nodes(pts,blue)+nodes(other,orange,60)+high(b>.4?[255,130]:a>.4?other[0]:pts[0])
    + (c>.4?line(85,222,382,222,ink,4,'10 12'):'')
  }
  let d=decor
  if(id===1){
   const down=[[350,46],[370,145],[261,189],[242,246]]
   d+=trail(pts,a)+trail(down,c,orange,'8 10')+nodes(down.slice(1),b>.2?orange:gray)
  }
  if(id===4){
   d+=trail(pts,a*.75+c*.25)+hold(254,188,orange,23)
   if(b>.15)d+=ring(254,188)+arrow(266,160,292,132)
  }
  if(id===16){
   d+=trail(pts.slice(3).reverse(),a,blue)+trail(pts.slice(1,4).reverse(),b,orange)+trail(pts.slice(0,2).reverse(),c,blue)
  }
  if(id===17||id===18){
   const alt=[pts[1],...(id===18?[[288,163]]:[]),pts[3]]
   d+=trail(pts,id===17?.25+a*.5+c*.25:1)+trail(alt,b,orange,'8 8')
   if(id===18)d+=hold(288,163,orange,18)
  }
  d+=nodes(pts,blue)
  let idx=({1:[0,2,4,4],4:[0,3,-1,4],16:[2,4,2,0],17:[1,2,3,4],18:[0,2,3,1]})[id][+(a>.5)+ +(b>.5)+ +(c>.5)]
  return d+(idx>=0?high(pts[idx]):'')
 }
 // Shoe origin is the toe contact point. The heel pivots around it.
 function shoe(x,y,angle,col=gold,flip=false,s=1){
  const body=path('M-141 -41L-160 -109L-105 -121L-90 -52Z',skin)
   +path('M-160 -101L-171 -170L-107 -178L-98 -116Q-126 -99 -160 -101',blue)
   +path('M-157 -65Q-124 -45 -102 -67L-60 -39Q-34 -28 -8 -23Q14 -16 7 -4Q-18 4 -58 0L-126 -6Q-166 -5 -164 -38Z',col)
   +path('M-162 -55L-138 -29L-113 -19L-52 -12Q-11 -9 -5 -22Q13 -20 8 -4Q-15 4 -64 0L-138 -6Q-165 -8 -164 -39Z',ink)
   +path('M-105 -63L-84 -57L-94 -27L-113 -33Z M-75 -49L-57 -38L-68 -20L-85 -27Z',ink)
   +line(-59,-7,-19,-8,'#fff',2)
  return group(x,y,angle,flip?`<g transform="scale(-1 1)">${body}</g>`:body,s)
 }
 function feet(id,a,b,c){
  let ledge=path('M56 212H425L451 290H30Z','#b5c9e6')
  if(id===10){
   let d=path('M135 207Q158 199 340 205L360 235Q280 269 112 233Z',orange)
   d+=shoe(163+60*a,153+50*a,0,gold,false,.88)
   d+=shoe(270+52*c,204-70*c,0,blue,true,.88)
   if(a<.8)d+=ring(219,196,19)
   if(b>.1)d+=arrow(259,80,204,80)
   return d+arrow(b>.45?183:306,237,b>.45?183:306,266,ink)
  }
  if(id===11){
   return group(239,194,-12,path('M-240 0H270V170H-240Z','#80adf6')+
    shoe(20,0,23-22*b)+line(-3-47*b,3,24,3,orange,7)+(c>.1?arrow(-18,20,-18,22+40*c):''))
  }
  if(id===12){
   const f=a-c
   return path('M92 234Q93 195 119 184Q154 170 204 190Q219 210 202 249L105 253Z',orange)+
    shoe(306,127+40*f,-7-2*b,gold,false,1.08)+ring(150,172,32)+
    (c>.3?arrow(83,164,83,92):b>.1?arrow(117,218,69,203):arrow(85,98,85,150))
  }
  if(id===3)return ledge+shoe(311,211,22*(a-c),gold,false,1.15)+ring(152+22*(a-c),177-57*(a-c),44)+(b>c+.2?arrow(89,154,128,118):'')
  return hold(305,234,orange,-6,2.15)+shoe(224+74*a,144+64*b,4-4*b,gold,false,1.16)
    +(b<.85?ring(295,208,19):line(269,211,308,211,blue,6))+(c>.1?arrow(329,135,329,148+47*c):'')
 }
 function palm(a,b,c){
  return path('M65 279Q110 126 240 126Q370 126 415 279Z',blue)+dot(239,214,8,ink)
   +group(245,126-45*(1-a),0,path('M-135 -116L-86 -149L-42 -61Q-12 -60 21 -51L78 -29Q110 -19 115 1Q121 17 110 18Q117 36 100 33Q90 36 83 27L39 5L-15 1Q-58 5 -76 -24Z',skin)
    +path('M10 -40L73 -18Q105 -8 110 18M10 -26L52 -9Q87 -2 100 33','none')
    +path('M-45 -21Q-19 -15 8 7L23 22Q25 35 11 33L-42 8Q-58 2 -69 -21',skin)
    +path('M-163 -123L-95 -165L-62 -94L-123 -61Z',orange))
   +(b>.05?arrow(236,146,236+75*b*(1-c),166+70*c,gold):ring(248,127,23))
 }
 function turn(a,b,c){
  const torso=path('M-80 0Q-80 -27 0 -24Q80 -27 80 0Q80 29 0 25Q-80 27 -80 0Z',orange)+dot(0,-4,34,ink)
  return path('M0 0H480V42H0Z','#b4cdf5')+hold(325,45,blue)+line(177,178,305,178,ink,3,'7 7')
    +line(305,178,305,52,gray,3,'6 6')
    +line(175-9*b,178+38*b,125,68,ink,24)+line(175-9*b,178+38*b,125,68,skin,18)+hold(123,45,orange)+dot(125,59,13,skin,ink)
    +group(240,178,-36*b,torso)
    +line(240+65*Math.cos(.628*b),178-65*Math.sin(.628*b),325,119-34*a-40*b,ink,25)
    +line(240+65*Math.cos(.628*b),178-65*Math.sin(.628*b),325,119-34*a-40*b,skin,19)
    +dot(325,119-34*a-40*b,13,skin,ink,3)
    +dot(239,173,27,ink)+(c>.1?arrow(375,172,375,136,blue):ring(325,45,24))
 }
 // Two linked segments keep hands and feet anchored while hips move.
 function limb(x,y,u,v,side,len,w,color){
  const dx=u-x,dy=v-y,d=Math.hypot(dx,dy)||1,h=side*Math.sqrt(Math.max(0,len*len-d*d/4))
  const midX=(x+u)/2-h*dy/d,midY=(y+v)/2+h*dx/d
  const draw=(col,width)=>path(`M${x} ${y}L${midX} ${midY}L${u} ${v}`,'none',col,width)
  return draw(ink,w+5)+draw(color,w)
 }
 function climber(id,a,b,c){
  let x=235,y=169,l=[174,241],r=[291,232],left=[170,67],right=[299,97],goal=[318,48]
  let wall='',mark='',sign=''
  if(id===6){
   x+=35*a;y-=14*c;l[1]-=20*b;right=[340,78];left=[193,80]
   mark=arrow(206,207,260,207)
  }
  if(id===8){
   l=[215,245];left=[209,58];r=[271-145*b,229-28*b]
   x=239+12*a-21*b
   right=[290+25*c,97-42*c];goal=[315,55]
   mark=line(209,32,215,267,ink,2,'6 6')
   if(b>.2)sign=arrow(185,263,124,263)
  }
  if(id===13){
   l=[171,225];r=[308,216];x+=21*b;y-=16*b
   right=[299+13*b,97-49*b];goal=[312,48]
   wall=path('M0 0H480L400 270H67Z','#bfd7f7','none')+ring(308,220,26)
   if(a>.2)sign=arrow(359,187,328,215)
  }
  if(id===14){
   y+=16*a-36*b;x+=14*b
   goal=[294,34];right=[299-5*b,97-63*b]
   mark=line(337,185,370,185,gray,3,'7 6')+line(337,149,370,149,gray,3,'7 6')+
   dot(355,y,7,orange,ink)+(c>.1?ring(294,34,25):'')
  }
  if(id===15){
   const stride=.56*a+.44*b
   l=[170,241];r=[245+62*stride,235-17*Math.sin(stride*Math.PI)]
   left=[178,63];right=[318+36*c,80-18*c];goal=[354,62]
   x=214+21*a+29*b;y=165-8*a
   wall=hold(307,246,orange)
   mark=ring(307,246,26)
  }
  const shoeTip=([u,v],flip)=>group(u,v,flip?-6:6,path('M-15 0Q-9 -14 1 -6L15 0Q20 7 10 8L-10 8Q-17 6 -15 0Z',gold,ink,4))
  const hip=[x,y],shoulder=[x+6,y-57]
  const startHand=id===6?[340,78]:id===15?[318,80]:id===8?[290,97]:[299,97]
  let d=wall+hold(left[0],left[1],orange)+hold(...startHand,blue)+hold(l[0],id===13?234:id===8?254:250,orange)
  if(id===15)d+=hold(245,244,orange)

  if(id!==6)d+=hold(...goal,orange)
  if(id!==8&&id!==15)d+=hold(r[0],r[1]+10,orange)

  d+=mark+limb(x+11,y,...r,-1,53,23,'#426be2')+shoeTip(r)
  d+=limb(x-11,y,...l,1,53,23,'#3457bc')+shoeTip(l,true)
  d+=limb(x-17,y-54,...left,-1,44,13,skin)+limb(x+22,y-54,...right,1,44,13,skin)
  d+=dot(...left,9,skin,ink)+dot(...right,9,skin,ink)
  d+=group(...hip,0,path('M-21 -2L-29 -40L-42 -45L-31 -66L-7 -69L19 -68L39 -60L43 -42L28 -37L24 1Q-4 8 -21 -2Z',orange)
   +path('M-9 -46L2 -55L15 -45M-7 -39L3 -47L13 -39','none','#fff',3))
  d+=dot(shoulder[0],y-80,20,skin,ink,3)+dot(x+1,y-85,20,ink)+dot(x-18,y-97,9,ink)
  d+=dot(x,y,9,'white',ink)+dot(x,y,5,orange)+sign
  return d
 }
 function draw(id,beat,poster=false){
  const f=n=>{let t=clamp((beat-n-.1)/.75);return t*t*(3-2*t)}
  const args=[f(0),f(1),f(2)]
  let drawing
  if([1,2,4,16,17,18].includes(id)) drawing=route(id,...args)
  else if([3,5,10,11,12].includes(id)) drawing=feet(id,...args)
  else if(id===7)drawing=turn(...args)
  else if(id===9)drawing=palm(...args)
  else drawing=climber(id,...args)
  const bg=backgrounds[([1,5,8,13].indexOf(id)>=0?[1,5,8,13].indexOf(id):id)%4]
  let dots=''
  for(let y=20;y<280;y+=47)for(let x=13;x<480;x+=47)dots+=dot(x,y,2.1,'#15244922')
  return `<svg aria-hidden="true" viewBox="0 0 480 286" stroke-linecap="round" stroke-linejoin="round" preserveAspectRatio="xMidYMid ${poster?'slice':'meet'}"><rect width="480" height="286" fill="${bg}"/>${dots}${drawing}</svg>`
 }
 const markup=id=>`<section class="demo" aria-label="动态示意" data-demo="${id}">
  <div class="stage">${draw(id,0)}</div>
  <div class="cue"><b>1 / 4</b><span>${guide[id-1].captions[0]}</span></div>
  <div class="player"><button class="toggle" type="button">${icon('play')}播放</button>
  <input type="range" min="0" max="1000" value="0" aria-label="演示进度">
  <button class="speed" aria-label="切换播放速度">1×</button>
  <button class="backstep" aria-label="上一步">${icon('prev')}</button><button class="forward" aria-label="下一步">${icon('next')}</button></div>
  </section>`
 let stop=()=>{}
 function bind(){
  stop()
  const el=document.querySelector('.demo')
  if(!el)return
  const id=Number(el.dataset.demo),q=s=>el.querySelector(s)
  let n=0,playing=false,speed=1,raf,last=0
  const button=q('.toggle'),range=q('input')
  function update(){
   let beat=Math.min(n/300,3),step=Math.min(3,Math.floor(beat+.41))
   q('.stage').innerHTML=draw(id,beat)
   q('.cue b').textContent=(step+1)+' / 4'
   q('.cue span').textContent=guide[id-1].captions[step]
   range.value=Math.round(n)
   range.setAttribute('aria-valuetext',`第 ${step+1} 步`)
   q('.backstep').disabled=n===0
   q('.forward').disabled=n>=900
  }
  function pause(){
   playing=false
   cancelAnimationFrame(raf)
   button.innerHTML=icon('play')+(n>=1000?'重播':'播放')
  }
  function tick(now){
   if(!playing)return
   if(now-last>=32){
    n=Math.min(1000,n+Math.min(now-last,100)*.09*speed)
    last=now
    update()
   }
   if(n>=1000)pause()
   else raf=requestAnimationFrame(tick)
  }
  stop=pause
  button.onclick=()=>{
   if(playing)return pause()
   if(n>=1000)n=0
   playing=true
   last=performance.now()
   button.innerHTML='<span aria-hidden="true">Ⅱ</span> 暂停'
   raf=requestAnimationFrame(tick)
  }
  q('.speed').onclick=()=>{speed=speed===1?.5:1;q('.speed').textContent=speed+'×'}
  function seek(value){n=value;pause();update()}
  range.oninput=()=>seek(+range.value)
  q('.backstep').onclick=()=>seek(Math.max(0,Math.ceil(n/300-1)*300))
  q('.forward').onclick=()=>seek(Math.min(900,(Math.floor(n/300)+1)*300))
  update()
 }
 return {markup,bind,poster:id=>draw(id,id===8||id===13?3:2,true)}
})()
