function ui83(){
 for(const [feature,flag] of [["pointer:coarse","touch97"],["pointer:fine","fine97"],["prefers-reduced-motion:reduce","reduce97"]]){
 const query=matchMedia("("+feature+")")
 const apply=()=>document.documentElement.classList.toggle(flag,query.matches)
 apply();query.addEventListener?.("change",apply)
 }
 const view=window.visualViewport
 function adjust(){
 const kb=view&&!$('quickform').hidden?Math.max(0,innerHeight-view.height-view.offsetTop):0
 document.documentElement.style.setProperty('--kb83',kb+'px')
 }
 view?.addEventListener('resize',adjust)
 view?.addEventListener('scroll',adjust)
 new MutationObserver(adjust).observe($('quickform'),{attributes:true,attributeFilter:['hidden']})
 const bar=$('capture83')
 function dock(){
 const y=$('hud').getBoundingClientRect().bottom
 if(y){bar.style.top=(y+6)+'px';document.body.style.setProperty('--dock83',bar.style.top)}
 }
 new ResizeObserver(dock).observe($('hud'))
 window.addEventListener('resize',dock)
 dock()
}
if(typeof ResizeObserver!=='undefined')ui83()
