/* Demos for the Hoo Helper deck (index.html), on <uvalib-slides> slide events.
   Loaded as a plain script at the end of <body>, so the listeners are in place
   before the element fires the first slideenter. js/presentation.js and
   js/impress.js stay for speaking-in-code.html. */
(function () {
  'use strict';

  var deck = document.querySelector('uvalib-slides');
  var reduceMotion = window.matchMedia('(prefers-reduced-motion: reduce)');

  /** Run enter() when slide `id` is shown (once per visit) and leave() when it goes. */
  function onSlide(id, enter, leave) {
    var el = document.getElementById(id);
    if (!el) return;
    var on = false;
    function start() {
      if (!on) {
        on = true;
        enter();
      }
    }
    el.addEventListener('slideenter', start);
    el.addEventListener('slideleave', function () {
      on = false;
      if (leave) leave();
    });
    customElements.whenDefined('uvalib-slides').then(function () {
      if (deck.slides[deck.index] === el) start();
    });
  }

  /* ==================== gateway helpers ==================== */
  var GATEWAY_URL =
    'https://occupancy-reporting-gateway-mohw8c1jug.gateway.bedrock-agentcore.us-east-1.amazonaws.com/mcp';

  function gatewayCall(method, params, timeoutMs) {
    var controller = new AbortController();
    var timer = setTimeout(function () {
      controller.abort();
    }, timeoutMs || 15000);
    return fetch(GATEWAY_URL, {
      method: 'POST',
      headers: { 'Content-Type': 'application/json', Accept: 'application/json, text/event-stream' },
      body: JSON.stringify({ jsonrpc: '2.0', id: Date.now(), method: method, params: params || {} }),
      signal: controller.signal,
    })
      .then(function (r) {
        clearTimeout(timer);
        if (!r.ok) throw new Error('HTTP ' + r.status);
        return r.json();
      })
      .then(function (data) {
        if (data.error) throw new Error(data.error.message || 'gateway error');
        return data.result;
      });
  }

  /* Follow nextCursor so long lists come back whole. */
  function gatewayList(method, key) {
    var all = [];
    function page(cursor) {
      return gatewayCall(method, cursor ? { cursor: cursor } : {}).then(function (res) {
        all = all.concat(res[key] || []);
        return res.nextCursor ? page(res.nextCursor) : all;
      });
    }
    return page(null);
  }

  function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
      return { '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c];
    });
  }

  /* Just enough markdown for tool output: headings, bullets, bold, code, links, tables. */
  function miniMarkdown(md) {
    var lines = String(md).split('\n');
    var html = [];
    var i = 0;
    function inline(t) {
      t = escapeHtml(t);
      t = t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank" rel="noopener">$1</a>');
      t = t.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank" rel="noopener">$2</a>');
      t = t.replace(/\*\*([^*]+)\*\*/g, '<strong>$1</strong>');
      t = t.replace(/`([^`]+)`/g, '<code>$1</code>');
      t = t.replace(/(^|\s)_([^_]+)_(?=\s|$)/g, '$1<em>$2</em>');
      return t;
    }
    while (i < lines.length) {
      var line = lines[i];
      if (/^\s*\|/.test(line)) {
        var rows = [];
        while (i < lines.length && /^\s*\|/.test(lines[i])) {
          rows.push(lines[i]);
          i++;
        }
        var cells = rows
          .filter(function (r) {
            return !/^\s*\|\s*:?-{2,}/.test(r);
          })
          .map(function (r) {
            return r
              .trim()
              .replace(/^\||\|$/g, '')
              .split('|')
              .map(function (c) {
                return c.trim();
              });
          });
        var t = '<table class="deck-md-table">';
        cells.forEach(function (row, ri) {
          var tag = ri === 0 ? 'th' : 'td';
          t +=
            '<tr>' +
            row
              .map(function (c) {
                return '<' + tag + '>' + inline(c) + '</' + tag + '>';
              })
              .join('') +
            '</tr>';
        });
        html.push(t + '</table>');
        continue;
      }
      var h = line.match(/^(#{1,4})\s+(.*)/);
      if (h) {
        html.push('<p class="deck-md-h">' + inline(h[2]) + '</p>');
        i++;
        continue;
      }
      var b = line.match(/^(\s*)[-*]\s+(.*)/);
      if (b) {
        html.push('<p class="deck-md-li" data-depth="' + Math.min(3, Math.floor(b[1].length / 2)) + '">• ' + inline(b[2]) + '</p>');
        i++;
        continue;
      }
      var n = line.match(/^(\d+)\.\s+(.*)/);
      if (n) {
        html.push('<p class="deck-md-li">' + n[1] + '. ' + inline(n[2]) + '</p>');
        i++;
        continue;
      }
      if (line.trim() === '') {
        html.push('<div class="deck-md-gap"></div>');
        i++;
        continue;
      }
      html.push('<p>' + inline(line) + '</p>');
      i++;
    }
    return html.join('');
  }

  function isoDate(d) {
    var m = d.getMonth() + 1,
      day = d.getDate();
    return d.getFullYear() + '-' + (m < 10 ? '0' + m : m) + '-' + (day < 10 ? '0' + day : day);
  }

  function lastWeekRange() {
    var d = new Date();
    var dow = (d.getDay() + 6) % 7; // Monday = 0
    var thisMonday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow);
    var lastMonday = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - 7);
    var lastSunday = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - 1);
    return [isoDate(lastMonday), isoDate(lastSunday)];
  }

  /* ==================== live counts + toolbox (slides 6 and 7) ==================== */
  var TOOLBOX_SERVERS = [
    { prefix: 'OccupancyReportingRuntime', label: 'Hours, rooms, events & gate counts', source: 'LibCal + door counters' },
    { prefix: 'VirgoCatalogRuntime', label: 'Catalog', source: 'Virgo' },
    { prefix: 'BedrockKBRuntime', label: 'Websites & digital images', source: 'Library sites + collections, searched by meaning' },
    { prefix: 'UVATransitRuntime', label: 'Buses', source: 'UTS live feed' },
  ];

  /* Recorded 2026-10-19 so the slide still works offline. */
  var RECORDED_TOOLS = {
    OccupancyReportingRuntime: ['get_library_hours', 'get_libraries', 'search_space_availability', 'list_space_items', 'get_space_item', 'get_space_categories', 'get_space_search_filters', 'list_space_seats', 'get_space_seat', 'get_equipment_categories', 'get_equipment_category', 'list_equipment_items', 'get_equipment_item', 'list_events', 'search_events', 'get_event', 'list_event_calendars', 'get_foot_traffic', 'get_traffic_by_period', 'get_occupancy_report', 'get_entrance_traffic', 'list_library_entrances', 'get_walking_directions', 'get_accessible_routes_map'],
    VirgoCatalogRuntime: ['search_catalog', 'search_by_field', 'get_item_details'],
    BedrockKBRuntime: ['search_uvalib_web', 'search_virgo_image_suggestions', 'search_virgo_item_suggestions', 'search_virgo_suggestions', 'retrieve_knowledge_base'],
    UVATransitRuntime: ['find_bus_trip', 'get_next_buses', 'find_bus_stops', 'get_bus_locations', 'get_bus_route', 'list_bus_routes'],
  };

  function renderToolbox(byServer, live) {
    var grid = document.getElementById('toolboxGroups');
    if (!grid) return;
    grid.innerHTML = TOOLBOX_SERVERS.map(function (s) {
      var tools = byServer[s.prefix] || [];
      return (
        '<div class="deck-card">' +
        '<h3>' + escapeHtml(s.label) + ' <span class="deck-count">' + tools.length + '</span></h3>' +
        '<p class="deck-eg">' + escapeHtml(s.source) + '</p>' +
        '<ul class="deck-toolbox__tools">' +
        tools.map(function (t) {
          return '<li><code>' + escapeHtml(t) + '</code></li>';
        }).join('') +
        '</ul></div>'
      );
    }).join('');
    var foot = document.getElementById('toolboxFoot');
    if (foot) {
      foot.textContent = live
        ? 'Live from the gateway just now. These names (plus a plain-English description each) are exactly what the AI sees.'
        : 'Recorded ' + (window.RECORDED_AT || '') + ' (gateway unreachable). These names, plus a description each, are what the AI sees.';
    }
  }

  function initLiveToolbox() {
    renderToolbox(RECORDED_TOOLS, false);
    var badge = document.querySelector('[data-live-status]');
    var loading = false;

    function setBadge(ok, text) {
      if (!badge) return;
      badge.classList.toggle('is-ok', ok);
      badge.classList.toggle('is-offline', !ok);
      badge.querySelector('span').textContent = text;
    }

    function load() {
      if (loading || (badge && badge.classList.contains('is-ok'))) return;
      loading = true;
      Promise.all([
        gatewayList('tools/list', 'tools'),
        gatewayList('prompts/list', 'prompts'),
        gatewayList('resources/list', 'resources'),
      ])
        .then(function (res) {
          var counts = { tools: res[0].length, prompts: res[1].length, resources: res[2].length };
          Object.keys(counts).forEach(function (k) {
            document.querySelectorAll('[data-live-count="' + k + '"]').forEach(function (el) {
              el.textContent = counts[k];
            });
          });
          var byServer = {};
          res[0].forEach(function (t) {
            var parts = t.name.split('___');
            (byServer[parts[0]] = byServer[parts[0]] || []).push(parts[1] || t.name);
          });
          renderToolbox(byServer, true);
          setBadge(true, 'live from gateway');
        })
        .catch(function () {
          setBadge(false, 'recorded ' + (window.RECORDED_AT || ''));
        })
        .then(function () {
          loading = false;
        });
    }

    onSlide('mcp-provides', load);
    onSlide('toolbox', load);
  }

  /* ==================== "Try it" sandbox (slide 9) ==================== */
  function initAskSandbox() {
    var presetsEl = document.getElementById('askPresets');
    if (!presetsEl) return;
    var qEl = document.getElementById('askQuestion');
    var callEl = document.getElementById('askCall');
    var runBtn = document.getElementById('askRun');
    var rawToggle = document.getElementById('askRawToggle');
    var rawEl = document.getElementById('askRaw');
    var resultEl = document.getElementById('askResult');
    var sourceEl = document.getElementById('askSource');

    var week = lastWeekRange();
    var today = isoDate(new Date());

    var presets = [
      { key: 'hours', label: 'Hours', question: 'When is Clemons open today?', kind: 'Tool', method: 'tools/call', name: 'OccupancyReportingRuntime___get_library_hours', args: { library: 'Clemons', start_date: today } },
      { key: 'bus', label: 'Buses', question: 'How do I get from Shannon to Darden by bus?', kind: 'Tool', method: 'tools/call', name: 'UVATransitRuntime___find_bus_trip', args: { from_place: 'Shannon Library', to_place: 'Darden' } },
      { key: 'traffic', label: 'Gate counts', question: 'How busy was Shannon each day last week?', kind: 'Tool', method: 'tools/call', name: 'OccupancyReportingRuntime___get_traffic_by_period', args: { library: 'Shannon', start_date: week[0], end_date: week[1], period: 'day' } },
      { key: 'catalog', label: 'Catalog', question: "Do we have books about Jefferson's Rotunda?", kind: 'Tool', method: 'tools/call', name: 'VirgoCatalogRuntime___search_catalog', args: { query: 'Jefferson architecture Rotunda', rows: 3 } },
      { key: 'web', label: 'Website', question: 'How do I renew a book?', kind: 'Tool', method: 'tools/call', name: 'BedrockKBRuntime___search_uvalib_web', args: { query: 'how do I renew a book', count: 2 } },
      { key: 'events', label: 'Events', question: "What's happening at the library this week?", kind: 'Tool', method: 'tools/call', name: 'OccupancyReportingRuntime___list_events', args: { days: 7, limit: 4 } },
      { key: 'prompt', label: 'Template', question: "Recipe: check Shannon's hours for the next week", kind: 'Prompt template', method: 'prompts/get', name: 'OccupancyReportingRuntime___operating_hours_check_template', args: { library: 'Shannon', start_date: today, end_date: isoDate(new Date(Date.now() + 6 * 86400000)) } },
      { key: 'resource', label: 'Resource', question: 'Reference: the accessibility map', kind: 'Resource', method: 'resources/read', uri: 'uva://accessibility/central-grounds-ada-map' },
    ];
    var current = presets[0];

    function params(p) {
      return p.method === 'resources/read' ? { uri: p.uri } : { name: p.name, arguments: p.args };
    }

    function friendlyCall(p) {
      var html = '<p class="deck-ask__kind">' + p.kind + '</p>';
      if (p.method === 'resources/read') {
        return html + '<p class="deck-ask__tool"><code>' + escapeHtml(p.uri) + '</code></p>';
      }
      html +=
        '<p class="deck-ask__tool"><code>' + escapeHtml(p.name.split('___')[1]) + '</code>' +
        ' <span class="deck-ask__server">on ' + escapeHtml(p.name.split('___')[0].replace('Runtime', '')) + '</span></p>';
      html +=
        '<ul class="deck-ask__args">' +
        Object.keys(p.args).map(function (k) {
          return '<li><em>' + escapeHtml(k.replace(/_/g, ' ')) + '</em> ' + escapeHtml(String(p.args[k])) + '</li>';
        }).join('') +
        '</ul>';
      return html;
    }

    function textOf(result) {
      if (!result) return '';
      if (result.content) return result.content.map(function (c) { return c.text || ''; }).join('\n');
      if (result.messages) return result.messages.map(function (m) { return (m.content && m.content.text) || ''; }).join('\n');
      if (result.contents) return result.contents.map(function (c) { return c.text || c.uri || ''; }).join('\n');
      return JSON.stringify(result, null, 2);
    }

    function show(p) {
      current = p;
      presetsEl.querySelectorAll('button').forEach(function (b) {
        b.setAttribute('aria-pressed', String(b.dataset.key === p.key));
      });
      qEl.textContent = '“' + p.question + '”';
      callEl.innerHTML = friendlyCall(p);
      rawEl.textContent = JSON.stringify({ jsonrpc: '2.0', id: 1, method: p.method, params: params(p) }, null, 2);
      sourceEl.textContent = '';
      sourceEl.className = 'deck-ask__source';
      resultEl.innerHTML = '<p>Press <strong>Ask the gateway</strong> to send this for real.</p>';
    }

    presetsEl.innerHTML = presets.map(function (p) {
      return '<button type="button" class="deck-button deck-button--toggle" aria-pressed="false" data-key="' + p.key + '">' + p.label + '</button>';
    }).join('');
    presetsEl.querySelectorAll('button').forEach(function (b) {
      b.addEventListener('click', function () {
        show(presets.filter(function (p) { return p.key === b.dataset.key; })[0]);
      });
    });

    rawToggle.addEventListener('change', function () {
      rawEl.hidden = !rawToggle.checked;
    });

    runBtn.addEventListener('click', function () {
      var p = current;
      var started = Date.now();
      runBtn.disabled = true;
      runBtn.textContent = 'Asking…';
      resultEl.innerHTML = "<p>Waiting for the library's MCP server…</p>";
      gatewayCall(p.method, params(p), 20000)
        .then(function (result) {
          if (p !== current) return;
          sourceEl.textContent = 'live · ' + ((Date.now() - started) / 1000).toFixed(1) + 's';
          sourceEl.className = 'deck-ask__source is-ok';
          resultEl.innerHTML = miniMarkdown(textOf(result));
        })
        .catch(function () {
          if (p !== current) return;
          var rec = (window.RECORDED_RESPONSES || {})[p.key];
          sourceEl.textContent = 'offline · recorded ' + (window.RECORDED_AT || '');
          sourceEl.className = 'deck-ask__source is-offline';
          resultEl.innerHTML = rec ? miniMarkdown(rec) : '<p>No connection and no recording for this one.</p>';
        })
        .then(function () {
          runBtn.disabled = false;
          runBtn.textContent = 'Ask the gateway';
        });
    });

    show(presets[0]);
  }

  /* ==================== "What happens when you ask" walk-through (slide 12) ==================== */
  function initHowFlow() {
    var flow = document.getElementById('howFlow');
    if (!flow) return;
    var steps = Array.prototype.slice.call(flow.querySelectorAll('.deck-flow__step'));
    var timer = null;

    function light(n) {
      steps.forEach(function (s, i) {
        s.classList.toggle('is-lit', i < n);
        if (i === n - 1) s.setAttribute('aria-current', 'step');
        else s.removeAttribute('aria-current');
      });
    }

    function play() {
      clearInterval(timer);
      if (reduceMotion.matches) {
        light(steps.length);
        return;
      }
      var n = 0;
      light(0);
      timer = setInterval(function () {
        n++;
        light(n);
        if (n >= steps.length) clearInterval(timer);
      }, 1400);
    }

    steps.forEach(function (s, i) {
      s.addEventListener('click', function () {
        clearInterval(timer);
        light(i + 1);
      });
    });

    // Without the element (no JS module, print, reader view) every step stays lit.
    light(steps.length);
    onSlide('how-it-works', play, function () {
      clearInterval(timer);
      light(steps.length);
    });
  }

  /* ==================== copy cards (slide 21) ==================== */
  function initCopyCards() {
    var status = document.getElementById('copyStatus');
    document.querySelectorAll('.deck-query').forEach(function (card) {
      card.addEventListener('click', function () {
        var query = card.getAttribute('data-query');
        if (!query || !navigator.clipboard) return;
        navigator.clipboard.writeText(query).then(
          function () {
            card.classList.add('is-copied');
            if (status) status.textContent = 'Copied: ' + query;
            setTimeout(function () {
              card.classList.remove('is-copied');
            }, 2000);
          },
          function () {
            if (status) status.textContent = 'Could not copy; select the text instead.';
          }
        );
      });
    });
  }

  initLiveToolbox();
  initAskSandbox();
  initHowFlow();
  initCopyCards();
})();
