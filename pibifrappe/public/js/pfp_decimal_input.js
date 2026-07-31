/***
 * Decimales en móvil (iOS / Android) en campos Float, Currency y Percent,
 * en formulario y en tablas hijas (el grid usa los mismos controles).
 *
 * Ver pibifrappe/plans/decimal_input_movil.md para el detalle del problema.
 *
 * Flag: pibiFrappe Settings -> ssd_decimal_input
 */

(function () {
	var settings = frappe.boot && frappe.boot.pfp_settings;
	if (!settings || settings.ssd_decimal_input != 1) return;

	function decimal_sep_for(control) {
		// ControlFloat.get_number_format() devuelve undefined para Float sin moneda:
		// en ese caso vale el formato por defecto del sitio.
		var format =
			(control.get_number_format && control.get_number_format()) ||
			(frappe.boot && frappe.boot.sysdefaults && frappe.boot.sysdefaults.number_format) ||
			"#,###.##";

		var info = frappe.number_format_info[format];
		return info && info.decimal_str ? info.decimal_str : ".";
	}

	function insert_text(input, text) {
		var start = input.selectionStart;
		var end = input.selectionEnd;

		if (start === null || start === undefined) {
			input.value += text;
		} else {
			input.setRangeText(text, start, end, "end");
		}

		// Frappe escucha "input" para su seguimiento de cambios.
		input.dispatchEvent(new Event("input", { bubbles: true }));
	}

	function apply() {
		var forms = frappe.ui && frappe.ui.form;
		if (!forms || !forms.ControlFloat) return false;

		// ControlPercent es el mismo objeto que ControlFloat y ControlCurrency lo extiende,
		// pero se asignan los tres explícitamente por si eso cambiara en el futuro.
		forms.ControlFloat.input_mode = "decimal";
		if (forms.ControlCurrency) forms.ControlCurrency.input_mode = "decimal";
		if (forms.ControlPercent) forms.ControlPercent.input_mode = "decimal";

		// ControlCurrency y ControlPercent no definen make_input: heredan éste.
		var proto = forms.ControlFloat.prototype;
		if (proto.__pfp_decimal_patched) return true;
		proto.__pfp_decimal_patched = true;

		var original_make_input = proto.make_input;

		proto.make_input = function () {
			original_make_input.apply(this, arguments);
			if (!this.$input) return;

			var control = this;

			this.$input.on("beforeinput", function (e) {
				var ev = e.originalEvent;
				if (!ev || ev.inputType !== "insertText") return;

				var ch = ev.data;
				if (ch !== "." && ch !== ",") return;

				var dec = decimal_sep_for(control);
				if (ch === dec) return; // ya es el correcto, se deja pasar

				e.preventDefault();
				insert_text(this, dec);
			});
		};

		return true;
	}

	if (!apply()) {
		frappe.after_ajax(apply);
	}
})();