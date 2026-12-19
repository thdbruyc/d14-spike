(() => {
  'use strict';

  const $ = id => document.getElementById(id);
  const logEl = $('log');
  const results = {
    webSocket: 'not tried',
    fetch: 'not tried',
    permissions: 'not tried',
    serviceWorker: 'not tried',
  };

  function log(message) {
    logEl.textContent += `[${new Date().toLocaleTimeString()}] ${message}\n`;
    logEl.scrollTop = logEl.scrollHeight;
  }

  // --- Environment information -------------------------------------------
  const standalone = window.matchMedia('(display-mode: standalone)').matches || navigator.standalone === true;
  const info = [
    ['Page', location.origin + location.pathname],
    ['Secure context (https)', String(window.isSecureContext)],
    ['Opened as installed app', String(standalone)],
    ['User agent', navigator.userAgent],
    ['Permissions API', String('permissions' in navigator)],
    ['Service workers', String('serviceWorker' in navigator)],
  ];
  $('info').innerHTML = info.map(([k, v]) => `<tr><td>${k}</td><td></td></tr>`).join('');
  [...$('info').rows].forEach((row, i) => { row.cells[1].textContent = info[i][1]; });

  // --- Join details from the link (#host=...&port=...&token=...) ---------
  const params = new URLSearchParams(location.hash.replace(/^#/, ''));
  if (params.get('host')) $('host').value = params.get('host');
  if (params.get('port')) $('port').value = params.get('port');
  if (params.get('token')) $('token').value = params.get('token');

  function target() {
    return {
      host: $('host').value.trim(),
      port: $('port').value.trim() || '5000',
      token: encodeURIComponent($('token').value.trim() || 'spike'),
    };
  }

  // --- Test 1: WebSocket (started by a button press: a user action) ------
  function testWebSocket() {
    const { host, port, token } = target();
    if (!host) { log('Enter the host address first.'); return; }
    const url = `ws://${host}:${port}/ws?token=${token}`;
    log(`WebSocket: connecting to ${url}`);
    results.webSocket = 'pending';

    let opened = false;
    let messages = 0;
    let ws;
    try {
      ws = new WebSocket(url);
    } catch (e) {
      results.webSocket = `exception when creating the socket: ${e.name}: ${e.message}`;
      log(`WebSocket: ${results.webSocket}`);
      return;
    }
    const timer = setTimeout(() => {
      if (!opened) {
        results.webSocket = 'no connection within 10 s (blocked, unreachable, or waiting for a permission prompt)';
        log(`WebSocket: ${results.webSocket}`);
      }
    }, 10000);

    ws.onopen = () => {
      opened = true;
      clearTimeout(timer);
      results.webSocket = 'OPEN';
      log('WebSocket: OPEN');
      ws.send('hello from the player app test page');
    };
    ws.onmessage = ev => {
      messages += 1;
      results.webSocket = `OPEN, ${messages} message(s) received`;
      log(`WebSocket message: ${ev.data}`);
    };
    ws.onerror = () => {
      log('WebSocket: error event (browsers give no details here; the browser console may show the reason)');
      if (!opened) results.webSocket = 'ERROR before the connection opened';
    };
    ws.onclose = ev => {
      clearTimeout(timer);
      log(`WebSocket: closed, code ${ev.code}`);
      results.webSocket += ` | closed with code ${ev.code}`;
    };
  }

  // --- Test 2: fetch (how packs might be downloaded over http) -----------
  async function testFetch() {
    const { host, port } = target();
    if (!host) { log('Enter the host address first.'); return; }
    const url = `http://${host}:${port}/ping`;
    log(`Fetch: ${url}`);
    results.fetch = 'pending';
    try {
      const response = await fetch(url, { targetAddressSpace: 'local' });
      const body = await response.json();
      results.fetch = `OK, status ${response.status}, ${JSON.stringify(body)}`;
    } catch (e) {
      results.fetch = `failed: ${e.name}: ${e.message}`;
    }
    log(`Fetch: ${results.fetch}`);
  }

  // --- Test 3: permission state -------------------------------------------
  async function checkPermissions() {
    const found = [];
    for (const name of ['local-network', 'loopback-network', 'local-network-access']) {
      try {
        const status = await navigator.permissions.query({ name });
        found.push(`${name}: ${status.state}`);
      } catch (e) {
        found.push(`${name}: not supported (${e.name})`);
      }
    }
    results.permissions = found.join('; ');
    log(`Permissions: ${results.permissions}`);
  }

  // --- Copy results ---------------------------------------------------------
  async function copyResults() {
    const text = [
      'D14 spike results (player app page)',
      ...info.map(([k, v]) => `${k}: ${v}`),
      `Host tried: ${$('host').value.trim()}:${$('port').value.trim()}`,
      `WebSocket: ${results.webSocket}`,
      `Fetch: ${results.fetch}`,
      `Permissions: ${results.permissions}`,
      `Service worker: ${results.serviceWorker}`,
    ].join('\n');
    try {
      await navigator.clipboard.writeText(text);
      log('Results copied to the clipboard.');
    } catch {
      log('Copy failed. Select and copy this text manually:\n' + text);
    }
  }

  $('btnWs').addEventListener('click', testWebSocket);
  $('btnFetch').addEventListener('click', testFetch);
  $('btnPerm').addEventListener('click', checkPermissions);
  $('btnCopy').addEventListener('click', copyResults);

  // --- Service worker (so the page can be installed as an app) -----------
  // Registered on load, but it never triggers the local network request itself.
  if ('serviceWorker' in navigator) {
    navigator.serviceWorker.register('sw.js').then(
      () => { results.serviceWorker = 'registered'; },
      e => { results.serviceWorker = `registration failed: ${e.name}`; },
    );
  } else {
    results.serviceWorker = 'not available';
  }

  log('Ready. Press 1 to connect.');
})();
