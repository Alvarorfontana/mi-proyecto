// Diseñador de cubiertas desplegadas. Maqueta independiente y no destructiva.
const KEY='taller.disenador-tapas.v1';
const $=(s,r=document)=>r.querySelector(s);
const esc=s=>String(s??'').replace(/[&<>"]/g,c=>({'&':'&amp;','<':'&lt;','>':'&gt;','"':'&quot;'}[c]));
const base=()=>({w:170,h:240,bleed:3,spine:0,flap:0,pages:0,caliper:0,title:'Título del libro',subtitle:'',author:'Nombre del autor',back:'Texto de contratapa',collection:'',isbn:'',background:'#f1eee6',ink:'#202020',accent:'#9b2935',image:'',imageFit:'cover'});
const presets=[
 ['Ensayo académico','acad'],['Historia e investigación','history'],['Literaria contemporánea','literary'],['Minimalista','minimal'],['Fotográfica','photo']
];
export function montarDisenadorTapas(root){
 let d;try{d=JSON.parse(localStorage.getItem(KEY)||'null')}catch{} d={...base(),...(d||{})};
 let zoom=1, preset='acad';
 const save=()=>{try{localStorage.setItem(KEY,JSON.stringify(d));$('#dt-status',root).textContent='Guardado en este navegador'}catch{$('#dt-status',root).textContent='No se pudo guardar'}};
 const spine=()=>d.spine>0?+d.spine:(d.pages>0&&d.caliper>0?d.pages/2*d.caliper:0);
 const dims=()=>({w:2*d.w+spine()+2*d.flap+2*d.bleed,h:d.h+2*d.bleed});
 const render=()=>{
 const g=dims(),s=spine(),px=3*zoom, panels=[];
 let x=d.bleed;
 if(d.flap){panels.push({name:'Solapa trasera',x,w:d.flap});x+=d.flap}
 panels.push({name:'Contratapa',x,w:d.w});x+=d.w;
 panels.push({name:'Lomo',x,w:s});x+=s;
 panels.push({name:'Portada',x,w:d.w});x+=d.w;
 if(d.flap)panels.push({name:'Solapa delantera',x,w:d.flap});
 root.innerHTML=`<div class="dt-app">
 <aside class="dt-controls"><h2>Diseñador de tapas</h2><p>La cubierta se edita abierta: contratapa, lomo y portada. Las guías técnicas no se imprimen en el arte final.</p>
 <label>Plantilla visual<select id="dt-preset"><option value="acad">Ensayo académico</option><option value="history">Historia e investigación</option><option value="literary">Literaria contemporánea</option><option value="minimal">Minimalista</option><option value="photo">Fotográfica</option></select></label>
 <h3>Medidas de corte (mm)</h3><div class="dt-grid">
 <label>Ancho<input id="dt-w" type="number" min="80" value="${d.w}"></label><label>Alto<input id="dt-h" type="number" min="120" value="${d.h}"></label>
 <label>Lomo manual<input id="dt-spine" type="number" min="0" step=".1" value="${d.spine}"></label><label>Sangrado<input id="dt-bleed" type="number" min="0" step=".5" value="${d.bleed}"></label>
 <label>Solapas (0 = sin)<input id="dt-flap" type="number" min="0" value="${d.flap}"></label><label>Páginas<input id="dt-pages" type="number" min="0" value="${d.pages}"></label>
 <label>Espesor hoja (mm)<input id="dt-caliper" type="number" min="0" step=".001" value="${d.caliper}"></label></div>
 <p class="dt-hint">Si no ingresás lomo manual, la estimación usa páginas ÷ 2 × espesor por hoja. Confirmá siempre el valor con la imprenta y el papel real.</p>
 <h3>Textos</h3><label>Título<input id="dt-title" value="${esc(d.title)}"></label><label>Subtítulo<input id="dt-subtitle" value="${esc(d.subtitle)}"></label><label>Autor<input id="dt-author" value="${esc(d.author)}"></label><label>Contratapa<textarea id="dt-back" rows="4">${esc(d.back)}</textarea></label><label>Colección<input id="dt-collection" value="${esc(d.collection)}"></label><label>ISBN<input id="dt-isbn" value="${esc(d.isbn)}"></label>
 <h3>Imagen y color</h3><label>Imagen de portada<input id="dt-image" type="file" accept="image/*"></label><div class="dt-grid"><label>Fondo<input id="dt-bg" type="color" value="${d.background}"></label><label>Texto<input id="dt-ink" type="color" value="${d.ink}"></label><label>Acento<input id="dt-accent" type="color" value="${d.accent}"></label></div>
 <div class="dt-actions"><button id="dt-save">Guardar</button><button id="dt-export" class="prim">Exportar PDF</button></div><span id="dt-status">Maqueta independiente</span></aside>
 <section class="dt-work"><header><b>Cubierta desplegada</b><span>Vista proporcional · ${g.w.toFixed(1)} × ${g.h.toFixed(1)} mm</span><span>Zoom <input id="dt-zoom" type="range" min=".5" max="1.5" step=".1" value="${zoom}"></span></header>
 <div class="dt-canvas"><div class="dt-sheet" style="width:${g.w*px}px;height:${g.h*px}px;background:${d.background};color:${d.ink}">
 <div class="dt-art" style="left:${d.bleed*px}px;top:${d.bleed*px}px;width:${(g.w-2*d.bleed)*px}px;height:${d.h*px}px">
 ${panels.map(p=>`<div class="dt-panel ${p.name==='Portada'?'front':p.name==='Contratapa'?'back':'other'}" style="left:${(p.x-d.bleed)*px}px;width:${p.w*px}px"><small>${p.name}</small>${p.name==='Portada'? `<div class="dt-cover-image" style="${d.image?'background-image:url('+d.image+')':''}"></div><div class="dt-front-copy"><em>${esc(d.collection)}</em><h1>${esc(d.title)}</h1><h3>${esc(d.subtitle)}</h3><b>${esc(d.author)}</b></div>`:p.name==='Contratapa'? `<div class="dt-back-copy">${esc(d.back)}<p>${esc(d.isbn)}</p></div>`:p.name==='Lomo'&&s>0?'<span class="dt-spine-text">'+esc(d.title)+' · '+esc(d.author)+'</span>':''}</div>`).join('')}
 </div><div class="dt-safe"></div><div class="dt-guides">${panels.slice(1).map(p=>`<i style="left:${(p.x-d.bleed)*px}px"></i>`).join('')}</div></div>
 <p class="dt-caption">Rojo: sangrado y corte · líneas verticales: pliegues · línea interior: zona segura orientativa.</p></div></section></div>`;
 $('#dt-preset',root).value=preset;
 const bind=(id,key,type='number')=>$('#dt-'+id,root).addEventListener('change',e=>{d[key]=type==='number'?Math.max(0,+e.target.value||0):e.target.value;save();render()});
 for(const [id,key] of [['w','w'],['h','h'],['spine','spine'],['bleed','bleed'],['flap','flap'],['pages','pages'],['caliper','caliper'],['title','title'],['subtitle','subtitle'],['author','author'],['back','back'],['collection','collection'],['isbn','isbn'],['bg','background'],['ink','ink'],['accent','accent']])bind(id,key,['w','h','spine','bleed','flap','pages','caliper'].includes(id)?'number':'text');
 $('#dt-image',root).onchange=e=>{const f=e.target.files?.[0];if(!f)return;if(f.size>8*1024*1024){alert('La imagen supera 8 MB');return}const r=new FileReader();r.onload=()=>{d.image=r.result;save();render()};r.readAsDataURL(f)};
 $('#dt-preset',root).onchange=e=>{const k=e.target.value;preset=k;d.background=k==='history'?'#e9e1d1':k==='literary'?'#eee7e0':k==='minimal'?'#ffffff':k==='photo'?'#172b34':'#f1eee6';d.ink=k==='photo'?'#ffffff':'#202020';d.accent=k==='history'?'#8b342b':'#9b2935';save();render()};
 $('#dt-save',root).onclick=save;
 $('#dt-zoom',root).oninput=e=>{zoom=+e.target.value;render()};
 $('#dt-export',root).onclick=()=>{const sheet=root.querySelector('.dt-sheet').cloneNode(true);[sheet,...sheet.querySelectorAll('[style]')].forEach(el=>{el.style.cssText=el.style.cssText.replace(/(-?\d+(?:\.\d+)?)px/g,(_,n)=>(Number(n)/px)+'mm')});const html=sheet.outerHTML;const style=`<style>*{box-sizing:border-box}body{margin:0}.dt-sheet{position:relative;width:${g.w}mm!important;height:${g.h}mm!important;overflow:hidden;print-color-adjust:exact;-webkit-print-color-adjust:exact}.dt-art{position:absolute;overflow:hidden}.dt-panel{position:absolute;top:0;height:100%;padding:5mm;border:0;overflow:hidden}.dt-panel small,.dt-safe,.dt-guides{display:none!important}.dt-sheet{margin:0!important}.dt-front-copy{position:absolute;left:12%;right:10%;top:20%;z-index:2}.dt-front-copy h1{font: bold 25pt Georgia;margin:8mm 0}.dt-front-copy h3{font:14pt Georgia}.dt-front-copy b{position:absolute;top:95mm;font:11pt Arial}.dt-back-copy{white-space:pre-wrap;position:absolute;left:10%;right:10%;top:20%;font:9pt/1.5 Georgia}.dt-cover-image{position:absolute;inset:0;background-size:cover;background-position:center;opacity:.25}.dt-spine-text{writing-mode:vertical-rl;position:absolute;left:50%;top:10%;font:8pt Georgia}.dt-safe{position:absolute;inset:6mm;border:1px dashed #198754;pointer-events:none}.dt-guides{position:absolute;inset:0;pointer-events:none}.dt-guides i{position:absolute;top:0;bottom:0;border-left:.25mm dashed #087ea4}@page{size:${g.w}mm ${g.h}mm;margin:0}@media print{body{margin:0}}` ;const w=window.open('','_blank');if(!w){alert('Permití ventanas emergentes para exportar');return}w.document.write('<!doctype html><meta charset="utf-8"><title>Cubierta</title>'+style+html);w.document.close();w.onload=()=>w.print()};
 };
 render();
}
