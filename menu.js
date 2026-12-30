// 会話・探索中の共通メニュー。選択した画面に移る前に閉じる。
window.gameMenu=(()=>{
 const panel=document.createElement('dialog')
 panel.id='gameMenu'
 panel.setAttribute('aria-labelledby','menuHeading')
 panel.innerHTML=`<section>
   <div><h2 id="menuHeading">メニュー</h2><button id="menuBack" autofocus>閉じる</button></div>
   <nav>
    <button id="menuSave">セーブ・ロード</button><button id="menuLog">バックログ</button>
    <button id="menuRead">既読スキップ</button><button id="menuSettings">設定</button>
    <button id="menuJump"></button><button id="menuTitle">タイトルへ</button>
   </nav>
   <small>既読スキップは未読の文章や操作の前で止まります。</small>
   <div id="menuConfirm" hidden><p>タイトルに戻りますか？</p>
    <button id="menuCancel">キャンセル</button><button id="menuLeave">タイトルへ</button>
   </div>
 </section>`
 document.body.append(panel)
 const get=id=>panel.querySelector('#menu'+id)
 const notify=()=>document.dispatchEvent(new Event('menuchange'))
 const close=()=>panel.close()
 function confirm(show){
   panel.querySelector('nav').hidden=panel.querySelector('small').hidden=show
   get('Confirm').hidden=!show
   if(panel.open)get(show?'Cancel':'Title').focus()
 }
 function open(){
   if(document.querySelector('dialog[open]'))return
   const skip=document.querySelector('[data-a=skip]')
   get('Jump').hidden=!(skip||gameMenu.jump&&!document.getElementById('more').hidden)
   get('Jump').textContent=skip?.textContent||'次の操作まで進む'
   get('Jump').onclick=()=>{close();if(skip)skip.click();else gameMenu.jump()}
   get('Save').hidden=!document.querySelector('#save,[data-a=record]')
   get('Read').disabled=!readSkip.available()
   confirm(false)
   panel.showModal()
   notify()
 }
 get('Back').onclick=close
 get('Save').onclick=()=>{close();saves.open()}
 get('Log').onclick=()=>{close();backlog.open()}
 get('Settings').onclick=()=>{close();soundSettings.open()}
 get('Read').onclick=()=>{
   close()
   document.dispatchEvent(new Event('manualreading'))
   readSkip.start()
 }
 get('Title').onclick=()=>confirm(true)
 get('Cancel').onclick=()=>confirm(false)
 get('Leave').onclick=()=>{
   const url=new URL(location.href)
   const station=url.pathname.endsWith('/station.html')
   const full=station||url.searchParams.get('chapter')==='1'
   const muted=station?document.querySelector('[data-a=sound]').textContent==='音 OFF':document.getElementById('sound').getAttribute('aria-pressed')==='false'
   if(station)url.pathname=url.pathname.replace(/station\.html$/,'prologue.html')
   url.search=''
   if(full)url.searchParams.set('chapter','1')
   if(muted)url.searchParams.set('sound','off')
   location.replace(url)
 }
 panel.onclose=notify
 panel.onclick=e=>{if(e.target===panel)close()}
 document.addEventListener('click',e=>{if(e.target.closest('[data-menu]'))open()})
 document.addEventListener('keydown',e=>{
   if(e.key!=='Escape'||e.repeat||document.querySelector('dialog[open]'))return
   const button=document.querySelector('[data-menu]')
   if(!button?.getClientRects().length||button.closest('[inert]'))return
   e.preventDefault()
   open()
 })
 return {open,isOpen:()=>panel.open}
})()
