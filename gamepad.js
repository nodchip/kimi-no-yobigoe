// 戦闘中も親だけが入力を読む。親の設定画面を開いても決定を二重に扱わない。
;(()=>{
 if(!navigator.getGamepads||window.frameElement?.getAttribute('src')?.startsWith('battle.html'))return
 const controls='button,a[href],input[type=range],select,summary'
 let activeDoc,held,previous=[],repeatAt=0
 const outline=document.createElement('style')
 outline.textContent=`
   :root :focus:not(iframe){outline:3px solid #ffdf8e!important;outline-offset:2px!important;box-shadow:0 0 0 6px #07182bcc!important}
   :root .spot:focus span{background:#b8fff4;color:#04152a}
 `
 function stopPad(e){
   if(e&&!e.isTrusted)return
   outline.remove()
   activeDoc?.defaultView?.removeEventListener('pointerdown',stopPad,true)
   activeDoc?.defaultView?.removeEventListener('keydown',stopPad,true)
   activeDoc=null
   release()
 }
 function release(){
   if(held)held.dispatchEvent(new KeyboardEvent('keyup',{code:'Space',key:' ',bubbles:true}))
   held=null
 }
 function key(el,code){
   el.dispatchEvent(new KeyboardEvent('keydown',{code,key:code==='Space'?' ':code,bubbles:true,cancelable:true}))
 }
 function enabled(el){
   return !el.matches(':disabled')&&!el.closest('[inert],[hidden]')&&el.getClientRects().length&&getComputedStyle(el).visibility==='visible'
 }
 function adjust(el,step){
   if(el.matches('select')){
     const next=el.selectedIndex+step
     if(!el.options[next])return
     el.selectedIndex=next
     el.dispatchEvent(new Event('change',{bubbles:true}))
   }else{
     el.value=el.valueAsNumber+step*(el.id==='pan'?2:5)
     el.dispatchEvent(new Event('input',{bubbles:true}))
   }
 }
 function scroll(root,step){
   const area=root.querySelector('#lessonBody,ol,.saveList,.albumGrid,#help article,#inquiry')||
     root.scrollingElement||root
   area.scrollTop+=step*Math.max(80,area.clientHeight*.55)
 }
 function operate(button){
   const modal=document.querySelector('dialog[open]')
   const frame=!modal&&document.querySelector('iframe')
   const doc=frame?frame.contentDocument:document
   if(!doc?.body)return
   if(doc!==activeDoc){
     stopPad()
     activeDoc=doc
     doc.head.append(outline)
     doc.defaultView.addEventListener('pointerdown',stopPad,true)
     doc.defaultView.addEventListener('keydown',stopPad,true)
   }
   const stop=doc.getElementById('stopReadSkip')
   if(stop){
     if(button!==undefined)stop.click()
     else if(stop!==doc.activeElement)stop.focus()
     return
   }
   const dialog=doc.querySelector('dialog[open]')
   const help=doc.querySelector('#help:not([hidden])')
   const root=dialog||help||doc
   const battle=doc.getElementById('commands')
   const planning=battle&&!battle.hidden&&!dialog&&!help
   const current=doc.activeElement
   const selector=battle&&!dialog&&!help?'#actions button,#hit,#next,#resume,#retryArt':controls
   // 再描画で選択中のボタンが消えたら、次の場面の操作にフォーカスを移す。
   if(button===undefined&&current.matches(selector)&&root.contains(current)&&enabled(current))return
   const items=[...root.querySelectorAll(selector)].filter(enabled)
   // 探索の選択肢の間にヘッダーの操作が挟まらないようにする。
   items.sort((a,b)=>Number(!!a.closest('header'))-Number(!!b.closest('header')))
   const find=s=>items.find(el=>el.matches(s))
   const selected=items.includes(current)?current:
     find('#more,#grasp,#pan,[data-a=continue]')||items[0]
   if(selected&&selected!==current)selected.focus()
   if(button===undefined)return

   if(button===1||button===9){
     if(dialog){
       const cancel=find('#menuCancel')
       if(cancel)cancel.click()
       else if(dialog.dispatchEvent(new Event('cancel',{cancelable:true})))dialog.close()
     }else if(help)find('#close').click()
     else if(battle)doc.getElementById('hint').click()
     else (button===1&&find('[data-a=back],[data-a=visit],[data-a=map]')||find('[data-menu]'))?.click()
     return
   }
   if(button===8&&!dialog){
     if(battle){
       if(!doc.getElementById('hint').disabled)doc.getElementById('battleMix').click()
     }else find('[data-mix]')?.click()
     return
   }
   if((button===2||button===3)&&!dialog&&!help){
     if(battle){
       const practice=doc.getElementById('repeatAttack')
       if(button===2&&enabled(practice))practice.click()
     }else find(button===2?'#log,[data-a=log]':'#save,#load,[data-a=record]')?.click()
     return
   }
   if(!selected)return
   if(button===0){
     // Space と同じ押下・解放で、会話の長押しと最終戦の波に対応する。
     if(selected.matches('#hit,#more')){
       held=doc.body
       key(selected,'Space')
     }else if(selected.id==='pan')find('[data-a=shoot]').click()
     else if(selected.matches('select'))adjust(selected,selected.selectedIndex+1===selected.length?-selected.selectedIndex:1)
     else selected.click()
     return
   }
   const step=[4,12,14].includes(button)?-1:1
   const shoulder=button===4||button===5
   const horizontal=button===14||button===15
   if(!shoulder&&button<12)return
   if((horizontal||shoulder)&&(planning||find('.albumView button'))){
     key(selected,step<0?'ArrowLeft':'ArrowRight')
   }else if(shoulder||items.length===1){
     scroll(root,step)
   }else if(horizontal&&selected.matches('input,select')){
     adjust(selected,step)
   }else{
     items[(items.indexOf(selected)+step+items.length)%items.length].focus()
   }
 }

 function read(){
   const pad=Array.from(navigator.getGamepads()).find(p=>p?.mapping==='standard'&&p.connected!==false)
   if(!pad)return []
   const buttons=pad.buttons.map(b=>b.pressed)
   const [x,y]=pad.axes
   if(Math.abs(x)>Math.abs(y)){
     if(Math.abs(x)>.55)buttons[x<0?14:15]=true
   }else if(Math.abs(y)>.55)buttons[y<0?12:13]=true
   return buttons
 }
 function poll(now){
   let down
   try{down=read()}catch{stopPad();return}
   requestAnimationFrame(poll)
   // 戦闘の iframe が削除された直後は、親の「次へ」に戻すまで hasFocus() が偽になる。
   if(activeDoc&&activeDoc!==document&&!document.hidden&&!document.querySelector('iframe'))operate()
   if(!down.length||document.hidden||!document.hasFocus()){
     if(activeDoc)stopPad()
     previous=down
     return
   }
   if(!down[0])release()
   let button=[0,1,2,3,8,9,4,5,12,13,14,15].find(i=>down[i]&&!previous[i])
   if(button!==undefined)repeatAt=now+360
   else if(now>=repeatAt){
     button=[12,13,14,15,4,5].find(i=>down[i])
     if(button!==undefined)repeatAt=now+110
   }
   previous=down
   if(activeDoc||button!==undefined)operate(button)
 }
 window.addEventListener('blur',release)
 document.addEventListener('visibilitychange',release)
 // 章をまたいで押し続けた決定ボタンで、次の章の冒頭を送らない。
 try{previous=read()}catch{return}
 requestAnimationFrame(poll)
})()
