const holds=(()=>{
 const rocks='<span class="holdRocks" aria-hidden="true"><i></i><i></i><i></i></span>'
 function html(label='',compact=false){
  const text=String(label).replaceAll('&','&amp;').replaceAll('<','&lt;').replaceAll('>','&gt;')
  const role=compact?(text?'':' role="img"'):' role="status"'
  return `<span class="holdLoader${compact?' holdInline':''}"${role}${text?'':' aria-label="加载中"'}>${rocks}${text}</span>`
 }
 return {html}
})()
