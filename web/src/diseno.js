// Mesa de diseño editorial: maquetación visual multipágina y no destructiva.
// La maqueta se guarda separada del manuscrito hasta que se habilite la sincronización editorial.
const KEY = 'taller.diseno.v2';
const $ = (s, r=document) => r.querySelector(s);
const $$ = (s, r=document) => [...r.querySelectorAll(s)];
const esc = (s) => String(s ?? '').replace(/[&<>"]/g, c => ({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const uid = () => 'obj-' + Math.random().toString(36).slice(2,10);
const nuevaPagina = () => ({id:uid(), items:[]});
const inicial = () => ({w:643,h:907,pages:[nuevaPagina()]});
const clamp = (n,min,max) => Math.max(min,Math.min(max,n));
export function montarDiseno(root) {
 let data;
 try { data=JSON.parse(localStorage.getItem(KEY)||'null'); } catch {}
 if (!data || !Array.isArray(data.pages)) data=inicial();
 let pageIndex=0, selected=null, zoom=70, drag=null, resize=null, history=[];
 const page=()=>data.pages[pageIndex];
 const item=()=>page()?.items.find(x=>x.id===selected);
 const persist=()=>{ try { localStorage.setItem(KEY,JSON.stringify(data)); status('Guardado en este navegador'); } catch { status('No hay espacio para guardar la maqueta'); } };
 const status=(s)=>{const e=$('#d-status',root);if(e)e.textContent=s;};
 const snapshot=()=>{history.push(JSON.stringify(data));if(history.length>30)history.shift();};
 const render=()=>{
  pageIndex=clamp(pageIndex,0,data.pages.length-1);
  root.innerHTML=`<div class="diseno-app">
   <aside class="diseno-tools">
    <div class="diseno-panel-title">Herramientas</div>
    <button class="btn" data-add="text">＋ Texto</button>
    <button class="btn" data-add="image">＋ Imagen</button>
    <button class="btn" data-add="shape">＋ Recuadro</button>
    <div class="diseno-sep"></div>
    <label class="campo"><span>Formato de página</span><select class="entrada" id="d-format"><option value="643,907">17 × 24 cm</option><option value="794,1123">A4</option><option value="559,794">A5</option></select></label>
    <label class="campo"><span>Zoom <b id="d-zoom-label">${zoom}%</b></span><input id="d-zoom" type="range" min="35" max="110" value="${zoom}"></label>
    <div class="diseno-sep"></div>
    <button class="btn" id="d-add-page">＋ Nueva página</button>
    <button class="btn" id="d-duplicate">Duplicar página</button>
    <button class="btn" id="d-delete-page">Eliminar página</button>
    <div class="diseno-sep"></div>
    <label class="campo"><span>Importar texto</span><textarea class="entrada" id="d-import" rows="5" placeholder="Pegá aquí un fragmento o capítulo…"></textarea></label>
    <button class="btn" id="d-import-btn">Crear caja de texto</button>
    <label class="btn" for="d-image-file">＋ Cargar imagen</label><input id="d-image-file" type="file" accept="image/*" hidden>
    <div class="diseno-sep"></div>
    <button class="btn" id="d-undo" ${history.length?'':'disabled'}>↶ Deshacer</button>
    <button class="btn" id="d-save">Guardar maqueta</button>
    <button class="btn prim" id="d-export">Exportar / imprimir PDF</button>
    <p class="diseno-note">Los cambios de esta mesa son una maqueta independiente. No sobrescriben capítulos ni PDF originales.</p>
   </aside>
   <section class="diseno-work">
    <div class="diseno-toolbar"><strong>Mesa de diseño</strong><span>Arrastrá objetos · seleccioná para editar · usá las páginas</span><span id="d-status" aria-live="polite">Sin cambios</span></div>
    <div class="diseno-pages-nav"><button class="btn chico" id="d-prev" ${pageIndex===0?'disabled':''}>←</button><span>Página ${pageIndex+1} de ${data.pages.length}</span><button class="btn chico" id="d-next" ${pageIndex===data.pages.length-1?'disabled':''}>→</button></div>
    <div class="diseno-stage-wrap"><div class="diseno-page" style="width:${data.w}px;height:${data.h}px;transform:scale(${zoom/100})">${page().items.map(x=>`<div class="d-object ${x.type} ${x.style||''} ${selected===x.id?'selected':''}" data-id="${esc(x.id)}" style="left:${x.x}px;top:${x.y}px;width:${x.w}px;height:${x.h}px;font-size:${x.fontSize||18}px;text-align:${x.align||'left'};font-family:${esc(x.font||'Georgia')};color:${esc(x.color||'#20252b')};background:${x.type==='shape'?(x.fill||'#edf1f3'):'transparent'};font-weight:${x.bold?'700':'400'};font-style:${x.italic?'italic':'normal'}">${x.type==='image'?(x.src?`<img src="${x.src}" alt="${esc(x.text||'Imagen')}">`:`<span>▧ ${esc(x.text)}</span>`):x.type==='text'?esc(x.text).replace(/\n/g,'<br>'):esc(x.text)}${selected===x.id?'<i class="d-handle"></i>':''}</div>`).join('')}</div></div>
   </section>
   <aside class="diseno-props"><div class="diseno-panel-title">Inspector de objeto</div>${item()? `
    <label class="campo"><span>Contenido / descripción</span><textarea class="entrada" id="d-text" rows="5">${esc(item().text)}</textarea></label>
    <div class="diseno-grid"><label class="campo"><span>X</span><input class="entrada" id="d-x" type="number" value="${item().x}"></label><label class="campo"><span>Y</span><input class="entrada" id="d-y" type="number" value="${item().y}"></label><label class="campo"><span>Ancho</span><input class="entrada" id="d-w" type="number" value="${item().w}"></label><label class="campo"><span>Alto</span><input class="entrada" id="d-h" type="number" value="${item().h}"></label></div>
    ${item().type==='text'? `<label class="campo"><span>Tipografía</span><select class="entrada" id="d-font"><option>Georgia</option><option>Arial</option><option>Times New Roman</option><option>Inter</option></select></label>
    <label class="campo"><span>Tamaño (px)</span><input class="entrada" id="d-size" type="number" min="8" max="96" value="${item().fontSize||18}"></label>
    <label class="campo"><span>Color</span><input class="entrada" id="d-color" type="color" value="${item().color||'#20252b'}"></label>
    <label class="campo"><span>Alineación</span><select class="entrada" id="d-align"><option value="left">Izquierda</option><option value="center">Centrada</option><option value="right">Derecha</option><option value="justify">Justificada</option></select></label>
    <label class="check"><input id="d-bold" type="checkbox" ${item().bold?'checked':''}> Negrita</label><label class="check"><input id="d-italic" type="checkbox" ${item().italic?'checked':''}> Cursiva</label>` : ''}
    ${item().type==='shape'?'<label class="campo"><span>Relleno</span><input class="entrada" id="d-fill" type="color" value="'+(item().fill||'#edf1f3')+'"></label>':''}
    <button class="btn" id="d-delete">Eliminar objeto</button>`: '<p class="diseno-note">Seleccioná un objeto para modificar su contenido, posición, tamaño y estilo.</p>'}</aside>
  </div>`;
  $('#d-format',root).value=`${data.w},${data.h}`;
  $('#d-format',root).onchange=e=>{snapshot();[data.w,data.h]=e.target.value.split(',').map(Number);persist();render();};
  $('#d-zoom',root).oninput=e=>{zoom=+e.target.value;$('#d-zoom-label',root).textContent=zoom+'%';$('.diseno-page',root).style.transform=`scale(${zoom/100})`;};
  $('#d-save',root).onclick=persist;
  $('#d-export',root).onclick=exportar;
  $('#d-undo',root).onclick=()=>{if(!history.length)return;data=JSON.parse(history.pop());selected=null;persist();render();};
  $('#d-add-page',root).onclick=()=>{snapshot();data.pages.push(nuevaPagina());pageIndex=data.pages.length-1;selected=null;persist();render();};
  $('#d-duplicate',root).onclick=()=>{snapshot();const p=JSON.parse(JSON.stringify(page()));p.id=uid();p.items.forEach(x=>x.id=uid());data.pages.splice(pageIndex+1,0,p);pageIndex++;selected=null;persist();render();};
  $('#d-delete-page',root).onclick=()=>{if(data.pages.length===1)return status('La maqueta debe conservar al menos una página');if(!confirm('¿Eliminar esta página de la maqueta?'))return;snapshot();data.pages.splice(pageIndex,1);pageIndex=clamp(pageIndex,0,data.pages.length-1);selected=null;persist();render();};
  $('#d-prev',root).onclick=()=>{pageIndex--;selected=null;render();};
  $('#d-next',root).onclick=()=>{pageIndex++;selected=null;render();};
  $$('[data-add]',root).forEach(b=>b.onclick=()=>add(b.dataset.add));
  $('#d-import-btn',root).onclick=()=>{const t=$('#d-import',root).value.trim();if(!t)return status('Pegá primero el texto');add('text',t);};
  $('#d-image-file',root).onchange=e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>5*1024*1024)return status('La imagen supera 5 MB');const r=new FileReader();r.onload=()=>add('image',f.name,r.result);r.readAsDataURL(f);};
  $$('.d-object',root).forEach(el=>{
   el.onpointerdown=e=>{if(e.target.classList.contains('d-handle')){e.stopPropagation();selected=el.dataset.id;snapshot();resize={id:selected,px:e.clientX,py:e.clientY,w:item().w,h:item().h};el.setPointerCapture(e.pointerId);return;}selected=el.dataset.id;snapshot();drag={id:selected,px:e.clientX,py:e.clientY,x:item().x,y:item().y};el.setPointerCapture(e.pointerId);};
   el.onpointermove=e=>{const scale=zoom/100,x=page().items.find(v=>v.id===el.dataset.id);if(resize?.id===el.dataset.id){x.w=Math.max(40,Math.round(resize.w+(e.clientX-resize.px)/scale));x.h=Math.max(30,Math.round(resize.h+(e.clientY-resize.py)/scale));el.style.width=x.w+'px';el.style.height=x.h+'px';return;}if(!drag||drag.id!==el.dataset.id)return;x.x=clamp(Math.round(drag.x+(e.clientX-drag.px)/scale),0,data.w-30);x.y=clamp(Math.round(drag.y+(e.clientY-drag.py)/scale),0,data.h-30);el.style.left=x.x+'px';el.style.top=x.y+'px';};
   el.onpointerup=()=>{if(drag||resize){drag=null;resize=null;persist();render();}};
   el.onclick=()=>{selected=el.dataset.id;render();};
  });
  if(item()){
   $('#d-text',root).oninput=e=>{item().text=e.target.value;persist();};
   for(const k of ['x','y','w','h'])$('#d-'+k,root).onchange=e=>{snapshot();item()[k]=Math.max(k==='w'||k==='h'?20:0,+e.target.value||0);persist();render();};
   for(const [id,key] of [['font','font'],['size','fontSize'],['color','color'],['align','align'],['fill','fill']])if($('#d-'+id,root))$('#d-'+id,root).onchange=e=>{snapshot();item()[key]=id==='size'?clamp(+e.target.value||18,8,96):e.target.value;persist();render();};
   for(const [id,key] of [['bold','bold'],['italic','italic']])if($('#d-'+id,root))$('#d-'+id,root).onchange=e=>{snapshot();item()[key]=e.target.checked;persist();render();};
   if($('#d-font',root))$('#d-font',root).value=item().font||'Georgia';
   if($('#d-align',root))$('#d-align',root).value=item().align||'left';
   $('#d-delete',root).onclick=()=>{snapshot();page().items=page().items.filter(x=>x.id!==selected);selected=null;persist();render();};
  }
 };
 function add(type,text,src){snapshot();const n=page().items.length;const x={id:uid(),type,x:48+n*12,y:60+n*18,w:type==='text'?430:220,h:type==='text'?180:150,text:text||(type==='text'?'Escribí aquí…':type==='image'?'Imagen':'Recuadro'),src,style:type==='text'?'body':'',fontSize:18,align:'left',color:'#20252b',fill:'#edf1f3'};page().items.push(x);selected=x.id;persist();render();}
 function exportar(){const pages=data.pages.map(p=>`<section class="page" style="width:${data.w}px;height:${data.h}px">${p.items.map(x=>x.type==='image'? (x.src?`<img src="${x.src}" style="position:absolute;left:${x.x}px;top:${x.y}px;width:${x.w}px;height:${x.h}px;object-fit:contain">`:''):`<div style="position:absolute;left:${x.x}px;top:${x.y}px;width:${x.w}px;height:${x.h}px;font:${x.bold?'bold ':''}${x.italic?'italic ':''}${x.fontSize||18}px ${x.font||'Georgia'};text-align:${x.align||'left'};color:${x.color||'#20252b'};background:${x.type==='shape'?(x.fill||'#edf1f3'):'transparent'};white-space:pre-wrap;overflow:hidden">${esc(x.text)}</div>`).join('')}</section>`).join('');const html=`<!doctype html><html lang="es"><meta charset="utf-8"><title>Maqueta editorial</title><style>*{box-sizing:border-box}body{margin:0;background:#ddd}.page{position:relative;background:white;margin:24px auto;overflow:hidden;page-break-after:always;print-color-adjust:exact;-webkit-print-color-adjust:exact}.page:last-child{page-break-after:auto;break-after:auto}@page{margin:0;size:${data.w/3.78}mm ${data.h/3.78}mm}@media print{body{background:white}.page{margin:0;break-after:page}}</style>${pages}<script>window.onload=()=>setTimeout(()=>window.print(),400)<\/script></html>`;const url=URL.createObjectURL(new Blob([html],{type:'text/html'}));const w=window.open(url,'_blank');if(!w)status('Permití las ventanas emergentes para imprimir');}
 render();
}
