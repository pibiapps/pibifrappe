// pibiFrappe Map View Override
// This extends the base MapView class to customize the popup for DocTypes 

frappe.provide("frappe.views");

// Store the original MapView class
const OriginalMapView = frappe.views.MapView;

// Override the MapView class
frappe.views.MapView = class CustomMapView extends OriginalMapView {
    async render_map_view() {
        // Call the parent render_map_view to set up the map
        this.map_id = frappe.dom.get_unique_id();
        this.$result.html(`<div id="${this.map_id}" class="map-view-container"></div>`);
        L.Icon.Default.imagePath = frappe.utils.map_defaults.image_path;
        this.map = L.map(this.map_id).setView(
            [43.5453, -5.6615],
            frappe.utils.map_defaults.zoom
        );
        L.tileLayer(frappe.utils.map_defaults.tiles, frappe.utils.map_defaults.options).addTo(
            this.map
        );
        L.control.scale().addTo(this.map);
        
        if (this.coords.features && this.coords.features.length) {
            frappe.db.exists('pibiFrappe Map', this.doctype)
            .then(exists => {
                if (exists) {
                    frappe.db.get_doc('pibiFrappe Map', this.doctype)
                        .then( docm => {
                            if (docm && docm.document === this.doctype) {
                                this.map.setView([docm.latitude, docm.longitude], docm.zoom);
                                this.renderDocmPoints(docm);
                                // Fit bounds to show all markers for Employee Checkin
                                this.fitBoundsToMarkers();
                            }
                        });
                } else {
                    // Use default rendering for other doctypes
                    this.renderDefaultPoints();
                    // Pan to the last coordinate for other doctypes
                    let lastCoords = this.coords.features[0].geometry.coordinates.reverse();
                    this.map.panTo(lastCoords, 8);
                }
            });
        }
    }

    async renderDocmPoints(docm) {
        // Add custom styles for the popup
        this.addCustomStyles(docm);

        // Store all markers to calculate bounds later
        this.docmMarkers = [];

        for (let feature of this.coords.features) {
            const docName = feature.properties.name;
            
            try {
                // Fetch complete document data permissions user
                const result = await frappe.db.get_list(docm.document, {
                    fields: ['*'],
                    filters: { name: docName },
                    limit: 1
                });
                
                if (result && result.length > 0) {
                    feature.properties = {
                        ...feature.properties,
                        ...result[0]
                    };
                }
            } catch (err) {
                console.error(`Error fetching ${docm.document} data for ${docName}:`, err);
            }
            
            var markerColor = '#3b28a7ff';
            var markerClassIcon = 'fa fa-circle';
            var marker_field = "";
            if (docm.marker_changed == 1) {
                marker_field = feature.properties[docm.marker_field];
                if (!marker_field) {
                   marker_field = ""; 
                }
                let lok = 0;
                let valor1;
                let valor2;
                if (typeof marker_field === "string") {
                    valor1 = marker_field.toUpperCase();
                    lok = 1;
                } else {
                    valor1 = marker_field;
                }
                for (let marker of docm.markers) {
                    if (lok == 1) {
                        valor2 = marker.value.toUpperCase();
                    } else {
                       valor2 = marker.value; 
                    }
                    if (marker.condition == "Equals" && valor1 == valor2) {
                        markerColor = marker.color;
                        markerClassIcon = marker.class_icon;
                        continue;
                    }
                    if (marker.condition == "Not Equals" && valor1 != valor2) {
                        markerColor = marker.color;
                        markerClassIcon = marker.class_icon;
                        continue;
                    }
                    if (marker.condition == "Like" && valor1.includes(valor2)) {
                        markerColor = marker.color;
                        markerClassIcon = marker.class_icon;
                        continue;
                    }
                    if (marker.condition == "Not Like" && !valor1.includes(valor2)) {
                        markerColor = marker.color;
                        markerClassIcon = marker.class_icon;
                        continue;
                    }
                    if (marker.condition == "In" || marker.condition == "Not In") {
                        let aa = valor2.split(",");
                        if ((marker.condition == "In" && aa.includes(valor1)) || (marker.condition == "Not In" && !aa.includes(valor1))) {
                            markerColor = marker.color;
                            markerClassIcon = marker.class_icon;
                            continue;
                        }  
                    }
                    if (marker.condition == "Is" && valor1 != "") {
                        markerColor = marker.color;
                        markerClassIcon = marker.class_icon;
                        continue;
                    }
                    if (marker.condition == ">" && valor1 > valor2) {
                        markerColor = marker.color;
                        markerClassIcon = marker.class_icon;
                        continue;
                    }
                    if (marker.condition == "<" && valor1 < valor2) {
                        markerColor = marker.color;
                        markerClassIcon = marker.class_icon;
                        continue;
                    }
                    if (marker.condition == ">=" && valor1 >= valor2) {
                        markerColor = marker.color;
                        markerClassIcon = marker.class_icon;
                        continue;
                    }
                    if (marker.condition == "<=" && valor1 <= valor2) {
                        markerColor = marker.color;
                        markerClassIcon = marker.class_icon;
                        continue;
                    }
                }
            } 
            feature.properties["markerColor"] = markerColor;
            feature.properties["markerClassIcon"] = markerClassIcon;
            feature.properties["markerTitle"] = feature.properties[docm.title_field];
            feature.properties["markerField"] = marker_field;
            feature.properties["doctype"] = docm.document.toLowerCase().replace(/ /g, "_");

            const popupContent = await this.getDocmPopupContent(feature.properties, docm);
            
            // Create custom marker with color based on log type
            const markerIcon = L.divIcon({
                html: `<div style="background-color: ${markerColor}; width: 12px; height: 12px; border-radius: 50%; border: 2px solid white; box-shadow: 0 2px 4px rgba(0,0,0,0.3);"></div>`,
                className: 'custom-div-icon',
                iconSize: [16, 16],
                iconAnchor: [8, 8]
            });

            const coords = feature.geometry.coordinates.slice().reverse();
            const marker = L.marker(coords, { icon: markerIcon })
                .bindPopup(popupContent, {
                    maxWidth: "70vw",
                    className: 'docm-popup'
                })
                .addTo(this.map);
            
            // Store marker for bounds calculation
            this.docmMarkers.push(marker);
        }
    }

    renderDefaultPoints() {
        // Default rendering for other doctypes
        this.coords.features.forEach((feature) => {
            const popupContent = `
                <div class="p-3">
                    <div class="font-bold mb-2">${feature.properties.name}</div>
                    <a href="/app/${frappe.router.slug(this.doctype)}/${feature.properties.name}">View Details</a>
                </div>
            `;
            
            L.geoJSON(feature)
                .bindPopup(popupContent)
                .addTo(this.map);
        });
    }

    async getDocmPopupContent(props, docm) {
        // Format date and time
        const checkinDate = props.time ? frappe.datetime.str_to_user(props.time).split(' ')[0] : '';
        const checkinTime = props.time ? moment(props.time).format('HH:mm:ss') : '';
        
        // Determine log type styles
        const logTypeColor = props.markerColor;
        const logTypeIcon = props.markerClassIcon;
        
        let content = `
            <div class="docm-popup-container">
                <div class="popup-header">
                    <div class="popup-title">${props.markerTitle}</div>
                    <span class="log-type-badge" style="background-color: ${logTypeColor};">
                        <i class="fa fa-sign-${logTypeIcon}"></i> ${__(props.markerField)}
                    </span>
                </div>
                
                <div class="popup-separator"></div>
                <div class="row form-section card-section visible-section">
        `;        
        
        let columns = 1;
        for (let infc of docm.info) { 
            if (infc.field == "Column Break") {
                columns += 1;
            }
        }
        let classc = (12 / columns);
        content += `
            <div class="form-column col-sm-${classc}">
        `;  

        // Add optional fields if they exist
        for (let inf of docm.info) {
            if (inf.field == "Column Break") {
                content += `
                    </div>
                    <div class="form-column col-sm-${classc}">
                `;
                continue;
            }
            let field = frappe.meta.get_docfield(docm.document, inf.field);
            let vlabel = inf.label || " ";
            let vstyle = inf.additional_style? ('style="' + inf.additional_style + '"') : "";
            
            if (field.fieldtype == "Table") {
                
                let record = await frappe.db.get_doc(docm.document, props.name);
                if (record) {
                    let lrecords = applyFilters(record[inf.field], inf.filters);
                    if (lrecords && lrecords.length > 0) {
                        content += `
                        <div class="popup-field" ${vstyle}>
                            <div class="popup-label">${__(vlabel)}</div>
                            `;
                        for (let i = 0; i < inf.rows; i++) {
                            content += `
                                <div class="popup-value" ${vstyle}>${lrecords[i][inf.table_field]}</div>
                                `;
                        }
                        content += `
                        </div>
                        `;

                    }
                    
                }
            } else {
                let dato = props[inf.field];
                if (dato) {
                    if  (field.fieldtype == "Attach Image") {
                        content += `
                        <img class="sidebar-image" ${vstyle} src="${dato}"></img>
                        `;
                    } else {
                        content += `
                            <div class="popup-field" ${vstyle}>
                                <div class="popup-label">${__(vlabel)}</div>
                                <div class="popup-value" ${vstyle}>${dato}</div>
                            </div>
                        `;
                    }
                }
            }

        }

        // Add links
        content += `
                    </div>
                </div>
                
                <div class="popup-links">
                    <a href="/app/${props.doctype}/${props.name}" target="_blank" class="primary-link">
                        <i class="fa fa-external-link"></i> ${__('View Record')}
                    </a>
        `;

        content += `
                </div>
            </div>
        `;

        return content;
    }

    addCustomStyles(docm) {
        if (!document.getElementById('docm-map-styles')) {
            const styleSheet = document.createElement('style');
            styleSheet.id = 'docm-map-styles';
            styleSheet.textContent = ` ${docm.style_sheet} `;
            document.head.appendChild(styleSheet);
        } else {
            const styleSheet = document.getElementById('docm-map-styles');
            styleSheet.textContent = ` ${docm.style_sheet} `;
        }
    }

    fitBoundsToMarkers() {
        if (this.docmMarkers && this.docmMarkers.length > 0) {
            // Create a feature group from markers
            const group = new L.featureGroup(this.docmMarkers);
            
            // Get bounds of all markers
            const bounds = group.getBounds();
            
            // Fit map to bounds with some padding
            this.map.fitBounds(bounds, {
                padding: [50, 50],
                maxZoom: 16 // Prevent zooming in too close if only one marker
            });
        }
    }
};

function applyFilters(array, filters) {
    if (!filters || filters.length === 0) {
        return array;  
    }

    return array.filter(row => {
        return filters.every(f => {
            let [campo, operador, valor] = f;
            let actual = row[campo];

            switch (operador) {
                case "=":  return actual == valor;
                case "!=": return actual != valor;
                case ">":  return actual > valor;
                case "<":  return actual < valor;
                case ">=": return actual >= valor;
                case "<=": return actual <= valor;
                case "in": return Array.isArray(valor) && valor.includes(actual);
                case "not in": return Array.isArray(valor) && !valor.includes(actual);
                case "like": return actual && actual.toString().includes(valor.replace(/%/g, ""));
                case "not like": return actual && !actual.toString().includes(valor.replace(/%/g, ""));
                default: return true; 
            }
        });
    });
}