window.soundSettings=(()=>{
 const key='kimi-volume-v1'
 const labels={music:'BGM',effect:'効果音',rain:'環境音'}
 const levels={music:100,effect:100,rain:100}
 try{
   const saved=JSON.parse(localStorage.getItem(key))
   for(const id in labels){
     const value=saved?.[id]
     if(Number.isInteger(value)&&value>=0&&value<=100)levels[id]=value
   }
 }catch{}
 const buses=new Map()
 let muted=false
 function level(id){return muted?0:levels[id]/100}
 function mute(value){
   muted=value
   // 音源ごとのフェードを待たずに残響も消す。設定値は保持する。
   for(const [ctx,group] of buses)for(const id in group){
     group[id].gain.setTargetAtTime(level(id),ctx.currentTime,.003)
   }
 }
 function output(ctx,id){
   if(!buses.has(ctx)){
     buses.set(ctx,{})
     ctx.addEventListener('statechange',()=>{
       if(ctx.state==='closed')buses.delete(ctx)
     })
   }
   const group=buses.get(ctx)
   if(!group[id]){
     const node=group[id]=ctx.createGain()
     node.gain.value=level(id)
     node.connect(ctx.destination)
   }
   return group[id]
 }
 function media(element,id,base){
   const sync=()=>{element.volume=base*levels[id]/100}
   sync()
   document.addEventListener('volumeadjust',sync)
   return ()=>document.removeEventListener('volumeadjust',sync)
 }
 const panel=document.createElement('dialog')
 panel.id='mixPanel'
 panel.setAttribute('aria-labelledby','mixHeading')
 panel.innerHTML='<form method="dialog"><div><h2 id="mixHeading">設定</h2><button>閉じる</button></div>'+
   Object.entries(labels).map(([id,name])=>'<label>'+name+'<input type="range" aria-label="'+name+'" name="'+id+'" value="'+levels[id]+'"><output>'+levels[id]+'%</output></label>').join('')+
   '<label>自動送りの速さ<select id="autoRate"><option value=".75">ゆっくり</option><option value="1" selected>標準</option><option value="1.5">速い</option></select></label>'+
   '<label>戦闘速度<select id="battleRate"><option value="1">×1.0</option><option value=".75">×0.75</option><option value=".5">×0.5</option></select></label>'+
   '<div><small></small><button type="button">初期値に戻す</button></div></form>'
 document.body.append(panel)
 const desktop=location.protocol==='yobigoe:'&&window.top.gameWindow
 async function syncDisplay(value){
   display.value=await desktop.fullscreen(value)?'full':'window'
 }
 let display
 if(desktop){
   panel.querySelector('form').lastElementChild.insertAdjacentHTML('beforebegin','<label>画面表示<select id="displayMode"><option value="window">ウィンドウ</option><option value="full">フルスクリーン</option></select></label>')
   display=panel.querySelector('#displayMode')
   const refresh=()=>{if(panel.open)syncDisplay()}
   window.top.addEventListener('display-change',refresh)
   if(window!==window.top)window.addEventListener('pagehide',()=>window.top.removeEventListener('display-change',refresh))
 }
 const autoRate=panel.querySelector('#autoRate'),battleRate=panel.querySelector('#battleRate')
 function restoreRate(select,fallback='1'){
   let value
   try{value=localStorage.getItem('kimi-'+select.id)}catch{}
   select.value=value||fallback
   if(!select.value)select.value='1'
   return select.value
 }
 restoreRate(autoRate)
 restoreRate(battleRate)
 function changeRate(select){
   try{localStorage.setItem('kimi-'+select.id,select.value)}
   catch{panel.querySelector('small').textContent='設定を保存できません'}
   document.dispatchEvent(new Event('ratechange'))
 }
 function bindSpeed(control){
   control.value=battleRate.value
   control.onchange=()=>{
     battleRate.value=control.value
     changeRate(battleRate)
   }
 }
 panel.onchange=e=>{
   if(e.target===display)syncDisplay(display.value==='full')
   else if(e.target.matches('select'))changeRate(e.target)
 }
 function apply(){
   for(const input of panel.querySelectorAll('input')){
     const id=input.name
     levels[id]=input.valueAsNumber
     input.nextElementSibling.value=input.value+'%'
     for(const [ctx,group] of buses)group[id]?.gain.setTargetAtTime(level(id),ctx.currentTime,.012)
   }
   document.dispatchEvent(new Event('volumeadjust'))
   try{localStorage.setItem(key,JSON.stringify(levels))}
   catch{panel.querySelector('small').textContent='設定を保存できません'}
 }
 panel.oninput=e=>{if(e.target.matches('input'))apply()}
 panel.querySelector('[type=button]').onclick=()=>{
   for(const input of panel.querySelectorAll('input'))input.value=100
   autoRate.value=battleRate.value='1'
   if(desktop)syncDisplay(false)
   changeRate(autoRate)
   changeRate(battleRate)
   apply()
 }
 panel.onclick=e=>{if(e.target===panel)panel.close()}
 const notify=()=>document.dispatchEvent(new Event('mixchange'))
 panel.onclose=notify
 function open(){
   const on=document.querySelector('#cover:not([hidden]) #listen')||document.querySelector('#sound')
   const muted=on?on.getAttribute('aria-pressed')==='false':document.querySelector('[data-a=sound]')?.textContent==='音 OFF'
   panel.querySelector('small').textContent=muted?'音 OFF 設定中':''
   if(desktop)syncDisplay()
   panel.showModal()
   notify()
 }
 document.addEventListener('click',e=>{if(e.target.closest('[data-mix]'))open()})
 function createContext(){
   if(!window.AudioContext)return null
   try{return new AudioContext()}
   catch(error){console.warn('音声を開始できませんでした。',error);return null}
 }
 return {createContext,output,mute,media,open,isOpen:()=>panel.open,bindSpeed,
   restoreSpeed:value=>restoreRate(battleRate,value),
   get speed(){return battleRate.value},get autoRate(){return Number(autoRate.value)}}
})()

// 各ページで一曲だけ選ぶ。同じ場面の台詞送りで、曲を頭に戻さない。
window.score=(()=>{
 let active
 const themeLevel=.5
 // 通常戦は終止部で調が明るくなる手前から、冒頭の同じ拍へ戻る。
 const loopEnds={duel:39.08,dawn:54.75}
 async function play(ctx,name){
   if(!ctx)name=''
   if(active?.name===name&&active?.ctx===ctx)return
   if(active){
     const {source,gain,ctx:old}=active
     active=null
     if(source&&old.state!=='closed'){
       gain.gain.setTargetAtTime(0,old.currentTime,.14)
       source.stop(old.currentTime+.8)
     }
   }
   if(!name)return
   const cue=active={ctx,name}
   const file=name==='theme'?'footsteps':'score-'+name
   try{
     const response=await fetch('art/'+file+'.mp3')
     if(!response.ok)throw Error(response.status)
     const bytes=await response.arrayBuffer()
     if(active!==cue)return
     const clip=await ctx.decodeAudioData(bytes)
     if(active!==cue||ctx.state==='closed')return
     const source=cue.source=ctx.createBufferSource()
     const gain=cue.gain=ctx.createGain()
     source.loop=Object.hasOwn(loopEnds,name)
     if(source.loop)source.loopEnd=Math.min(clip.duration,loopEnds[name])
     if(name==='duel'){
       source.loopStart=source.loopEnd-240/7
       const end=Math.round(source.loopEnd*clip.sampleRate)
       const start=Math.round(source.loopStart*clip.sampleRate)
       const fade=Math.round(.14*clip.sampleRate)
       for(let c=0;c<clip.numberOfChannels;c++){
         const data=clip.getChannelData(c)
         for(let i=1;i<=fade;i++){
           const a=i/fade*Math.PI/2
           data[end-i]=data[end-i]*Math.sin(a)+data[start-i]*Math.cos(a)
         }
       }
     }
     source.buffer=clip
     const level=name==='theme'?themeLevel:source.loop?.37:.42
     gain.gain.value=0
     gain.gain.setTargetAtTime(level,ctx.currentTime,.075)
     source.connect(gain).connect(soundSettings.output(ctx,'music'))
     source.start()
     source.onended=()=>{cue.source=cue.gain=null}
   }catch(error){
     if(active===cue){
       active=null
       console.warn('劇伴を読み込めませんでした',file,error)
     }
   }
 }
 // 戦闘中の操作は親ページまで伝播しない。戦闘から再開した場合にも音声を有効にする。
 function enableOnInput(target,ctx){
   if(ctx?.state!=='suspended')return
   const resume=()=>{if(ctx.state==='suspended')ctx.resume()}
   for(const event of ['keydown','pointerdown','touchend'])target.addEventListener(event,resume,{once:true})
 }
 return {play,enableOnInput,themeLevel}
})()
