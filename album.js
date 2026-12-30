// アルバムには本編で表示できた原画だけを、各章で初めて見た順に残す。
window.album=(()=>{
 const chapters=['プロローグ']
 const totals=[28]
 const positions=['0% 0%','100% 0%','0% 100%','100% 100%']
 const key='kimi-no-yobigoe.album.v1'
 function read(){
   try{
     const saved=JSON.parse(localStorage.getItem(key))
     return chapters.map((_,i)=>Array.isArray(saved?.[i])?saved[i].filter(id=>typeof id==='string'&&/^[a-z0-9-]+(?:#[0-3])?$/.test(id)):[])
   }catch{
     return chapters.map(()=>[])
   }
 }
 function save(chapter,id){
   const pages=read()
   if(pages[chapter].includes(id))return
   pages[chapter].push(id)
   try{localStorage.setItem(key,JSON.stringify(pages))}catch{} // 保存できない環境でも本編を続行する。
 }
 function recordPrologue(image){
   save(0,image.src.split('/').pop().split('.')[0])
 }
 function paint(element,id){
   const [name,corner]=id.split('#')
   element.style.background='url("art/'+name+'.webp") '+(corner===undefined?'center/cover':positions[corner]+'/201% 201%')+' no-repeat'
 }
 function setup(button,local){
   const style=document.createElement('style')
   style.textContent=`
    #albumDialog button:hover{background-color:#1e4961;color:var(--ice)}
    #albumDialog{width:100vw;height:100dvh;max-width:none;max-height:none;border:0;margin:0;padding:0;color:#fff;background:radial-gradient(ellipse at 15% 0%,#143851,#041225 70%);font-size:clamp(14px,1.15vw,18px)}
    #albumDialog::backdrop{background:#030915}
    #albumDialog .albumBar{display:flex;align-items:center;gap:1em;justify-content:space-between}
    #albumDialog .albumPage{width:min(92%,1400px);height:100%;margin:auto;display:flex;flex-direction:column;padding-top:clamp(10px,4dvh,50px);gap:clamp(8px,2dvh,25px)}
    #albumDialog h2{margin:0;font:500 clamp(21px,2.2vw,36px)/1.5 var(--serif);letter-spacing:.2em}
    #albumDialog button{min-height:42px;padding:0 1.15em;border-radius:24px;background:#04152a8c;border:1px solid #b8fff456;letter-spacing:.08em}
    #albumDialog .albumTabs{display:grid;grid-template-columns:repeat(9,1fr);gap:.45em}
    #albumDialog .albumTabs button{padding:.3em 0;letter-spacing:.04em;border-radius:12px}
    #albumDialog .albumTabs small{display:block;font-size:.85em;letter-spacing:.06em}
    #albumDialog button[aria-pressed=true]{color:#04152a;background:var(--ice)}
    #albumDialog .albumStatus{display:flex;flex-wrap:wrap;column-gap:1em;color:var(--ice);letter-spacing:.05em}
    #albumDialog .albumStatus span{color:#d1edfa}
    #albumDialog .albumGrid{display:grid;grid-template-columns:repeat(auto-fill,minmax(min(245px,40dvh,45%),1fr));grid-auto-rows:max-content;gap:clamp(10px,1.6vw,24px);overflow-y:auto;padding:8px 8px 4dvh;margin-inline:-8px}
    #albumDialog .albumFrame{display:block;aspect-ratio:16/9;padding:0;width:100%;border:0;box-shadow:0 5px 14px #0005;border-radius:5px}
    #albumDialog button.albumFrame:is(:hover,:focus-visible){outline:2px solid var(--ice);outline-offset:3px}
    #albumDialog .albumUnseen{display:grid;place-items:center;border:1px dashed #b8fff440;background:#020e204d;box-shadow:none}
    #albumDialog .albumUnseen svg{width:15%;height:auto;color:#b8fff45c;stroke-width:1}
    #albumDialog .albumView{display:grid;place-items:center;align-content:center;gap:1dvh;height:100%;background:#020811}
    #albumDialog .albumView .albumFrame{width:min(100vw,(100dvh - 64px)*16/9);border-radius:0}
    #albumDialog .albumView .albumBar{width:min(96vw,640px);gap:6px;font-size:clamp(12px,2.5vw,16px)}
    #albumDialog .albumView button{min-width:44px;padding:0 .8em}
    #albumDialog .albumView output{margin-right:auto}
    @media(max-width:920px){
      #albumDialog .albumTabs{grid-template-columns:repeat(3,1fr)}
      #albumDialog .albumTabs button{min-height:36px;font-size:13px}
    }
    @media(min-width:420px) and (max-width:920px){
      #albumDialog .albumTabs small{display:inline;margin-left:.6em}
    }`
   document.head.append(style)
   button.hidden=false
   button.onclick=()=>open(local,button)
 }
 function open(local,button){
   const pages=read().slice(0,local?chapters.length:1).map(ids=>[...new Set(ids)])
   const dialog=document.createElement('dialog')
   dialog.id='albumDialog'
   dialog.setAttribute('aria-label','アルバム')
   dialog.innerHTML=`
    <div class="albumPage">
      <div class="albumBar"><h2>アルバム</h2><button autofocus>タイトルへ</button></div>
      <div class="albumTabs" role="group" aria-label="章を選ぶ"></div>
      <div class="albumStatus" role="status"></div>
      <div class="albumGrid"></div>
    </div>
    <div class="albumView" hidden>
      <button class="albumFrame" aria-label="一覧へ戻る"></button>
      <div class="albumBar"><output></output><button aria-label="前の一枚">←</button><button aria-label="次の一枚">→</button><button>一覧へ</button></div>
    </div>`
   const [page,view]=dialog.children
   const [bar,tabs,status,grid]=page.children
   const [frame,controls]=view.children
   const [count,prev,next,back]=controls.children
   let chapter,current
   function select(i){
     chapter=i
     for(const tab of tabs.children)tab.setAttribute('aria-pressed',tab===tabs.children[i])
     const unseen=totals[i]-pages[i].length
     status.textContent=unseen>0?'まだ見ていない絵　'+unseen+'枚':'この章の絵をすべて見ました。'
     if(!pages[i].length){
       const hint=document.createElement('span')
       hint.textContent='物語で見た絵がここに並びます。'
       status.append(hint)
     }
     grid.replaceChildren()
     pages[i].forEach((id,j)=>{
       const tile=document.createElement('button')
       tile.className='albumFrame'
       tile.setAttribute('aria-label',chapters[i]+'　'+(j+1)+'枚目を拡大')
       tile.onclick=()=>{page.hidden=true;view.hidden=false;show(j);back.focus()}
       paint(tile,id)
       grid.append(tile)
     })
     for(let j=0;j<unseen;j++){
       const tile=document.createElement('div')
       tile.className='albumFrame albumUnseen'
       tile.setAttribute('aria-hidden','true')
       tile.append(button.querySelector('svg').cloneNode(true))
       grid.append(tile)
     }
     grid.scrollTop=0
   }
   function show(j){
     const pictures=pages[chapter]
     current=(j+pictures.length)%pictures.length
     paint(frame,pictures[current])
     count.textContent=chapters[chapter]+'　'+(current+1)+' / '+pictures.length
     prev.hidden=next.hidden=pictures.length===1
   }
   for(const [i,items] of pages.entries()){
     const tab=document.createElement('button')
     tab.textContent=chapters[i]
     const progress=document.createElement('small')
     progress.textContent=items.length+' / '+totals[i]
     tab.append(progress)
     tab.setAttribute('aria-label',chapters[i]+'　'+totals[i]+'枚中'+items.length+'枚を閲覧済み')
     tab.onclick=()=>select(i)
     tabs.append(tab)
     if(chapter===undefined&&items.length)chapter=i
   }
   select(chapter??0)
   bar.querySelector('button').onclick=()=>dialog.close()
   prev.onclick=()=>show(current-1)
   next.onclick=()=>show(current+1)
   frame.onclick=back.onclick=()=>{
     view.hidden=true
     page.hidden=false
     grid.children[current].focus()
   }
   dialog.onkeydown=e=>{
     e.stopPropagation()
     if(view.hidden)return
     if(e.key==='ArrowLeft')prev.click()
     if(e.key==='ArrowRight')next.click()
   }
   dialog.oncancel=e=>{if(!view.hidden){e.preventDefault();back.click()}}
   dialog.onclose=()=>{dialog.remove();button.focus()}
   document.body.append(dialog)
   dialog.showModal()
 }
 return {setup,recordPrologue}
})()
