// Separate top-layer dialog keeps the underlying editor, selection and scroll intact.
let active97=null
function question97(message,initial,notice=false){
 if(active97)return Promise.resolve(null)
 return new Promise(resolve=>{
 const d=document.createElement('dialog'),form=document.createElement('form'),label=document.createElement('p')
 const owner=document.getElementById('modal'),previous=document.activeElement
 d.id='question97';label.id='questionLabel97';label.textContent=message
 d.setAttribute('aria-labelledby',label.id);d.setAttribute('aria-modal','true')
 form.append(label)
 let field
 if(initial!==undefined){
 field=document.createElement('input');field.value=initial;field.autocomplete='off';field.spellcheck=false
 field.setAttribute('aria-labelledby',label.id);form.append(field)
 }
 const row=document.createElement('div'),ok=document.createElement('button')
 function done(yes){
 if(active97!==d)return
 active97=null
 if(d.open&&d.close)d.close()
 d.remove()
 if(previous?.isConnected)previous.focus?.({preventScroll:true})
 resolve(yes?(field?field.value:true):null)
 }
 if(!notice){
 const cancel=document.createElement('button')
 cancel.type='button';cancel.textContent=tr('취소','Cancel');cancel.onclick=()=>done(false);row.append(cancel)
 }
 ok.type='submit';ok.className='accent';ok.textContent=tr('확인','OK')
 row.append(ok);form.append(row);d.append(form)
 form.onsubmit=e=>{e.preventDefault();done(true)}
 d.oncancel=e=>{e.preventDefault();done(false)}
 d.onclose=()=>done(false)
 d.onclick=e=>{if(e.target===d)done(false)}
 d.dismiss97=()=>done(false);active97=d
 document.body.append(d)
 try{d.showModal()}catch{
 if(owner?.open)owner.append(d)
 d.setAttribute('open','');d.className='fallback97'
 }
 ;(field||row.firstChild).focus({preventScroll:true})
 if(field)field.select()
 })
}
function ask97(message){return question97(message)}
function input97(message,initial=''){return question97(message,initial)}
function notice97(message){return question97(message,undefined,true)}
addEventListener('keydown',e=>{
 if(!active97)return
 e.stopImmediatePropagation()
 if(e.key==='Escape'){e.preventDefault();active97.dismiss97()}
},true)
