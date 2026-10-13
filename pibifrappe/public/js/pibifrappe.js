frappe.provide('frappe._custom');
const original_set_route = frappe.set_route;
frappe._custom.original_set_route = original_set_route;
const isInIframe = window.self !== window.top;
window.pfp_main_menu = null;
window.pfp_main_menu_sw = null;
window.pfp_main_menu_ready = false;
let ws = null;

// Pre-build main menu in background on app init
if (!isInIframe && frappe.boot.pfp_settings &&
    (frappe.boot.pfp_settings.csv_main_menu_list == 1 || frappe.boot.pfp_settings.csv_main_menu_form == 1)) {
    frappe.after_ajax(() => {
        setTimeout(() => {
            try {
                const $container = $(cur_page.container);
                const $ghostWrapper = $container.clone(true, true);
                ws = new frappe.views.Workspace($ghostWrapper);
                $($ghostWrapper).bind("show", function () { ws.show(); });

                // Poll until sidebar is ready, then cache it
                let prebuildAttempts = 0;
                function prebuildMenu() {
                    prebuildAttempts++;
                    if (ws && ws.sidebar && ws.sidebar[0] && ws.sidebar[0].children.length) {
                        const newSw = document.createElement('div');
                        newSw.classList.add('custom-control');
                        newSw.classList.add('custom-switch');
                        newSw.style.setProperty('margin-top', '6px', 'important');
                        newSw.style.setProperty('margin-bottom', '6px', 'important');
                        newSw.innerHTML = `
                            <input type="checkbox" class="custom-control-input" id="mmSwitch" style="display: none;">
                            <label class="custom-control-label" for="mmSwitch">`+ __("Main Menu") + `</label>
                        `;
                        window.pfp_main_menu_sw = newSw;

                        const newDiv = document.createElement('div');
                        newDiv.id = 'main_menu';
                        newDiv.style.display = 'none';
                        newDiv.appendChild(ws.sidebar[0]);
                        newDiv.querySelectorAll('.drag-handle').forEach(el => el.style.display = 'none');
                        newDiv.querySelectorAll('.dropdown-btn').forEach(el => el.style.display = 'none');
                        newDiv.querySelectorAll('.standard-sidebar-item').forEach(el => el.style.padding = '0 0');
                        newDiv.querySelectorAll('.sidebar-item-control').forEach(el => el.style.marginLeft = 'auto');
                        window.pfp_main_menu = newDiv;
                        window.pfp_main_menu_ready = true;
                    } else if (prebuildAttempts < 40) {
                        setTimeout(prebuildMenu, 200);
                    }
                }
                setTimeout(prebuildMenu, 300);
            } catch(e) { /* silent */ }
        }, 500);
    });
}

// Fix missing Bootstrap .visible-xs rule in Frappe v15
// Frappe hides .visible-xs at >=576px but never shows it below 576px
const visXsFix = document.createElement("style");
visXsFix.innerHTML = `
    @media (max-width: 575.98px) {
        .visible-xs { display: inline !important; }
    }
    @media (min-width: 576px) and (max-width: 767.98px) {
        .page-actions .visible-xs { display: inline !important; }
    }`;
document.head.appendChild(visXsFix);

// Small screen devices - Horizontal scroll in list view
if (frappe.boot.pfp_settings.ssd_list_view == 1) {
    const style = document.createElement("style");
    style.innerHTML = `
    @media (max-width: 767.98px) {
        .frappe-list {
            width: 100%;            
            overflow-x: auto;
        }
        .frappe-list .result {
            min-width: 800px;     
        }
        .frappe-list .hidden-xs {
            display: block !important;
        }
        .frappe-list .level-item.visible-xs.text-right {
            display: none !important;
        }
        .frappe-list .level-item.list-row-activity.hidden-xs{
            display: none !important;
        }
        .frappe-list .hide {
            display: none !important;
        }
        .list-row .tag-col, .list-row-head .tag-col {
            margin-left: 1px;
            min-width: 60px;
        }   
    }`;
    document.head.appendChild(style);
}

// Small screen devices - List view button visible
if (frappe.boot.pfp_settings.ssd_list_view_button == 1) {
    const style = document.createElement("style");
    style.innerHTML = `
    @media (max-width: 767.98px) {
        .flex.col.page-actions.justify-content-end .custom-actions.hidden-xs.hidden-md {
            display: block !important;
        }
        .flex.col.page-actions.justify-content-end .custom-actions.hidden-xs.hidden-md .inner-group-button {
            display: none !important;
        }
    }
    @media (max-width: 991.98px) {
        .flex.col.page-actions.justify-content-end .custom-actions.hidden-xs.hidden-md {
            display: block !important;
        }
        .flex.col.page-actions.justify-content-end .custom-actions.hidden-xs.hidden-md .inner-group-button {
            display: none !important;
        }
    }`;
    document.head.appendChild(style);
}

// Small screen devices - Overlay sidebar menu does not hide when displaying submenu
if (window.innerWidth <= 991.98 ) {
    if (frappe.boot.pfp_settings.ssd_sidebar_menu == 1) {
        setTimeout(() => {
            const sidebar = document.querySelector('.desk-sidebar');
            if (sidebar) {
                sidebar.addEventListener('click', (e) => {
                const chevron = e.target.closest('.drop-icon');
                if (!chevron) return;
                
                e.stopPropagation();
                e.preventDefault();
                e.stopImmediatePropagation();
                
                const parentItem = chevron.closest('.sidebar-item-container');
                if (parentItem) {
                    const childContainer = parentItem.querySelector('.sidebar-child-item');
                    if (childContainer) {
                    childContainer.classList.toggle('hidden');
                    const chevronIcon = chevron.querySelector('use');
                    if (chevronIcon) {
                        const isExpanded = !childContainer.classList.contains('hidden');
                        chevronIcon.setAttribute('href', isExpanded ? '#es-line-up' : '#es-line-down');
                    }
                    }
                }
                }, true);
            }
        }, 600);  
    }
}

// Changes in standard views and new common functionality

// Changes in standard views - Open Link in PC and/or MOBILE
if ( (window.innerWidth > 991.98 && (frappe.boot.pfp_settings.csv_view_link == 1 || frappe.boot.pfp_settings.csv_create_link == 1 || 
        frappe.boot.pfp_settings.csv_view_list_record == 1 )) || 
    (window.innerWidth <= 991.98 && (frappe.boot.pfp_settings.csv_view_link_mob == 1 || frappe.boot.pfp_settings.csv_create_link_mob == 1 || 
        frappe.boot.pfp_settings.csv_view_list_record_mob == 1 
    )) ) {

    // Prevent it from entering a loop of creating successive nested iframes    
    if ( !isInIframe) {
        frappe.require(['/assets/pibifrappe/js/pfp_apps/slide_panel.js'], function() {
            setTimeout(() => {
                const pfp_apps = frappe.pfp_apps || window.pfp_apps ;
                if (!pfp_apps.slide_panel.iframeElement) {
                    pfp_apps.slide_panel.init(document);  
                }
            }, 0);
            
        });
    }
    
    frappe.set_route = function (...args) {
        const prev_route = frappe.router.current_route || [];
        const pfp_apps = frappe.pfp_apps || window.pfp_apps ;
        const slugify = str => str.toLowerCase().replace(/\s+/g, '-');
        let active = document.activeElement;

        if (!isInIframe) {
            if  (typeof pfp_apps != 'undefined' && 
                (( frappe.boot.pfp_settings.csv_view_link == 1 && prev_route[0] === "Form" &&
                    !prev_route[2].startsWith("new-")  && 
                args && args[0] && typeof args[0] === "string" && args[0].slice(0, 5) === "/app/" &&
                args[0].split("/").length - 1 === 3  
                ) ||
                (frappe.boot.pfp_settings.csv_create_link == 1 && prev_route[0] === "Form" &&
                    args && args[2] && args[0] === "Form" && args[2].slice(0, 4) === "new-" &&
                    active && active.tagName === "INPUT"
                ) ||
                (frappe.boot.pfp_settings.csv_view_list_record == 1 && prev_route[0] === "List" &&
                    args && args[0] && typeof args[0] === "string" && args[0].slice(0, 5) === "/app/" &&
                    args[0].split("/").length - 1 === 3 ) ||
                (args && args[0] && typeof args[0] === "string" && args[0].includes("/files/")))
                ) {
                
                let url = !args[2] ? args[0] : `/app/${slugify(args[1])}/${slugify(args[2])}` ;
                
                if (!pfp_apps.slide_panel.iframeElement) {
                    pfp_apps.slide_panel.init(document);  
                } 
                // Pass the list context to the iframe for navigation
                if (prev_route[0] === "List") {
                    const iframe = pfp_apps.slide_panel.iframeElement;
                    iframe.contentWindow.frappe.views.list_view = frappe.views.list_view ;
                }
                if (!args[2]) {
                    pfp_apps.slide_panel.openWithUrl(url, "");
                } else {
                    let route = Array.from(args);

                    return new Promise((resolve) => {
                        route = frappe.router.get_route_from_arguments(route);
                        route = frappe.router.convert_from_standard_route(route);
                        let sub_path = frappe.router.make_url(route);
                        sub_path += frappe.route_hash || "";
                        frappe.route_hash = null;
                        
                        localStorage["route_options"] = JSON.stringify(frappe.route_options);
                        pfp_apps.slide_panel.openWithUrl(sub_path, "", active);
                        frappe.open_in_new_tab = false;
                        
                        setTimeout(() => {
                            frappe.after_ajax &&
                                frappe.after_ajax(() => {
                                    resolve();
                                });
                        }, 100);
                    }).finally(() => (frappe.route_flags = {}));
                }
            
            } else {
                return original_set_route.apply(this, args);
            }
        } else {
            return original_set_route.apply(this, args);
        }
    };
    
}

// Only http(s) URLs (absolute or relative to the site) are opened: a File URL is user data
function pfp_safe_file_url(url) {
    if (!url) return null;
    try {
        const parsed = new URL(url, window.location.origin);
        return ["http:", "https:"].includes(parsed.protocol) ? url : null;
    } catch (e) {
        return null;
    }
}

// Changes in standard views - Open attachments of the form sidebar in the slide panel (PC and/or MOBILE).
// Registered once: it used to be added again on every route change to a form.
function pfp_attachment_click(e) {
    if (isInIframe) return;
    const enabled = window.innerWidth > 991.98
        ? frappe.boot.pfp_settings.csv_view_attach == 1
        : frappe.boot.pfp_settings.csv_view_attach_mob == 1;
    if (!enabled) return;

    const target = e.target.closest('ul.sidebar-menu.form-attachments .pfp-attachment-open[data-url]');
    if (!target) return;

    const url = pfp_safe_file_url(target.dataset.url);
    if (!url) return;

    const pfp_apps = frappe.pfp_apps || window.pfp_apps;
    if (!pfp_apps || !pfp_apps.slide_panel) return;

    e.preventDefault();
    e.stopPropagation();
    e.stopImmediatePropagation();
    pfp_apps.slide_panel.openWithUrl(url, target.textContent);
}
if (frappe.boot.pfp_settings.csv_view_attach == 1 || frappe.boot.pfp_settings.csv_view_attach_mob == 1) {
    document.addEventListener('click', pfp_attachment_click, true);
}

frappe.router.on("change", () => {
    // stop previous observations so as not to consume unnecessary resources
    if (window.__dt_observer) {
        window.__dt_observer.disconnect();
    }

    vrun = frappe.get_route();

    // Changes in standard views - Report view use the entire vertical space
    if ( vrun && vrun.length > 2 && vrun[2] === "Report") {
        if (frappe.boot.pfp_settings.csv_report_view == 1) {
            let target = document.querySelector(".page-body");
            if (target) {
                let observer = new MutationObserver((mutationsList) => {
                    for (let mutation of mutationsList) {
                        if (mutation.type === "childList") {
                            let dt = target.querySelector("div.dt-scrollable");
                            if (dt) {
                                let rows = dt.querySelectorAll("div.dt-row");
                                let totalRows = rows.length;

                                // Add the heights in px of all current lines
                                let totalHeight = 0;
                                rows.forEach(row => {
                                    totalHeight += row.offsetHeight; 
                                });

                                // Set min-height of the scrollable to full and a small margin to prevent scrolling
                                totalHeight = totalHeight + 10;
                                dt.style.minHeight = totalHeight + "px";

                                // Have to listen all the time in case the user changes the pagination size
                                // observer.disconnect();
                            }
                        }
                    }
                });

                observer.observe(target, {
                    childList: true,   
                    subtree: true      
                });
                
                window.__dt_observer = observer;
            }
        }
    }

    // View Manin Menu List
    if ( vrun && vrun.length > 2 && (vrun[0] === "List" || vrun[0] === "Report")) {  
        frappe.after_ajax(() => {
            if (!isInIframe) {
                if (frappe.boot.pfp_settings.csv_main_menu_list == 1) {
                    build_main_menu('list');
                }
            }
        });
    }

    // Form view not in new record
    if ( vrun && vrun.length > 2 && vrun[0] === "Form" && !vrun[2].startsWith("new") ) {  
        // View Manin Menu in Form
        // and 
        // Intervene in access to attachments and change the title in internal navigation within the iframe
        frappe.after_ajax(() => {
            if (!isInIframe) {
                if (frappe.boot.pfp_settings.csv_main_menu_form == 1) {
                    build_main_menu('form');
                }

            } else {
                setTimeout(() => {
                    let titleElement = window.top.document.querySelector('#appsCurtainTitle');
                    if (titleElement) {
                        let origen = window.self.document.getElementById('navbar-breadcrumbs');
                        if (origen ) {
                            let partes = Array.from(origen.children)
                            .map(el => el.textContent.trim())
                            .filter(Boolean); 

                            titleElement.textContent = partes.slice(0, -1).join(' - ');
                        }  
                    } 
                }, 1000);
            }
        });
        

        // New common functionality - Multiconnection for DocTypes with multiple links to another
        if (frappe.boot.pfp_settings.ncf_multiconnection == 1) {
            Promise.resolve(
                (frappe.boot.pfp_multiconnect || [])
                    .filter(r => r.source_doctype === vrun[1])
                    .map(r => Object.assign({}, r))
            ).then(records => {
                if (records && records.length > 0) {
                    setTimeout(() => {
                    let newDiv = document.querySelector('#pfp_multi');
                    if (!newDiv) {
                        newDiv = document.createElement('div');
                        newDiv.id = "pfp_multi";
                        let formLinks = document.querySelector('div.row.form-dashboard-section.form-links');
                        if (formLinks) {
                            let sectionBody = formLinks.querySelector('div.section-body');
                            if (sectionBody) {
                                let transactions = sectionBody.querySelector('div.transactions');
                                if (transactions) {
                                    let formDocuments = transactions.querySelector('div.form-documents');
                                    if (formLinks.classList.contains("hide-control")) {
                                        formLinks.classList.remove("hide-control");
                                        if (!formDocuments) {
                                            transactions.innerHTML =`
                                            <div class="form-documents">
                                                <div class="row">
                                                <\div>
                                            <\div>
                                            `;
                                            formDocuments = transactions.querySelector('div.form-documents');
                                        }
                                    }
                                    if (formDocuments) {
                                        let rows = formDocuments.querySelectorAll('div.row');
                                        let lastRow = rows[rows.length - 1]; 
                                        if (lastRow) {
                                            lastRow.appendChild(newDiv);
                                        }
                                    }
                                }
                            }
                        }
                    } else {
                        let formLinks = document.querySelector('div.row.form-dashboard-section.form-links');
                        if (formLinks && formLinks.classList.contains("hide-control")) {
                            formLinks.classList.remove("hide-control");
                        }
                    }
                    let pfpmhtml = `<div class="form-link-title"> <span>${__("Multiconnection")}</span> </div>`;
                    newDiv.classList.add("col-md-4");
                    for (let i = 0; i < records.length; i++) {
                        let name = frappe.utils.escape_html(records[i]["name"])
                        let title = frappe.utils.escape_html(records[i]["title"])
                        let docname = encodeURIComponent(vrun[2])
                        let href = "/app/" + records[i]["target_doctype"].toLowerCase().replace(/\s+/g, '-');
                        let hrefadd = href + "/new"
                        href = href + "/view/list?" + records[i]["target_field"] + "=";
                        if (records[i]["equal"] == 1) {
                            href = href + docname ;
                            hrefadd = hrefadd + "?"  + records[i]["target_field"] + "=" + docname ;
                            records[i]["filter"] = [records[i]["target_field"], "=", vrun[2]];
                        } else {
                            href = href + '%5B%22like%22%2C%22%25' + docname + '%25%22%5D' ;
                            records[i]["filter"] = [records[i]["target_field"], "like", "%" + vrun[2] + "%"]
                        }
                        records[i]["cid"] = "cont" + records[i]["title"]
                        pfpmhtml = pfpmhtml + `
                        <div class="document-link" data-doctype="${name}">
                            <div class="document-link-badge" data-doctype="${name}"> 
                                <span class="count hidden" id="${frappe.utils.escape_html(records[i]["cid"])}"></span> 
                                <a class="badge-link" href="${href}">${title}</a> 
                            </div> 
                            <span class="open-notification hidden" title="Open ${name}"> </span>`;
                        if (records[i]["new_record"] == 1) {
                            pfpmhtml = pfpmhtml + `
                            <button class="btn btn-new btn-secondary btn-xs icon-btn" id="${title}" data-doctype="${name}"> 
                                <svg class="icon icon-sm">
                                    <use href="#icon-add"></use>
                                </svg> 
                            </button>`;
                        }
                        pfpmhtml = pfpmhtml + `</div>`;
                        records[i]["hrefadd"] = hrefadd;         
                    }
                    newDiv.innerHTML = pfpmhtml;
                    for (let i = 0; i < records.length; i++) {
                        if (records[i]["new_record"] == 1) {
                            document.getElementById(records[i]["title"]).addEventListener("click", () => {
                                window.location.href = records[i]["hrefadd"] ;
                            });
                        }
                    }
                    for (let i = 0; i < records.length; i++) {
                        if (records[i]["counter"] == 1) {
                            let filters = []
                            filters[0] = records[i]["filter"];
                            frappe.db.count(records[i]["target_doctype"], { filters: filters } ).then(contador => {
                                if (contador) {
                                    let scont = contador > 99 ? "99+" : contador.toString();
                                    let econt = document.getElementById(records[i]["cid"]);
                                    if (econt) {
                                        econt.textContent = scont;
                                        if (econt.classList.contains("hidden")) {
                                            econt.classList.remove("hidden");
                                        }
                                    }
                                }
                            });
                        }
                    }
                    
                    }, 1000);
                }
            });
        }

        // New common functionality - Import emails by uploading .eml or .msg files
        frappe.call({
            method: 'pibifrappe.pibifrappe.doctype.pibifrappe_settings.pibifrappe_settings.is_included',
            args: {
                'docfield': 'ncf_import_eml',
                'doctype': vrun[1]
            },
            callback: function(r) {
                if (!r.exc && r.message && r.message == 1) {
                    frappe.after_ajax(() => {
                        const frm = cur_frm;
                        if (frm && frm.page) {
                            frm.page.add_action_item(__('Import Email'), () => {
                                let dialog = new frappe.ui.Dialog({
                                    title: __("Import Email (.eml / .msg)"),
                                    size: 'large',
                                    fields: [
                                        {
                                            fieldtype: 'Attach',
                                            fieldname: 'email_file',
                                            label: __("Attach email file (.eml or .msg)"),
                                            reqd: 1,
                                            onchange: function() {
                                                const fileUrl = dialog.get_value('email_file');
                                                if (!fileUrl) return;

                                                const ext = fileUrl.split('.').pop().toLowerCase();
                                                if (!['eml', 'msg'].includes(ext)) {
                                                    frappe.msgprint(__("Please upload an .eml or .msg file."));
                                                    dialog.set_value('email_file', '');
                                                    return;
                                                }

                                                // Reset previous state
                                                dialog.get_field('duplicate_warning').toggle(false);
                                                dialog.get_field('attachment_info').toggle(false);

                                                frappe.call({
                                                    method: 'pibifrappe.pibifrappe.utils.import_email_file',
                                                    args: {
                                                        // The File's name: several Files can share a URL (pibidrive dedup)
                                                        'file_name': dialog.fields_dict.email_file.pfp_file_name || null,
                                                        'email_file': fileUrl,
                                                        'doctype': frm.doc.doctype,
                                                        'docname': frm.doc.name
                                                    },
                                                    callback: function(r) {
                                                        if (!r.exc && r.message) {
                                                            const data = r.message;

                                                            // Warn if duplicate email
                                                            if (data.is_duplicate_email) {
                                                                dialog.get_field('duplicate_warning').$wrapper.html(
                                                                    '<div class="alert alert-warning" style="margin: 0;">' +
                                                                    __("This email has already been imported to this record.") +
                                                                    '</div>'
                                                                );
                                                                dialog.get_field('duplicate_warning').toggle(true);
                                                            }

                                                            // Show attachment info
                                                            let info = [];
                                                            if (data.attachments_saved > 0) {
                                                                info.push(__("{0} attachment(s) saved", [data.attachments_saved]));
                                                            }
                                                            if (data.attachments_skipped > 0) {
                                                                info.push(__("{0} duplicate(s) skipped", [data.attachments_skipped]));
                                                            }
                                                            if (info.length) {
                                                                dialog.get_field('attachment_info').$wrapper.html(
                                                                    '<div class="text-muted small" style="padding: 4px 0;">' +
                                                                    info.join(' · ') + '</div>'
                                                                );
                                                                dialog.get_field('attachment_info').toggle(true);
                                                            }

                                                            dialog.set_value('subject', data.subject || '');
                                                            dialog.set_value('from', data.from || '');
                                                            dialog.set_value('to', data.to || '');
                                                            dialog.set_value('cc', data.cc || '');
                                                            dialog.set_value('bcc', data.bcc || '');
                                                            dialog.set_value('date', data.date || '');
                                                            dialog.set_value('body', data.body || '');
                                                            dialog.set_value('content', data.content || '');
                                                            dialog.set_value('from_email', data.from_email || '');
                                                            dialog.set_value('message_id', data.message_id || '');
                                                            dialog.set_value('in_reply_to', data.in_reply_to || '');

                                                            ['subject', 'from', 'to', 'cc', 'bcc', 'date', 'body'].forEach(f => {
                                                                dialog.get_field(f).toggle(true);
                                                            });
                                                        }
                                                    }
                                                });
                                            }
                                        },
                                        {fieldtype: 'HTML', fieldname: 'duplicate_warning', hidden: true},
                                        {fieldtype: 'HTML', fieldname: 'attachment_info', hidden: true},
                                        {fieldtype: 'Data', fieldname: 'subject', label: __("Subject"), read_only: 1, hidden: true},
                                        {fieldtype: 'Data', fieldname: 'from', label: __("From"), read_only: 1, hidden: true},
                                        {fieldtype: 'Data', fieldname: 'to', label: __("To"), read_only: 1, hidden: true},
                                        {fieldtype: 'Data', fieldname: 'cc', label: __("CC"), read_only: 1, hidden: true},
                                        {fieldtype: 'Data', fieldname: 'bcc', label: __("BCC"), read_only: 1, hidden: true},
                                        {fieldtype: 'Data', fieldname: 'date', label: __("Date"), read_only: 1, hidden: true},
                                        {fieldtype: 'HTML Editor', fieldname: 'body', label: __("Body"), hidden: true},
                                        {fieldtype: 'Text Editor', fieldname: 'content', label: __("Content"), hidden: true},
                                        {fieldtype: 'Data', fieldname: 'from_email', hidden: true},
                                        {fieldtype: 'Data', fieldname: 'message_id', hidden: true},
                                        {fieldtype: 'Data', fieldname: 'in_reply_to', hidden: true}
                                    ],
                                    primary_action_label: __("Import"),
                                    primary_action(values) {
                                        values.contact_doctype = frm.doctype;
                                        values.contact = frm.docname;
                                        values.contact_owner = frm.doc.owner;

                                        frappe.call({
                                            method: 'pibifrappe.pibifrappe.utils.create_communication',
                                            args: {"args": values},
                                            callback: function(r) {
                                                if (!r.exc) {
                                                    dialog.hide();
                                                    frm.reload_doc();
                                                    frappe.show_alert({
                                                        message: __("Email imported successfully"),
                                                        indicator: 'green'
                                                    });
                                                }
                                            }
                                        });
                                    }
                                });
                                // Keep the uploaded File's name next to its URL (the Attach control only stores the URL)
                                const email_control = dialog.fields_dict.email_file;
                                const on_upload_complete = email_control.on_upload_complete.bind(email_control);
                                email_control.on_upload_complete = (attachment) => {
                                    email_control.pfp_file_name = attachment && attachment.name;
                                    return on_upload_complete(attachment);
                                };
                                dialog.show();
                            });
                        }
                    });
                }
            }
        });
    }
});

// New common functionality - Attachment description
function get_file_desc(record_file) {
    let d = new frappe.ui.Dialog({
        // Dialog titles are rendered as HTML: the file name is user data
        title: frappe.utils.escape_html(record_file["file_name"] || ""),
        fields: [
            {
                fieldname: 'pfp_description',
                label: __('Description'),
                fieldtype: 'Data',   
                reqd: 1,             
                length: 140, 
                default:  record_file["pfp_description"] || ''        
            }
        ],
        primary_action_label: __('Save description'),
        primary_action(values) {
            if (values.pfp_description) {
                // Acción cuando se presione "Guardar"
                frappe.db.set_value('File', record_file.name, 'pfp_description', values.pfp_description)
                    .then(r => {
                        if (!r.exc) {
                            record_file.span.textContent = values.pfp_description;
                            record_file.pfp_description = values.pfp_description;
                            record_file.a.title=`${frappe.utils.escape_html(values.pfp_description)}`
                            frappe.show_alert(__('Description updated successfully'));
                        }
                    });
                d.hide();
            }
        }
    });

    d.set_secondary_action_label(__('Open file'));
    d.set_secondary_action(() => {
        const url = pfp_safe_file_url(record_file["file_url"]);
        if (url) window.open(url, '_blank', 'noopener');
    });
    d.show();

    const footer = d.$wrapper.find('.modal-footer');
    const thirdButton = $('<button class="btn btn-sm btn-secondary">' + __('Go to File Form')+ '</button>')
        .on('click', () => {
            d.hide();
            frappe.set_route("Form", "File", record_file.name);
        });

    footer.prepend(thirdButton);
}
function get_file_descc(fileid) {
    frappe.db.get_list('File', { filters: { name: fileid },
        fields: ['name', 'pfp_description', 'file_name', 'file_url'] 
    }).then(records => {
        if (records && records.length > 0) {
            records[0]['span'] = document.getElementById(fileid);
            records[0]['a'] = document.getElementById(fileid + "_a");
            if (!records[0]['span'] || !records[0]['a']) return;
            get_file_desc(records[0]);
        }
    });
}


if (frappe.boot.pfp_settings.ncf_attach_desc == 1) {
    frappe.ui.form.Attachments = class CustomAttachments extends frappe.ui.form.Attachments {
        add_attachment(attachment) {
            var file_name = attachment.file_name;
            var file_url = this.get_file_url(attachment);
            var fileid = attachment.name;
            if (!file_name) {
                file_name = file_url;
            }
            var me = this;

            //
            var existeid = document.getElementById(fileid);
            if (!existeid) {
                frappe.db.get_list('File', { filters: { name: fileid },
                    fields: ['name', 'pfp_description', 'file_name', 'file_url'] 
                }).then(records => {
                    if (records && records.length > 0) {
                        var file_desc = records[0].pfp_description ? records[0].pfp_description : file_name;
                        // pfp_description is editable by anyone with write on the File and the
                        // file name/URL come from the upload: everything is escaped, and the URL
                        // travels in a data attribute (no inline JS), opened by pfp_attachment_open
                        const esc = frappe.utils.escape_html;
                        let file_label = `
                            <a title="${esc(file_desc)}" id="${esc(fileid)}_a"
                                class="ellipsis" style="max-width: calc(100% - 43px);"
                            >
                                <span class="pfp-attachment-open" data-url="${esc(file_url)}" id="${esc(fileid)}" style="font-size: 80%;">${esc(file_desc)}</span>
                            </a>`;

                        let remove_action = null;
                        if (frappe.model.can_write(this.frm.doctype, this.frm.name)) {
                            remove_action = function (target_id) {
                                frappe.confirm(__("Are you sure you want to delete the attachment?"), function () {
                                    let target_attachment = me
                                        .get_attachments()
                                        .find((attachment) => attachment.name === target_id);
                                    let to_be_removed = me
                                        .get_attachments()
                                        .filter(
                                            (attachment) => attachment.file_name === target_attachment.file_name
                                        );
                                    to_be_removed.forEach((attachment) => me.remove_attachment(attachment.name));
                                });
                                return false;
                            };
                        }

                        //const icon = `<a href="/app/file/${fileid}">
                        const icon = `<a class="pfp-attachment-desc" data-file="${esc(fileid)}">
                                ${frappe.utils.icon(attachment.is_private ? "es-line-lock" : "es-line-unlock", "sm ml-0")}
                            </a>`;

                        $(`<li class="attachment-row">`)
                            .append(frappe.get_data_pill(file_label, fileid, remove_action, icon))
                            .insertAfter(this.add_attachment_wrapper);
                    }
                });
            }
        }
    }
}

// Attachment sidebar (ncf_attach_desc): one delegated listener instead of inline onclick
// handlers. The slide panel (pfp_attachment_click, capture phase) takes the click first when
// it is enabled; otherwise the file opens in a new tab.
if (frappe.boot.pfp_settings.ncf_attach_desc == 1) {
    document.addEventListener('click', (e) => {
        const open = e.target.closest('ul.sidebar-menu.form-attachments .pfp-attachment-open[data-url]');
        if (open) {
            const url = pfp_safe_file_url(open.dataset.url);
            if (url) window.open(url, '_blank', 'noopener');
            return;
        }
        const desc = e.target.closest('ul.sidebar-menu.form-attachments .pfp-attachment-desc[data-file]');
        if (desc) {
            e.preventDefault();
            get_file_descc(desc.dataset.file);
        }
    });
}

// Look and Feel
if (frappe.boot.pfp_settings.look_and_feel == 1) {
    let doc = frappe.boot.pfp_settings;
    if (doc && doc.color_base) {
        let styleId = 'LookAndFeel'; 
        const root = document.documentElement;
        let theme_mode = root.getAttribute("data-theme-mode");
        if (theme_mode == "dark") {
            let style = document.getElementById(styleId);
            if (style) {
                document.head.removeChild(style);
            }
            
        } else if (!document.getElementById(styleId)) {
            let style = document.createElement('style');
            style.id = styleId;
            
            style.innerHTML = `
            :root, [data-theme=light] {
            --brand-color: var(--primary);
            --bg-color: white;
            --fg-color: ${doc.color_base_light};
            --navbar-bg: white;
            --scrollbar-thumb-color: ${doc.color_scroll};
            --scrollbar-track-color: ${doc.color_bg_scroll};
            --sidebar-select-color: ${doc.color_corporate};
            --icon-stroke: ${doc.color_corporate_light};
            --control-bg: ${doc.color_text};
            }
            .form-sidebar,    .layout-side-section {
                    background-color:   ${doc.color_menu} !important;
                    border-radius: var(--border-radius-md);
            }
            @media (max-width: 991px) {
                .layout-side-section .overlay-sidebar {
                    background-color:   ${doc.color_menu} !important;
                }
                .layout-side-section {
                    border-top-left-radius: 0 !important;
                    border-bottom-left-radius: 0 !important;
                }
            }
            .form-sidebar {
                padding-top: 10px;
            }
            .sidebar-item-label, .sidebar-action,  .sidebar-action a, .sidebar-action li, 
            .sidebar-label, .form-sidebar, .form-sidebar li , .form-sidebar a, 
            .layout-side-section div.stat-value, .layout-side-section div.stat-label, .layout-side-section a, .layout-side-section h5,
            .sidebar-container div.control-data .control-label, .sidebar-container .checkbox .label-area {
                    color:  ${doc.color_text_menu} !important;
            }
            .awesomplete li  {
                    color:  var(--primary-color)!important;
            }
            use.like-icon {
                    stroke: var(--gray-200)!important;
            }
            [data-page-route=Workspaces] .layout-main .layout-side-section,
            [data-page-route=Workspaces] .layout-main .layout-main-section-wrapper {
                scrollbar-color: var(--scrollbar-thumb-color) transparent;
            }
            .frappe-control .control-label.reqd:after {
                content: " *";
                color: ${doc.color_corporate};
            }
            .collapse-indicator .es-icon {
                stroke: ${doc.color_corporate} !important;
            }
            
            input.bold, select.bold {
                background-color:   var(--control-bg) !important;
            }
            `;
            document.head.appendChild(style);
            let icono = document.getElementById('icon-meeting');
            if (icono) {
                let paths = icono.querySelectorAll('path');
                paths.forEach(path => {
                    if (path.style.stroke == 'none') {
                        path.style.stroke = `${doc.color_icon}`;
                    }
                });
            }
            
            const symbols = document.querySelectorAll('symbol');
            symbols.forEach(symbol => {
                let paths = symbol.querySelectorAll('path');
                paths.forEach(path => {
                    if (path.style.stroke == 'rgb(0, 0, 0)') {
                        path.style.stroke = `${doc.color_icon}`;
                    }
                });
            });
        }
    }
}

// Footer view
function build_footer_html() {
    const s = frappe.boot.pfp_settings;

    // If custom HTML footer is enabled and provided, use it
    if (s.footer_custom && s.html_footer_view && s.html_footer_view !== '') {
        return s.html_footer_view;
    }

    // Build from structured fields
    const entity = s.footer_copyright_entity || '';
    const showIcon = s.footer_powered_by_icon;
    const year = new Date().getFullYear();
    const corpColor = s.color_corporate_light || '#4682b4';
    if (!entity && !showIcon) return '';

    let html = '<div class="row flex align-center justify-between" style="font-size: 9pt; padding-top: 10px;">';
    html += '<div class="col-sm-4"></div>';

    if (entity) {
        html += `<div class="col-sm-4"><p class="centered">&copy; <span style="color: ${corpColor};"><b>${entity}</b>&nbsp;</span> ${year}</p></div>`;
    } else {
        html += '<div class="col-sm-4"></div>';
    }

    if (showIcon) {
        html += '<div class="col-sm-4"><div style="text-align: right;"><span>Powered by</span> <img src="/assets/pibifrappe/images/pibico_icon.svg" style="max-width: 10% !important;"></div></div>';
    } else {
        html += '<div class="col-sm-4"></div>';
    }

    html += '</div>';
    return html;
}

frappe.router.on("change", () => {
    vrun = frappe.get_route();
    if ( vrun && (vrun[0] === "Form" || vrun[0] === "List") ) {
        frappe.after_ajax(() => {
            // Warning: Do not use the CSS of this custom because the footer is in another scope and only assumes classes already defined
            const footerHtml = build_footer_html();
            if (footerHtml) {
                const footer = document.querySelector('div.layout-footer.hide');
                if (footer) {
                    footer.innerHTML = footerHtml;
                    footer.classList.remove('hide');
                }
            }
        });
    }
});

let mmSwitchCounter = 0;

function build_main_menu(context) {

    function inject(lss) {
        // Already injected on this sidebar
        if (lss.querySelector('.pfp-mm-switch')) return;

        // Clone switch and main menu each time (avoids single-node move between sidebars)
        mmSwitchCounter++;
        const switchId = 'mmSwitch_' + mmSwitchCounter;
        const sw = window.pfp_main_menu_sw.cloneNode(true);
        sw.classList.add('pfp-mm-switch');
        const swInput = sw.querySelector('#mmSwitch');
        if (swInput) {
            swInput.id = switchId;
        }
        const swLabel = sw.querySelector('label[for="mmSwitch"]');
        if (swLabel) {
            swLabel.setAttribute('for', switchId);
        }

        const menuClone = window.pfp_main_menu.cloneNode(true);
        menuClone.style.display = 'none';

        // Wrap current sidebar content
        const thisMenu = document.createElement('div');
        thisMenu.id = 'this_menu_' + mmSwitchCounter;
        while (lss.firstChild) {
            thisMenu.appendChild(lss.firstChild);
        }

        lss.prepend(thisMenu);
        lss.prepend(menuClone);
        lss.prepend(sw);

        const mmSwitch = sw.querySelector('#' + switchId);
        function toggle() {
            if (mmSwitch.checked) {
                menuClone.style.display = 'block';
                thisMenu.style.display = 'none';
            } else {
                menuClone.style.display = 'none';
                thisMenu.style.display = 'block';
            }
        }
        toggle();
        mmSwitch.addEventListener('change', toggle);
    }

    let waitAttempts = 0;
    function waitAndInject() {
        if (!window.pfp_main_menu_ready) {
            // Pre-build not ready yet: poll for up to 10 s (the pre-build itself gives up after 40 tries)
            if (++waitAttempts <= 50) setTimeout(waitAndInject, 200);
            return;
        }

        const lss = document.querySelector(`.${context}-sidebar`);

        if (lss && lss.children.length) {
            inject(lss);
            return;
        }

        // Sidebar not ready: use MutationObserver for instant detection
        const observer = new MutationObserver(() => {
            const sidebar = document.querySelector(`.${context}-sidebar`);
            if (sidebar && sidebar.children.length) {
                observer.disconnect();
                inject(sidebar);
            }
        });
        observer.observe(document.body, { childList: true, subtree: true });

        // Safety: disconnect after 15 seconds
        setTimeout(() => observer.disconnect(), 15000);
    }

    waitAndInject();
}

// This file is bundled by esbuild (pibifrappe.bundle.js), which wraps it in a
// module scope. Expose the functions that must stay reachable as globals
// (external callers).
Object.assign(window, {
    get_file_desc,
    get_file_descc,
    build_footer_html,
    build_main_menu,
});
