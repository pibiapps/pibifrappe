// Small screen devices - Horizontal scroll in list view
frappe.db.get_single_value('pibiFrappe Settings', 'ssd_list_view')
.then(r => {
    if (r == 1) {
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
});

// Small screen devices - List view button visible
frappe.db.get_single_value('pibiFrappe Settings', 'ssd_list_view_button')
.then(r => {
    if (r == 1) {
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
});

// Small screen devices - Overlay sidebar menu does not hide when displaying submenu
if (window.innerWidth <= 991.98 ) {
    frappe.db.get_single_value('pibiFrappe Settings', 'ssd_sidebar_menu')
    .then(r => {
        if (r == 1) {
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
    });
}

// Changes in standard views and new common functionality

// Changes in standard views - Open Link in PC
if ( window.innerWidth > 991.98) {
    frappe.db.get_single_value('pibiFrappe Settings', 'csv_view_link')
    .then(r => {
        if (r == 1) {
            const original_set_route = frappe.set_route;
            frappe.require(['/assets/pibifrappe/js/pfp_apps/slide_panel.js']);
            frappe.set_route = function (...args) {
                const prev_route = frappe.router.current_route || [];
                const pfp_apps = frappe.pfp_apps || window.pfp_apps ;
            
                if ( typeof pfp_apps != 'undefined' &&
                    prev_route[0] === "Form" &&  !prev_route[2].startsWith("new-")  && 
                    args && args[0] && typeof args[0] === "string" && args[0].slice(0, 5) === "/app/" &&
                    args[0].split("/").length - 1 === 3  ) {

                    //let old_iframe = document.querySelector('#apps-curtain-iframe');
                    if (!pfp_apps.slide_panel.iframeElement) {
                        pfp_apps.slide_panel.init(document);  
                    } 
                    pfp_apps.slide_panel.openWithUrl(args[0], "");
                
                } else {
                    return original_set_route.apply(this, args);
                }
            };
        }
    });
}


frappe.router.on("change", () => {
    // stop previous observations so as not to consume unnecessary resources
    if (window.__dt_observer) {
        window.__dt_observer.disconnect();
    }

    vrun = frappe.get_route();

    // Changes in standard views - Report view use the entire vertical space
    if ( vrun && vrun.length > 2 && vrun[2] === "Report") {
        frappe.db.get_single_value('pibiFrappe Settings', 'csv_report_view')
        .then(r => {
            if (r == 1) {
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
                    
                    // It doesn't always work on the first charge; you need to reload it.
                    setTimeout(() => {
                        const sdiv = document.querySelector('div.dt-scrollable');

                        if (sdiv && sdiv.scrollHeight > sdiv.clientHeight) {
                            //console.log('➡️ There is vertical scroll');
                            frappe.ui.toolbar.clear_cache();
                        }
                    }, 1000);
                }
            }
        });
    }

    // List view not in new record
    if ( vrun && vrun.length > 2 && vrun[0] === "Form" && !vrun[2].startsWith("new") ) {  

        // New common functionality - Multiconnection for DocTypes with multiple links to another
        frappe.db.get_single_value('pibiFrappe Settings', 'ncf_multiconnection')
        .then(r => {
            if (r == 1) {
                frappe.db.get_list('pibiFrappe Multiconnect', {
                    filters: {
                        source_doctype: vrun[1]
                    },
                    fields: ['*'] 
                }).then(records => {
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
                        let pfpmhtml = `<div class="form-link-title"> <span>Multiconexión</span> </div>`;
                        newDiv.classList.add("col-md-4");
                        for (let i = 0; i < records.length; i++) {
                            let name = records[i]["name"]
                            let title = records[i]["title"]
                            let href = "/app/" + records[i]["target_doctype"].toLowerCase().replace(/\s+/g, '-');
                            let hrefadd = href + "/new"
                            href = href + "/view/list?" + records[i]["target_field"] + "=";
                            if (records[i]["equal"] == 1) {
                                href = href + vrun[2] ;
                                hrefadd = hrefadd + "?"  + records[i]["target_field"] + "=" + vrun[2] ;
                                records[i]["filter"] = [records[i]["target_field"], "=", vrun[2]];
                            } else {
                                href = href + '%5B%22like%22%2C%22%25' + vrun[2] + '%25%22%5D' ;
                                records[i]["filter"] = [records[i]["target_field"], "like", "%" + vrun[2] + "%"]
                            }
                            records[i]["cid"] = "cont" + records[i]["title"]
                            pfpmhtml = pfpmhtml + `
                            <div class="document-link" data-doctype="${name}">
                                <div class="document-link-badge" data-doctype="${name}"> 
                                    <span class="count hidden" id="${records[i]["cid"]}"></span> 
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
        });

        // New common functionality - Import emails by uploading an eml file
        frappe.call({
            method: 'pibifrappe.pibifrappe.doctype.pibifrappe_settings.pibifrappe_settings.is_included',
            args: {
                'docfield': 'ncf_import_eml',
                'doctype': vrun[1]
            },
            callback: function(r) {
                if (!r.exc && r.message && r.message == 1 ) {
                    frappe.after_ajax(() => {
                        const frm = cur_frm;
                        if (frm && frm.page) {
                            frm.page.add_action_item(__('Import .eml'), () => {
                                let dialog = new frappe.ui.Dialog({
                                title: __("Import .eml"),
                                size: 'large',
                                fields: [
                                    {
                                    fieldtype: 'Attach',
                                    fieldname: 'eml_file',
                                    label: __("Attach .eml"),
                                    reqd: 1,
                                    onchange: function() {
                                        frappe.call({
                                        method: 'pibifrappe.pibifrappe.utils.import_eml',
                                        args: {
                                            'eml_file': dialog.get_value('eml_file'),
                                            'doctype': frm.doc.doctype,
                                            'docname': frm.doc.name
                                        },
                                        callback: function(r) {
                                            if (!r.exc) {
                                            dialog.set_value('subject', r.message.subject);
                                            dialog.set_value('from', r.message.from);
                                            dialog.set_value('to', r.message.to);
                                            dialog.set_value('cc', r.message.cc);
                                            dialog.set_value('bcc', r.message.bcc);
                                            dialog.set_value('date', r.message.date); 
                                            dialog.set_value('body', r.message.body);
                                            dialog.set_value('content', r.message.content);

                                            dialog.get_field('subject').toggle(true);
                                            dialog.get_field('from').toggle(true);
                                            dialog.get_field('to').toggle(true);
                                            dialog.get_field('cc').toggle(true);
                                            dialog.get_field('bcc').toggle(true);
                                            dialog.get_field('date').toggle(true);
                                            dialog.get_field('body').toggle(true);
                                            dialog.get_field('content').toggle(true);
                                                    
                                            }
                                        }
                                        });
                                    }
                                    },
                                    {fieldtype: 'Data', fieldname: 'subject', label: __("Subject"), hidden: true},
                                    {fieldtype: 'Data', fieldname: 'from', label: __("From"), hidden: true},
                                    {fieldtype: 'Data', fieldname: 'to', label: __("To"), hidden: true},
                                    {fieldtype: 'Data', fieldname: 'cc', label: __("CC"), hidden: true},
                                    {fieldtype: 'Data', fieldname: 'bcc', label: __("BCC"), hidden: true},
                                    {fieldtype: 'Data', fieldname: 'date', label: __("Date"), hidden: true},
                                    {fieldtype: 'HTML Editor', fieldname: 'body', label: __("Body")},
                                    {fieldtype: 'Text Editor', fieldname: 'content', label: __("Content"), hidden: true}
                                ],
                                primary_action_label: __("Import"),
                                primary_action(values) {
                                    
                                    values.contact_doctype = frm.doctype;  // Get the doctype of the parent form
                                    values.contact = frm.docname;  // Get the docname of the parent form
                                    values.contact_owner = frm.doc.owner;  // Get the owner of the parent form
                                        
                                    frappe.call({
                                    method: 'pibifrappe.pibifrappe.utils.create_communication',
                                    args: {"args": values},  // Pass values directly as a dictionary
                                    callback: function(r) {
                                        if (!r.exc) {
                                            dialog.hide();
                                            frm.reload_doc();
                                        }
                                    }
                                    });
                                }
                                });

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
        title: record_file["file_name"],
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
        window.open(record_file["file_url"], '_blank');
    });
    d.show();

    const footer = d.$wrapper.find('.modal-footer');
    const thirdButton = $('<button class="btn btn-sm btn-secondary">' + __('Go to File Form')+ '</button>')
        .on('click', () => {
            d.hide();
            frappe.set_route(`/app/file/${record_file.name}`);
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
            get_file_desc(records[0]);
        }
    });
}

frappe.db.get_single_value('pibiFrappe Settings', 'ncf_attach_desc')
.then(r => {
    if (r == 1) {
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
                            let file_label = `
                                <a title="${frappe.utils.escape_html(file_desc)}" id="${fileid}_a"
                                    class="ellipsis" style="max-width: calc(100% - 43px);"
                                >   
                                    <span onclick="window.open('${file_url}', '_blank')" id="${fileid}" style="font-size: 80%;" >${file_desc}</span>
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
                            const icon = `<a onclick="get_file_descc('${fileid}')" >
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
});

// Look and Feel
frappe.db.get_single_value('pibiFrappe Settings', 'look_and_feel')
.then(r => {
    if (r == 1) {
        frappe.db.get_doc('pibiFrappe Settings')
        .then(doc => {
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
        });
    }
});


// Footer view
frappe.router.on("change", () => {
    vrun = frappe.get_route();
    if ( vrun && (vrun[0] === "Form" || vrun[0] === "List") ) {
        frappe.after_ajax(() => { 
            // Warning: Do not use the CSS of this custom because the footer is in another scope and only assumes classes already defined
            frappe.db.get_single_value('pibiFrappe Settings', 'html_footer_view')
            .then(r => {
                if (r && r != '') {
                    const footer = document.querySelector('div.layout-footer.hide');
                    if (footer) {
                        footer.innerHTML = r ;
                        footer.classList.remove('hide');
                    }
                }
            });
        });
    }
});


// New common functionality - SQL API RESTful ( /api/method/pfp-sql-exe )
// You should look into Server Script "pFP SQL EXE"

// New common functionality - Import emails by uploading an eml file
/*
frappe.ui.form.on(cur_frm.doctype, {
    refresh: function (frm) {
        if (!frm.doc.__islocal) {
            frappe.db.get_single_value('pibiFrappe Settings', 'ncf_import_eml')
            .then(r => {
                console.log(r);
                * Import eml eMail
                frm.page.add_action_item(__('Import .eml'), () => {
                    let dialog = new frappe.ui.Dialog({
                    title: __("Import .eml"),
                    size: 'large',
                    fields: [
                        {
                        fieldtype: 'Attach',
                        fieldname: 'eml_file',
                        label: __("Attach .eml"),
                        reqd: 1,
                        onchange: function() {
                            frappe.call({
                            method: 'pibigr.utils.import_eml',
                            args: {
                                'eml_file': dialog.get_value('eml_file'),
                                'doctype': frm.doc.doctype,
                                'docname': frm.doc.name
                            },
                            callback: function(r) {
                                if (!r.exc) {
                                dialog.set_value('subject', r.message.subject);
                                dialog.set_value('from', r.message.from);
                                dialog.set_value('to', r.message.to);
                                dialog.set_value('cc', r.message.cc);
                                dialog.set_value('bcc', r.message.bcc);
                                dialog.set_value('date', r.message.date); 
                                dialog.set_value('body', r.message.body);
                                dialog.set_value('content', r.message.content);

                                dialog.get_field('subject').toggle(true);
                                dialog.get_field('from').toggle(true);
                                dialog.get_field('to').toggle(true);
                                dialog.get_field('cc').toggle(true);
                                dialog.get_field('bcc').toggle(true);
                                dialog.get_field('date').toggle(true);
                                dialog.get_field('body').toggle(true);
                                dialog.get_field('content').toggle(true);
                                        
                                }
                            }
                            });
                        }
                        },
                        {fieldtype: 'Data', fieldname: 'subject', label: __("Subject"), hidden: true},
                        {fieldtype: 'Data', fieldname: 'from', label: __("From"), hidden: true},
                        {fieldtype: 'Data', fieldname: 'to', label: __("To"), hidden: true},
                        {fieldtype: 'Data', fieldname: 'cc', label: __("CC"), hidden: true},
                        {fieldtype: 'Data', fieldname: 'bcc', label: __("BCC"), hidden: true},
                        {fieldtype: 'Data', fieldname: 'date', label: __("Date"), hidden: true},
                        {fieldtype: 'HTML Editor', fieldname: 'body', label: __("Body")},
                        {fieldtype: 'Text Editor', fieldname: 'content', label: __("Content"), hidden: true}
                    ],
                    primary_action_label: __("Import"),
                    primary_action(values) {
                        
                        values.contact_doctype = frm.doctype;  // Get the doctype of the parent form
                        values.contact = frm.docname;  // Get the docname of the parent form
                        values.contact_owner = frm.doc.owner;  // Get the owner of the parent form
                            
                        frappe.call({
                        method: 'pibigr.utils.create_communication',
                        args: {"args": values},  // Pass values directly as a dictionary
                        callback: function(r) {
                            if (!r.exc) {
                            dialog.hide();
                            frm.reload_doc();
                            }
                        }
                        });
                    }
                    });

                    dialog.show();
                }); 
                *
            });
        }
    }
});
*/