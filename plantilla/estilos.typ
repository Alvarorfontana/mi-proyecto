// ═════════════════════════════════════════════════════════════
//  Taller editorial — estilos del interior
//  Lee libros/<libro>/libro.toml y aplica medidas, tipografía y estilos.
//  No hace falta tocar este archivo para cambiar un libro: se cambia el .toml.
// ═════════════════════════════════════════════════════════════

#let LIBRO = sys.inputs.at("libro", default: "cruzar")
#let RAIZ = "/libros/" + LIBRO + "/"
#let _cfg = toml(RAIZ + "libro.toml")
#let _pre = toml("/plantilla/presets.toml")

// Valores que se pueden pisar desde la línea de comandos (--input clave=valor),
// así el simulador prueba combinaciones sin tocar el .toml.
#let _in(clave, defecto) = sys.inputs.at(clave, default: defecto)
#let _len(v) = if type(v) == str { if v.trim() == "" { 0pt } else { eval(v) } } else { v }

#let _formato = {
  let f = _cfg.at("formato", default: (:))
  let preset = _in("formato", f.at("preset", default: "15x23"))
  let base = _pre.formatos.at(preset, default: (ancho: f.at("ancho", default: "150mm"), alto: f.at("alto", default: "230mm")))
  (
    nombre: preset,
    ancho: _len(_in("ancho", f.at("ancho", default: base.ancho))),
    alto: _len(_in("alto", f.at("alto", default: base.alto))),
    interior: _len(_in("margen_interior", f.at("margen_interior", default: "20mm"))),
    exterior: _len(_in("margen_exterior", f.at("margen_exterior", default: "16mm"))),
    superior: _len(_in("margen_superior", f.at("margen_superior", default: "18mm"))),
    inferior: _len(_in("margen_inferior", f.at("margen_inferior", default: "22mm"))),
  )
}
#let _t = _cfg.at("tipografia", default: (:))
#let TIPO = (
  fuente: _in("fuente", _t.at("fuente", default: "EB Garamond")),
  titulos: _in("fuente_titulos", _t.at("fuente_titulos", default: _t.at("fuente", default: "EB Garamond"))),
  apoyo: _in("fuente_apoyo", _t.at("fuente_apoyo", default: "Inter")),
  cuerpo: _len(_in("cuerpo", _t.at("cuerpo", default: "11pt"))),
  interlineado: _len(_in("interlineado", _t.at("interlineado", default: "14.5pt"))),
  notas: _len(_in("notas", _t.at("notas", default: "9pt"))),
  sangria: _len(_in("sangria", _t.at("sangria", default: "1.2em"))),
  justificado: _t.at("justificado", default: true),
  // espacio extra antes y después de cada párrafo, y sangría también en el primero
  antes: _len(_t.at("espacio_antes", default: "0pt")),
  despues: _len(_t.at("espacio_despues", default: "0pt")),
  sangria_primero: _t.at("sangria_primero", default: false),
  guiones: _t.at("guiones", default: true) and _in("cortes", _t.at("cortes", default: "normales")) != "ninguno",
  // cortes de palabra al final del renglón: normales | pocos | ninguno
  cortes: _in("cortes", _t.at("cortes", default: "normales")),
  // evitar viudas y huérfanas (renglón suelto al pie o al tope de página) y finales de una palabra
  viudas: _in("viudas", if _t.at("viudas", default: true) { "true" } else { "false" }) == "true",
  idioma: _t.at("idioma", default: "es"),
)
#let _e = _cfg.at("estilo", default: (:))
#let ESTILO = (
  cap_impar: _e.at("capitulo_en_impar", default: true),
  parte_impar: _e.at("parte_en_impar", default: true),
  numerar: _e.at("numerar_secciones", default: true),
  notas_cap: _e.at("notas_por_capitulo", default: false),
  cornisa_par: _e.at("cornisa_par", default: "autor"),
  cornisa_impar: _e.at("cornisa_impar", default: "capitulo"),
  folio: _in("folio", _e.at("folio", default: "abajo-afuera")),
  acento: rgb(_in("color_acento", _e.at("color_acento", default: "#000000"))),
  // diseño de la apertura de capítulo: clasica | centrada | numero | filete | banda | novela | manual | pestana | recuadro
  apertura: _in("apertura", _e.at("apertura", default: "clasica")),
  // plano de página: columnas de texto y filetes de cornisa y pie
  columnas: int(_in("columnas", str(_e.at("columnas", default: 1)))),
  separacion: _len(_in("separacion_columnas", _e.at("separacion_columnas", default: "6mm"))),
  filete_cornisa: _in("filete_cornisa", if _e.at("filete_cornisa", default: false) { "true" } else { "false" }) == "true",
  filete_pie: _in("filete_pie", if _e.at("filete_pie", default: false) { "true" } else { "false" }) == "true",
  // letra capital al comienzo de cada capítulo
  capitular: _in("capitular", if _e.at("capitular", default: false) { "true" } else { "false" }) == "true",
  capitular_lineas: int(_in("capitular_lineas", str(_e.at("capitular_lineas", default: 3)))),
  capitular_color: _in("capitular_color", if _e.at("capitular_color", default: false) { "true" } else { "false" }) == "true",
  secciones_color: _in("secciones_color", if _e.at("secciones_color", default: false) { "true" } else { "false" }) == "true",
)
#let LIB = _cfg.libro
#let FORMATO = _formato

// ─── utilidades ──────────────────────────────────────────────
#let plano(c) = {
  if c == none { "" }
  else if type(c) == str { c }
  else if c.has("text") { if type(c.text) == str { c.text } else { plano(c.text) } }
  else if c.has("children") { c.children.map(plano).sum(default: "") }
  else if c.has("body") { plano(c.body) }
  else if c.func() == [ ].func() { " " }
  else { "" }
}
#let titulo-corto(c) = plano(c).split(" — ").at(0).trim()

#let ORDINALES = ("Primera", "Segunda", "Tercera", "Cuarta", "Quinta", "Sexta", "Séptima", "Octava", "Novena", "Décima")

// Marcadores para saber qué páginas llevan cornisa y folio.
#let _marca(nombre) = [#metadata(nombre) <marca>]
#let indexar = state("indexar", false)
#let modo = state("modo", "preliminar")   // preliminar | cuerpo | final

#let _paginas(nombre) = query(<marca>).filter(m => m.value == nombre).map(m => m.location().page())

// ¿página sin cornisa ni folio? (aperturas, partes, páginas blancas, portadas)
#let _pagina-limpia(p) = {
  if p in _paginas("limpia") { return true }
  let ini = _paginas("inicio")
  let fin = _paginas("fin")
  // páginas en blanco entre el fin de un bloque y el inicio del siguiente
  for (i, f) in fin.enumerate() {
    let siguiente = ini.filter(x => x > f)
    if siguiente.len() > 0 and p > f and p < siguiente.first() { return true }
  }
  false
}
#let _es-apertura(p) = p in _paginas("inicio")

// ─── piezas que usa el contenido ─────────────────────────────

// Abre un bloque nuevo (capítulo, parte, preliminar) en página impar si corresponde.
#let apertura(impar: true, reiniciar-notas: false) = {
  pagebreak(weak: true, to: if impar { "odd" } else { none })
  _marca("inicio")
  if reiniciar-notas { counter(footnote).update(0) }
}
#let cierre() = _marca("fin")

#let url(u) = {
  let partido = u.replace(regex("([/._?=&#-])"), m => m.text + "\u{200B}")
  link(u, text(hyphenate: false, partido))
}

// Letra capital (usa droplet, de Eric Biedert, licencia MIT, en plantilla/terceros/droplet).
#import "terceros/droplet/lib.typ": dropcap
#import "terceros/droplet/extract.typ": extract as extraer-capital
#let capitular(body) = if ESTILO.capitular and plano(body).len() < 110 {
  // Arranque de uno o dos renglones: no hay texto para rodear la letra hundida (droplet falla).
  // Va igual con letra capital, elevada sobre el renglón.
  set par(first-line-indent: 0pt)
  let (letra, resto) = extraer-capital(body)
  if letra == none { body } else {
    text(font: TIPO.titulos, size: TIPO.cuerpo * 2.6, fill: if ESTILO.capitular_color { ESTILO.acento } else { black }, top-edge: "cap-height", bottom-edge: "baseline", upper(letra))
    resto
  }
} else if ESTILO.capitular {
  set par(first-line-indent: 0pt)
  dropcap(height: ESTILO.capitular_lineas, gap: 0.18em, justify: TIPO.justificado,
    font: TIPO.titulos, fill: if ESTILO.capitular_color { ESTILO.acento } else { black },
    transform: l => upper(l), body)
} else { body }

#let separador() = align(center, block(above: 1.2em, below: 1.2em, text(tracking: 0.5em)[\*\*\*]))

#let epigrafe(body) = align(right, block(width: 65%, above: 0em, below: 2em)[
  #set par(justify: false, first-line-indent: 0pt)
  #set align(left)
  #set text(size: TIPO.cuerpo * 0.88, style: "italic")
  #body
])

#let cita(body) = pad(left: 1.5em, right: 1em, block(above: 1em, below: 1em)[
  #set text(size: TIPO.cuerpo * 0.9)
  #body
])

#let recuadro(body) = block(width: 100%, fill: luma(240), inset: 10pt, radius: 2pt, above: 1.2em, below: 1.2em)[
  #set text(font: TIPO.apoyo, size: TIPO.cuerpo * 0.78)
  #set par(first-line-indent: 0pt, justify: false, leading: 0.55em)
  #body
]

#let centrado(body) = align(center, body)

// Texto chico de apoyo: pies de cuadros y mapas, notas de fuente.
#let leyenda(body) = block(above: 0.7em, below: 1.1em, width: 100%)[
  #set text(size: TIPO.notas * 0.92)
  #set par(first-line-indent: 0pt, justify: false, leading: 0.42em, spacing: 0.6em)
  #body
]

#let bibliografia(body) = {
  set text(size: TIPO.notas)
  set par(hanging-indent: 1.4em, first-line-indent: 0pt, justify: false, spacing: TIPO.interlineado * 0.55)
  body
}

#let glosario(body) = {
  set par(hanging-indent: 1.4em, first-line-indent: 0pt, spacing: TIPO.interlineado * 0.5)
  body
}

#let tabla(body) = {
  set text(size: TIPO.notas)
  set par(justify: false, first-line-indent: 0pt, leading: 0.45em)
  set table(stroke: (x, y) => (top: if y == 0 { 0.8pt } else if y == 1 { 0.5pt } else { 0.3pt + luma(170) }, bottom: 0.8pt * 0, left: none, right: none), inset: (x: 5pt, y: 4pt))
  show table.cell.where(y: 0): set text(weight: "bold")
  show table.cell: set align(left)
  show table: set align(left)
  show figure: set block(breakable: true)
  show figure: set align(left)
  block(above: 1.2em, below: 1.2em, width: 100%, body)
}

// Figuras: fotos, mapas, gráficos.
#let _supl = (foto: "Foto", mapa: "Mapa", grafico: "Gráfico", ilustracion: "Ilustración")
#let figura(src, tipo: "foto", ancho: 100%, pie: none, fuente: none, pagina-completa: false, sangrado: false, apaisado: false) = {
  let leyenda = if pie != none or fuente != none {
    [#pie#if fuente != none [#if pie != none [. ]#text(style: "italic")[Fuente: #fuente.]]]
  } else { none }
  let alto-caja = FORMATO.alto - FORMATO.superior - FORMATO.inferior
  let ancho-caja = FORMATO.ancho - FORMATO.interior - FORMATO.exterior
  if apaisado {
    // lámina girada: ocupa una página entera para aprovechar el alto
    place(top, float: true, scope: "parent", clearance: 0pt, block(height: alto-caja, width: 100%,
      align(center + horizon, rotate(-90deg, reflow: true,
        figure(image(src, width: alto-caja - 1em), kind: tipo, supplement: _supl.at(tipo, default: "Figura"), caption: leyenda)))))
  } else if sangrado {
    // imagen a sangre: página propia, sin márgenes (la imprenta corta el sobrante)
    page(margin: 0pt, header: none, footer: none)[
      #_marca("limpia")
      #image(src, width: 100%, height: 100%, fit: "cover")
    ]
  } else if pagina-completa {
    place(top, float: true, scope: "parent", clearance: 0pt,
      block(height: FORMATO.alto - FORMATO.superior - FORMATO.inferior - 2em, width: 100%)[
        #figure(image(src, width: 100%, height: 1fr, fit: "contain"), kind: tipo, supplement: _supl.at(tipo, default: "Figura"), caption: leyenda)
      ])
  } else {
    figure(image(src, width: ancho), kind: tipo, supplement: _supl.at(tipo, default: "Figura"), caption: leyenda, placement: auto)
  }
}

// Página de parte
#let parte(titulo) = {
  apertura(impar: ESTILO.parte_impar)
  _marca("limpia")
  counter("parte").step()
  [#metadata(titulo) <parte>]
  v(28%)
  align(center)[
    #context {
      let n = counter("parte").get().first()
      text(font: TIPO.apoyo, size: 9pt, tracking: 0.25em, weight: "medium", fill: ESTILO.acento)[#upper(ORDINALES.at(n - 1, default: str(n)) + " parte")]
    }
    #v(1.2em)
    #text(font: TIPO.titulos, size: 26pt, weight: "semibold")[#titulo]
  ]
  cierre()
}

// ─── preliminares ────────────────────────────────────────────
#let portadilla() = {
  _marca("inicio"); _marca("limpia")
  v(30%)
  align(center, text(font: TIPO.titulos, size: 22pt, tracking: 0.15em)[#upper(LIB.titulo)])
  _marca("fin")
}

#let portada() = {
  apertura(impar: true)
  _marca("limpia")
  align(center)[
    #v(12%)
    #text(font: TIPO.titulos, size: 13pt, tracking: 0.2em)[#upper(LIB.autor)]
    #v(1fr)
    #text(font: TIPO.titulos, size: 40pt, tracking: 0.08em, weight: "semibold")[#LIB.titulo]
    #v(0.8em)
    #block(width: 80%, text(font: TIPO.titulos, size: 15pt, style: "italic")[#LIB.at("subtitulo", default: "")])
    #v(1.4fr)
    #text(font: TIPO.apoyo, size: 9pt, tracking: 0.25em)[#upper(LIB.at("editorial", default: ""))]
    #v(4%)
  ]
}

// Página de créditos (página legal), según los usos de la Agencia ISBN y la Cámara Argentina del Libro.
// Los datos salen de [libro] y [creditos] en libro.toml; lo que falta no se imprime.
#let _CR = _cfg.at("creditos", default: (:))
#let _cr(k, d: "") = _CR.at(k, default: d)
#let _apellido-nombre(n) = { let p = n.split(" "); if p.len() > 1 { p.last() + ", " + p.slice(0, -1).join(" ") } else { n } }
#let ficha-catalografica() = context {
  let pags = counter(page).final().first()
  let ciudad = _cr("ciudad_ficha", d: LIB.at("ciudad", default: ""))
  let materias = _cr("materias", d: ())
  let tit = LIB.titulo.clusters().first() + lower(LIB.titulo.clusters().slice(1).join())
  block(width: 100%, stroke: 0.4pt + luma(120), inset: 7pt, {
    set text(size: TIPO.notas * 0.92)
    set par(first-line-indent: 0pt, hanging-indent: 1.2em, justify: false, spacing: 0.5em)
    _apellido-nombre(LIB.autor)
    parbreak()
    [#tit#if LIB.at("subtitulo", default: "") != "" [ : #(lower(LIB.subtitulo.clusters().first()) + LIB.subtitulo.clusters().slice(1).join())] / #LIB.autor. - #_cr("numero_edicion", d: "1a ed.") - #ciudad : #LIB.at("editorial", default: ""), #LIB.at("anio", default: "").]
    parbreak()
    [#pags p. ; #calc.round(FORMATO.alto.cm(), digits: 0) x #calc.round(FORMATO.ancho.cm(), digits: 0) cm.]
    if LIB.at("isbn", default: "") != "" { parbreak(); [ISBN #LIB.isbn] }
    parbreak()
    if materias.len() > 0 [#materias.enumerate().map(((i, m)) => [#(i + 1). #m.]).join(" ") I. Título.] else [1. (materia). I. Título.]
    if _cr("cdd") != "" { parbreak(); [CDD #_cr("cdd")] }
  })
}
#let creditos() = {
  pagebreak(weak: true)
  _marca("limpia")
  set text(size: TIPO.notas)
  set par(first-line-indent: 0pt, justify: false, spacing: 0.75em)
  v(1fr)
  // equipo
  let equipo = (
    ("Edición", _cr("edicion_a_cargo")), ("Corrección", _cr("correccion")), ("Diseño de tapa", _cr("diseno_tapa")),
    ("Diseño interior y composición", _cr("diseno_interior")), ("Foto de tapa", _cr("foto_tapa")), ("Ilustraciones", _cr("ilustraciones")),
  ).filter(x => x.at(1) != "")
  if equipo.len() > 0 {
    for (r, n) in equipo [#r: #n \ ]
    v(0.6em)
  }
  if LIB.at("creditos_extra", default: "") != "" { LIB.creditos_extra; parbreak() }
  {
    let fecha = _cr("fecha_edicion", d: "")
    if fecha == "" { fecha = str(LIB.at("anio", default: "")) }
    [#_cr("numero_edicion_texto", d: LIB.at("edicion", default: "Primera edición"))#if fecha != "" [: #fecha]]
  }
  parbreak()
  [© #LIB.at("anio", default: "") #LIB.autor]
  if LIB.at("editorial", default: "") != "" [ \ © #LIB.at("anio", default: "") #LIB.editorial#if _cr("direccion") != "" [ \ #_cr("direccion")]#if _cr("web") != "" [ \ #_cr("web")]]
  parbreak()
  if _cr("ficha", d: true) { ficha-catalografica(); v(0.4em) }
  [#_cr("deposito", d: "Queda hecho el depósito que marca la Ley 11.723.")]
  parbreak()
  [#_cr("reserva", d: "Libro de edición argentina. No se permite la reproducción total o parcial, el almacenamiento, el alquiler, la transmisión o la transformación de este libro, en cualquier forma o por cualquier medio, sea electrónico o mecánico, mediante fotocopias, digitalización u otros métodos, sin el permiso previo y escrito del editor. Su infracción está penada por las leyes 11.723 y 25.446.")]
  if _cr("impreso", d: "") != "" { parbreak(); _cr("impreso") }
  _marca("fin")
}

#let dedicatoria(body) = {
  apertura(impar: true)
  _marca("limpia")
  v(22%)
  align(right, block(width: 70%)[
    #set par(first-line-indent: 0pt, justify: false, spacing: 1.1em)
    #set align(left)
    #set text(style: "italic")
    #body
  ])
  cierre()
}

#let _puntos = if _in("indice_puntos", if _e.at("indice_puntos", default: true) { "true" } else { "false" }) == "true" { box(width: 1fr, repeat(gap: 0.35em)[.]) } else { h(1fr) }

// una entrada del índice: el título no se corta en sílabas y el número queda alineado a la derecha
#let _entrada(cont, pag) = grid(columns: (1fr, 2.4em), align: (left + bottom, right + bottom),
  { set text(hyphenate: false); set par(justify: false, hanging-indent: 1em); cont; [ ]; _puntos }, str(pag))
#let indice-general() = {
  apertura(impar: true)
  heading(level: 1, numbering: none, outlined: false)[Índice]
  context {
    let prof = int(_in("indice_profundidad", str(_e.at("indice_profundidad", default: 2))))
    let sel = selector(heading.where(level: 1)).or(<parte>)
    if prof >= 2 { sel = sel.or(heading.where(level: 2)) }
    if prof >= 3 { sel = sel.or(heading.where(level: 3)) }
    let items = query(sel)
    set par(first-line-indent: 0pt, justify: false, spacing: 0.55em)
    for it in items {
      let loc = it.location()
      let pag = counter(page).at(loc).first()
      if it.func() == metadata {
        let n = counter("parte").at(loc).first()
        block(above: 1.6em, below: 0.8em, text(font: TIPO.apoyo, size: 8pt, tracking: 0.2em, weight: "medium", fill: ESTILO.acento)[#upper(ORDINALES.at(n - 1, default: str(n)) + " parte · " + it.value)])
      } else if it.outlined == false {
      } else if it.level == 1 {
        let num = if it.numbering != none { str(counter(heading).at(loc).first()) + ". " } else { "" }
        block(above: 0.9em, below: 0.3em, link(loc, _entrada([#text(weight: "semibold")[#num#plano(it.body)]], pag)))
      } else if it.level == 2 {
        let num = if it.numbering != none and ESTILO.numerar { counter(heading).at(loc).slice(0, 2).map(str).join(".") + " " } else { "" }
        pad(left: 1.2em, link(loc, text(size: TIPO.cuerpo * 0.85, _entrada([#num#plano(it.body)], pag))))
      } else if it.level == 3 {
        pad(left: 2.6em, link(loc, text(size: TIPO.cuerpo * 0.8, style: "italic", _entrada(plano(it.body), pag))))
      }
    }
  }
  cierre()
}

// ─── índice analítico ────────────────────────────────────────
#let _terminos = {
  let ruta = RAIZ + "indice.toml"
  let datos = toml(ruta)
  datos.at("termino", default: ())
}

#let _rangos(nums) = {
  let s = nums.dedup().sorted()
  let out = ()
  let i = 0
  while i < s.len() {
    let j = i
    while j + 1 < s.len() and s.at(j + 1) == s.at(j) + 1 { j += 1 }
    out.push(if j > i { str(s.at(i)) + "–" + str(s.at(j)) } else { str(s.at(i)) })
    i = j + 1
  }
  out.join(", ")
}

#let indice-analitico() = {
  apertura(impar: true)
  heading(level: 1, numbering: none)[Índice analítico]
  context {
    let marcas = query(<idx>).filter(m => indexar.at(m.location()))
    let por = (:)
    for m in marcas {
      let p = counter(page).at(m.location()).first()
      por.insert(m.value, por.at(m.value, default: ()) + (p,))
    }
    set text(size: TIPO.notas)
    set par(first-line-indent: 0pt, hanging-indent: 1em, justify: false, spacing: 0.35em)
    columns(2, gutter: 1.5em, {
      let letra = ""
      for k in por.keys().sorted(key: k => lower(k).replace(regex("[áà]"), "a").replace(regex("[éè]"), "e").replace(regex("[íì]"), "i").replace(regex("[óò]"), "o").replace(regex("[úùü]"), "u")) {
        let l = upper(k.clusters().first()).replace("Á", "A").replace("É", "E").replace("Í", "I").replace("Ó", "O").replace("Ú", "U")
        if l != letra {
          letra = l
          block(above: 1em, below: 0.4em, text(font: TIPO.apoyo, weight: "bold", size: 8pt, fill: ESTILO.acento)[#l])
        }
        [#k, #_rangos(por.at(k))]
        parbreak()
      }
    })
  }
  cierre()
}

// Agrega páginas en blanco antes del colofón para que el libro cierre justo en pliegos (0 = no).
#let completar-pliego(con-colofon: true) = {
  let de = int(_in("completar_pliego", str(_e.at("completar_pliego", default: 0))))
  if de > 0 {
    pagebreak(weak: true)
    context {
      let actual = here().page()
      // páginas que ya hay, contando esta y el colofón que viene después
      let total = actual - 1 + (if con-colofon { 1 } else { 0 })
      let falta = calc.rem(de - calc.rem(total, de), de)
      for i in range(falta) { _marca("limpia"); box(); pagebreak() }
    }
  }
}
#let colofon() = {
  pagebreak(weak: true)
  _marca("inicio"); _marca("limpia")
  v(1fr)
  align(center, block(width: 75%)[
    #set text(size: TIPO.notas)
    #set par(first-line-indent: 0pt, justify: false)
    #text(tracking: 0.15em)[COLOFÓN] \
    #v(0.6em)
    #emph(LIB.titulo) se compuso en #TIPO.fuente de #repr(TIPO.cuerpo).replace("pt", "") sobre #repr(TIPO.interlineado).replace("pt", "") puntos, con notas de #repr(TIPO.notas).replace("pt", "") puntos, en un formato de #calc.round(FORMATO.ancho.cm(), digits: 1) × #calc.round(FORMATO.alto.cm(), digits: 1) cm. #LIB.at("editorial", default: ""), #LIB.at("ciudad", default: ""), #LIB.at("anio", default: "").
  ])
  v(12%)
  _marca("fin")
}

// ═════════════════════════════════════════════════════════════
//  Plantilla principal
// ═════════════════════════════════════════════════════════════
#let libro(body) = {
  set document(title: LIB.titulo, author: LIB.autor)
  set page(
    width: FORMATO.ancho, height: FORMATO.alto,
    margin: (inside: FORMATO.interior, outside: FORMATO.exterior, top: FORMATO.superior, bottom: FORMATO.inferior),
    binding: left,
    columns: ESTILO.columnas,
    header-ascent: 40%,
    footer-descent: 35%,
    header: context {
      let p = here().page()
      if _pagina-limpia(p) or _es-apertura(p) { return }
      if modo.get() == "preliminar" and query(heading.where(level: 1)).filter(h => h.location().page() <= p).len() == 0 { return }
      let caps = query(heading.where(level: 1)).filter(h => h.location().page() <= p)
      let cap = if caps.len() > 0 { titulo-corto(caps.last().body) } else { "" }
      let que = if calc.even(p) { ESTILO.cornisa_par } else { ESTILO.cornisa_impar }
      let txt = if que == "autor" { LIB.autor } else if que == "titulo" { LIB.titulo } else if que == "capitulo" { cap } else { "" }
      set text(font: TIPO.apoyo, size: 7pt, tracking: 0.14em, fill: luma(60))
      let par = calc.even(p)
      let linea = if ESTILO.filete_cornisa { (bottom: 0.4pt + luma(110)) } else { none }
      block(width: 100%, stroke: linea, inset: if linea != none { (bottom: 3.5pt) } else { 0pt }, {
        if ESTILO.folio == "arriba-afuera" {
          let n = text(size: TIPO.cuerpo * 0.85, tracking: 0em, fill: black, counter(page).display("1"))
          if par { align(left, n + h(1.6em) + upper(txt)) } else { align(right, upper(txt) + h(1.6em) + n) }
        } else { align(if par { left } else { right }, upper(txt)) }
      })
    },
    footer: context {
      let p = here().page()
      if _pagina-limpia(p) { return }
      let n = counter(page).display("1")
      set text(size: TIPO.cuerpo * 0.85)
      // con el folio arriba, abajo solo va en las páginas sin cornisa (aperturas)
      if ESTILO.folio == "arriba-afuera" and not _es-apertura(p) { if ESTILO.filete_pie { line(length: 100%, stroke: 0.4pt + luma(110)) }; return }
      let linea = if ESTILO.filete_pie { (top: 0.4pt + luma(110)) } else { none }
      block(width: 100%, stroke: linea, inset: if linea != none { (top: 3.5pt) } else { 0pt }, {
        if ESTILO.folio == "abajo-centro" { align(center, n) }
        else { align(if calc.even(p) { left } else { right }, n) }
      })
    },
  )

  set columns(gutter: ESTILO.separacion)
  set text(costs: (
    hyphenation: if TIPO.cortes == "pocos" { 400% } else { 100% },
    runt: if TIPO.viudas { 160% } else { 0% },
    widow: if TIPO.viudas { 100% } else { 0% },
    orphan: if TIPO.viudas { 100% } else { 0% },
  ))
  set text(font: (TIPO.fuente, "Libertinus Serif"), size: TIPO.cuerpo, lang: TIPO.idioma, hyphenate: TIPO.guiones,
    top-edge: 0.8em, bottom-edge: -0.2em, number-type: "old-style")
  set par(justify: TIPO.justificado, leading: TIPO.interlineado - TIPO.cuerpo, spacing: TIPO.interlineado - TIPO.cuerpo + TIPO.antes + TIPO.despues,
    first-line-indent: (amount: TIPO.sangria, all: TIPO.sangria_primero))
  set heading(numbering: "1.1")
  set footnote.entry(separator: line(length: 28%, stroke: 0.4pt), gap: 0.35em, indent: 0pt, clearance: 1.1em)
  show footnote.entry: set text(size: TIPO.notas, top-edge: "cap-height", bottom-edge: "baseline", number-type: "lining")
  show footnote.entry: set par(leading: TIPO.notas * 0.42, justify: TIPO.justificado, first-line-indent: 0pt, hanging-indent: 0pt)
  show footnote: set text(number-type: "lining")
  show footnote.entry: it => {
    let n = counter(footnote).at(it.note.location()).first()
    block(above: 0pt, below: 0pt)[#super(str(n))#h(0.3em)#it.note.body]
  }
  show link: set text(fill: black)
  show figure.caption: set text(font: TIPO.apoyo, size: TIPO.notas * 0.85)
  show figure.caption: set par(justify: false, first-line-indent: 0pt, leading: 0.4em)
  show figure.caption: it => align(left, block(width: 100%, [#text(weight: "bold")[#it.supplement #context it.counter.display(it.numbering).]#h(0.4em)#it.body]))
  set figure(gap: 0.8em)
  show figure: set block(above: 1.4em, below: 1.4em)
  show quote.where(block: true): it => cita(it.body)

  // Capítulo — nueve diseños de apertura (adaptados de ilm, Orange Book y Wonderous Book, MIT-0, y de bookly, MIT)
  show heading.where(level: 1): it => {
    let t = plano(it.body)
    let partes = t.split(" — ")
    let titulo = partes.at(0)
    let sub = if partes.len() > 1 { partes.slice(1).join(" — ") } else { none }
    let numerado = it.numbering != none
    let n = context counter(heading).display("1")
    let ap = ESTILO.apertura
    set par(justify: false, first-line-indent: 0pt)
    set text(hyphenate: false)
    let cierre-espacio = v(TIPO.interlineado * 3)
    let res = if ap == "centrada" {
      block(width: 100%, above: 0pt, below: 0pt, align(center)[
        #v(FORMATO.alto * 0.14)
        #if numerado { text(font: TIPO.titulos, size: TIPO.cuerpo * 1.1, style: "italic", fill: ESTILO.acento)[Capítulo #n]; v(1.1em) }
        #text(font: TIPO.titulos, size: TIPO.cuerpo * 2.1, weight: "regular", tracking: 0.02em)[#titulo]
        #if sub != none { v(0.8em); block(width: 80%, text(font: TIPO.titulos, size: TIPO.cuerpo * 1.15, style: "italic")[#sub]) }
        #v(1.2em)
        #box(width: 1.6em, line(length: 100%, stroke: 0.6pt + ESTILO.acento))
        #cierre-espacio
      ])
    } else if ap == "numero" {
      block(width: 100%, above: 0pt, below: 0pt)[
        #v(FORMATO.alto * 0.06)
        #if numerado { text(font: TIPO.titulos, size: TIPO.cuerpo * 7, weight: "bold", fill: ESTILO.acento, top-edge: "cap-height", bottom-edge: "baseline")[#n]; v(1.2em) } else { v(TIPO.cuerpo * 3) }
        #text(font: TIPO.titulos, size: TIPO.cuerpo * 2.2, weight: "bold", top-edge: "cap-height")[#titulo]
        #if sub != none { v(0.8em); text(font: TIPO.titulos, size: TIPO.cuerpo * 1.2)[#sub] }
        #cierre-espacio
      ]
    } else if ap == "filete" {
      block(width: 100%, above: 0pt, below: 0pt)[
        #v(FORMATO.alto * 0.09)
        #line(length: 100%, stroke: 2.2pt + ESTILO.acento)
        #v(0.7em)
        #grid(columns: (auto, 1fr), column-gutter: 1em,
          if numerado { text(font: TIPO.apoyo, size: TIPO.cuerpo * 1.6, weight: "bold", fill: ESTILO.acento)[#n] },
          {
            text(font: TIPO.titulos, size: TIPO.cuerpo * 1.9, weight: "semibold", top-edge: "cap-height")[#titulo]
            if sub != none { v(0.6em); text(font: TIPO.titulos, size: TIPO.cuerpo * 1.1, style: "italic")[#sub] }
          })
        #v(0.6em)
        #line(length: 100%, stroke: 0.4pt + luma(120))
        #cierre-espacio
      ]
    } else if ap == "banda" {
      // inspirado en Orange Book: banda de color a sangre con el título en una caja
      block(width: 100%, above: 0pt, below: 0pt)[
        #place(top + left, dx: -FORMATO.interior - 3mm, dy: -FORMATO.superior - 3mm,
          rect(width: FORMATO.ancho + 6mm, height: FORMATO.alto * 0.30 + FORMATO.superior + 3mm, fill: ESTILO.acento.lighten(15%), stroke: none))
        #v(FORMATO.alto * 0.19)
        #block(fill: white, inset: (x: 1em, y: 0.7em), radius: 3pt, stroke: 0.6pt + ESTILO.acento,
          text(font: TIPO.apoyo, size: TIPO.cuerpo * 1.55, weight: "bold")[#if numerado [#n. ]#titulo])
        #if sub != none { v(1.4em); text(font: TIPO.titulos, size: TIPO.cuerpo * 1.15, style: "italic")[#sub] }
        #cierre-espacio
      ]
    } else if ap == "manual" {
      // inspirado en el tema «orly» de bookly (MIT): todo a la derecha, filete fino
      block(width: 100%, above: 0pt, below: 0pt, align(right)[
        #v(FORMATO.alto * 0.08)
        #if numerado { text(font: TIPO.apoyo, size: TIPO.cuerpo * 0.95, tracking: 0.12em, weight: "medium")[CAPÍTULO #n]; v(-0.2em) }
        #line(length: 100%, stroke: 0.5pt + ESTILO.acento)
        #v(0.3em)
        #text(font: TIPO.titulos, size: TIPO.cuerpo * 2.1, weight: "regular")[#titulo]
        #if sub != none { v(0.5em); block(width: 85%, text(font: TIPO.titulos, size: TIPO.cuerpo * 1.1, style: "italic")[#sub]) }
        #v(TIPO.interlineado * 4)
      ])
    } else if ap == "pestana" {
      // inspirado en el tema «pretty» de bookly (MIT): pestaña de color con el número
      block(width: 100%, above: 0pt, below: 0pt)[
        #v(FORMATO.alto * 0.09)
        #if numerado { text(font: TIPO.apoyo, size: TIPO.cuerpo * 0.9, tracking: 0.08em)[Capítulo]; v(0.3em) }
        #block(width: 100%, stroke: (top: 1.5pt + ESTILO.acento), grid(columns: if numerado { (auto, 1fr) } else { (1fr,) }, column-gutter: 0.8em, align: top + left,
          ..if numerado { (box(fill: ESTILO.acento, inset: (x: 0.55em, top: 0.6em, bottom: 0.7em), radius: (bottom: 0.35em),
            text(font: TIPO.apoyo, size: TIPO.cuerpo * 1.5, weight: "bold", fill: white)[#n]),) },
          pad(top: 0.55em, {
            text(font: TIPO.titulos, size: TIPO.cuerpo * 1.75, weight: "semibold")[#titulo]
            if sub != none { v(0.5em); text(font: TIPO.titulos, size: TIPO.cuerpo * 1.05, style: "italic")[#sub] }
          })))
        #cierre-espacio
      ]
    } else if ap == "recuadro" {
      // inspirado en el tema «obook» de bookly (MIT): recuadro redondeado
      block(width: 100%, above: 0pt, below: 0pt)[
        #v(FORMATO.alto * 0.1)
        #block(width: 100%, stroke: 1.4pt + ESTILO.acento, inset: (x: 0.8em, y: 0.75em), radius: 0.5em,
          grid(columns: (auto, 1fr), column-gutter: 0.5em,
            if numerado { text(font: TIPO.titulos, size: TIPO.cuerpo * 1.6, weight: "bold", fill: ESTILO.acento)[#n.] },
            {
              text(font: TIPO.titulos, size: TIPO.cuerpo * 1.6, weight: "semibold")[#titulo]
              if sub != none { v(0.45em); text(font: TIPO.titulos, size: TIPO.cuerpo * 1.02, style: "italic")[#sub] }
            }))
        #cierre-espacio
      ]
    } else if ap == "novela" {
      // inspirado en Wonderous Book: título sobrio, sin número visible
      block(width: 100%, above: 0pt, below: 0pt)[
        #v(FORMATO.alto * 0.16)
        #text(font: TIPO.titulos, size: TIPO.cuerpo * 1.9, weight: "bold")[#titulo]
        #if sub != none { v(0.5em); text(font: TIPO.titulos, size: TIPO.cuerpo * 1.05, style: "italic")[#sub] }
        #v(TIPO.interlineado * 2)
      ]
    } else {
      block(width: 100%, above: 0pt, below: 0pt)[
        #v(FORMATO.alto * 0.11)
        #if numerado {
          text(font: TIPO.apoyo, size: 8.5pt, tracking: 0.25em, weight: "medium", fill: ESTILO.acento)[CAPÍTULO #n]
          v(1em)
        }
        #text(font: TIPO.titulos, size: TIPO.cuerpo * 2.05, weight: "semibold", top-edge: "cap-height")[#titulo]
        #if sub != none {
          v(0.9em)
          text(font: TIPO.titulos, size: TIPO.cuerpo * 1.25, style: "italic")[#sub]
        }
        #cierre-espacio
      ]
    }
    // a dos columnas, la apertura ocupa el ancho de la página
    if ESTILO.columnas > 1 { place(top, scope: "parent", float: true, clearance: TIPO.interlineado, res) } else { res }
  }
  // Sección
  show heading.where(level: 2): it => {
    set par(justify: false, first-line-indent: 0pt)
    set text(hyphenate: false)
    block(above: TIPO.interlineado * 1.8, below: TIPO.interlineado * 0.9, sticky: true)[
      #set text(font: TIPO.titulos, size: TIPO.cuerpo * 1.08, weight: "semibold")
      #if it.numbering != none and ESTILO.numerar [#text(fill: if ESTILO.secciones_color { ESTILO.acento } else { black })[#context counter(heading).display("1.1")]#h(0.6em)]#it.body
    ]
  }
  // Subsección
  show heading.where(level: 3): it => {
    set par(justify: false, first-line-indent: 0pt)
    block(above: TIPO.interlineado * 1.2, below: TIPO.interlineado * 0.6, sticky: true)[
      #set text(font: TIPO.titulos, size: TIPO.cuerpo, style: "italic")
      #it.body
    ]
  }

  // Índice analítico: cada término del indice.toml deja una marca invisible donde aparece.
  show: cuerpo => {
    let res = cuerpo
    for t in (if sys.inputs.at("vista", default: "no") == "si" { () } else { _terminos }) {
      let patron = "\\b(?:" + t.buscar.join("|") + ")\\b"
      res = {
        show regex(patron): it => it + [#metadata(t.entrada)<idx>]
        res
      }
    }
    res
  }

  body
}
