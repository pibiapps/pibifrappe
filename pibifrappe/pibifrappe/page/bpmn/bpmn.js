let process_code = frappe.utils.get_url_arg("process_code");
let vSVG = "";
let contenidoBPMN = "";
let title = "";
let subtitle = "";
let records = [];
let color_base = '';

frappe.pages['bpmn'].on_page_load = function(wrapper) {
	var page = frappe.ui.make_app_page({
		parent: wrapper,
		title: 'pibiCo BPMN 2.0',
		single_column: true
	});

	frappe.db.get_doc("pibiFrappe BPMN", process_code)
	.then(async doc => {

		if (!doc) return;
		
		vSVG = await obtenerTexto(doc.svg_bpmn);
		contenidoBPMN = await obtenerTexto(doc.bpmn);
		records = await frappe.db.get_list('pibiFrappe Step BPMN', {
            fields: ['name', 'step_label', 'step_url', 'html_help'],
            filters: {
                process_code: process_code,
                disabled: 0
            },
        }); 
		color_base = await frappe.db.get_single_value("pibiFrappe Settings", "color_base");
		if (!color_base) color_base = "red";
		
		title = doc.title;
		subtitle = doc.subtitle;
		procesarSVG(vSVG, process_code, page);

	});
}

async function obtenerTexto(file_url) {
    try {
        const response = await fetch(file_url, {
            method: "GET",
            credentials: "include"   // importante para archivos privados
        });
        if (!response.ok) {
            throw new Error("No se pudo leer el archivo");
        }
        const svg_text = await response.text();
        return svg_text;

    } catch (error) {
        console.error("Error leyendo archivo:", error);
    }
}

function getHTML(pSVG) {
    return ` 
	<div class="content page-container">
		<br>
		<div class="container page-head flex">
			<h2 style="color:` + color_base + `;">` + title + `</h2>
		</div>
		<div class="container page-head flex">
			<h4>` + subtitle + `</h4>
		</div>
		<div class="container page-body flex">

    <!-- Contenedor SVG  BPMN -->
    ` + pSVG + `
	</div>
	<div class="container page-body flex">
		<button onclick="descargarBPMN()">BPMN 2.0</button>
	</div>
	</div>
	`;
}

function descargarBPMN() {

    var filename = process_code;
    var blob = new Blob([contenidoBPMN], { type: 'application/xml' });

    // Crear un enlace temporal para descargar el archivo
    var enlace = document.createElement('a');
    enlace.href = URL.createObjectURL(blob);
    enlace.download = filename + '.bpmn';
    enlace.click();

    // Limpiar el objeto URL después de la descarga
    URL.revokeObjectURL(enlace.href);
}


async function procesarSVG(svgString, process_code, page) {

  // Parsear el SVG como XML
  const parser = new DOMParser();
  const doc = parser.parseFromString(svgString, "image/svg+xml");

  const svg = doc.querySelector("svg");

  const labels = svg.querySelectorAll("text.djs-label");
  const mapa = []; 
  
  for (const el of labels) {
    const grupo = el.closest('g.djs-group');
    if (grupo) {

      // Generar id random
      const randomId = 'lbl_' + crypto.randomUUID();

      // Obtener texto completo (concatena tspans automáticamente)
      const textoCompleto = el.textContent.replace(/\s+/g, ' ').trim();
      if (!["","si","sí","Si","Sí","SI","SÍ","no","No","NO"].includes(textoCompleto)) {
        // Leer "pibiFrappe Step BPMN" con process_code y step_label (name, step_url, html_help)
        //const records = await frappe.db.get_list('pibiFrappe Step BPMN', {
        //    fields: ['name', 'step_url', 'html_help'],
        //    filters: {
        //        process_code: process_code,
        //        step_label: textoCompleto,
        //        disabled: 0
        //    },
        //    limit_page_length: 1 
        //}); 
        if (records && records.length > 0) {
		  let resultado = records.find(r => r.step_label === textoCompleto);
          if (resultado) {
              
              grupo.setAttribute('id', resultado.name);
              mapa.push({
                id: resultado.name,
                texto: textoCompleto, 
                url: resultado.step_url || '',
                help: resultado.html_help || ''
              });
          } else {
    
            grupo.setAttribute('id', randomId);
            mapa.push({
              id: randomId,
              texto: textoCompleto,
              url: '',
              help: ''
            });

          }
        }
      }
    }
  }

  // Serializar de nuevo el SVG
  const serializer = new XMLSerializer();
  const nuevoSVG = serializer.serializeToString(svg);
  
  let vHTML = getHTML(nuevoSVG);
  // Este mensaje lo dejamos para poder copiar el texto exacto y crear registros en pibiFrappe Step BPMN
  console.log(mapa);
  page.wrapper.html(vHTML);
  requestAnimationFrame(() => {
    activarInteracciones(mapa);
  });
}

function activarInteracciones(mapa) {

  // Crear tooltip único reutilizable
  const tooltip = document.createElement("div");
  tooltip.style.position = "absolute";
  tooltip.style.background = "white";
  tooltip.style.border = "1px solid #ccc";
  tooltip.style.padding = "10px";
  tooltip.style.boxShadow = "0 4px 10px rgba(0,0,0,0.2)";
  tooltip.style.borderRadius = "6px";
  tooltip.style.display = "none";
  tooltip.style.zIndex = "9999";
  tooltip.style.maxWidth = "300px";
  document.body.appendChild(tooltip);

  mapa.forEach(item => {

    // Ignorar ids que empiezan por lbl_
    if (item.id.startsWith("lbl_")) return;

    const el = document.getElementById(item.id);
    if (!el) return;

    // Hacer accesible
    el.setAttribute("tabindex", "0");
    el.style.cursor = "pointer";

    // CLICK → nueva pestaña
    el.addEventListener("click", () => {
      window.open(item.url, "_blank");
    });

    el.addEventListener("keydown", (e) => {
      if (e.key === "Enter") {
        window.open(item.url, "_blank");
      }
    });

    // Mostrar tooltip en focus
    el.addEventListener("focus", () => {
      tooltip.innerHTML = item.help;
      tooltip.style.display = "block";

      posicionarTooltip(el, tooltip);
    });

    // También en hover (opcional pero recomendable UX)
    el.addEventListener("mouseenter", () => {
      tooltip.innerHTML = item.help;
      tooltip.style.display = "block";

      posicionarTooltip(el, tooltip);
    });

    el.addEventListener("blur", () => {
      tooltip.style.display = "none";
    });

    el.addEventListener("mouseleave", () => {
      tooltip.style.display = "none";
    });

  });

}

function posicionarTooltip(elemento, tooltip) {
  const rect = elemento.getBoundingClientRect();

  const top = rect.top + window.scrollY - tooltip.offsetHeight - 8;
  const left = rect.left + window.scrollX + (rect.width / 2) - (tooltip.offsetWidth / 2);

  tooltip.style.top = `${Math.max(10, top)}px`;
  tooltip.style.left = `${Math.max(10, left)}px`;
}