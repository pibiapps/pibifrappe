frappe.provide('pfp_apps.slide_panel');

pfp_apps.slide_panel = {
  curtainElement: null,
  iframeElement: null,
  closeButton: null,
  expandButton: null,
  fullPageButton: null,
  overlayElement: null,
  isMaximized: false,
  navbarHeight: 48, // Default fallback
  rightGap: 18, // Gap from right edge to keep page scrollbar accessible
  activeElement: null, // DJF In source window
  pinSourcePageButton: null, //DJF pin url in source window
  iframeElementAttach: null, //DJF only view file attch
  iframeContainer: null, //DJF 2 iframe in the same space

  getNavbarHeight() {
    // Try to get the actual navbar height
    const navbar = document.querySelector('.navbar') ||
                   document.querySelector('header.navbar') ||
                   document.querySelector('nav.navbar');

    if (navbar) {
      const rect = navbar.getBoundingClientRect();
      this.navbarHeight = rect.height || rect.bottom || 48;
    }

    return this.navbarHeight;
  },

  init(rootElement) {
    // Calculate navbar height first
    this.getNavbarHeight();

    // Inject global CSS styles for curtain (only once)
    this.injectCurtainStyles();

    // Check if curtain already exists in document.body
    let existingCurtain = document.getElementById('apps-global-curtain');
    let existingOverlay = document.getElementById('apps-global-overlay');

    if (existingCurtain && existingOverlay) {
      // Reuse existing elements
      this.curtainElement = existingCurtain;
      this.overlayElement = existingOverlay;
      this.iframeElement = this.curtainElement.querySelector('#apps-curtain-iframe');
      this.iframeElementAttach = this.curtainElement.querySelector('#apps-curtain-iframe-attach');
      this.closeButton = this.curtainElement.querySelector('#apps-close-curtain');
      this.expandButton = this.curtainElement.querySelector('#apps-expand-curtain');
      this.fullPageButton = this.curtainElement.querySelector('#apps-fullpage-curtain');
      this.pinSourcePageButton = this.curtainElement.querySelector('#apps-pinsourcepage-curtain');
    } else {
      // Create new curtain elements in document.body
      this.createCurtainElements();
    }

    // Ensure curtain and overlay are hidden initially
    this.resetCurtain();

    // Attach event listeners (idempotent)
    this.attachEventListeners();

    // DJF A single opening initial
    this.openIframe();
    this.openWithUrl("/app", "");
    this.close();
  },

  injectModalZIndexFixes() {
    if (document.getElementById('pfp-modal-zindex-styles')) {
      return;
    }

    const style = document.createElement('style');
    style.id = 'pfp-modal-zindex-styles';
    style.textContent = `
      /* Dynamic z-index fixes - applied only when slide panel is open */
      .modal.in,
      .modal.show {
        z-index: 10700 !important;
      }

      .modal-backdrop.in,
      .modal-backdrop.show {
        z-index: 10650 !important;
      }

      .frappe-file-uploader,
      .file-uploader-wrapper,
      .file-upload-modal {
        z-index: 10700 !important;
      }
    `;

    document.head.appendChild(style);
  },

  removeModalZIndexFixes() {
    const style = document.getElementById('pfp-modal-zindex-styles');
    if (style) {
      style.remove();
    }
  },

  injectCurtainStyles() {
    // Check if styles already injected
    if (document.getElementById('ps-apps-curtain-styles')) {
      return;
    }

    const style = document.createElement('style');
    style.id = 'ps-apps-curtain-styles';
    style.textContent = `
      /* PS Apps Global Curtain Styles */
      .apps-curtain-header {
        display: flex;
        justify-content: space-between;
        align-items: center;
        padding: 12px 20px;
        background: linear-gradient(135deg, #f8f9fa 0%, #ffffff 100%);
        border-bottom: 2px solid #dee2e6;
        flex-shrink: 0;
      }

      .apps-curtain-title {
        margin: 0;
        font-size: 16px;
        font-weight: 600;
        color: #2c3e50;
        flex: 1;
      }

      .apps-curtain-actions {
        display: flex;
        gap: 8px;
        align-items: center;
      }

      .iframe-container {
        flex: 1 1 auto; 
        display: grid;
        grid-template-areas: "iframe";
        position: relative; 
        min-height: 0; 
      }
      .iframe-container > .stacked-iframe {
        grid-area: iframe;
        width: 100%;
        height: 100%;
        border: 0;
        box-sizing: border-box;
        opacity: 0;
        pointer-events: none;  
        transform: translateZ(0); 
        transition: opacity .12s ease;
      }
      .iframe-container > .stacked-iframe.active {
        opacity: 1;
        pointer-events: auto;
        z-index: 2;
      }

      #apps-expand-curtain,
      #apps-close-curtain,
      #apps-fullpage-curtain,
      #apps-pinsourcepage-curtain,
      .apps-curtain-expand-btn,
      .apps-curtain-close-btn,
      .apps-curtain-pinsourcepage-btn,
      .apps-curtain-fullpage-btn {
        background: none;
        border: none;
        color: #6c757d;
        font-size: 1.2rem;
        cursor: pointer;
        padding: 6px 10px;
        transition: all 0.3s ease;
        border-radius: 4px;
      }

      #apps-expand-curtain:hover,
      .apps-curtain-expand-btn:hover {
        background: rgba(0, 123, 255, 0.1);
        color: #007bff;
        transform: scale(1.1);
      }

      #apps-fullpage-curtain:hover,
      .apps-curtain-fullpage-btn:hover {
        background: rgba(40, 167, 69, 0.1);
        color: #28a745;
        transform: scale(1.1);
      }
      
      #apps-pinsourcepage-curtain:hover,
      .apps-curtain-pinsourcepage-btn:hover {
        background: rgba(40, 167, 69, 0.1);
        color: #28a745;
        transform: scale(1.1);
      }

      #apps-close-curtain:hover,
      .apps-curtain-close-btn:hover {
        background: rgba(220, 53, 69, 0.1);
        color: #dc3545;
        transform: rotate(90deg);
      }

      @media print {
        #apps-global-overlay,
        #apps-global-curtain {
          display: none !important;
        }
      }

      @media (prefers-reduced-motion: reduce) {
        #apps-global-curtain,
        #apps-global-overlay,
        #apps-expand-curtain,
        #apps-close-curtain,
        #apps-fullpage-curtain,
        #apps-pinsourcepage-curtain,
        .apps-curtain-expand-btn,
        .apps-curtain-close-btn,
        .apps-curtain-pinsourcepage-btn,
        .apps-curtain-fullpage-btn {
          transition: none;
        }
      }
      @media (max-width: 991.98px) {
        #apps-expand-curtain, 
        #apps-fullpage-curtain,
        .apps-curtain-expand-btn,
        .apps-curtain-fullpage-btn {
          display: none;
        }
      }
    `;

    document.head.appendChild(style);
  },

  createCurtainElements() {
    // Create overlay
    this.overlayElement = document.createElement('div');
    this.overlayElement.id = 'apps-global-overlay';

    // Create curtain
    this.curtainElement = document.createElement('div');
    this.curtainElement.id = 'apps-global-curtain';

    // Create curtain header
    const curtainHeader = document.createElement('div');
    curtainHeader.className = 'apps-curtain-header';
    curtainHeader.innerHTML = `
      <h3 class="apps-curtain-title" id="appsCurtainTitle">DocType View</h3>
      <div class="apps-curtain-actions">
        <button id="apps-pinsourcepage-curtain" class="apps-curtain-pinsourcepage-btn" aria-label="Pin Source Page" title="Pin Source Page">
          <i class="fa fa-thumb-tack"></i>
        </button>
        <button id="apps-fullpage-curtain" class="apps-curtain-fullpage-btn" aria-label="Open Full Page" title="Open Full Page">
          <i class="fa fa-external-link"></i>
        </button>
        <button id="apps-expand-curtain" class="apps-curtain-expand-btn" aria-label="Expand Curtain" title="Expand">
          <i class="fa fa-expand"></i>
        </button>
        <button id="apps-close-curtain" class="apps-curtain-close-btn" aria-label="Close Curtain" title="Close">
          <i class="fa fa-close"></i>
        </button>
      </div>
    `;

    // Create iframe
    this.iframeElement = document.createElement('iframe');
    this.iframeElement.id = 'apps-curtain-iframe';
    this.iframeElement.className = 'apps-curtain-iframe stacked-iframe active';
    this.iframeElement.src = 'about:blank';
    this.iframeElement.title = 'DocType Content';

    // Create iframe attach
    this.iframeElementAttach = document.createElement('iframe');
    this.iframeElementAttach.id = 'apps-curtain-iframe-attach';
    this.iframeElementAttach.className = 'apps-curtain-iframe stacked-iframe';
    this.iframeElementAttach.src = 'about:blank';
    this.iframeElementAttach.title = 'View File';

    // Assemble curtain
    this.iframeContainer = document.createElement('div');
    this.iframeContainer.id = 'apps-iframe-container';
    this.iframeContainer.className = 'iframe-container';

    this.curtainElement.appendChild(curtainHeader);
    this.curtainElement.appendChild(this.iframeContainer);
    this.iframeContainer.appendChild(this.iframeElement);
    this.iframeContainer.appendChild(this.iframeElementAttach);

    // Get button references
    this.closeButton = curtainHeader.querySelector('#apps-close-curtain');
    this.expandButton = curtainHeader.querySelector('#apps-expand-curtain');
    this.fullPageButton = curtainHeader.querySelector('#apps-fullpage-curtain');
    this.pinSourcePageButton = curtainHeader.querySelector('#apps-pinsourcepage-curtain');

    // Apply initial styles
    this.applyCurtainStyles();

    // Append to document.body
    document.body.appendChild(this.overlayElement);
    document.body.appendChild(this.curtainElement);

    // Set up iframe load handler
    this.iframeElement.addEventListener('load', () => {
      this.onIframeLoad();
    });
    this.iframeElementAttach.addEventListener('load', () => {
      this.onIframeAttachLoad();
    });

  },

  applyCurtainStyles() {
    const gap = 6;

    // Overlay styles - covers full viewport
    Object.assign(this.overlayElement.style, {
      position: 'fixed',
      top: '0',
      left: '0',
      right: '0',
      bottom: '0',
      background: 'rgba(0, 0, 0, 0.5)',
      zIndex: '10500',
      opacity: '0',
      visibility: 'hidden',
      transition: 'opacity 0.2s ease, visibility 0.2s ease',
      pointerEvents: 'none'
    });

    // Curtain styles - gaps on all sides (top, bottom, right); rounded corners
    Object.assign(this.curtainElement.style, {
      position: 'fixed',
      top: `${gap}px`,
      right: '-60%',
      bottom: `${gap}px`,
      width: '60%',
      background: '#ffffff',
      boxShadow: '-4px 0 24px rgba(0, 0, 0, 0.2)',
      zIndex: '10600',
      display: 'flex',
      flexDirection: 'column',
      transition: 'right 0.25s cubic-bezier(0.4, 0, 0.2, 1), width 0.25s cubic-bezier(0.4, 0, 0.2, 1)',
      borderTopLeftRadius: '12px',
      borderBottomLeftRadius: '12px',
      borderTopRightRadius: '12px',
      borderBottomRightRadius: '12px',
      overflow: 'hidden'
    });

    // Iframe styles
    Object.assign(this.iframeElement.style, {
      flex: '1',
      width: '100%',
      border: 'none',
      background: '#fff',
      opacity: '0',
      transition: 'opacity 0.15s ease'
    });
    Object.assign(this.iframeElementAttach.style, {
      flex: '1',
      width: '100%',
      border: 'none',
      background: '#fff',
      opacity: '0',
      transition: 'opacity 0.15s ease'
    });
  },

  resetCurtain() {
    if (!this.curtainElement || !this.overlayElement) return;

    const gap = 6;

    // Hide overlay
    this.overlayElement.style.opacity = '0';
    this.overlayElement.style.visibility = 'hidden';

    // Hide curtain (off-screen)
    this.curtainElement.style.right = '-60%';
    this.curtainElement.style.width = '60%';
    this.curtainElement.style.top = `${gap}px`;
    this.curtainElement.style.bottom = `${gap}px`;

    // Reset maximize state
    this.isMaximized = false;
    if (this.expandButton) {
      const icon = this.expandButton.querySelector('i');
      if (icon) {
        icon.className = 'fa fa-expand';
      }
      this.expandButton.title = 'Expand';
    }
  },

  attachEventListeners() {
    if (!this.closeButton || !this.expandButton || !this.fullPageButton || !this.overlayElement || !this.pinSourcePageButton) return;

    // Close button
    if (!this.closeButton.hasAttribute('data-listener-attached')) {
      this.closeButton.addEventListener('click', () => {
        this.close();
      });
      this.closeButton.setAttribute('data-listener-attached', 'true');
    }

    // Expand button
    if (!this.expandButton.hasAttribute('data-listener-attached')) {
      this.expandButton.addEventListener('click', () => {
        this.toggleMaximize();
      });
      this.expandButton.setAttribute('data-listener-attached', 'true');
    }

    // Full page button
    if (!this.fullPageButton.hasAttribute('data-listener-attached')) {
      this.fullPageButton.addEventListener('click', () => {
        this.openFullPage();
      });
      this.fullPageButton.setAttribute('data-listener-attached', 'true');
    }

    // DJF Pin source page button 
    if (!this.pinSourcePageButton.hasAttribute('data-listener-attached')) {
      this.pinSourcePageButton.addEventListener('click', () => {
        this.pinSourcePage();
      });
      this.pinSourcePageButton.setAttribute('data-listener-attached', 'true');
    }

    // Escape key
    if (!this.escapeHandlerAttached) {
      document.addEventListener('keydown', (e) => {
        if (e.key === 'Escape' && this.isOpen()) {
          e.stopPropagation();
          this.close();
        }
      });
      this.escapeHandlerAttached = true;
    }
  },

  open(doctypeName) {
    const listUrl = `/app/list/${encodeURIComponent(doctypeName)}`;
    this.openWithUrl(listUrl, __(doctypeName));
  },
  set_toptitle(toptitle=""){
    if (!this.curtainElement || !this.iframeElement) {
      console.error('Curtain not initialized');
      return;
    }
    // Update title
    let titleElement = this.curtainElement.querySelector('#appsCurtainTitle');
    if (titleElement) {
      titleElement.textContent = toptitle;
      if (toptitle == "" && this.iframeElement ) {
        let docif = this.iframeElement.contentDocument || this.iframeElement.contentWindow.document;
        if (docif) {
          let origen = docif.getElementById('navbar-breadcrumbs');
          if (origen ) {
            let partes = Array.from(origen.children)
              .map(el => el.textContent.trim())
              .filter(Boolean); 

            titleElement.textContent = partes.slice(0, -1).join(' - ');
          }
        }
      }
    }
  },
  showIframe(which) {
    if (which === 'main') {
      this.iframeElement.classList.add('active');
      this.iframeElementAttach.classList.remove('active');
      this.iframeElementAttach.setAttribute('aria-hidden', 'true');
      this.iframeElement.removeAttribute('aria-hidden');
      this.iframeElement.style.visibility = 'visible';
      this.pinSourcePageButton.style.visibility = 'visible';
    } else {
      this.iframeElementAttach.classList.add('active');
      this.iframeElement.classList.remove('active');
      this.iframeElement.setAttribute('aria-hidden', 'true');
      this.iframeElementAttach.removeAttribute('aria-hidden');
      this.iframeElementAttach.style.visibility = 'visible';
      this.pinSourcePageButton.style.visibility = 'hidden';
    }
    this.overlayElement.style.opacity = '1';
    this.overlayElement.style.visibility = 'visible';
    // Keep pointer-events: none so the page behind remains interactive
    this.overlayElement.style.pointerEvents = 'none';
    const isMobile = window.innerWidth <= 991.98;
    this.curtainElement.style.right = isMobile ? '0px' : `${this.rightGap}px`;
    if (isMobile && !this.isMaximized) { this.toggleMaximize(); }

    // Inject modal z-index fixes when panel opens
    this.injectModalZIndexFixes();
  },
  openWithUrl(url, toptitle="", active=null) {
    this.activeElement = active;
    if (!this.curtainElement || !this.iframeElement) {
      console.error('Curtain not initialized');
      return;
    }

    // Open attachment
    if (!Array.isArray(url) && url.includes("/files/") && this.iframeElementAttach ) {
      const ext = url.split('.').pop().toLowerCase().split('?')[0];
      const richPreviewExts = ['docx', 'xlsx', 'xls', 'ods', 'odt', 'md', 'txt', 'csv', 'json', 'log', 'py', 'js', 'css', 'html', 'xml'];

      if (richPreviewExts.includes(ext)) {
        // Rich preview: convert to HTML and render in iframe srcdoc
        this._renderRichPreview(url, ext, toptitle);
      } else {
        // Direct iframe preview (PDF, images, etc.)
        // Clear any previous srcdoc so the src attribute takes effect
        this.iframeElementAttach.removeAttribute('srcdoc');
        // Real files (PDF, images) need the normal origin: the browser PDF viewer refuses sandboxed frames
        this.iframeElementAttach.removeAttribute('sandbox');
        this.iframeElementAttach.src = url;
        let loaded = false;
        this.iframeElementAttach.onload = () => {
          loaded = true;
          this.set_toptitle(toptitle);
          this.showIframe('attach');
        }
        this.iframeElementAttach.onerror = () => {
          this.close();
        };
        setTimeout(() => {
          if (!loaded) {
            this.close();
          }
        }, 5000);
      }

    } else {
      const iframe = this.iframeElement;
      if (iframe.contentWindow.frappe && iframe.contentWindow.frappe._custom) {
        // Instantly hide stale content (bypass transition)
        iframe.style.transition = 'none';
        iframe.style.opacity = '0';
        void iframe.offsetWidth; // force reflow
        iframe.style.transition = 'opacity 0.2s ease';
        this.showIframe('main');

        // Capture previous form identity before navigating
        const prevFrm = iframe.contentWindow.cur_frm;
        const prevName = prevFrm && prevFrm.doc ? prevFrm.doc.name : null;
        const self = this;
        let revealed = false;

        const reveal = () => {
          if (revealed) return;
          revealed = true;
          self.set_toptitle(toptitle);
          iframe.style.opacity = '1';
        };

        iframe.contentWindow.frappe._custom.original_set_route(url);

        // Poll for cur_frm change — the new form is truly rendered
        let attempts = 0;
        const checkNewForm = () => {
          attempts++;
          try {
            const newFrm = iframe.contentWindow.cur_frm;
            if (newFrm && newFrm.doc && newFrm.fields_dict) {
              if (newFrm.doc.name !== prevName) {
                reveal();
                return;
              }
            }
          } catch (e) { /* ignore */ }
          if (attempts < 30 && !revealed) {
            setTimeout(checkNewForm, 100);
          }
        };
        setTimeout(checkNewForm, 100);

        // Secondary signal: after_ajax + small DOM settle delay
        iframe.contentWindow.frappe.after_ajax(() => {
          setTimeout(reveal, 200);
        });

        // Safety fallback in case neither signal fires
        setTimeout(reveal, 3000);

      } else {
        // DJF First Frappe load in iframe
        iframe.src = url;
      }
      iframe.setAttribute('data-loaded-url', url);
    }

  },

  _setSandboxedDoc(html) {
    // Previews built from file contents (Markdown, DOCX, XLSX...) may carry scripts: render them
    // in an opaque origin so they cannot reach the Frappe session or the parent page
    this.iframeElementAttach.setAttribute('sandbox', 'allow-scripts allow-downloads allow-popups');
    this.iframeElementAttach.srcdoc = html;
  },

  _renderRichPreview(url, ext, toptitle) {
    const self = this;
    const wrapHtml = (bodyContent, title) => {
      return `<!DOCTYPE html><html><head>
        <meta charset="utf-8">
        <title>${frappe.utils.escape_html(title || '')}</title>
        <style>
          body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
            margin: 0; padding: 3px 28px; color: #333; line-height: 1; background: #fff; }
          pre, code { background: #f5f5f5; border-radius: 4px; font-size: 13px; }
          pre { padding: 16px; overflow-x: auto; border: 1px solid #e0e0e0; }
          code { padding: 2px 4px; }
          pre code { padding: 0; background: none; border: none; }
          table { border-collapse: collapse; width: 100%; margin: 12px 0; }
          th, td { border: 1px solid #ddd; padding: 8px 12px; text-align: left; }
          th { background: #f8f9fa; font-weight: 600; }
          tr:nth-child(even) { background: #f9f9f9; }
          img { max-width: 100%; height: auto; }
          h1 { font-size: 1.8em; margin-top: 0; }
          h2 { font-size: 1.4em; }
          h3 { font-size: 1.2em; }
          blockquote { border-left: 4px solid #ddd; margin-left: 0; padding-left: 16px; color: #666; }
          a { color: #2490ef; }
        </style>
      </head><body>${bodyContent}</body></html>`;
    };

    const showInIframe = (htmlContent) => {
      self.iframeElementAttach.onload = () => {
        self.set_toptitle(toptitle);
        self.showIframe('attach');
      };
      self._setSandboxedDoc(htmlContent);
    };

    if (ext === 'docx') {
      // Client-side DOCX rendering using docx-preview library
      fetch(url)
        .then(resp => {
          if (!resp.ok) throw new Error('Fetch failed');
          return resp.arrayBuffer();
        })
        .then(arrayBuffer => {
          const docxHtml = `<!DOCTYPE html><html><head>
            <meta charset="utf-8">
            <title>${frappe.utils.escape_html(toptitle || '')}</title>
            <script src="/assets/pibifrappe/js/libs/jszip.min.js"><\/script>
            <script src="/assets/pibifrappe/js/libs/docx-preview.min.js"><\/script>
            <style>
              body { margin: 0; padding: 3px 0; background: #f5f5f5; }
              #docx-container { background: #fff; }
              .docx-wrapper { padding: 10px !important; background: #f5f5f5 !important; }
              .docx-wrapper>section.docx { box-shadow: 0 1px 4px rgba(0,0,0,0.15) !important;
                margin-bottom: 10px !important; padding: 20px !important; }
            </style>
          </head><body>
            <div id="docx-container"></div>
            <script>
              window.addEventListener('message', function(e) {
                if (e.data && e.data.type === 'render-docx') {
                  var buf = new Uint8Array(e.data.buffer);
                  docx.renderAsync(buf, document.getElementById('docx-container'), null, {
                    className: 'docx',
                    inWrapper: true,
                    ignoreWidth: false,
                    ignoreHeight: false,
                    breakPages: true,
                    renderHeaders: true,
                    renderFooters: true,
                    renderFootnotes: true,
                    renderEndnotes: true,
                    useBase64URL: true,
                    experimental: true
                  }).catch(function(err) {
                    document.getElementById('docx-container').innerHTML =
                      '<p style="padding:20px;color:red;">Error: ' + err.message + '</p>';
                  });
                }
              });
              if (window.parent) window.parent.postMessage({type: 'docx-iframe-ready'}, '*');
            <\/script>
          </body></html>`;

          // Set up the iframe with docx-preview
          const onReady = (e) => {
            if (e.source === self.iframeElementAttach.contentWindow && e.data && e.data.type === 'docx-iframe-ready') {
              window.removeEventListener('message', onReady);
              // Transfer the ArrayBuffer to the iframe
              self.iframeElementAttach.contentWindow.postMessage(
                { type: 'render-docx', buffer: Array.from(new Uint8Array(arrayBuffer)) },
                '*'
              );
              self.set_toptitle(toptitle);
              self.showIframe('attach');
            }
          };
          window.addEventListener('message', onReady);

          self.iframeElementAttach.onload = null;
          self._setSandboxedDoc(docxHtml);

          // Fallback timeout
          setTimeout(() => {
            window.removeEventListener('message', onReady);
          }, 15000);
        })
        .catch(() => { window.open(url, '_blank'); });

    } else if (['xlsx', 'xls', 'ods', 'csv'].includes(ext)) {
      // Client-side spreadsheet rendering using SheetJS
      fetch(url)
        .then(resp => {
          if (!resp.ok) throw new Error('Fetch failed');
          return resp.arrayBuffer();
        })
        .then(arrayBuffer => {
          const xlsxHtml = `<!DOCTYPE html><html><head>
            <meta charset="utf-8">
            <title>${frappe.utils.escape_html(toptitle || '')}</title>
            <script src="/assets/pibifrappe/js/libs/xlsx.full.min.js"><\/script>
            <style>
              body { font-family: -apple-system, BlinkMacSystemFont, 'Segoe UI', Roboto, sans-serif;
                margin: 0; padding: 0; color: #333; background: #fff; }
              .sheet-tabs { display: flex; gap: 0; background: #f0f0f0; border-bottom: 2px solid #ddd;
                padding: 0 8px; overflow-x: auto; flex-shrink: 0; }
              .sheet-tab { padding: 6px 16px; cursor: pointer; border: 1px solid transparent;
                border-bottom: none; border-radius: 4px 4px 0 0; font-size: 12px; white-space: nowrap;
                background: #e8e8e8; margin-top: 4px; color: #555; }
              .sheet-tab:hover { background: #f8f8f8; }
              .sheet-tab.active { background: #fff; border-color: #ddd; color: #333; font-weight: 600;
                position: relative; }
              .sheet-tab.active::after { content: ''; position: absolute; bottom: -2px; left: 0;
                right: 0; height: 2px; background: #fff; }
              .sheet-container { overflow: auto; flex: 1; }
              table { border-collapse: collapse; width: max-content; min-width: 100%; font-size: 12px; }
              th { background: #f5f7fa; font-weight: 600; position: sticky; top: 0; z-index: 1; }
              th, td { border: 1px solid #e0e0e0; padding: 4px 8px; text-align: left;
                white-space: nowrap; max-width: 300px; overflow: hidden; text-overflow: ellipsis; }
              tr:nth-child(even) { background: #fafbfc; }
              tr:hover { background: #e8f0fe; }
              .row-num { background: #f5f7fa; color: #888; text-align: center; font-size: 11px;
                min-width: 40px; font-weight: 500; }
            </style>
          </head><body style="display:flex;flex-direction:column;height:100vh;">
            <div class="sheet-tabs" id="sheet-tabs"></div>
            <div class="sheet-container" id="sheet-container"></div>
            <script>
              var sheetsData = {};
              window.addEventListener('message', function(e) {
                if (e.data && e.data.type === 'render-xlsx') {
                  try {
                    var buf = new Uint8Array(e.data.buffer);
                    var wb = XLSX.read(buf, {type: 'array'});
                    var tabsEl = document.getElementById('sheet-tabs');
                    var containerEl = document.getElementById('sheet-container');

                    wb.SheetNames.forEach(function(name, idx) {
                      var ws = wb.Sheets[name];
                      var json = XLSX.utils.sheet_to_json(ws, {header: 1, defval: ''});
                      sheetsData[name] = json;

                      var tab = document.createElement('div');
                      tab.className = 'sheet-tab' + (idx === 0 ? ' active' : '');
                      tab.textContent = name;
                      tab.onclick = function() {
                        tabsEl.querySelectorAll('.sheet-tab').forEach(function(t) { t.classList.remove('active'); });
                        tab.classList.add('active');
                        renderSheet(name);
                      };
                      tabsEl.appendChild(tab);
                    });

                    if (wb.SheetNames.length === 1) tabsEl.style.display = 'none';
                    if (wb.SheetNames.length > 0) renderSheet(wb.SheetNames[0]);

                    function renderSheet(name) {
                      var rows = sheetsData[name];
                      if (!rows || rows.length === 0) {
                        containerEl.innerHTML = '<p style="padding:20px;color:#888;">Empty sheet</p>';
                        return;
                      }
                      var maxCols = rows.reduce(function(m, r) { return Math.max(m, r.length); }, 0);
                      var html = '<table><thead><tr><th class="row-num"></th>';
                      for (var c = 0; c < maxCols; c++) {
                        var col = '';
                        var n = c;
                        do { col = String.fromCharCode(65 + (n % 26)) + col; n = Math.floor(n / 26) - 1; } while (n >= 0);
                        html += '<th>' + col + '</th>';
                      }
                      html += '</tr></thead><tbody>';
                      rows.forEach(function(row, ri) {
                        html += '<tr><td class="row-num">' + (ri + 1) + '</td>';
                        for (var c = 0; c < maxCols; c++) {
                          var val = (row[c] !== undefined && row[c] !== null) ? String(row[c]) : '';
                          var escaped = val.replace(/&/g,'&amp;').replace(/</g,'&lt;').replace(/>/g,'&gt;');
                          html += '<td title="' + escaped + '">' + escaped + '</td>';
                        }
                        html += '</tr>';
                      });
                      html += '</tbody></table>';
                      containerEl.innerHTML = html;
                    }
                  } catch(err) {
                    document.getElementById('sheet-container').innerHTML =
                      '<p style="padding:20px;color:red;">Error: ' + err.message + '</p>';
                  }
                }
              });
              if (window.parent) window.parent.postMessage({type: 'xlsx-iframe-ready'}, '*');
            <\/script>
          </body></html>`;

          const onReady = (e) => {
            if (e.source === self.iframeElementAttach.contentWindow && e.data && e.data.type === 'xlsx-iframe-ready') {
              window.removeEventListener('message', onReady);
              self.iframeElementAttach.contentWindow.postMessage(
                { type: 'render-xlsx', buffer: Array.from(new Uint8Array(arrayBuffer)) },
                '*'
              );
              self.set_toptitle(toptitle);
              self.showIframe('attach');
            }
          };
          window.addEventListener('message', onReady);

          self.iframeElementAttach.onload = null;
          self._setSandboxedDoc(xlsxHtml);

          setTimeout(() => { window.removeEventListener('message', onReady); }, 15000);
        })
        .catch(() => { window.open(url, '_blank'); });

    } else if (ext === 'odt') {
      // ODT: No reliable client-side renderer – show download card
      const fileName = url.split('/').pop().split('?')[0];
      const cardHtml = wrapHtml(`
        <div style="display:flex;align-items:center;justify-content:center;min-height:60vh;">
          <div style="text-align:center;padding:40px;background:#f8f9fa;border-radius:12px;border:1px solid #e0e0e0;max-width:400px;">
            <div style="font-size:48px;margin-bottom:16px;">📄</div>
            <h3 style="margin:0 0 8px;">${frappe.utils.escape_html(fileName)}</h3>
            <p style="color:#666;margin:0 0 20px;font-size:13px;">ODT files cannot be previewed in the browser.</p>
            <a href="${url}" download style="display:inline-block;padding:10px 24px;background:#2490ef;color:#fff;
              border-radius:6px;text-decoration:none;font-weight:500;">Download File</a>
          </div>
        </div>`, toptitle);
      showInIframe(cardHtml);

    } else {
      // Text-based files: fetch content and render
      fetch(url)
        .then(resp => {
          if (!resp.ok) throw new Error('Fetch failed');
          return resp.text();
        })
        .then(text => {
          let bodyHtml;
          if (ext === 'md') {
            bodyHtml = frappe.markdown(text);
          } else if (ext === 'json') {
            try {
              const formatted = JSON.stringify(JSON.parse(text), null, 2);
              bodyHtml = `<pre><code>${frappe.utils.escape_html(formatted)}</code></pre>`;
            } catch(e) {
              bodyHtml = `<pre><code>${frappe.utils.escape_html(text)}</code></pre>`;
            }
          } else if (ext === 'html' || ext === 'xml') {
            bodyHtml = `<pre><code>${frappe.utils.escape_html(text)}</code></pre>`;
          } else {
            // txt, log, py, js, css, etc.
            bodyHtml = `<pre><code>${frappe.utils.escape_html(text)}</code></pre>`;
          }
          showInIframe(wrapHtml(bodyHtml, toptitle));
        })
        .catch(() => {
          window.open(url, '_blank');
        });
    }
  },

  openIframe() {
    try {
      
      const iframeDoc = this.iframeElement.contentDocument || this.iframeElement.contentWindow.document;

      if (iframeDoc) {
        // Write initial blocking styles
        iframeDoc.open();
        iframeDoc.write(`
          <!DOCTYPE html>
          <html>
          <head>
            <style id="preload-block">
              :root {
                --navbar-height: 0px !important;
              }
              .navbar, header.navbar, nav.navbar {
                display: none !important;
                visibility: hidden !important;
              }
              .layout-side-section {
                display: none;
              }
              .form-sidebar,
              .form-sidebar.overlay-sidebar,
              .overlay-sidebar {
                border-radius: 0 !important;
              }
              .form-tabs-list {
                position: sticky !important;
                z-index: 5 !important;
                border-radius: 0 !important;
              }
              .form-tabs-sticky-down,
              .form-tabs-sticky-up {
                top: var(--page-head-height, 60px) !important;
              }
              .frappe-control .control-label.reqd {
                font-weight: 600 !important;
              }
              #freeze.grid-form,
              #freeze.modal-backdrop.grid-form {
                display: none !important;
              }
              body {
                padding-top: 0 !important;
                margin-top: 0 !important;
              }
              .layout-main-section-wrapper {
                margin-top: 0 !important;
                padding-top: 0 !important;
              }
              .page-head {
                position: sticky !important;
                top: 0 !important;
                margin-top: 0 !important;
                padding-top: 4px !important;
                z-index: 6 !important;
                background: var(--bg-color, white) !important;
                margin-bottom: 0 !important;
              }
              .page-head-content {
                margin-top: 0 !important;
                padding-top: 4px !important;
              }
            </style>
          </head>
          <body>
            <div style="padding: 20px; color: #666;">Loading...</div>
          </body>
          </html>
        `);
        // DJF no closed
        // iframeDoc.close();
      }
    } catch (e) {
      // Silent fail
    }
  },
  

  close() {
    if (!this.curtainElement || !this.overlayElement) return;

    // Remove modal z-index fixes when panel closes
    this.removeModalZIndexFixes();

    // Hide overlay
    this.overlayElement.style.opacity = '0';
    this.overlayElement.style.visibility = 'hidden';

    // Restore: 60% width
    if (this.isMaximized) { this.toggleMaximize(); }


    // Slide out curtain
    this.curtainElement.style.right = '-60%';
    if (this.activeElement && this.activeElement.tagName === "INPUT") {
      const currentUrl = this.iframeElement.contentWindow.location.href;
      const partes = currentUrl.split("/");
      const ultimaParte = partes[partes.length - 1];
      this.activeElement.value = !ultimaParte.startsWith("new-") ? ultimaParte : ""  ;   
      this.activeElement.focus();                 
      this.activeElement.select();          
      this.activeElement.dispatchEvent(new Event('input', { bubbles: true }));
    }
    if (this.iframeElement) {
      this.iframeElement.style.visibility = 'hidden';
      // Clear stale content so it won't flash on next open
      this.iframeElement.style.transition = 'none';
      this.iframeElement.style.opacity = '0';
    }
    if (this.iframeElementAttach) {
      this.iframeElementAttach.style.visibility = 'hidden';
      this.iframeElementAttach.style.transition = 'none';
      this.iframeElementAttach.style.opacity = '0';
    }
  },

  toggleMaximize() {
    if (!this.curtainElement || !this.expandButton) return;

    this.isMaximized = !this.isMaximized;

    const gap = 6;

    if (this.isMaximized) {
      // Maximize: full width minus gaps (no right gap on mobile)
      const isMobile = window.innerWidth <= 991.98;
      const rGap = isMobile ? 0 : this.rightGap;
      this.curtainElement.style.width = `calc(100% - ${gap}px - ${rGap}px)`;
      this.curtainElement.style.right = `${rGap}px`;

      const icon = this.expandButton.querySelector('i');
      if (icon) {
        icon.className = 'fa fa-compress';
      }
      this.expandButton.title = 'Restore';
    } else {
      // Restore: 60% width with right gap
      this.curtainElement.style.width = '60%';
      this.curtainElement.style.right = `${this.rightGap}px`;

      const icon = this.expandButton.querySelector('i');
      if (icon) {
        icon.className = 'fa fa-expand';
      }
      this.expandButton.title = 'Expand';
    }
  },

  isOpen() {
    return this.overlayElement && this.overlayElement.style.visibility === 'visible';
  },

  openFullPage() {
    if (!this.iframeElement) return;

    // Get current iframe URL
    const currentUrl = this.iframeElement.contentWindow.vrun || this.iframeElement.getAttribute('data-loaded-url') || this.iframeElement.src;

    // Don't open if it's about:blank
    if (!currentUrl || currentUrl === 'about:blank') {
      return;
    }

    // Open URL in new browser tab
    if (Array.isArray(currentUrl)) {
      let route = Array.from(currentUrl);
      route = frappe.router.get_route_from_arguments(route);
      route = frappe.router.convert_from_standard_route(route);
      let sub_path = frappe.router.make_url(route);
      window.open(sub_path, '_blank');
    } else {
      window.open(currentUrl, '_blank');
    }
  },

  pinSourcePage() {
    // DJF Open URL in source page
    if (!this.iframeElement) return;
    const currentUrl = this.iframeElement.contentWindow.vrun || this.iframeElement.getAttribute('data-loaded-url') || this.iframeElement.src;
    if (!currentUrl || currentUrl === 'about:blank') {
      return;
    }

    frappe._custom.original_set_route(currentUrl);
    this.close();
  },

  onIframeLoad() {
    // Inject styles immediately before anything renders
    this.injectStylesBeforeRender();

    // Hide navbar immediately when iframe loads
    this.hideNavbarInIframe();

    // Fade in the iframe immediately
    this.iframeElement.style.opacity = '1';

    // Set up navigation handling
    this.setupIframeNavigation();
  },
  onIframeAttachLoad() {
    // Fade in the iframe immediately
    this.iframeElementAttach.style.opacity = '1';
  },

  injectStylesBeforeRender() {
    try {
      const iframeWin = this.iframeElement.contentWindow;
      const iframeDoc = this.iframeElement.contentDocument || iframeWin.document;

      if (!iframeDoc || !iframeWin) return;

      // Inject styles using insertRule for immediate effect
      if (iframeWin.CSSStyleSheet && iframeDoc.styleSheets.length > 0) {
        const sheet = iframeDoc.styleSheets[0];
        const rules = [
          ':root { --navbar-height: 0px !important; }',
          '.navbar, header.navbar, nav.navbar { display: none !important; visibility: hidden !important; }',
          '.layout-side-section { display: none; }',
          '.form-sidebar, .form-sidebar.overlay-sidebar, .overlay-sidebar { border-radius: 0 !important; }',
          '.form-tabs-list { position: sticky !important; z-index: 5 !important; border-radius: 0 !important; }',
          '.form-tabs-sticky-down, .form-tabs-sticky-up { top: var(--page-head-height, 60px) !important; }',
          '.form-tab-content { scroll-margin-top: calc(var(--page-head-height, 60px) + 40px) !important; }',
          '.frappe-control .control-label.reqd { font-weight: 600 !important; }',
          'body { padding-top: 0 !important; margin-top: 0 !important; }',
          '.layout-main-section-wrapper { margin-top: 0 !important; padding-top: 0 !important; }',
          '.page-head { position: sticky !important; top: 0 !important; margin-top: 0 !important; padding-top: 4px !important; z-index: 6 !important; background: var(--bg-color, white) !important; margin-bottom: 0 !important; }',
          '.page-head-content { margin-top: 0 !important; padding-top: 4px !important; }',
          '#freeze.grid-form, #freeze.modal-backdrop.grid-form { display: none !important; }',
          '.form-group { margin-bottom: 6px !important; padding-bottom: 0 !important; }',
          '.form-group .clearfix { margin-bottom: 0 !important; }',
          '.form-group .control-label { margin-bottom: 0 !important; padding-bottom: 0 !important; font-size: var(--text-sm) !important; line-height: 1.3 !important; }',
          '.form-group .control-input-wrapper { padding-top: 0 !important; }',
          '.form-group .control-input .form-control { padding-top: 4px !important; padding-bottom: 4px !important; min-height: unset !important; }',
          '.form-group .control-value { padding-top: 2px !important; padding-bottom: 2px !important; min-height: unset !important; }',
          '.form-group .help-box { margin-top: 0 !important; margin-bottom: 0 !important; }',
          '.frappe-control[data-fieldtype="Section Break"] { padding-top: 6px !important; padding-bottom: 0 !important; margin-top: 6px !important; margin-bottom: 0 !important; }',
          '.section-head { margin-bottom: 6px !important; padding-bottom: 6px !important; }',
          '.form-section .section-body { padding-top: 6px !important; }',
          '.row .form-column { padding-top: 0 !important; }'
        ];

        rules.forEach(rule => {
          try {
            sheet.insertRule(rule, 0);
          } catch(e) {
            // Silent fail
          }
        });
      }
    } catch (error) {
      // Silent fail
    }
  },

  hideNavbarInIframe() {
    try {
      const iframeDoc = this.iframeElement.contentDocument || this.iframeElement.contentWindow.document;

      if (!iframeDoc) return;

      // Create and inject style with highest priority
      const style = iframeDoc.createElement('style');
      style.id = 'apps-curtain-styles';
      style.innerHTML = `
        :root {
          --navbar-height: 0px !important;
        }

        .navbar, header.navbar, nav.navbar {
          display: none !important;
        }

        .layout-side-section {
          display: none;
        }

        .form-sidebar,
        .form-sidebar.overlay-sidebar,
        .overlay-sidebar {
          border-radius: 0 !important;
        }

        .layout-main-section, .main-section {
          margin-left: 0 !important;
          width: 100% !important;
          max-width: 100% !important;
        }

        .layout-main-section-wrapper {
          margin-top: 0 !important;
          padding-top: 0 !important;
        }

        .page-head {
          position: sticky !important;
          top: 0 !important;
          margin-top: 0 !important;
          padding-top: 4px !important;
          z-index: 6 !important;
          background: var(--bg-color, white) !important;
          margin-bottom: 0 !important;
        }

        .page-head-content {
          margin-top: 0 !important;
          padding-top: 4px !important;
        }

        .form-tabs-list {
          position: sticky !important;
          z-index: 5 !important;
          border-radius: 0 !important;
        }

        .form-tabs-sticky-down,
        .form-tabs-sticky-up {
          top: var(--page-head-height, 60px) !important;
        }

        .form-tab-content {
          scroll-margin-top: calc(var(--page-head-height, 60px) + 40px) !important;
        }

        .frappe-control .control-label.reqd {
          font-weight: 600 !important;
        }

        body {
          padding-top: 0 !important;
          margin-top: 0 !important;
        }

        .page-container, .container.page-body {
          margin-top: 0 !important;
          padding-top: 0 !important;
        }

        .layout-main {
          position: relative !important;
          z-index: 0 !important;
        }

        /* Disable freeze overlay for grid-form editing in slide panel */
        #freeze.grid-form,
        #freeze.modal-backdrop.grid-form {
          display: none !important;
        }

        /* Compact form layout for slide panel */
        .form-group {
          margin-bottom: 6px !important;
          padding-bottom: 0 !important;
        }

        .form-group .clearfix {
          margin-bottom: 0 !important;
        }

        .form-group .control-label {
          margin-bottom: 0 !important;
          padding-bottom: 0 !important;
          font-size: var(--text-sm) !important;
          line-height: 1.3 !important;
        }

        .form-group .control-input-wrapper {
          padding-top: 0 !important;
        }

        .form-group .control-input .form-control {
          padding-top: 4px !important;
          padding-bottom: 4px !important;
          min-height: unset !important;
        }

        .form-group .control-value {
          padding-top: 2px !important;
          padding-bottom: 2px !important;
          min-height: unset !important;
        }

        .form-group .help-box {
          margin-top: 0 !important;
          margin-bottom: 0 !important;
        }

        .frappe-control[data-fieldtype="Section Break"] {
          padding-top: 6px !important;
          padding-bottom: 0 !important;
          margin-top: 6px !important;
          margin-bottom: 0 !important;
        }

        .frappe-control[data-fieldtype="Column Break"] {
          padding-top: 0 !important;
        }

        .section-head {
          margin-bottom: 6px !important;
          padding-bottom: 6px !important;
        }

        .form-section .section-body {
          padding-top: 6px !important;
        }

        .row .form-column {
          padding-top: 0 !important;
        }
      `;

      // Remove existing style if present
      const existingStyle = iframeDoc.getElementById('apps-curtain-styles');
      if (existingStyle) {
        existingStyle.remove();
      }

      // Insert at the beginning of head for priority
      if (iframeDoc.head) {
        iframeDoc.head.insertBefore(style, iframeDoc.head.firstChild);
      } else if (iframeDoc.body) {
        iframeDoc.body.insertBefore(style, iframeDoc.body.firstChild);
      }

      // Directly hide navbar elements
      const navbars = iframeDoc.querySelectorAll('.navbar, header.navbar, nav.navbar');
      navbars.forEach(el => {
        el.style.display = 'none';
      });

      // Remove body padding
      if (iframeDoc.body) {
        iframeDoc.body.style.paddingTop = '0';
        iframeDoc.body.style.marginTop = '0';
      }

      // Use MutationObserver to catch dynamically added navbars
      const observer = new MutationObserver((mutations) => {
        mutations.forEach((mutation) => {
          mutation.addedNodes.forEach(node => {
            if (node.nodeType === 1) {
              if (node.classList && node.classList.contains('navbar')) {
                node.style.display = 'none';
                node.style.visibility = 'hidden';
              }
              if (node.querySelectorAll) {
                const navbars = node.querySelectorAll('.navbar, header.navbar, nav.navbar');
                navbars.forEach(el => {
                  el.style.display = 'none';
                  el.style.visibility = 'hidden';
                });
              }
            }
          });

          if (mutation.type === 'attributes' && mutation.target.nodeType === 1) {
            const target = mutation.target;
            if (target.classList && target.classList.contains('navbar')) {
              target.style.display = 'none';
              target.style.visibility = 'hidden';
            }
          }
        });
      });

      if (iframeDoc.body) {
        observer.observe(iframeDoc.body, {
          childList: true,
          subtree: true,
          attributes: true,
          attributeFilter: ['style', 'class']
        });

        setTimeout(() => observer.disconnect(), 5000);
      }

      if (iframeDoc.documentElement) {
        observer.observe(iframeDoc.documentElement, {
          childList: true,
          subtree: true
        });
      }

    } catch (e) {
      // console.log('Could not access iframe content:', e);
    }
  },

  setupIframeNavigation() {
    try {
      const iframeWin = this.iframeElement.contentWindow;
      const iframeDoc = this.iframeElement.contentDocument;

      if (!iframeWin || !iframeDoc) return;

      // Keep navigation within iframe
      if (iframeWin.frappe) {
        if (iframeWin.frappe.open_in_new_tab) {
          iframeWin.frappe.open_in_new_tab = function(link) {
            if (typeof link === 'string') {
              iframeWin.frappe.set_route(link);
            } else if (Array.isArray(link)) {
              iframeWin.frappe.set_route(link);
            }
            return false;
          };
        }
      }

      // Handle link clicks
      iframeDoc.addEventListener('click', (e) => {
        const link = e.target.closest('a');
        if (!link || !link.href) return;

        const href = link.getAttribute('href');
        if (!href) return;

        // Allow downloads and external links
        if (link.hasAttribute('download') ||
            link.target === '_blank' ||
            href.startsWith('javascript:') ||
            link.closest('.dropdown-menu')) {
          return;
        }

        // Keep internal navigation in iframe
        if (href.startsWith('/app/') || href.startsWith('#')) {
          e.preventDefault();

          if (href.startsWith('#')) {
            const route = href.substring(1);
            if (iframeWin.frappe && iframeWin.frappe.set_route) {
              iframeWin.frappe.set_route(route);
            }
          } else {
            iframeWin.location.href = href;
          }
        }
      }, true);

    } catch (e) {
      // console.log('Could not set up iframe navigation:', e);
    }
  }
};