// Merge validated snapshots by session ID. Missing entries are deletions only
// when the session was already present at the last successful sync.
const reconcile=(base,local,remote)=>{
 // PostgreSQL JSONB can return the properties in a different order.
 const canonical=(_,value)=>value&&typeof value==='object'&&!Array.isArray(value)
  ?Object.fromEntries(Object.keys(value).sort().map(key=>[key,value[key]])):value
 const index=rows=>new Map(rows.map(row=>{
  const {id,...data}=row
  return [id,{row,text:JSON.stringify(data,canonical)}]
 }))
 const previous=index(base),here=index(local),there=index(remote)
 const merged=new Map(),copies=[]
 let conflicts=0
 function resolve(id){
  const start=previous.get(id),left=here.get(id),right=there.get(id)
  if(left?.text===right?.text)return right
  if(left?.text===start?.text)return right
  if(right?.text===start?.text)return left
  if(!left||!right){
   // Deletion raced an edit. Keep the edit so the user can decide.
   conflicts++
   return left||right
  }
  // Both copies changed. Choose the same primary on either device.
  const [keep,extra]=left.text<right.text?[left,right]:[right,left]
  copies.push(extra)
  return keep
 }
 // Keep server order for existing records and prepend new local entries.
 for(const id of here.keys())if(!there.has(id)){
  const item=resolve(id)
  if(item)merged.set(id,item)
 }
 for(const id of there.keys()){
  const item=resolve(id)
  if(item)merged.set(id,item)
 }
 for(const {row,text} of copies){
  // A remote write can succeed just before a connection drops. A deterministic
  // copy ID avoids duplicating the conflict when retrying from the old base.
  let hash=2166136261
  const key=row.id+'|'+text
  for(let i=0;i<key.length;i++)hash=Math.imul(hash^key.charCodeAt(i),16777619)
  const prefix='conflict-'+(hash>>>0).toString(16)
  let id=prefix,n=0
  // Compare the entire record on hash collisions; never overwrite another row.
  while(merged.has(id)&&merged.get(id).text!==text)id=prefix+'-'+(++n)
  if(merged.has(id))continue
  merged.set(id,{row:{...row,id},text})
  conflicts++
 }
 return {records:Array.from(merged.values(),item=>item.row),conflicts}
}
