// Descomponer el PDF en imágenes
function convertPDFToImages(url) {
    let a = "https://" + window.location.hostname + '/assets/pibifrappe/js/pdf.worker.min.js';
    // Inicializar PDF.js
    pdfjsLib.GlobalWorkerOptions.workerSrc = a;

    return new Promise((resolve, reject) => {
        const loadingTask = pdfjsLib.getDocument(url);
        loadingTask.promise.then(pdf => {
            const images = [];
            const totalPages = pdf.numPages;

            const promises = [];
            for (let pageNum = 1; pageNum <= totalPages; pageNum++) {
                promises.push(
                    pdf.getPage(pageNum).then(page => {
                        const scale = 2.5; 
                        const viewport = page.getViewport({ scale: scale });
                        const canvas = document.createElement('canvas');
                        const context = canvas.getContext('2d');
                        canvas.width = viewport.width;
                        canvas.height = viewport.height;

                        const renderContext = {
                            canvasContext: context,
                            viewport: viewport,
                        };
                        return page.render(renderContext).promise.then(() => {
                            const imgData = canvas.toDataURL('image/png');
                            images.push(imgData);
                        });
                    })
                );
            }

            Promise.all(promises)
                .then(() => resolve(images))
                .catch(reject);
        }).catch(reject);
    });
}

// Subir imágenes a Frappe como anexos al File del pdf original
function uploadImageToFrappe(imgData, fileName, doctype, docname) {
    frappe.call({
        method: 'aiduct_pro.aiduct_pro.utils.save_attachment',
        args: {
          'filename': fileName, 
          'content': imgData.split(',')[1], 
          'content_type': "PNG",
          'doctype': doctype,
          'docname': docname,
        },
        async: false,
        callback: function(r) {
          if (!r.exc) {   
            console.log(r.message); 
          }
        }
      });
}

// Obtener el PDF y procesar las imagenes
async function processPDF(fileName, fileUrl) {
    await convertPDFToImages(fileUrl).then(async function(images) {
        const uploadPromises = await images.map((imgData, index) => {
            let imageFileName = `pag_${String(index + 1).padStart(3, '0')}_${fileName}.png`;
            uploadImageToFrappe(imgData, imageFileName, 'File', fileName);
        });
        return true;
    });  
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

// Llama a la función principal
function splitPages(fileName) {

    return new Promise((resolve, reject) => {
        frappe.call({
            method: 'aiduct_pro.aiduct_pro.utils.get_file_url',
            args: {
            'fileName': fileName
            },
            async: false,
            callback: function(r) {
            if (!r.exc) {   
                console.log(r.message); 
                fileUrl = r.message;
                if (typeof pdfjsLib === 'undefined') {
                    let a = "https://" + window.location.hostname + '/assets/pibifrappe/js/pdf.min.js';
                    // Cargar el script de PDF.js desde CDN
                    loadScript(a, function() { 
                        let lok = processPDF(fileName, fileUrl); 
                        resolve(lok);
                    });
                } else {
                    let lok =  processPDF(fileName, fileUrl);
                    resolve(lok);
                }
            } else { reject = r.exc; }
            }
        });   
    });

}