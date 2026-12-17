// Mesa de diseño editorial: prototipo interactivo no destructivo.
// Los objetos se guardan en el navegador y todavía no alteran los originales Typst/Markdown.
const KEY = 'taller.diseno.v1';
const $ = (s, r=document) => r.querySelector(s);\nconst $ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const base = () => ({w:794,h:1123,items:[
  {id:'titulo',type:'text',x:82,y:100,w:620,h:100,text:'Título de la página',style:'title'},
  {id:'cuerpo',type:'text',x:82,y:240,w:390,h:650,text:'Seleccioná este bloque para editarlo. Podés moverlo, cambiar su tamaño y agregar nuevos elementos. Esta mesa de diseño es una primera capa visual; los cambios se mantienen separados del manuscrito original.',style:'body'},
  {id:'imagen',type:'image',x:500,y:270,w:210,h:170,text:'Colocar imagen',style:'image'}
]});
export function montarDiseno(root) {
 let data; try { data=JSON.parse(localStorage.getItem(KEY)||'null'); } catch {}
 data ||= base();
 let selected=null, zoom=70, dragging=null, resizing=null;
 const persist=()=>localStorage.setItem(KEY,JSON.stringify(data));
 const item=()=>data.items.find(x=>x.id===selected);
 const render=()=>{
  root.innerHTML=`<div class="diseno-app">
   <aside class="diseno-tools">
    <div class="diseno-panel-title">Herramientas</div>
    <button class="btn" data-add="text">＋ Texto</button><button class="btn" data-add="image">＋ Imagen</button>
    <button class="btn" data-add="shape">＋ Recuadro</button>
    <div class="diseno-sep"></div><label class="campo"><span>Formato de página</span><select class="entrada" id="d-format"><option value="794,1123">A4</option><option value="643,907">17 × 24 cm</option><option value="794,1123">Personalizado (base A4)</option></select></label>
    <label class="campo"><span>Zoom</span><input id="d-zoom" type="range" min="40" max="110" value="${zoom}"></label>
    <button class="btn" id="d-reset">Restablecer maqueta</button>
    <p class="diseno-note">Los objetos de esta mesa se guardan localmente. No modifican todavía el PDF ni los capítulos originales.</p>
   </aside>
   <section class="diseno-work">
    <div class="diseno-toolbar"><strong>Mesa de diseño</strong><span>Arrastrá los objetos para ubicarlos · seleccioná para editar</span><button class="btn chico" id="d-save">Guardar diseño</button></div>
    <div class="diseno-stage-wrap"><div class="diseno-page" style="width:${data.w}px;height:${data.h}px;transform:scale(${zoom/100})">${data.items.map(x=>`<div class="d-object ${x.type} ${x.style||''} ${selected===x.id?'selected':''}" data-id="${esc(x.id)}" style="left:${x.x}px;top:${x.y}px;width:${x.w}px;height:${x.h}px">${x.type==='text'?esc(x.text):x.type==='image'?`<span>▧</span><b>${esc(x.text)}</b>`:esc(x.text)}${selected===x.id?'<i class="d-handle"></i>':''}</div>`).join('')}</div></div>
   </section>
   <aside class="diseno-props"><div class="diseno-panel-title">Propiedades</div>${item()? `
    <label class="campo"><span>Contenido</span><textarea class="entrada" id="d-text" rows="5">${esc(item().text)}</textarea></label>
    <div class="diseno-grid"><label class="campo"><span>X</span><input class="entrada" id="d-x" type="number" value="${item().x}"></label><label class="campo"><span>Y</span><input class="entrada" id="d-y" type="number" value="${item().y}"></label><label class="campo"><span>Ancho</span><input class="entrada" id="d-w" type="number" value="${item().w}"></label><label class="campo"><span>Alto</span><input class="entrada" id="d-h" type="number" value="${item().h}"></label></div>
    ${item().type==='text'?'<label class="campo"><span>Estilo</span><select class="entrada" id="d-style"><option value="body">Cuerpo</option><option value="title">Título</option><option value="caption">Epígrafe</option></select></label>':''}
    <button class="btn" id="d-delete">Eliminar objeto</button>`: '<p class="diseno-note">Seleccioná un objeto de la página para modificar sus propiedades.</p>'}</aside>
  </div>`;
  $('#d-zoom',root).oninput=e=>{zoom=+e.target.value;$('.diseno-page',root).style.transform=`scale(${zoom/100})`;};
  $('#d-save',root).onclick=()=>{persist();$('#d-save',root).textContent='Guardado';};
  $('#d-reset',root).onclick=()=>{if(confirm('¿Restablecer la maqueta de diseño?')){data=base();selected=null;persist();render();}};
  $('#d-format',root).onchange=e=>{[data.w,data.h]=e.target.value.split(',').map(Number);persist();render();};
  $$('[data-add]',root).forEach(b=>b.onclick=()=>{const type=b.dataset.add;const n=data.items.length+1;const x={id:'obj-'+Date.now(),type,x:90+n*12,y:160+n*18,w:type==='text'?330:220,h:type==='text'?130:160,text:type==='text'?'Nuevo bloque de texto':type==='image'?'Colocar imagen':'Recuadro',style:type==='text'?'body':''};data.items.push(x);selected=x.id;persist();render();});
  $$('.d-object',root).forEach(el=>{
   el.onpointerdown=e=>{if(e.target.classList.contains('d-handle')){e.stopPropagation();selected=el.dataset.id;resizing={id:selected,px:e.clientX,py:e.clientY,w:item().w,h:item().h};el.setPointerCapture(e.pointerId);return;}selected=el.dataset.id;dragging={id:selected,px:e.clientX,py:e.clientY,x:item().x,y:item().y};el.setPointerCapture(e.pointerId);};
   el.onpointermove=e=>{const scale=zoom/100;const x=data.items.find(v=>v.id===el.dataset.id);if(resizing&&resizing.id===el.dataset.id){x.w=Math.max(40,Math.round(resizing.w+(e.clientX-resizing.px)/scale));x.h=Math.max(30,Math.round(resizing.h+(e.clientY-resizing.py)/scale));el.style.width=x.w+'px';el.style.height=x.h+'px';return;}if(!dragging||dragging.id!==el.dataset.id)return;x.x=Math.max(0,Math.round(dragging.x+(e.clientX-dragging.px)/scale));x.y=Math.max(0,Math.round(dragging.y+(e.clientY-dragging.py)/scale));el.style.left=x.x+'px';el.style.top=x.y+'px';};
   el.onpointerup=()=>{if(dragging||resizing){dragging=null;resizing=null;persist();render();}};
   el.onclick=()=>{selected=el.dataset.id;render();};
  });
  if(item()){
   $('#d-text',root).oninput=e=>{item().text=e.target.value;persist();};
   for(const k of ['x','y','w','h']) $('#d-'+k,root).onchange=e=>{item()[k]=Math.max(k==='w'||k==='h'?20:0,+e.target.value||0);persist();render();};
   if($('#d-style',root)){ $('#d-style',root).value=item().style||'body'; $('#d-style',root).onchange=e=>{item().style=e.target.value;persist();render();};}
   $('#d-delete',root).onclick=()=>{data.items=data.items.filter(x=>x.id!==selected);selected=null;persist();render();};
  }
 };
 render();
}
