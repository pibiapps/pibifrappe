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
                            record_file.span.onclick = function (e) {
                                e.preventDefault();
                                e.stopPropagation();
                                get_file_desc(record_file);
                            }  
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
}
function get_file_descc(fileid) {
    frappe.db.get_list('File', { filters: { name: fileid },
        fields: ['name', 'pfp_description', 'file_name', 'file_url'] 
    }).then(records => {
        if (records && records.length > 0) {
            records[0]['span'] = document.getElementById(fileid);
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
                frappe.db.get_list('File', { filters: { name: fileid },
                    fields: ['name', 'pfp_description', 'file_name', 'file_url'] 
                }).then(records => {
                    if (records && records.length > 0) {
                        var file_desc = records[0].pfp_description ? records[0].pfp_description : file_name;
                        let file_label = `
                            <a target="_blank" title="${frappe.utils.escape_html(file_desc)}"
                                class="ellipsis" style="max-width: calc(100% - 43px);"
                            >
                                <span onclick="get_file_descc('${fileid}')" id="${fileid}" >${file_desc}</span>
                            </a>`;
                //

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

                        const icon = `<a href="/app/file/${fileid}">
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
});