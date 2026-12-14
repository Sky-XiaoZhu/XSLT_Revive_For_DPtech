(() => {
  const devices = /* PROFILES */ [];
  const device = devices.find(entry => entry.origin === location.origin);
  if (!device || !/^(text|application)\/xml$/.test(document.contentType)) return;

  // The legacy menu retries every 10 ms while it sees the unconverted XML.
  // Mark the document before parsing, including while Edge builds its XML viewer.
  const pendingKey = Symbol.for('dptech.xmlPending');
  document[pendingKey] = true;
  function protectMenuLoads(entries) {
    const check = /if\s*\(\s*!\s*\(\s*\$\(\s*iframe\.document\.getElementById\(\s*["']HEAD["']\s*\)\s*\)\.length\s*\)\s*&&\s*\$\(\s*iframe\.document\.getElementsByTagName\(\s*["']HTML_BODY["']\s*\)\s*\)\.text\(\)\s*!=\s*["']{2}\s*\)/g;
    for (const {oldScript} of entries) {
      if (oldScript.hasAttribute('src')) continue;
      const text = oldScript.textContent;
      if (!/iframe\.location\s*=\s*href/.test(text)) continue;
      const guarded = text.replace(check, condition =>
        condition.replace(/^if\s*\(/, 'if (!iframe.document[Symbol.for("dptech.xmlPending")] && '));
      if (guarded !== text) oldScript.textContent = guarded;
    }
  }

  // A document-level sheet survives replacement of the XML viewer's root.
  const cover = new CSSStyleSheet();
  cover.replaceSync(`
    :root { overflow: hidden !important; }
    :root::before, :root::after {
      position: fixed !important;
      z-index: 2147483647 !important;
      box-sizing: border-box !important;
      margin: 0 !important;
    }
    :root::before {
      content: "" !important;
      inset: 0 !important;
      display: grid !important;
      place-items: center !important;
      padding-top: 58px !important;
      background: white !important;
      color: #46586a !important;
      font: 14px/20px "Microsoft YaHei", sans-serif !important;
    }
    :root::after {
      content: none !important;
      left: calc(50% - 17px) !important;
      top: calc(50% - 30px) !important;
      width: 34px !important;
      height: 34px !important;
      border: 3px solid #deebf5 !important;
      border-top-color: #0878cb !important;
      border-radius: 50% !important;
      will-change: transform;
      animation: dptech-spin 800ms linear infinite !important;
    }
    @keyframes dptech-spin { to { transform: rotate(360deg); } }
    @media (prefers-reduced-motion: reduce) {
      :root::after { animation: none !important; }
    }
  `);
  document.adoptedStyleSheets.push(cover);
  let roots;
  const spinnerTimer = setTimeout(() => {
    const start = performance.now();
    cover.insertRule(':root:root::before { content: "正在加载…" !important; }');
    const index = cover.insertRule(':root:root::after { content: "" !important; }');
    // Resume the rotation when the polyfill replaces the XML viewer root.
    const spin = cover.cssRules[index].style;
    roots = new MutationObserver(() => {
      spin.setProperty('animation-delay', `-${(performance.now() - start) % 800}ms`, 'important');
    });
    roots.observe(document, {childList: true});
  }, 160);
  function stopSpinner() {
    clearTimeout(spinnerTimer);
    roots?.disconnect();
  }
  // The old frame stays visible until the device sends the next response.
  function coverNavigation(event) {
    const {destination, signal} = event;
    if (destination.sameDocument || event.formData || event.downloadRequest != null ||
        event.navigationType === 'reload' || new URL(destination.url).origin !== location.origin) return;
    const blank = new CSSStyleSheet();
    blank.replaceSync(':root::after { content: "" !important; position: fixed !important; inset: 0 !important; background: white !important; z-index: 2147483647 !important; cursor: progress; }');
    document.adoptedStyleSheets.push(blank);
    const timer = setTimeout(restore, 60000);
    function restore() {
      clearTimeout(timer);
      signal.removeEventListener('abort', restore);
      window.removeEventListener('pagehide', restore);
      document.adoptedStyleSheets = document.adoptedStyleSheets.filter(sheet => sheet !== blank);
    }
    signal.addEventListener('abort', restore, {once:true});
    window.addEventListener('pagehide', restore, {once:true});
  }
  const pending = new Map();
  function isStylesheet(url) {
    return url?.origin === location.origin &&
      device.stylesheetRoots.some(root => url.pathname.startsWith(root)) &&
      /\.xslt?$/i.test(url.pathname);
  }
  function warmIncludes(doc, base) {
    const includes = doc.getElementsByTagNameNS('http://www.w3.org/1999/XSL/Transform', 'include');
    for (const node of includes) {
      if (pending.size >= 6) break;
      if (node.closest('[xml\\:base]')) continue;
      const url = URL.parse(node.getAttribute('href'), base);
      if (!isStylesheet(url) || url.search || pending.has(url.href)) continue;
      pending.set(url.href, fetch(url.href, {mode:'same-origin'}).catch(() => null));
    }
  }
  async function fetchStyle(href, options) {
    const request = pending.get(href);
    if (!request) return fetch(href, options);
    pending.delete(href);
    return (await request) || fetch(href, options);
  }
  // Transformed XML documents lack HTML's window[id] lookup.
  function provideLegacyGlobals(entries) {
    const names = new Set();
    for (const {oldScript} of entries) {
      if (oldScript.hasAttribute('src')) continue;
      for (const [name] of oldScript.textContent.matchAll(/[A-Za-z_$][\w$]*/g)) names.add(name);
    }
    // Old IE scripts can request garbage collection; Edge handles it itself.
    if (names.has('CollectGarbage') && !('CollectGarbage' in window)) {
      window.CollectGarbage = () => {};
    }
    for (const id of names) {
      if (id in window || !document.getElementById(id)) continue;
      Object.defineProperty(window, id, {
        configurable: true,
        get: () => document.getElementById(id) ?? undefined,
        set(value) {
          Object.defineProperty(window, id, {value, writable: true, configurable: true});
        }
      });
    }
  }
  function prepareScripts(entries) {
    const head = document.head || document.querySelector('head');
    if (!head) return;
    const seen = new Set();
    for (const {oldScript} of entries) {
      const src = oldScript.getAttribute('src');
      if (!src || oldScript.hasAttribute('crossorigin') || oldScript.type === 'module') continue;
      const url = URL.parse(src, document.baseURI);
      if (!url || url.origin !== location.origin || !/\.js$/i.test(url.pathname) ||
          url.pathname.startsWith('/func/') || seen.has(url.href)) continue;
      seen.add(url.href);
      const link = document.createElementNS('http://www.w3.org/1999/xhtml', 'link');
      link.rel = 'preload';
      link.as = 'script';
      link.href = url.href;
      head.append(link);
    }
  }
  const reveal = () => {
    stopSpinner();
    delete document[pendingKey];
    document.adoptedStyleSheets = document.adoptedStyleSheets.filter(sheet => sheet !== cover);
  };
  const failed = (message = '模板转换失败，请重新打开菜单') => {
    stopSpinner();
    cover.insertRule(`:root:root:root::before { content: "${message}" !important; padding: 0 !important; }`);
    cover.insertRule(':root:root::after { display: none !important; }');
  };

  async function render() {
    const source = document.getElementById('webkit-xml-viewer-source-xml') || document;
    const pi = Array.from(source.childNodes).find(n => n.nodeType === 7 && n.target === 'xml-stylesheet');
    const href = pi?.data.match(/\bhref\s*=\s*(['"])(.*?)\1/)?.[2];
    if (!href) return reveal();
    const stylesheet = URL.parse(href, location.href);
    if (!isStylesheet(stylesheet)) return reveal();
    const path = stylesheet.pathname;
    const content = source.firstElementChild;
    if (path === device.result &&
        content?.querySelector('NODE_CONTENT > Msg')?.textContent.trim() === 'Time Out!' &&
        content.querySelector('NODE_CONTENT > Redirect')?.textContent.trim() === '/') {
      window.top.location.replace(location.origin + '/');
      return;
    }
    const serializer = new XMLSerializer();
    const xml = Array.from(source.childNodes, n => serializer.serializeToString(n)).join('');
    const xsltPolyfillOptions = {
      xsltUsePolyfillOnlyIfNeeded: true,
      xsltDontAutoloadXmlDocs: true,
      xsltPolyfillQuiet: true
    };
    /* ENGINE */
    if (typeof window.loadXmlWithXsltFromBytes === 'function') {
      window.xsltPolyfillReady?.().catch(() => {});
      // jQuery must wait for the transformed document's scripts, not the XML viewer.
      Object.defineProperty(document, 'readyState', {configurable: true, value: 'loading'});
      let frame;
      const observer = new MutationObserver(() => {
        const candidate = document.querySelector('iframe#cliFrame');
        if (!candidate || candidate.getAttribute('src') !== device.console) return;
        frame = candidate;
        observer.disconnect();
        frame.removeAttribute('src');
      });
      if (device.console && path === device.main) observer.observe(document, {subtree:true, childList:true});
      const cleanup = () => {
        observer.disconnect();
        clearTimeout(timer);
        document.removeEventListener('DOMContentLoaded', finish, true);
        delete document.readyState;
      };
      const finish = () => {
        cleanup();
        if (frame?.isConnected && !frame.hasAttribute('src')) frame.src = device.console;
        reveal();
        if (window !== window.top) window.navigation?.addEventListener('navigate', coverNavigation);
      };
      const timer = setTimeout(() => {
        const xml = document.getElementById('webkit-xml-viewer-source-xml');
        failed(xml ? '模板加载超时，请重新打开菜单' : '页面脚本加载超时，请重新打开菜单');
        // Keep listening for a late completion so the page can still recover.
        delete document.readyState;
      }, 60000);
      document.addEventListener('DOMContentLoaded', finish, {capture:true, once:true});
      try {
        await window.loadXmlWithXsltFromBytes(new TextEncoder().encode(xml), location.href);
      } catch (error) {
        cleanup();
        throw error;
      } finally {
        pending.clear();
      }
    } else reveal();
  }
  const start = () => render().catch(e => {
    failed();
    console.error('[DPTECH XSLT]', e);
  });
  if (document.readyState === 'loading') {
    document.addEventListener('DOMContentLoaded', start, {once: true});
  } else start();
})();
