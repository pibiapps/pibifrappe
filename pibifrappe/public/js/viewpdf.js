// Copyright (c) 2024, pibiCo and contributors
// For license information, please see license.txt
//
// Simple View PDF for apps Android, IOS
// loadPDF(
//         url,             * PDF file URL required
//         idDiv,           * The ID of the empty <DIV> where the PDF must be presented is mandatory
//         pname,           PDF file name is optional
//         pdescription     PDF file description is optional
// )


let numpag = 0;
let totpag = 0;
let pdfDoc = "";
let canvas = "";
let ctx = "";
let btnNext = "";
let btnPrev = "";
let msgTotal = "";
let inputPag = "";
let rootDocument = "";

function loadPDF(url, idDiv, pname="", pdescription="") {
    // Custom HTML Block use shadow
    if (typeof idDiv === 'string') {
        divContent = document.getElementById(idDiv);
        rootDocument = document;
    } else if ( idDiv instanceof HTMLElement) {
        divContent = idDiv;
        rootDocument = divContent.getRootNode();
    } else { return; }

    if (!divContent) { return; }
    if (!rootDocument) { return; }

    let idcanva = "pdfc-" + divContent.id;
    let eleCanva = rootDocument.getElementById(idcanva);
    if (!eleCanva) {
        let vhtml = `
        <div class="bg-secondary text-white p-3 d-flex justify-content-between align-items-center">
            <button id="btnAnterior${idcanva}" class="btn btn-secondary" style="display: none;">
                <i class="fa fa-chevron-left"></i>
            </button>
            
            <div class="text-center flex-grow-1">
                <input type="number" id="paginaInput${idcanva}" class="form-control d-inline-block" style="width: 40px; text-align: center;" min="1" value="1">
                <span id="totalPaginas${idcanva}"></span>
            </div>
            
            <button id="btnSiguiente${idcanva}" class="btn btn-secondary" style="display: none;">
                <i class="fa fa-chevron-right"></i>
            </button>
        </div>
        <canvas id="${idcanva}" style="width: 100%; height: auto;"></canvas>
        <div class="bg-secondary text-white p-3 d-flex justify-content-between align-items-center">
            <div class="text-center flex-grow-1">
                <span> ${pname} </span>
            </div>
            <div class="text-center flex-grow-1">
                <span> ${pdescription} </span>
            </div>
        </div>`;
        divContent.innerHTML = vhtml;
        btnPrev  = rootDocument.getElementById("btnAnterior" + idcanva);
        btnNext  = rootDocument.getElementById("btnSiguiente" + idcanva);
        msgTotal = rootDocument.getElementById("totalPaginas" + idcanva);
        inputPag = rootDocument.getElementById("paginaInput" + idcanva);
        btnPrev.addEventListener("click", function() { if (numpag > 1) { numpag -= 1; viewPage();} });
        btnNext.addEventListener("click", function() { if (numpag < totpag) { numpag += 1; viewPage(); } });
        inputPag.addEventListener("change", function() { numpag = parseInt(inputPag.value); viewPage(); });
        
    }
    if (typeof pdfjsLib === 'undefined') {
        let a = "https://" + window.location.hostname + '/assets/pibifrappe/js/pdf.min.js';
        // Cargar el script de PDF.js desde CDN
        loadScript(a, function() { initializePDF(url, idcanva); });
    } else {
        initializePDF(url, idcanva );
    }
}
function loadScript(url, callback) {
    var script = document.createElement('script');
    script.type = 'text/javascript';
    script.src = url;
    script.onload = function() {
        if (callback) {
            callback();
        }
    };
    document.getElementsByTagName('head')[0].appendChild(script);
}
function initializePDF(url, idcanva) {
    let a = "https://" + window.location.hostname + '/assets/pibifrappe/js/pdf.worker.min.js';
    // Inicializar PDF.js
    pdfjsLib.GlobalWorkerOptions.workerSrc = a;

    // Cargar y mostrar el PDF
    pdfjsLib.getDocument(url).promise.then(function(pdfDoc_) {
        pdfDoc = pdfDoc_;
        canvas = rootDocument.getElementById(idcanva);
        ctx = canvas.getContext('2d');
        
        totpag = pdfDoc.numPages;
        numpag = 1;
        

        // Mostrar la primera página
        viewPage();
    });
}
function viewPage() {

    if (numpag === 1) { msgTotal.textContent = " de " + totpag.toString() ; }
    if (numpag > totpag) { numpag = totpag; }
    if (numpag < 1) { numpag = 1; }
    btnPrev.style.display = (numpag === 1 ? "none" : "block");
    btnNext.style.display = (numpag === totpag ? "none" : "block");
    inputPag.value = numpag;

    pdfDoc.getPage(numpag).then(function(page) {
        var viewport = page.getViewport({ scale: 1.5 });
        canvas.height = viewport.height;
        canvas.width = viewport.width;

        var renderContext = {
            canvasContext: ctx,
            viewport: viewport
        };
        page.render(renderContext);
    });

}