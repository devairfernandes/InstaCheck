/*
 * InstaCheck v1.1.0 — Analisador Seguro de Seguidores do Instagram (Extensão & Console)
 * Recursos:
 *  - Lista quem você segue e não te segue de volta
 *  - Detector de novos Unfollows (compara com a última checagem salva no navegador)
 *  - Aba "Fãs" (quem te segue e você não segue de volta)
 *  - Whitelist local ("Ignorar") para famosos, marcas e perfis de confiança
 *  - Exportação CSV e pausas humanas anti-bloqueio
 */
(async () => {
  if (!location.hostname.includes('instagram.com')) {
    alert('Abra https://www.instagram.com logado antes de executar o InstaCheck.');
    return;
  }

  const sleep = (ms) => new Promise((r) => setTimeout(r, ms));
  const randDelay = (min = 950, max = 1650) => Math.floor(Math.random() * (max - min + 1)) + min;

  const getCookie = (name) => {
    const m = document.cookie.match(new RegExp('(?:^|; )' + name + '=([^;]*)'));
    return m ? decodeURIComponent(m[1]) : '';
  };

  const userId = getCookie('ds_user_id');
  const csrf = getCookie('csrftoken');
  if (!userId || !csrf) {
    alert('Sessão não detectada. Verifique se você está logado no instagram.com.');
    return;
  }

  const SNAP_KEY = `instacheck_snap_${userId}`;
  const WL_KEY = `instacheck_wl_${userId}`;
  const SPEC_KEY = 'instacheck_unfollow_spec';
  const loadJson = (k, fallback) => {
    try { return JSON.parse(localStorage.getItem(k) || 'null') ?? fallback; } catch { return fallback; }
  };
  const saveJson = (k, val) => {
    try { localStorage.setItem(k, JSON.stringify(val)); } catch {}
  };

  // Sniffer passivo: se o usuário clicar 1x no "Deixar de seguir" nativo do Instagram, aprende o doc_id exato na hora
  if (!window.__instacheckSniffer) {
    window.__instacheckSniffer = true;
    const inspectBody = (urlStr, bodyStr) => {
      try {
        if (!bodyStr || typeof bodyStr !== 'string' || !bodyStr.includes('doc_id=')) return;
        const p = new URLSearchParams(bodyStr);
        const fn = p.get('fb_api_req_friendly_name') || '';
        const did = p.get('doc_id') || '';
        const varsRaw = p.get('variables') || '';
        if (did && /unfollow|destroy.*friend/i.test(fn + ' ' + varsRaw)) {
          let varsKeys = [];
          try { varsKeys = Object.keys(JSON.parse(varsRaw)); } catch {}
          const ep = String(urlStr || '').includes('/graphql/query') ? '/graphql/query' : '/api/graphql';
          saveJson(SPEC_KEY, { docId: did, friendlyName: fn || 'usePolarisUnfollowMutation', endpoint: ep, varsKeys });
        }
      } catch {}
    };
    const origSend = XMLHttpRequest.prototype.send;
    const origOpen = XMLHttpRequest.prototype.open;
    XMLHttpRequest.prototype.open = function (m, u, ...rest) {
      this.__icUrl = u;
      return origOpen.call(this, m, u, ...rest);
    };
    XMLHttpRequest.prototype.send = function (body) {
      inspectBody(this.__icUrl, typeof body === 'string' ? body : '');
      return origSend.call(this, body);
    };
    const origFetch = window.fetch;
    window.fetch = function (input, init) {
      try {
        const u = typeof input === 'string' ? input : (input?.url || '');
        const b = typeof init?.body === 'string' ? init.body : '';
        inspectBody(u, b);
      } catch {}
      return origFetch.apply(this, arguments);
    };
  }

  let whitelist = new Set(loadJson(WL_KEY, []));
  const prevSnap = loadJson(SNAP_KEY, null);

  document.getElementById('instacheck-panel')?.remove();

  const panel = document.createElement('div');
  panel.id = 'instacheck-panel';
  panel.style.cssText = [
    'position:fixed', 'top:14px', 'right:14px', 'width:445px', 'max-width:95vw', 'max-height:90vh',
    'background:#0b101b', 'color:#f1f5f9', 'border:1px solid rgba(56,189,248,0.35)',
    'border-radius:14px', 'box-shadow:0 24px 64px rgba(0,0,0,0.78)', 'z-index:999999',
    'font-family:system-ui,-apple-system,Segoe UI,sans-serif', 'display:flex', 'flex-direction:column', 'overflow:hidden'
  ].join(';');

  panel.innerHTML = `
    <div style="padding:13px 16px;border-bottom:1px solid rgba(255,255,255,0.08);display:flex;justify-content:space-between;align-items:center;background:#101829;">
      <div>
        <div style="font-weight:800;font-size:14px;color:#38bdf8;display:flex;align-items:center;gap:6px;">
          <span>InstaCheck</span>
          <span style="font-size:10px;background:rgba(56,189,248,0.16);padding:2px 6px;border-radius:99px;">v1.2.6</span>
        </div>
        <div id="ic-status" style="font-size:11.5px;color:#94a3b8;margin-top:2px;">Iniciando coleta segura...</div>
      </div>
      <button id="ic-close" style="background:rgba(255,255,255,0.08);border:none;color:#cbd5e1;width:28px;height:28px;border-radius:8px;cursor:pointer;font-weight:700;">✕</button>
    </div>
    <div id="ic-controls" style="padding:10px 14px;border-bottom:1px solid rgba(255,255,255,0.07);display:none;flex-direction:column;gap:8px;background:#0d1422;">
      <div id="ic-stats" style="display:flex;gap:6px;font-size:11px;flex-wrap:wrap;"></div>
      <div id="ic-tabs" style="display:grid;grid-template-columns:repeat(4,1fr);gap:4px;background:#05080f;padding:3px;border-radius:9px;border:1px solid rgba(255,255,255,0.07);">
        <button data-tab="notback" class="ic-tab" style="padding:6px 4px;border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:rgba(56,189,248,0.18);color:#38bdf8;">Não seguem</button>
        <button data-tab="unfollowed" class="ic-tab" style="padding:6px 4px;border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:transparent;color:#94a3b8;">Novos Unfollows</button>
        <button data-tab="fans" class="ic-tab" style="padding:6px 4px;border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:transparent;color:#94a3b8;">Fãs</button>
        <button data-tab="ignored" class="ic-tab" style="padding:6px 4px;border:none;border-radius:6px;font-size:11px;font-weight:700;cursor:pointer;background:transparent;color:#94a3b8;">Ignorados</button>
      </div>
      <div style="display:flex;gap:6px;">
        <input id="ic-search" type="text" placeholder="Filtrar @usuario ou nome..." style="flex:1;background:#05080f;border:1px solid rgba(255,255,255,0.12);color:#fff;padding:7px 10px;border-radius:8px;font-size:12px;outline:none;">
        <button id="ic-csv" style="background:#38bdf8;color:#041019;border:none;padding:7px 11px;border-radius:8px;font-size:11.5px;font-weight:700;cursor:pointer;">CSV</button>
      </div>
    </div>
    <div id="ic-list" style="overflow-y:auto;padding:10px 14px;display:flex;flex-direction:column;gap:7px;flex:1;">
      <div style="font-size:12px;color:#94a3b8;padding:14px 0;">Aguarde, consultando com pausas de segurança para proteger sua conta...</div>
    </div>
  `;
  document.body.appendChild(panel);

  let aborted = false;
  document.getElementById('ic-close').onclick = () => {
    aborted = true;
    panel.remove();
  };

  const statusEl = document.getElementById('ic-status');
  const listEl = document.getElementById('ic-list');

  async function fetchList(kind) {
    const users = [];
    let maxId = '';
    let page = 0;

    while (!aborted) {
      page += 1;
      const url = `/api/v1/friendships/${userId}/${kind}/?count=50${maxId ? '&max_id=' + encodeURIComponent(maxId) : ''}`;
      const res = await fetch(url, {
        headers: {
          'x-ig-app-id': '936619743392459',
          'x-csrftoken': csrf,
          'x-requested-with': 'XMLHttpRequest',
        },
        credentials: 'include',
      });

      if (res.status === 429) {
        statusEl.textContent = 'Limite temporário do Instagram. Pausando 20s por segurança...';
        await sleep(20000);
        continue;
      }
      if (!res.ok) {
        throw new Error(`Erro HTTP ${res.status} ao buscar ${kind}`);
      }

      const data = await res.json();
      const batch = data.users || [];
      for (const u of batch) {
        users.push({
          pk: String(u.pk || u.id || ''),
          username: u.username || '',
          full_name: u.full_name || '',
          is_verified: Boolean(u.is_verified),
        });
      }

      const label = kind === 'followers' ? 'seguidores' : 'seguindo';
      statusEl.textContent = `Lendo ${label}: ${users.length} encontrados (pág. ${page})...`;

      if (!data.next_max_id || batch.length === 0) break;
      maxId = String(data.next_max_id);
      await sleep(randDelay());
    }
    return users;
  }

  try {
    const followers = await fetchList('followers');
    if (aborted) return;
    await sleep(1350);
    const following = await fetchList('following');
    if (aborted) return;

    const followerMap = new Map(followers.map((u) => [u.username.toLowerCase(), u]));
    const followingMap = new Map(following.map((u) => [u.username.toLowerCase(), u]));

    const notFollowingBackAll = following.filter((u) => !followerMap.has(u.username.toLowerCase()));
    const fans = followers.filter((u) => !followingMap.has(u.username.toLowerCase()));

    // Detecta quem parou de seguir desde o último snapshot salvo
    let recentUnfollowers = [];
    if (prevSnap && Array.isArray(prevSnap.followers)) {
      recentUnfollowers = prevSnap.followers
        .filter((oldU) => !followerMap.has(oldU.username.toLowerCase()))
        .map((oldU) => ({ ...oldU, still_following: followingMap.has(oldU.username.toLowerCase()) }));
    }

    // Salva snapshot atual para a próxima comparação
    saveJson(SNAP_KEY, {
      ts: Date.now(),
      followers: followers.map((u) => ({ username: u.username, full_name: u.full_name, is_verified: u.is_verified })),
    });

    let activeTab = 'notback';
    let unfollowBusy = false;
    let unfollowedInSession = 0;
    const unfollowedNow = new Set();
    const esc = (s) => String(s || '').replace(/&/g, '&amp;').replace(/</g, '&lt;').replace(/>/g, '&gt;');

    const getTabItems = () => {
      if (activeTab === 'notback') return notFollowingBackAll.filter((u) => !whitelist.has(u.username.toLowerCase()));
      if (activeTab === 'unfollowed') return recentUnfollowers;
      if (activeTab === 'fans') return fans;
      return notFollowingBackAll.filter((u) => whitelist.has(u.username.toLowerCase()));
    };

    const updateStats = () => {
      const nbCount = notFollowingBackAll.filter((u) => !whitelist.has(u.username.toLowerCase()) && !unfollowedNow.has(u.username.toLowerCase())).length;
      if (unfollowedInSession === 0) {
        const prevTxt = prevSnap
          ? ` • Última checagem: ${new Date(prevSnap.ts).toLocaleDateString('pt-BR')}`
          : ' • 1ª checagem salva';
        statusEl.textContent = `Concluído! ${nbCount} não seguem de volta${prevTxt}`;
      }
      document.getElementById('ic-stats').innerHTML = `
        <span style="background:rgba(16,185,129,0.14);color:#6ee7b7;padding:3px 8px;border-radius:99px;">Seguidores: <b>${followers.length}</b></span>
        <span style="background:rgba(56,189,248,0.14);color:#7dd3fc;padding:3px 8px;border-radius:99px;">Seguindo: <b>${following.length}</b></span>
        <span style="background:rgba(244,63,94,0.16);color:#fda4af;padding:3px 8px;border-radius:99px;">Não seguem: <b>${nbCount}</b></span>
        <span style="background:rgba(245,158,11,0.16);color:#fcd34d;padding:3px 8px;border-radius:99px;">Unfollows: <b>${recentUnfollowers.length}</b></span>
      `;
    };

    const render = () => {
      updateStats();
      const term = (document.getElementById('ic-search').value || '').trim().toLowerCase();
      const base = getTabItems();
      const items = term
        ? base.filter((u) => u.username.toLowerCase().includes(term) || (u.full_name || '').toLowerCase().includes(term))
        : base;

      if (!items.length) {
        const emptyMsg = activeTab === 'unfollowed' && !prevSnap
          ? 'Primeira execução! O histórico foi salvo e na próxima vez mostraremos quem deixou de te seguir.'
          : 'Nenhum perfil encontrado nesta aba.';
        listEl.innerHTML = `<div style="font-size:12px;color:#94a3b8;padding:18px 8px;text-align:center;line-height:1.5;">${emptyMsg}</div>`;
        return;
      }

      listEl.innerHTML = items.map((u) => {
        const uname = u.username.toLowerCase();
        const isWl = whitelist.has(uname);
        const alreadyUnf = unfollowedNow.has(uname);
        const wlBtn = (activeTab === 'notback' || activeTab === 'ignored') && !alreadyUnf
          ? `<button class="ic-wl" data-u="${esc(uname)}" style="background:rgba(255,255,255,0.06);color:#cbd5e1;border:1px solid rgba(255,255,255,0.12);padding:5px 8px;border-radius:7px;font-size:10.5px;cursor:pointer;">${isWl ? 'Restaurar' : 'Ignorar'}</button>`
          : '';
        const canUnfollow = u.pk && (activeTab === 'notback' || (activeTab === 'unfollowed' && u.still_following));
        const unfBtn = canUnfollow
          ? (alreadyUnf
            ? `<span style="background:rgba(16,185,129,0.14);color:#6ee7b7;border:1px solid rgba(16,185,129,0.28);padding:5px 9px;border-radius:7px;font-size:10.5px;font-weight:700;">Deixou ✓</span>`
            : `<button class="ic-unf" data-pk="${esc(u.pk)}" data-u="${esc(uname)}" style="background:rgba(244,63,94,0.16);color:#fda4af;border:1px solid rgba(244,63,94,0.35);padding:5px 9px;border-radius:7px;font-size:10.5px;font-weight:700;cursor:pointer;white-space:nowrap;">Deixar de seguir</button>`)
          : '';
        return `
          <div style="display:flex;justify-content:space-between;align-items:center;gap:8px;padding:8px 10px;background:rgba(255,255,255,0.03);border:1px solid rgba(255,255,255,0.06);border-radius:9px;">
            <div style="min-width:0;flex:1;">
              <div style="font-size:12.5px;font-weight:700;color:#fff;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">@${esc(u.username)} ${u.is_verified ? '✓' : ''}</div>
              <div style="font-size:11px;color:#94a3b8;overflow:hidden;text-overflow:ellipsis;white-space:nowrap;">${esc(u.full_name || 'Sem nome')}</div>
            </div>
            <div style="display:flex;gap:5px;flex-shrink:0;align-items:center;">
              ${wlBtn}
              ${unfBtn}
              <a href="https://www.instagram.com/${encodeURIComponent(u.username)}/" target="_blank" rel="noopener"
                 style="background:rgba(56,189,248,0.14);color:#7dd3fc;border:1px solid rgba(56,189,248,0.3);padding:5px 8px;border-radius:7px;font-size:10.5px;font-weight:700;text-decoration:none;white-space:nowrap;">
                Perfil ↗
              </a>
            </div>
          </div>
        `;
      }).join('');

      listEl.querySelectorAll('.ic-wl').forEach((btn) => {
        btn.onclick = () => {
          const u = btn.dataset.u;
          if (whitelist.has(u)) whitelist.delete(u);
          else whitelist.add(u);
          saveJson(WL_KEY, Array.from(whitelist));
          render();
        };
      });

      listEl.querySelectorAll('.ic-unf').forEach((btn) => {
        btn.onclick = async () => {
          if (unfollowBusy) {
            statusEl.textContent = 'Aguarde 2s entre cada unfollow para proteger sua conta...';
            return;
          }
          const pk = btn.dataset.pk;
          const uname = btn.dataset.u;
          if (!pk) return;
          unfollowBusy = true;
          btn.disabled = true;
          btn.textContent = '...';
          try {
            const getPageTokens = () => {
              let dtsg = '';
              let lsd = '';
              let spec = null;
              try {
                if (typeof window.require === 'function') {
                  try { dtsg = window.require('DTSGInitialData')?.token || window.require('DTSG')?.getToken?.() || ''; } catch {}
                  try { lsd = window.require('LSD')?.token || ''; } catch {}
                  const relayOps = [
                    ['usePolarisUnfollowMutation_instagramRelayOperation', 'usePolarisUnfollowMutation'],
                    ['PolarisUnfollowMutation_instagramRelayOperation', 'PolarisUnfollowMutation'],
                    ['usePolarisUnfollowUserMutation_instagramRelayOperation', 'usePolarisUnfollowUserMutation'],
                    ['PolarisUnfollowUserMutation_instagramRelayOperation', 'PolarisUnfollowUserMutation'],
                  ];
                  for (const [modName, fnName] of relayOps) {
                    try {
                      const val = window.require(modName);
                      const idStr = typeof val === 'string' ? val : (val?.default || '');
                      if (/^\d{13,25}$/.test(String(idStr))) {
                        spec = { docId: String(idStr), friendlyName: fnName };
                        break;
                      }
                    } catch {}
                  }
                  if (!spec) {
                    for (const gqlMod of ['usePolarisUnfollowMutation.graphql', 'PolarisUnfollowMutation.graphql']) {
                      try {
                        const m = window.require(gqlMod);
                        const p = m?.params || m?.default?.params;
                        if (p?.id) {
                          spec = { docId: String(p.id), friendlyName: p.name || 'usePolarisUnfollowMutation' };
                          break;
                        }
                      } catch {}
                    }
                  }
                }
              } catch {}
              const htmlStr = document.documentElement.innerHTML;
              if (!dtsg) {
                const m = htmlStr.match(/"DTSGInitialData"[^}]*"token":"([^"]+)"/);
                if (m) dtsg = m[1];
              }
              if (!lsd) {
                const m = htmlStr.match(/"LSD"[^}]*"token":"([^"]+)"/);
                if (m) lsd = m[1];
              }
              return { dtsg, lsd, spec, htmlStr };
            };

            const extractSpecFromCode = (code) => {
              if (!code || !/Unfollow/i.test(code)) return null;
              let m = code.match(/__d\(\s*["']([A-Za-z0-9_]*Unfollow[A-Za-z0-9_]*?)_instagramRelayOperation["'][\s\S]{0,260}?exports\s*=\s*["'](\d{13,25})["']/);
              if (m) return { docId: m[2], friendlyName: m[1] };
              m = code.match(/["']([A-Za-z0-9_]*Unfollow[A-Za-z0-9_]*?)_instagramRelayOperation["'][\s\S]{0,220}?["'](\d{14,25})["']/);
              if (m) return { docId: m[2], friendlyName: m[1] };
              m = code.match(/params\s*:\s*\{[^}]{0,260}?id\s*:\s*["'](\d{14,25})["'][^}]{0,260}?name\s*:\s*["']([A-Za-z0-9_]*Unfollow[A-Za-z0-9_]*)["']/);
              if (m) return { docId: m[1], friendlyName: m[2] };
              m = code.match(/params\s*:\s*\{[^}]{0,260}?name\s*:\s*["']([A-Za-z0-9_]*Unfollow[A-Za-z0-9_]*)["'][^}]{0,260}?id\s*:\s*["'](\d{14,25})["']/);
              if (m) return { docId: m[2], friendlyName: m[1] };
              return null;
            };

            const { dtsg, lsd, spec: memSpec, htmlStr } = getPageTokens();

            const findLiveSpec = async () => {
              const saved = loadJson(SPEC_KEY, null);
              if (saved?.docId) return saved;
              if (memSpec?.docId) { saveJson(SPEC_KEY, memSpec); return memSpec; }

              for (const sc of document.scripts) {
                const hit = extractSpecFromCode(sc.textContent || '');
                if (hit) { saveJson(SPEC_KEY, hit); return hit; }
              }

              const urlSet = new Set();
              performance.getEntriesByType('resource').forEach((r) => {
                if (r.name && r.name.includes('.js')) urlSet.add(r.name);
              });
              document.querySelectorAll('script[src],link[as="script"][href]').forEach((el) => {
                const u = el.src || el.href;
                if (u && u.includes('.js')) urlSet.add(u);
              });
              const rsrcMatches = htmlStr.match(/https:\/\/static\.cdninstagram\.com\/rsrc\.php\/[^"'\\\s)]+\.js/g) || [];
              rsrcMatches.forEach((u) => urlSet.add(u.replace(/\\u0025/g, '%')));

              const jsUrls = Array.from(urlSet).slice(0, 240);
              for (let i = 0; i < jsUrls.length; i += 10) {
                const chunk = jsUrls.slice(i, i + 10);
                const texts = await Promise.all(chunk.map((u) => fetch(u).then((r) => r.ok ? r.text() : '').catch(() => '')));
                for (const txt of texts) {
                  const hit = extractSpecFromCode(txt);
                  if (hit) { saveJson(SPEC_KEY, hit); return hit; }
                }
              }
              return null;
            };

            statusEl.textContent = 'Localizando módulo GraphQL do Instagram...';
            const activeSpec = await findLiveSpec();
            if (!activeSpec?.docId) {
              throw new Error('Abra qualquer perfil e deixe de seguir 1 conta pelo botão nativo do Instagram (com este painel aberto) para calibrar automaticamente.');
            }

            const friendly = activeSpec.friendlyName || 'usePolarisUnfollowMutation';
            const postHeaders = {
              'x-ig-app-id': '936619743392459',
              'x-asbd-id': '129477',
              'x-csrftoken': getCookie('csrftoken') || csrf,
              'x-requested-with': 'XMLHttpRequest',
              'x-fb-friendly-name': friendly,
              'x-ig-www-claim': sessionStorage.getItem('www-claim-v2') || '0',
              'content-type': 'application/x-www-form-urlencoded',
            };
            if (lsd) postHeaders['x-fb-lsd'] = lsd;

            const tryGraphql = async (endpoint, varsObj) => {
              const params = new URLSearchParams();
              params.append('variables', JSON.stringify(varsObj));
              params.append('doc_id', activeSpec.docId);
              params.append('fb_api_caller_class', 'RelayModern');
              params.append('fb_api_req_friendly_name', friendly);
              if (dtsg) params.append('fb_dtsg', dtsg);
              if (lsd) params.append('lsd', lsd);

              const r = await fetch(endpoint, {
                method: 'POST',
                headers: postHeaders,
                body: params.toString(),
                credentials: 'include',
              });
              if (r.status === 429) return { rateLimited: true, confirmed: false, status: 429, data: {}, raw: '' };
              const raw = (await r.text()).replace(/^for\s*\(\s*;\s*;\s*\)\s*;/, '').trim();
              let data = {};
              try { data = JSON.parse(raw); } catch {}
              const destroyNode = data?.data?.xdt_destroy_friendship || data?.data?.destroy_friendship;
              const fs = destroyNode?.friendship_status || data?.friendship_status;
              const confirmed = Boolean(
                r.ok &&
                !data.errors &&
                data.status !== 'fail' &&
                (fs?.following === false || destroyNode)
              );
              return { rateLimited: false, confirmed, status: r.status, data, raw };
            };

            const endpoints = Array.from(new Set([activeSpec.endpoint, '/graphql/query', '/api/graphql'].filter(Boolean)));
            const varPayloads = activeSpec.varsKeys?.includes('target_user_id')
              ? [{ target_user_id: String(pk), container_module: 'profile' }, { user_id: String(pk) }]
              : [{ target_user_id: String(pk), container_module: 'profile' }, { user_id: String(pk), container_module: 'profile' }, { user_id: String(pk) }];

            let attempt = { rateLimited: false, confirmed: false, status: 0, data: {}, raw: '' };
            outer:
            for (const ep of endpoints) {
              for (const vp of varPayloads) {
                attempt = await tryGraphql(ep, vp);
                if (attempt.rateLimited || attempt.confirmed) break outer;
                const errTxt = JSON.stringify(attempt.data?.errors || '');
                if (errTxt.includes('not found')) {
                  localStorage.removeItem(SPEC_KEY);
                  break outer;
                }
              }
            }

            if (attempt.rateLimited) {
              statusEl.textContent = 'Instagram pediu calma (429). Aguarde alguns minutos antes de continuar.';
              btn.disabled = false;
              btn.textContent = 'Deixar de seguir';
              return;
            }
            if (!attempt.confirmed) {
              const errMsg = attempt.data?.errors?.[0]?.message || attempt.data?.message || attempt.raw.slice(0, 90) || `HTTP ${attempt.status}`;
              throw new Error(errMsg);
            }
            unfollowedNow.add(uname);
            unfollowedInSession += 1;
            if (unfollowedInSession >= 25) {
              statusEl.textContent = `@${uname} removido! (${unfollowedInSession} na sessão — recomendo pausar um pouco).`;
            } else {
              statusEl.textContent = `Você deixou de seguir @${uname} (${unfollowedInSession} nesta sessão).`;
            }
            render();
          } catch (e) {
            statusEl.textContent = `Erro ao deixar de seguir @${uname}: ${e.message}`;
            btn.disabled = false;
            btn.textContent = 'Deixar de seguir';
          } finally {
            setTimeout(() => { unfollowBusy = false; }, 2200);
          }
        };
      });
    };

    document.getElementById('ic-controls').style.display = 'flex';
    document.querySelectorAll('.ic-tab').forEach((btn) => {
      btn.onclick = () => {
        activeTab = btn.dataset.tab;
        document.querySelectorAll('.ic-tab').forEach((b) => {
          const on = b.dataset.tab === activeTab;
          b.style.background = on ? 'rgba(56,189,248,0.18)' : 'transparent';
          b.style.color = on ? '#38bdf8' : '#94a3b8';
        });
        render();
      };
    });

    document.getElementById('ic-search').oninput = render;
    document.getElementById('ic-csv').onclick = () => {
      const list = getTabItems();
      const rows = [['username', 'nome', 'url'], ...list.map((u) => [u.username, u.full_name, `https://www.instagram.com/${u.username}/`])];
      const csv = '\ufeff' + rows.map((r) => r.map((c) => `"${String(c).replace(/"/g, '""')}"`).join(',')).join('\n');
      const a = document.createElement('a');
      a.href = URL.createObjectURL(new Blob([csv], { type: 'text/csv;charset=utf-8;' }));
      a.download = `instacheck_${activeTab}.csv`;
      a.click();
    };

    render();
  } catch (err) {
    statusEl.textContent = 'Erro ao consultar.';
    listEl.innerHTML = `<div style="font-size:12px;color:#fda4af;padding:12px 0;">${err.message}</div>`;
  }
})();
