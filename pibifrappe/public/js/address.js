// Address form (pibiFrappe). Was the Client Script «pibiFrappe Address Form»;
// its helpers were globals (activateFetch, createGeoJSON, validateGeoJSON...)
// that clashed with other apps' Address scripts, so they live in pibifrappe.address.
frappe.provide("pibifrappe.address");

frappe.ui.form.on('Address', {
	refresh(frm) {
		// The town as saved: fillStandard compares address_line2 with it when the town changes
		frm.pfp_last_town = frm.doc.pfp_town;
		frm.$wrapper.find('button[data-fieldname="pfp_fetch_map"]').removeClass('btn-xs btn-default').addClass('btn-info btn-sm');
		pibifrappe.address.activateFetch(frm);
		// refresh runs on every save/reload: rebind instead of stacking handlers
		frm.fields_dict.latitude.$input.off('paste.pfp').on('paste.pfp', function(e) {
		    pibifrappe.address.pasteLatLon(e,frm);
        });
        frm.fields_dict.longitude.$input.off('paste.pfp').on('paste.pfp', function(e) {
		    pibifrappe.address.pasteLatLon(e,frm);
        });
	}, 
	pfp_route_type(frm){
	    pibifrappe.address.buildLine1(frm);
	},
	pfp_route(frm){
	    pibifrappe.address.buildLine1(frm);
	},
	pfp_number(frm){
	    pibifrappe.address.buildLine1(frm);
	},
	pfp_staircase(frm){
	    pibifrappe.address.buildLine1(frm);
	},
	pfp_floor(frm){
	    pibifrappe.address.buildLine1(frm);
	},
	pfp_door(frm){
	    pibifrappe.address.buildLine1(frm);
	},
	pfp_town(frm){
	    pibifrappe.address.fillStandard(frm);
	},
    pincode: function(frm) {
        pibifrappe.address.activateFetch(frm);
    },
    city: function(frm) {
        pibifrappe.address.activateFetch(frm);
    },
    country: function(frm) {
        pibifrappe.address.activateFetch(frm);
    },
    longitude: function(frm) {
         if (frm.doc.latitude && frm.doc.longitude) {
            pibifrappe.address.createGeoJSON(frm);
        }
    },
    latitude: function(frm) {
        if (frm.doc.latitude && frm.doc.longitude) {
            pibifrappe.address.createGeoJSON(frm);
        }
    },
    pfp_position: function(frm) {
        if (frm.doc.pfp_position) {
            try {
                var geojson = JSON.parse(frm.doc.pfp_position);
                if (pibifrappe.address.validateGeoJSON(geojson)) {
                    var i = geojson.features.length - 1;
                    var coordinates = geojson.features[i].geometry.coordinates;
                    if (frm.doc.latitude != coordinates[1] || frm.doc.longitude != coordinates[0] ) {
                        const sep = pibifrappe.address.getDecimalSeparator();
                        frm.set_value('latitude', coordinates[1]).then(() => {
                            var ilat = frm.doc.latitude.toString().replace(".", sep);
                            frm.fields_dict.latitude.$input.val(ilat);
                        });
                        frm.set_value('longitude', coordinates[0]).then(() => {
                            var ilon = frm.doc.longitude.toString().replace(".", sep);
                            frm.fields_dict.longitude.$input.val(ilon);
                        });
                        pibifrappe.address.createGeoJSON(frm);
                        frappe.show_alert(__('Marker moved to coordinates [lng, lat]: ') + coordinates);
                    }
                    
                } else {
                    throw new Error('Invalid GeoJSON format');
                }
            } catch (e) {
                console.error('Invalid GeoJSON format in position:', e);
                frappe.msgprint(__('Invalid GeoJSON format.'));
            }
        }
    },
	pfp_fetch_map: function(frm) {
	    if (frm.doc.country && (frm.doc.pincode || frm.doc.city)) {
	        let address = (frm.doc.address_line1? frm.doc.address_line1 : "") + (frm.doc.address_line2 ? (" " + frm.doc.address_line2) : "");
            frappe.call({
                method: "pibifrappe.pibifrappe.utils.get_coordinates_from_address",
                args: {
                    "address": address || '',
                    "city": frm.doc.city || '',
                    "province": frm.doc.state || '',
                    "country": frm.doc.country || '',
                    "postal_code": frm.doc.pincode || ''
                },
                callback: function(response) {
                    if (response && response.message) {
                        let data = response.message;
                        if (data[0] && data[0].lat && data[0].lon) {
                            const sep = pibifrappe.address.getDecimalSeparator();
                            let lat = Number.parseFloat(data[0].lat.trim()).toFixed(6);
                            if (!isNaN(lat)) {
                                frm.set_value('latitude', lat).then(() => {
                                    var ilat = frm.doc.latitude.toString().replace(".", sep);
                                    frm.fields_dict.latitude.$input.val(ilat);
                                });
                            }
                            let lon = Number.parseFloat(data[0].lon.trim()).toFixed(6);
                            if (!isNaN(lon)) {
                                frm.set_value('longitude', lon).then(() => {
                                    var ilon = frm.doc.longitude.toString().replace(".", sep);
                                    frm.fields_dict.longitude.$input.val(ilon);
                                });
                            }
                        }
                        if (data[0] &&  data[0].display_name && !frm.doc.pincode ) {
                            const elementos = data[0].display_name.split(",");
                            const pincode = elementos.find(e => /^\d{5}$/.test(e.trim()));
                            if (pincode) {
                                frm.set_value("pincode", pincode);
                            }
                        }
                    }
                }
                
            });
	        
	        frm.refresh_fields();
	    } else {
	        frappe.msgprint(__('Fill all fields for automatic location'));
	        
	    }
	},
	validate: async function(frm) {
        if (frm.is_new() && frm.doc.address_title) {
          const exists = await frappe.db.exists(frm.doc.doctype, frm.doc.address_title);
          if (exists) {
            frappe.msgprint(__('A record already exists for: {0}', [frm.doc.address_title]));
            frappe.validated = false;
          }
        }
    }
});

pibifrappe.address.createGeoJSON = function (frm) {
    let lat = frm.doc.latitude;
	let lon = frm.doc.longitude;
		
	let newgeo = `{
 "type":"FeatureCollection",
 "features":[
   {
    "type":"Feature",
    "properties":{},
    "geometry":{
     "type":"Point",
     "coordinates":[${lon},${lat}]
     }
   }
  ]
}`;
		frm.set_value('pfp_position', newgeo );
};

pibifrappe.address.activateFetch = function (frm) {
    if (frm.doc.country && (frm.doc.pincode || frm.doc.city)) {
        frm.$wrapper.find('button[data-fieldname="pfp_fetch_map"]').prop('disabled', 0);
    } else {
        frm.$wrapper.find('button[data-fieldname="pfp_fetch_map"]').prop('disabled', 1);
    }
};

pibifrappe.address.validateGeoJSON = function (geojson) {
    if (!geojson || geojson.type !== "FeatureCollection" || !Array.isArray(geojson.features) || geojson.features.length === 0) {
        return false;
        
    }
    let feature = geojson.features[0];
    return feature.type === "Feature" && feature.geometry && feature.geometry.type === "Point" && Array.isArray(feature.geometry.coordinates);
};

pibifrappe.address.buildLine1 = function (frm) {
    if (frm.doc.pfp_route) {
        let trt = ""
        let rt = frm.doc.pfp_route_type ? frm.doc.pfp_route_type : " " ;
        if (frm.doc.pfp_route === frm.doc.pfp_route.toUpperCase()) {
            trt = rt;
        } else {
            trt = rt.length > 2 ? (rt.charAt(0).toUpperCase() + rt.slice(1).toLowerCase() ) : rt;
        }
    
        let vline1 = (trt ? (trt + " ") : "") + 
        (frm.doc.pfp_route ? (frm.doc.pfp_route + " ") : "") + 
        (frm.doc.pfp_number ? ( frm.doc.pfp_number + ", ") : "") + 
        (frm.doc.pfp_staircase ? (__("ESC.") + " " + frm.doc.pfp_staircase + ", ") : "") + 
        (frm.doc.pfp_floor ? (frm.doc.pfp_floor ) : "") + 
        (frm.doc.pfp_door ? ("-" + frm.doc.pfp_door) : "") ;
        
        if (vline1 && vline1.endsWith(", ") ) {
            let i = vline1.length - 2 ;
            vline1 = vline1.substring(0, i);
        }
        if (vline1 && vline1 != "" ){
            frm.set_value('address_line1', vline1 );
        }
    }
};

pibifrappe.address.fillStandard = function (frm) {
    // Read the town record: its name is "{INE code}-{town}" and its municipality link
    // is the INE code, so the readable names come from town and municipality_name
    if (!frm.doc.pfp_town) return;
    const fields = ["town", "municipality_name", "province", "ccaa"];
    // The previous town (as loaded, or the last one chosen): its name may sit in address_line2
    const previous = frm.pfp_last_town !== frm.doc.pfp_town ? frm.pfp_last_town : null;
    frm.pfp_last_town = frm.doc.pfp_town;
    Promise.all([
        frappe.db.get_value('pibiFrappe Town', frm.doc.pfp_town, fields),
        previous ? frappe.db.get_value('pibiFrappe Town', previous, fields) : Promise.resolve(null),
    ]).then(([r, prev_r]) => {
        const t = r && r.message;
        if (!t) return;
        const town = (t.town || "").trim();
        const municipality = (t.municipality_name || "").trim();
        let city = town;
        if (municipality && !town.startsWith(municipality)) {
            frm.set_value('address_line2', town);
            city = municipality;
        } else if (frm.doc.address_line2 && pibifrappe.address.line2FromTown(prev_r && prev_r.message) === frm.doc.address_line2.trim()) {
            // The previous town had put its name in address_line2: it no longer applies.
            // Anything else in address_line2 was typed by the user and stays.
            frm.set_value('address_line2', '');
        }
        frm.set_value('city', city);
        if (t.province) {
            frm.set_value('state', t.province);
        }
        if (t.ccaa) {
            frm.set_value('county', t.ccaa);
        }
    });
};

// What fillStandard writes to address_line2 for a town record (null when it writes nothing)
pibifrappe.address.line2FromTown = function (t) {
    if (!t) return null;
    const town = (t.town || "").trim();
    const municipality = (t.municipality_name || "").trim();
    return municipality && !town.startsWith(municipality) ? town : null;
};

pibifrappe.address.pasteLatLon = function (e, frm) {
    let textPaste = (e.originalEvent || e).clipboardData.getData('text').split(",");
    e.preventDefault(); 
    if (textPaste[0] && textPaste[1]) {
        const sep = pibifrappe.address.getDecimalSeparator();
        let lat = Number.parseFloat(textPaste[0].trim()).toFixed(6);
        if (!isNaN(lat)) {
            frm.set_value('latitude', lat).then(() => {
                var ilat = frm.doc.latitude.toString().replace(".", sep);
                frm.fields_dict.latitude.$input.val(ilat);
            });
        }
        let lon = Number.parseFloat(textPaste[1].trim()).toFixed(6);
        if (!isNaN(lon)) {
            frm.set_value('longitude', lon).then(() => {
                var ilon = frm.doc.longitude.toString().replace(".", sep);
                frm.fields_dict.longitude.$input.val(ilon);
            });
        }
    }
};
pibifrappe.address.getDecimalSeparator = function () {
    const fmt = (frappe.boot.user.defaults || {}).number_format || (frappe.boot.sysdefaults || {}).number_format || "#,###.##";
    const match = fmt.match(/[#0](\D)[#0]+$/);

    if (match && match[1]) {
        return match[1]; 
    }
    return '.';
};
