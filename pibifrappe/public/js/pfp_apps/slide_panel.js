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
  activeElement: null, // DJF In source window
  pinSourcePageButton: null, //DJF pin url in source window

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

    // DJF A single opening
    this.openIframe();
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
    this.iframeElement.className = 'apps-curtain-iframe';
    //this.iframeElement.src = 'about:blank';
    this.iframeElement.src = '/app';
    this.iframeElement.title = 'DocType Content';

    // Assemble curtain
    this.curtainElement.appendChild(curtainHeader);
    this.curtainElement.appendChild(this.iframeElement);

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
  },

  applyCurtainStyles() {
    const navbarHeight = this.getNavbarHeight();
    const gap = 6; // Gap from header and bottom

    // Overlay styles - covers from below navbar to bottom (no gap, full coverage)
    Object.assign(this.overlayElement.style, {
      position: 'fixed',
      top: `${navbarHeight}px`,
      left: '0',
      right: '0',
      bottom: '0',
      background: 'rgba(0, 0, 0, 0.5)',
      zIndex: '10500',
      opacity: '0',
      visibility: 'hidden',
      transition: 'opacity 0.3s ease, visibility 0.3s ease',
      pointerEvents: 'none'
    });

    // Curtain styles - slide in from right with gaps and border radius
    Object.assign(this.curtainElement.style, {
      position: 'fixed',
      top: `${navbarHeight + gap}px`,
      right: '-60%',
      bottom: `${gap}px`,
      width: '60%',
      background: '#ffffff',
      boxShadow: '-2px 0 12px rgba(0, 0, 0, 0.15)',
      zIndex: '10600',
      display: 'flex',
      flexDirection: 'column',
      transition: 'right 0.4s cubic-bezier(0.4, 0, 0.2, 1), width 0.4s cubic-bezier(0.4, 0, 0.2, 1)',
      borderTopLeftRadius: '12px',
      borderBottomLeftRadius: '12px',
      overflow: 'hidden'
    });

    // Iframe styles
    Object.assign(this.iframeElement.style, {
      flex: '1',
      width: '100%',
      border: 'none',
      background: '#fff',
      opacity: '0',
      transition: 'opacity 0.3s ease'
    });
  },

  resetCurtain() {
    if (!this.curtainElement || !this.overlayElement) return;

    const navbarHeight = this.getNavbarHeight();
    const gap = 6;

    // Hide overlay
    this.overlayElement.style.opacity = '0';
    this.overlayElement.style.visibility = 'hidden';
    this.overlayElement.style.pointerEvents = 'none';

    // Hide curtain (off-screen)
    this.curtainElement.style.right = '-60%';
    this.curtainElement.style.width = '60%';
    this.curtainElement.style.top = `${navbarHeight + gap}px`;
    this.curtainElement.style.bottom = `${gap}px`;

    // Reset body overflow
    document.body.style.overflow = 'initial';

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

    // Overlay click
    if (!this.overlayElement.hasAttribute('data-listener-attached')) {
      this.overlayElement.addEventListener('click', () => {
        this.close();
      });
      this.overlayElement.setAttribute('data-listener-attached', 'true');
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

  openWithUrl(url, title, active=null) {
    this.activeElement = active;
    if (!this.curtainElement || !this.iframeElement) {
      console.error('Curtain not initialized');
      return;
    }
    document.body.style.overflow = 'hidden';
    // Update title
    const titleElement = this.curtainElement.querySelector('#appsCurtainTitle');
    if (titleElement) {
      titleElement.textContent = title;
    }
    const iframe = this.iframeElement;
    
    if (iframe.contentWindow.frappe && iframe.contentWindow.frappe._custom) {
      // DJF Change URL without reloading Frappe
      iframe.contentWindow.frappe._custom.original_set_route(url);
      setTimeout(() => {
        iframe.style.visibility = 'visible';
      }, 200);
    } else {
      // DJF First Frappe load in iframe
      iframe.src = url;
      iframe.addEventListener('load', () => {
        iframe.style.visibility = 'visible';
      });
    }
    iframe.setAttribute('data-loaded-url', url);
    this.overlayElement.style.opacity = '1';
    this.overlayElement.style.visibility = 'visible';
    this.overlayElement.style.pointerEvents = 'auto';
    this.curtainElement.style.right = '0';
    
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
              .navbar, header, nav, [class*="navbar"],
              .layout-side-section, .sidebar-section, aside.sidebar {
                display: none !important;
                visibility: hidden !important;
                opacity: 0 !important;
                position: absolute !important;
                left: -9999px !important;
              }
              body {
                padding-top: 0 !important;
                margin-top: 0 !important;
              }
              .layout-main-section-wrapper {
                margin-top: 0 !important;
                padding-top: 0 !important;
              }
              .page-head, .page-head-content {
                position: relative !important;
                top: 0 !important;
                margin-top: 0 !important;
                padding-top: 10px !important;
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

    // Hide overlay
    this.overlayElement.style.opacity = '0';
    this.overlayElement.style.visibility = 'hidden';
    this.overlayElement.style.pointerEvents = 'none';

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
    }
  },

  toggleMaximize() {
    if (!this.curtainElement || !this.expandButton) return;

    this.isMaximized = !this.isMaximized;

    const navbarHeight = this.getNavbarHeight();
    const gap = 6;

    if (this.isMaximized) {
      // Maximize: full width minus small gap
      this.curtainElement.style.width = `calc(100% - ${gap * 2}px)`;
      this.curtainElement.style.right = `${gap}px`;

      const icon = this.expandButton.querySelector('i');
      if (icon) {
        icon.className = 'fa fa-compress';
      }
      this.expandButton.title = 'Restore';
    } else {
      // Restore: 60% width
      this.curtainElement.style.width = '60%';
      this.curtainElement.style.right = '0';

      const icon = this.expandButton.querySelector('i');
      if (icon) {
        icon.className = 'fa fa-expand';
      }
      this.expandButton.title = 'Expand';
    }
  },

  isOpen() {
    return this.curtainElement && this.curtainElement.style.right === '0px';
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

    // Fade in the iframe
    setTimeout(() => {
      this.iframeElement.style.opacity = '1';
    }, 100);

    // Set up navigation handling
    this.setupIframeNavigation();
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
          '.navbar, header.navbar, nav.navbar, header, nav, [class*="navbar"] { display: none !important; visibility: hidden !important; }',
          '.layout-side-section, .sidebar-section, aside.sidebar { display: none !important; }',
          'body { padding-top: 0 !important; margin-top: 0 !important; }',
          '.layout-main-section-wrapper { margin-top: 0 !important; padding-top: 0 !important; }',
          '.page-head, .page-head-content { position: relative !important; top: 0 !important; margin-top: 0 !important; padding-top: 10px !important; }'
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
        .navbar, header.navbar, nav.navbar, header, nav, [class*="navbar"] {
          display: none !important;
        }

        .layout-side-section, .sidebar-section, aside.sidebar {
          display: none !important;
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

        .page-head, .page-head-content {
          position: relative !important;
          top: 0 !important;
          margin-top: 0 !important;
          padding-top: 10px !important;
          z-index: 1 !important;
        }

        body {
          padding-top: 0 !important;
          margin-top: 0 !important;
        }

        .page-container, .container.page-body {
          margin-top: 0 !important;
          padding-top: 10px !important;
        }

        .layout-main {
          position: relative !important;
          z-index: 0 !important;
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
      const navbars = iframeDoc.querySelectorAll('.navbar, header, nav, [class*="navbar"]');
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
              if (node.classList && (
                node.classList.contains('navbar') ||
                node.tagName === 'HEADER' ||
                node.tagName === 'NAV'
              )) {
                node.style.display = 'none';
                node.style.visibility = 'hidden';
              }
              if (node.querySelectorAll) {
                const navbars = node.querySelectorAll('.navbar, header, nav, [class*="navbar"]');
                navbars.forEach(el => {
                  el.style.display = 'none';
                  el.style.visibility = 'hidden';
                });
              }
            }
          });

          if (mutation.type === 'attributes' && mutation.target.nodeType === 1) {
            const target = mutation.target;
            if (target.classList && (
              target.classList.contains('navbar') ||
              target.tagName === 'HEADER' ||
              target.tagName === 'NAV'
            )) {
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

        setTimeout(() => observer.disconnect(), 10000);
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