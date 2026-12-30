window.saves=(()=>{
 const chapters=['プロローグ',...Array.from('一二三四五六七八',n=>'第'+n+'章')]
 const slots=['auto','1','2','3']
 const specialPages={map:1,visit:1,camera:1,mix:1,observe:1,listen:2,road:3,choice:4,inquiry:5,credits:8}
 const date=new Intl.DateTimeFormat('ja-JP',{year:'numeric',month:'2-digit',day:'2-digit',hour:'2-digit',minute:'2-digit'})
 const dialog=document.createElement('dialog')
 let local,onTitle,current,failedLoad,writeFailed=false
 const key=slot=>'kimi-no-yobigoe.save.v1.'+(local?'':'trial.')+slot
 const notify=()=>document.dispatchEvent(new Event('savechange'))

 function valid(data){
   if(!data)return false
   const {chapter,label,time,state}=data
   if(!Number.isInteger(chapter)||chapter<0||chapter>(local?8:0))return false
   if(typeof label!=='string'||!label.trim()||!Number.isSafeInteger(time)||isNaN(new Date(time)))return false
   if(!state||typeof state!=='object'||Array.isArray(state))return false
   if(chapter===0)return Number.isSafeInteger(state.index)&&state.index>=0
   return typeof state.page==='string'&&(['intro','end','finish','battle'].includes(state.page)||specialPages[state.page]===chapter)
     &&Number.isSafeInteger(state.step)&&state.step>=0
     &&[undefined,'','stay','chase','film','witness'].includes(state.startRoute)
     &&[undefined,'','apart','beside'].includes(state.distance)
 }
 function read(slot){
   let raw
   try{raw=localStorage.getItem(key(slot))}
   catch{return {slot,broken:true,unavailable:true}}
   if(raw===null)return null
   try{
     const data=JSON.parse(raw)
     if(valid(data)&&failedLoad!==slot+':'+data.time)return {...data,slot}
   }catch{}
   return {slot,broken:true}
 }
 function latest(){
   return slots.map(read).filter(data=>data&&!data.broken).sort((a,b)=>b.time-a.time)[0]??null
 }
 function write(slot){
   try{
     localStorage.setItem(key(slot),JSON.stringify({...current,time:Date.now()}))
     writeFailed=false
     return true
   }catch{writeFailed=true;return false}
 }
 function record(data){
   current=valid({...data,time:Date.now()})?data:null
   return !!current&&write('auto')
 }
 function pending(){
   const query=new URLSearchParams(location.search)
   const slot=query.get('load')
   if(!slots.includes(slot))return null
   const data=read(slot)
   if(!data||data.broken)return null
   const station=local&&location.pathname.endsWith('/station.html')
   if(station?data.chapter===0||String(data.chapter)!==query.get('chapter'):data.chapter!==0)return null
   return data
 }
 function navigate(data){
   const {chapter,state,slot}=data
   const path=local?(chapter?'station.html':'prologue.html'):location.pathname
   const query=new URLSearchParams()
   if(local&&(chapter||state.fullChapter))query.set('chapter',chapter||1)
   if(chapter&&state.startRoute)query.set('route',state.startRoute)
   if(chapter&&state.distance)query.set('distance',state.distance)
   if(chapter===8&&state.previewAnswer==='own')query.set('answer','own')
   if(state.sound===false)query.set('sound','off')
   if(slot)query.set('load',slot)
   location.replace(path+(query.size?'?'+query:''))
 }
 function resume(){
   const data=latest()
   if(data)navigate(data)
 }
 function loadFailed(data){
   const source=new URLSearchParams(location.search)
   const query=new URLSearchParams()
   if(local&&source.has('chapter'))query.set('chapter',1)
   if(source.get('sound')==='off')query.set('sound','off')
   query.set('loadFailed',data?data.slot+':'+data.time:'missing')
   location.replace((local?'prologue.html':location.pathname)+'?'+query)
 }

 function setup(options){
   local=options.local
   onTitle=options.onTitle
   const style=document.createElement('style')
   style.textContent=`
    #saveDialog{width:min(94vw,760px);max-width:96vw;max-height:94dvh;padding:0;color:#f6f9ff;font:clamp(14px,1.3vw,17px)/1.5 system-ui,sans-serif;background:radial-gradient(ellipse at 15% 0%,#143851,#041225 90%);border:1px solid #8db9cf77;border-radius:14px;box-shadow:0 15px 60px #0006;overscroll-behavior:contain}
    #saveDialog::backdrop{background:#020816b3}
    #saveDialog[open]{display:flex;flex-direction:column}
    #saveDialog [hidden]{display:none!important}
    #saveDialog h2{margin:0;color:#b8fff4;font:600 clamp(18px,2vw,24px) var(--serif);letter-spacing:.12em}
    #saveDialog .saveBar,#saveDialog [data-slot]{display:flex;align-items:center;gap:.6em;padding:clamp(8px,2dvh,18px) clamp(14px,3vw,32px)}
    #saveDialog .saveBar{justify-content:space-between;flex-wrap:wrap}
    #saveDialog button{flex:none;font:14px system-ui;min-height:40px;padding:6px 1em;border:1px solid #b8fff466;border-radius:22px;background:#04112188}
    #saveDialog button:enabled:hover{background:#23506b;color:#b8fff4}
    #saveDialog button:disabled{opacity:.46;cursor:default}
    #saveDialog .saveList{overflow:auto;border-block:1px solid #8db9cf55}
    #saveDialog [data-slot]+[data-slot]{border-top:1px solid #8db9cf33}
    #saveDialog [data-slot=auto]{background:#8ad8cd0a}
    #saveDialog strong{color:#b8fff4;font-size:.9em;letter-spacing:.08em;min-width:3.5em}
    #saveDialog .saveInfo{flex:1;min-width:0;overflow-wrap:anywhere}
    #saveDialog small{display:block;color:#c1d6e5;font-size:13px;font-variant-numeric:tabular-nums}
    #saveDialog [role=status]{color:#ffda9c;font-size:.9em}
    #saveDialog .saveConfirm{text-align:center;padding:2em 1em}
    #saveDialog .saveConfirm button{margin:1.5em .25em 0}
    @media(max-width:540px){
      #saveDialog [data-slot]{flex-wrap:wrap;gap:.4em}
      #saveDialog .saveInfo{flex-basis:calc(100% - 5em)}
      #saveDialog [data-slot] button:first-of-type,#saveDialog button[hidden]+button{margin-left:auto}
    }
    @media(max-height:500px){
      #saveDialog .saveBar,#saveDialog [data-slot]{padding-block:5px}
      #saveDialog button{min-height:34px;padding-block:3px}
    }`
   document.head.append(style)
   dialog.id='saveDialog'
   dialog.setAttribute('aria-labelledby','saveHeading')
   dialog.onclose=notify
   document.body.append(dialog)
   const url=new URL(location.href)
   if(onTitle()&&url.searchParams.has('loadFailed')){
     failedLoad=url.searchParams.get('loadFailed')
     url.searchParams.delete('loadFailed')
     history.replaceState(null,'',url)
     open('セーブデータを読み込めませんでした。')
   }
 }
 function open(message=''){
   if(dialog.open)return
   const playing=!onTitle()
   dialog.innerHTML=`
    <div class="saveBar"><h2 id="saveHeading"></h2><button autofocus>戻る</button></div>
    <div class="saveList"></div>
    <div class="saveBar"><span role="status"></span><button>タイトルへ</button></div>`
   const [bar,list,foot]=dialog.children
   const [status,title]=foot.children
   bar.firstElementChild.textContent=playing?'セーブ・ロード':'ロード'
   const back=bar.querySelector('button')
   dialog.onkeydown=e=>{
     e.stopPropagation()
     // ブラウザーによっては dialog の cancel イベントを取り消せない。
     if(e.key==='Escape'){
       e.preventDefault()
       if(!e.repeat)back.click()
     }
   }
   title.hidden=!playing
   title.onclick=()=>navigate({chapter:0,state:{fullChapter:true,sound:current?.state.sound}})
   function show(message='',focusSlot){
     let readFailed=false
     list.replaceChildren()
     foot.hidden=false
     back.onclick=()=>dialog.close()
     dialog.oncancel=null
     for(const slot of slots){
       const data=read(slot)
       const row=document.createElement('div')
       row.dataset.slot=slot
       row.setAttribute('role','group')
       row.innerHTML='<strong></strong><div class="saveInfo"></div><button>セーブ</button><button>ロード</button>'
       const [name,info,save,load]=row.children
       name.textContent=slot==='auto'?'自動':'0'+slot
       row.setAttribute('aria-label',name.textContent)
       save.setAttribute('aria-label',name.textContent+' にセーブ')
       load.setAttribute('aria-label',name.textContent+' をロード')
       if(!data)info.textContent='空き'
       else if(data.unavailable){
         readFailed=true
         info.textContent='保存先を確認できません'
       }else if(data.broken)info.textContent='読み込めないデータ'
       else{
         info.textContent=chapters[data.chapter]+'　'+data.label
         const stamp=document.createElement('small')
         stamp.textContent=date.format(data.time)
         info.append(stamp)
       }
       load.disabled=!data||data.broken
       // 一覧や上書き確認の表示中に、別のタブで保存された可能性がある。
       const changed=()=>{
         if(JSON.stringify(read(slot))===JSON.stringify(data))return false
         show('保存先を再確認してください。',slot)
         return true
       }
       load.onclick=()=>{if(!changed())navigate(data)}
       save.hidden=!playing||slot==='auto'
       save.disabled=!current||!!data?.unavailable
       const commit=()=>{
         if(changed())return
         show(write(slot)?name.textContent+' にセーブしました。':'セーブできませんでした。',slot)
       }
       save.onclick=()=>{
         if(!data)return commit()
         list.innerHTML='<div class="saveConfirm" role="group" aria-labelledby="saveQuestion"><div id="saveQuestion"></div><button>キャンセル</button><button>上書きする</button></div>'
         foot.hidden=true
         const [question,cancel,overwrite]=list.firstElementChild.children
         question.textContent=name.textContent+' のデータを上書きしますか？'
         question.after(info)
         cancel.onclick=back.onclick=()=>show('',slot)
         dialog.oncancel=e=>{e.preventDefault();cancel.click()}
         overwrite.onclick=commit
         cancel.focus()
       }
       list.append(row)
       if(slot===focusSlot)save.focus()
     }
     const destination=location.protocol==='yobigoe:'?'このPC':'このブラウザー'
     status.textContent=message||(readFailed||writeFailed?destination+'に保存できません。':playing&&!current?'今はセーブできません。':destination+'に保存されます。')
   }
   show(message)
   dialog.showModal()
   notify()
 }
 return {setup,latest,resume,open,pending,loadFailed,record,isOpen:()=>dialog.open}
})()
