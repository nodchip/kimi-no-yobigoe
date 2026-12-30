// OS のキーリピート速度に依存せず、会話の「次へ」だけを送る。
function enableSpaceHold(canRead){
 let timer
 function cancel(){clearTimeout(timer)}
 function ready(){
   const next=document.getElementById('more')
   return next&&!next.hidden&&!next.disabled&&canRead()&&!document.hidden&&!document.querySelector('dialog[open]')
 }
 function schedule(delay){
   const card=document.getElementById('timeline')
   timer=setTimeout(()=>{
     if(!ready())return
     document.getElementById('more').click()
     if(ready())schedule(250)
   },card&&!card.hidden?950:delay)
 }
 document.addEventListener('keydown',e=>{
   if(e.code!=='Space'||e.ctrlKey||e.altKey||e.metaKey||!ready())return
   if(e.target.closest('button:not(#more),a,input,select,textarea'))return
   e.preventDefault()
   e.stopImmediatePropagation()
   if(e.repeat)return
   cancel()
   document.getElementById('more').click()
   if(ready())schedule(450)
 },true)
 document.addEventListener('keyup',e=>{if(e.code==='Space')cancel()},true)
 for(const type of ['visibilitychange','backlogchange','pointerdown'])document.addEventListener(type,cancel)
 window.addEventListener('blur',cancel)
}

// 文末、読点、文節の順に折り返す。短い呼びかけや語尾だけが一行に残る読点は避ける。
function setDialogue(element,text){
 const dialogue=element.closest('#say')||element
 dialogue.classList.toggle('thought',text.startsWith('〈'))
 function group(...parts){
   const span=document.createElement('span')
   span.append(...parts)
   return span
 }
 const sentences=text.split(/(?<=。|[！？]　)(?![」』〉）])/u)
 element.replaceChildren(...sentences.map(sentence=>{
   const parts=sentence.split(/(?<=.{5}、)(?=.{6})/u)
   return parts.length===1?group(sentence):group(...parts.map(part=>group(part)))
 }))
}

window.backlog=(()=>{
 const dialog=document.createElement('dialog')
 dialog.id='backlogDialog'
 dialog.setAttribute('aria-labelledby','backlogTitle')
 dialog.innerHTML=`
   <div><h2 id="backlogTitle">バックログ</h2><button type="button">閉じる</button></div>
   <ol tabindex="0" autofocus aria-label="会話の履歴"></ol>`
 const list=dialog.querySelector('ol')
 dialog.querySelector('button').onclick=()=>dialog.close()
 // 本文をドラッグして枠の外で指を離しても閉じない。
 function outside(event){
   const r=dialog.getBoundingClientRect()
   return event.clientX<r.left||event.clientX>=r.right||event.clientY<r.top||event.clientY>=r.bottom
 }
 let fromOutside=false
 dialog.onpointerdown=event=>{fromOutside=outside(event)}
 dialog.onclick=event=>{
   if(fromOutside&&event.target===dialog&&outside(event))dialog.close()
   fromOutside=false
 }
 const notify=()=>document.dispatchEvent(new Event('backlogchange'))

 const entries=[]
 function add(speaker,text){
   if(!text)return
   entries.push([speaker,text])
   if(dialog.open)render(speaker,text)
 }
 function render(speaker,text){
   const line=document.createElement('li')
   setDialogue(line,text)
   if(speaker){
     const name=document.createElement('strong')
     name.textContent=speaker
     line.prepend(name)
   }
   list.append(line)
 }
 function open(trigger=document.activeElement){
   if(dialog.open)return
   if(!dialog.isConnected)document.body.append(dialog)
   list.replaceChildren()
   for(const [speaker,text] of entries)render(speaker,text)
   dialog.onclose=()=>{
     if(dialog.open)return
     list.replaceChildren()
     // 開いたボタンにフォーカスが戻ると、次の Space で再び開いてしまう。
     trigger?.blur()
     notify()
   }
   dialog.showModal()
   list.scrollTop=list.scrollHeight
   notify()
 }
 return {add,open,isOpen:()=>dialog.open,clear(){entries.length=0;list.replaceChildren()}}
})()

window.readSkip=(()=>{
 const button=document.createElement('button')
 button.type='button'
 button.id='stopReadSkip'
 button.textContent='既読スキップを停止'
 button.style.cssText='position:fixed;z-index:10;top:calc(3dvh + 50px);left:50%;transform:translateX(-50%);min-height:40px;padding:0 16px;border:1px solid #b8fff488;border-radius:22px;background:#04152aee;color:#b8fff4;font:14px system-ui;white-space:nowrap'
 let current,read=false,timer

 function cancel(){
   clearTimeout(timer)
   button.remove()
 }
 function stop(){
   cancel()
   current=null
   read=false
 }
 function show(chapter,scene,speaker,text){
   // 表示前の状態を保ち、初読の行を再描画しても飛ばさない。
   const key='kimi-no-yobigoe.read.v1.'+JSON.stringify([chapter,scene,speaker,text])
   if(current===key)return
   current=key
   read=false
   try{
     read=localStorage.getItem(key)==='1'
     if(!read)localStorage.setItem(key,'1')
   }catch{} // 保存できない環境でも通常の送りは使える。
   if(!read)cancel()
 }
 function available(){
   const next=document.getElementById('more')
   return read&&!!next&&!next.disabled&&!next.closest('[hidden],[inert]')
 }
 function schedule(){
   clearTimeout(timer)
   const card=document.getElementById('timeline')
   timer=setTimeout(()=>{
     if(!available()||document.hidden||document.querySelector('dialog[open]'))return cancel()
     const previous=current
     document.getElementById('more').click()
     // 次の行で show が呼ばれたときだけ継続する。
     if(current===previous||!available())return cancel()
     if(button.isConnected)schedule()
   },card&&!card.hidden?950:160)
 }
 function start(){
   if(!available()||document.hidden||document.querySelector('dialog[open]'))return
   document.body.append(button)
   schedule()
 }
 button.onclick=cancel
 for(const type of ['pointerdown','keydown','wheel','visibilitychange','backlogchange']){
   document.addEventListener(type,cancel,true)
 }
 window.addEventListener('blur',cancel)
 return {show,stop,start,available}
})()
