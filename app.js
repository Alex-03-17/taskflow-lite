/* TaskFlow Lite — tablero de tareas para equipos freelance.
   Heurística principal: Flexibilidad y eficiencia de uso (H7).
   Cada parte marcada con [H1]…[H10] según la heurística de Nielsen que cumple. */
{
  // ---------- datos base ----------
  const COLS = [
    { id: 'todo', name: 'Por hacer', key: '1' },
    { id: 'doing', name: 'En curso', key: '2', wip: 3 },
    { id: 'review', name: 'En revisión', key: '3' },
    { id: 'done', name: 'Hecho', key: '4' }
  ];
  const MEMBERS = [
    { id: 'da', name: 'Daniel', color: '#1240e0' },
    { id: 'an', name: 'Ana', color: '#b0275f' },
    { id: 'lu', name: 'Luis', color: '#00796b' },
    { id: 'ca', name: 'Carla', color: '#7a4b2a' }
  ];
  const PRIOS = [
    { id: 'alta', name: 'Alta' },
    { id: 'media', name: 'Media' },
    { id: 'baja', name: 'Baja' }
  ];
  const STORE = 'taskflow-lite-v1';
  const DAY = 86400000;

  // Fechas en hora local (nunca toISOString) [H2]
  const pad = n => String(n).padStart(2, '0');
  const today = () => { const d = new Date(); d.setHours(0, 0, 0, 0); return d; };
  const iso = d => `${d.getFullYear()}-${pad(d.getMonth() + 1)}-${pad(d.getDate())}`;
  const fromIso = s => { const [y, m, d] = s.split('-').map(Number); return new Date(y, m - 1, d); };
  const plus = n => iso(new Date(today().getTime() + n * DAY));

  function sample() {
    const t = (id, title, who, pr, tag, due, desc = '') => ({ id, title, who, pr, tag, due: due === null ? '' : plus(due), desc });
    const list = [
      t('t1', 'Bocetos del logo para la cafetería', 'an', 'media', 'Café Ámbar', 3, 'Tres propuestas en blanco y negro antes de pasar a color.'),
      t('t2', 'Presupuesto de la web', 'da', 'alta', 'Gym Norte', 1),
      t('t3', 'Fotos de producto del menú de temporada', 'lu', 'baja', 'Café Ámbar', 6),
      t('t4', 'Subir el caso Gym Norte al portafolio', 'ca', 'baja', 'Interno', null),
      t('t5', 'Maquetar la página de inicio', 'da', 'alta', 'Gym Norte', 0, 'Versión para celular primero.'),
      t('t6', 'Guion del reel de Instagram', 'ca', 'media', 'Café Ámbar', 2),
      t('t7', 'Paleta de colores y tipografías', 'an', 'media', 'Café Ámbar', -1),
      t('t8', 'Factura de noviembre', 'lu', 'alta', 'Interno', 2),
      t('t9', 'Reunión de arranque con el cliente', 'da', 'media', 'Gym Norte', -5),
      t('t10', 'Contrato firmado', 'ca', 'alta', 'Café Ámbar', -7),
      t('t11', 'Moodboard aprobado', 'an', 'baja', 'Café Ámbar', -3)
    ];
    const tasks = {}; list.forEach(x => { tasks[x.id] = x; });
    return { tasks, cols: { todo: ['t2', 't1', 't3', 't4'], doing: ['t5', 't6'], review: ['t7', 't8'], done: ['t9', 't10', 't11'] }, seq: 12 };
  }

  // ---------- estado ----------
  let state = load() || sample();
  let filters = { q: '', who: [], pr: [] };
  let undoStack = [], redoStack = [];
  let quickCol = null;           // columna con el formulario rápido abierto
  let focusId = null;            // tarjeta que debe recibir el foco tras dibujar
  let flashId = null;
  let editingId = null;

  const $ = s => document.querySelector(s);
  const board = $('#board');
  const esc = s => String(s).replace(/[&<>"']/g, c => ({ '&': '&amp;', '<': '&lt;', '>': '&gt;', '"': '&quot;', "'": '&#39;' }[c]));
  const norm = s => String(s).toLowerCase().normalize('NFD').replace(/[̀-ͯ]/g, '');
  const member = id => MEMBERS.find(m => m.id === id);
  const colOf = id => COLS.find(c => state.cols[c.id].includes(id))?.id;
  const colName = id => COLS.find(c => c.id === id)?.name || '';
  const initials = m => m ? m.name.slice(0, 2) : '?';

  // ---------- guardar [H1][H9] ----------
  function load() {
    try { const raw = localStorage.getItem(STORE); return raw ? JSON.parse(raw) : null; } catch { return null; }
  }
  function save() {
    const el = $('#saved');
    try {
      localStorage.setItem(STORE, JSON.stringify(state));
      const d = new Date();
      el.textContent = `Guardado · ${pad(d.getHours())}:${pad(d.getMinutes())}`;
      el.classList.remove('bad');
    } catch {
      el.textContent = 'No se pudo guardar en este navegador';
      el.classList.add('bad');
    }
  }
  function pref(key, val) {
    try { if (val === undefined) return localStorage.getItem(key); localStorage.setItem(key, val); } catch { return null; }
  }

  // ---------- deshacer / rehacer [H3] ----------
  function commit(msg, mutate, opts = {}) {
    undoStack.push(JSON.stringify(state));
    if (undoStack.length > 60) undoStack.shift();
    redoStack = [];
    mutate();
    save(); render();
    toast(msg, true);
    announce(msg);
    if (opts.warn) setTimeout(() => toast(opts.warn, false), 2600);
  }
  function undo() {
    if (!undoStack.length) { toast('No hay nada que deshacer', false); return; }
    redoStack.push(JSON.stringify(state));
    state = JSON.parse(undoStack.pop());
    save(); render(); toast('Cambio deshecho', false, true); announce('Cambio deshecho');
  }
  function redo() {
    if (!redoStack.length) { toast('No hay nada que rehacer', false); return; }
    undoStack.push(JSON.stringify(state));
    state = JSON.parse(redoStack.pop());
    save(); render(); toast('Cambio rehecho', false); announce('Cambio rehecho');
  }

  // ---------- avisos [H1] ----------
  let toastTimer;
  function toast(msg, canUndo, canRedo) {
    $('#toastMsg').textContent = msg;
    const b = $('#toastUndo');
    b.hidden = !(canUndo || canRedo);
    b.dataset.act = canRedo ? 'redo' : 'undo';
    b.firstChild.textContent = canRedo ? 'Rehacer ' : 'Deshacer ';
    b.querySelector('kbd').textContent = canRedo ? 'Ctrl Y' : 'Ctrl Z';
    $('#toast').hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(() => { $('#toast').hidden = true; }, 5500);
  }
  function announce(msg) { $('#sr').textContent = ''; setTimeout(() => { $('#sr').textContent = msg; }, 30); }

  // ---------- fechas legibles [H2] ----------
  function dueInfo(t, col) {
    if (!t.due) return null;
    const diff = Math.round((fromIso(t.due) - today()) / DAY);
    const d = fromIso(t.due);
    const short = d.toLocaleDateString('es', { day: 'numeric', month: 'short' });
    if (col === 'done') return { txt: short, cls: '' };
    if (diff < 0) return { txt: diff === -1 ? 'Venció ayer' : `Venció hace ${-diff} días`, cls: 'late' };
    if (diff === 0) return { txt: 'Vence hoy', cls: 'today' };
    if (diff === 1) return { txt: 'Vence mañana', cls: '' };
    if (diff < 7) return { txt: `Vence ${d.toLocaleDateString('es', { weekday: 'long' })}`, cls: '' };
    return { txt: `Vence ${short}`, cls: '' };
  }

  // ---------- filtros ----------
  function visible(t) {
    if (filters.who.length && !filters.who.includes(t.who)) return false;
    if (filters.pr.length && !filters.pr.includes(t.pr)) return false;
    if (filters.q) {
      const q = norm(filters.q);
      if (!norm(`${t.title} ${t.desc} ${t.tag} ${member(t.who)?.name || ''}`).includes(q)) return false;
    }
    return true;
  }
  const filtering = () => !!(filters.q || filters.who.length || filters.pr.length);

  // ---------- dibujo ----------
  const ICON = {
    left: '<svg viewBox="0 0 20 20"><path d="M12 5l-5 5 5 5"/></svg>',
    right: '<svg viewBox="0 0 20 20"><path d="M8 5l5 5-5 5"/></svg>',
    edit: '<svg viewBox="0 0 20 20"><path d="M4 16l1-4 8-8 3 3-8 8-4 1z"/></svg>',
    done: '<svg viewBox="0 0 20 20"><path d="M4 10.5l4 4 8-9"/></svg>',
    del: '<svg viewBox="0 0 20 20"><path d="M5 6h10M8 6V4h4v2M6.5 6l.7 10h5.6l.7-10"/></svg>',
    plus: '<svg viewBox="0 0 20 20"><path d="M10 4v12M4 10h12"/></svg>'
  };

  function cardHtml(t, col, ci) {
    const m = member(t.who);
    const due = dueInfo(t, col);
    const pr = PRIOS.find(p => p.id === t.pr);
    return `<article class="card${col === 'done' ? ' done' : ''}${flashId === t.id ? ' just' : ''}" tabindex="0" data-id="${esc(t.id)}"
      aria-label="${esc(t.title)}. ${esc(colName(col))}. Prioridad ${esc(pr?.name || '')}${m ? '. Responsable ' + esc(m.name) : ''}${due ? '. ' + esc(due.txt) : ''}">
      <div class="c-top">${t.tag ? `<span class="tag">${esc(t.tag)}</span>` : ''}<span class="pri ${esc(t.pr)}">${esc(pr?.name || '')}</span></div>
      <h3 class="c-title">${esc(t.title)}</h3>
      ${t.desc ? `<p class="c-desc">${esc(t.desc)}</p>` : ''}
      <div class="c-bot">${due ? `<span class="due ${due.cls}">${esc(due.txt)}</span>` : '<span class="due">Sin fecha</span>'}
        ${m ? `<span class="av" style="background:${m.color}" title="${esc(m.name)}">${esc(initials(m))}</span>` : ''}</div>
      <div class="c-act">
        <button type="button" data-act="left" title="Mover a la izquierda (Shift + ←)" aria-label="Mover a ${esc(COLS[ci - 1]?.name || '')}" ${ci === 0 ? 'disabled' : ''}>${ICON.left}</button>
        <button type="button" data-act="right" title="Mover a la derecha (Shift + →)" aria-label="Mover a ${esc(COLS[ci + 1]?.name || '')}" ${ci === COLS.length - 1 ? 'disabled' : ''}>${ICON.right}</button>
        ${col !== 'done' ? `<button type="button" data-act="done" title="Marcar como hecha (D)" aria-label="Marcar como hecha">${ICON.done}</button>` : ''}
        <button type="button" data-act="edit" title="Editar (Enter)" aria-label="Editar">${ICON.edit}</button>
        <button type="button" class="del" data-act="del" title="Eliminar (Supr)" aria-label="Eliminar">${ICON.del}</button>
      </div>
    </article>`;
  }

  function render() {
    let shown = 0, total = 0;
    board.innerHTML = COLS.map((c, ci) => {
      const ids = state.cols[c.id];
      const vis = ids.map(id => state.tasks[id]).filter(Boolean).filter(visible);
      total += ids.length; shown += vis.length;
      const over = c.wip && ids.length > c.wip;
      const empty = vis.length ? '' : `<p class="empty">${filtering() ? 'Ninguna tarea coincide con los filtros.' : (c.id === 'done' ? 'Aquí llegan las tareas terminadas.' : 'Sin tareas. Arrastra una aquí o añade una nueva.')}</p>`;
      return `<section class="col" data-col="${c.id}" aria-labelledby="h-${c.id}">
        <header class="col-h"><h2 id="h-${c.id}">${c.name}</h2>
          <span class="col-n${over ? ' over' : ''}" title="${c.wip ? 'Máximo recomendado: ' + c.wip : ''}">${ids.length}${c.wip ? ' / ' + c.wip : ''}</span><kbd>${c.key}</kbd></header>
        ${over ? `<p class="wip">Hay más de ${c.wip} tareas en curso. Termina alguna antes de empezar otra.</p>` : ''}
        <div class="list">${vis.map(t => cardHtml(t, c.id, ci)).join('')}${empty}</div>
        ${quickCol === c.id ? quickHtml(c) : `<button type="button" class="add" data-add="${c.id}">${ICON.plus}Añadir tarea<kbd>N</kbd></button>`}
      </section>`;
    }).join('');

    // [H1] estado general siempre visible
    const done = state.cols.done.length;
    $('#pDone').textContent = done;
    $('#pTotal').textContent = total;
    $('#pBar').style.width = total ? `${(done / total) * 100}%` : '0';
    $('#count').textContent = filtering() ? `Mostrando ${shown} de ${total} tareas` : `${total} tareas`;
    $('#clearF').hidden = !filtering();
    renderFilters();
    flashId = null;

    if (quickCol) { const qi = $('#qaInput'); if (qi) { qi.focus(); updatePreview(); } }
    else if (focusId) { board.querySelector(`.card[data-id="${CSS.escape(focusId)}"]`)?.focus(); }
    focusId = null;
  }

  function renderFilters() {
    $('#fMembers').innerHTML = MEMBERS.map(m => `<button type="button" class="chip" data-who="${m.id}" aria-pressed="${filters.who.includes(m.id)}">
      <span class="av" style="background:${m.color};width:24px;height:24px;font-size:11px">${initials(m)}</span>${m.name}</button>`).join('');
    $('#fPrio').innerHTML = PRIOS.map(p => `<button type="button" class="chip p" data-pr="${p.id}" aria-pressed="${filters.pr.includes(p.id)}"><span class="pri ${p.id}">${p.name}</span></button>`).join('');
  }

  // ---------- escritura rápida [H7][H6][H5] ----------
  const HINTS = ['@ana', '!alta', '#gym', 'mañana'];
  function quickHtml(c) {
    return `<form class="qa" id="qaForm" data-col="${c.id}" novalidate>
      <input id="qaInput" type="text" maxlength="160" placeholder="¿Qué hay que hacer?" aria-label="Nueva tarea en ${c.name}" aria-describedby="qaPrev" autocomplete="off">
      <div class="qa-hints" aria-label="Atajos de escritura">${HINTS.map(h => `<button type="button" data-hint="${h}" title="Añadir «${h}»">${h}</button>`).join('')}</div>
      <p class="qa-prev" id="qaPrev" aria-live="polite"></p>
      <p class="err" id="qaErr" hidden>Escribe qué hay que hacer.</p>
      <div class="qa-row"><button class="btn primary" style="background:var(--cobalt);color:#fff" type="submit">Añadir</button>
        <button class="btn ghost-dark" type="button" data-qa-close>Cerrar</button><span class="note">↵ añade y sigue · Esc cierra</span></div>
    </form>`;
  }

  function findMember(word) {
    const w = norm(word);
    return MEMBERS.find(m => norm(m.name).startsWith(w));
  }
  function allTags() { return [...new Set(Object.values(state.tasks).map(t => t.tag).filter(Boolean))]; }
  function findTag(word) {
    const w = norm(word).replace(/[\s_-]/g, '');
    return allTags().find(t => norm(t).replace(/\s/g, '').startsWith(w)) || word.replace(/[_-]/g, ' ');
  }
  const WEEK = ['domingo', 'lunes', 'martes', 'miercoles', 'jueves', 'viernes', 'sabado'];
  function parseQuick(text) {
    const out = { title: '', who: '', pr: 'media', tag: '', due: '' };
    let t = ` ${text} `;
    t = t.replace(/\s@([\p{L}]+)(?=\s)/gu, (m, n) => { const mem = findMember(n); if (mem) { out.who = mem.id; return ' '; } return m; });
    t = t.replace(/\s!(alta|media|baja|urgente)(?=\s)/giu, (m, p) => { p = p.toLowerCase(); out.pr = p === 'urgente' ? 'alta' : p; return ' '; });
    t = t.replace(/\s#([\p{L}\p{N}_-]+)(?=\s)/gu, (m, g) => { out.tag = findTag(g); return ' '; });
    t = t.replace(/\s(pasado mañana|hoy|mañana|lunes|martes|mi[eé]rcoles|jueves|viernes|s[aá]bado|domingo)(?=\s)/giu, (m, w) => {
      const k = norm(w);
      if (k === 'hoy') out.due = plus(0);
      else if (k === 'manana') out.due = plus(1);
      else if (k === 'pasado manana') out.due = plus(2);
      else { const target = WEEK.indexOf(k); let n = (target - today().getDay() + 7) % 7; if (n === 0) n = 7; out.due = plus(n); }
      return ' ';
    });
    t = t.replace(/\s(\d{1,2})\/(\d{1,2})(?=\s)/g, (m, d, mo) => {
      const y = today().getFullYear(); let dt = new Date(y, mo - 1, d);
      if (dt.getMonth() !== mo - 1) return m;          // fecha imposible: se deja como texto [H5]
      if (dt < today()) dt = new Date(y + 1, mo - 1, d);
      out.due = iso(dt); return ' ';
    });
    out.title = t.replace(/\s+/g, ' ').trim();
    return out;
  }
  function updatePreview() {
    const inp = $('#qaInput'); if (!inp) return;
    const p = parseQuick(inp.value);
    const bits = [];
    if (p.who) bits.push(`Para ${member(p.who).name}`);
    if (inp.value.match(/!(alta|media|baja|urgente)/i)) bits.push(`Prioridad ${p.pr}`);
    if (p.tag) bits.push(`Cliente ${p.tag}`);
    if (p.due) bits.push(`Vence ${fromIso(p.due).toLocaleDateString('es', { weekday: 'short', day: 'numeric', month: 'short' })}`);
    $('#qaPrev').textContent = bits.length ? '✓ ' + bits.join(' · ') : '';
  }
  function addQuick(form) {
    const inp = $('#qaInput');
    const p = parseQuick(inp.value);
    if (!p.title) { $('#qaErr').hidden = false; inp.setAttribute('aria-invalid', 'true'); inp.focus(); return; }
    const col = form.dataset.col;
    const id = 't' + (state.seq++);
    commit(`Tarea añadida a ${colName(col)}`, () => {
      state.tasks[id] = { id, title: p.title, who: p.who, pr: p.pr, tag: p.tag, due: p.due, desc: '' };
      state.cols[col].push(id);
      flashId = id;
    });
  }

  // ---------- acciones sobre tareas ----------
  function moveTask(id, toCol, index, quiet) {
    const from = colOf(id); if (!from) return;
    const wipCol = COLS.find(c => c.id === toCol && c.wip);
    const willOver = wipCol && from !== toCol && state.cols[toCol].length + 1 > wipCol.wip;
    commit(from === toCol ? 'Orden actualizado' : `Movida a ${colName(toCol)}`, () => {
      state.cols[from] = state.cols[from].filter(x => x !== id);
      const arr = state.cols[toCol];
      arr.splice(Math.max(0, Math.min(index, arr.length)), 0, id);
      flashId = id; focusId = quiet ? null : id;
    }, { warn: willOver ? `Ojo: ahora hay ${state.cols[toCol].length + 1} tareas en curso (máximo ${wipCol.wip}).` : null });
  }
  function visibleIds(col) { return state.cols[col].filter(id => visible(state.tasks[id])); }
  function shiftCol(id, d) {
    const ci = COLS.findIndex(c => c.id === colOf(id)), ni = ci + d;
    if (ni < 0 || ni >= COLS.length) return;
    const pos = visibleIds(COLS[ci].id).indexOf(id);
    const target = visibleIds(COLS[ni].id);
    const anchor = target[pos];
    const idx = anchor ? state.cols[COLS[ni].id].indexOf(anchor) : state.cols[COLS[ni].id].length;
    moveTask(id, COLS[ni].id, idx);
  }
  function shiftPos(id, d) {
    const col = colOf(id), vis = visibleIds(col), pos = vis.indexOf(id), other = vis[pos + d];
    if (!other) return;
    const arr = state.cols[col].filter(x => x !== id);
    let idx = arr.indexOf(other) + (d > 0 ? 1 : 0);
    moveTask(id, col, idx);
  }
  function delTask(id) {
    const t = state.tasks[id]; if (!t) return;
    const col = colOf(id), vis = visibleIds(col), pos = vis.indexOf(id);
    focusId = vis[pos + 1] || vis[pos - 1] || null;
    const keep = focusId;
    commit(`Eliminada «${t.title}»`, () => { state.cols[col] = state.cols[col].filter(x => x !== id); delete state.tasks[id]; focusId = keep; });
  }

  // ---------- diálogo de edición [H5][H6][H9] ----------
  const dlgTask = $('#dlgTask');
  function openEdit(id, colForNew) {
    editingId = id;
    const t = id ? state.tasks[id] : { title: '', desc: '', who: '', pr: 'media', tag: '', due: '' };
    $('#dlgTaskTitle').textContent = id ? 'Editar tarea' : 'Nueva tarea';
    $('#fDelete').hidden = !id;
    $('#fTitle').value = t.title; $('#fTitle').removeAttribute('aria-invalid'); $('#fTitleErr').hidden = true;
    $('#fDesc').value = t.desc || '';
    $('#fWho').innerHTML = [{ id: '', name: 'Sin asignar' }, ...MEMBERS].map(m => `<label><input type="radio" name="who" value="${m.id}" ${t.who === m.id ? 'checked' : ''}>${m.color ? `<span class="av" style="background:${m.color};width:24px;height:24px;font-size:11px">${initials(m)}</span>` : ''}${m.name}</label>`).join('');
    $('#fPri').innerHTML = PRIOS.map(p => `<label><input type="radio" name="pr" value="${p.id}" ${t.pr === p.id ? 'checked' : ''}><span class="pri ${p.id}">${p.name}</span></label>`).join('');
    $('#fTag').value = t.tag || '';
    $('#tagList').innerHTML = allTags().map(x => `<option value="${esc(x)}">`).join('');
    $('#fDue').value = t.due || '';
    $('#fCol').innerHTML = COLS.map(c => `<option value="${c.id}" ${(id ? colOf(id) : colForNew) === c.id ? 'selected' : ''}>${c.name}</option>`).join('');
    dlgTask.showModal();
    $('#fTitle').focus();
  }
  function saveEdit() {
    const title = $('#fTitle').value.trim();
    if (!title) { $('#fTitleErr').hidden = false; $('#fTitle').setAttribute('aria-invalid', 'true'); $('#fTitle').focus(); return; }
    const data = {
      title, desc: $('#fDesc').value.trim(),
      who: dlgTask.querySelector('input[name=who]:checked')?.value || '',
      pr: dlgTask.querySelector('input[name=pr]:checked')?.value || 'media',
      tag: $('#fTag').value.trim(), due: $('#fDue').value
    };
    const col = $('#fCol').value;
    const id = editingId || 't' + (state.seq++);
    const isNew = !editingId;
    dlgTask.close();
    commit(isNew ? `Tarea añadida a ${colName(col)}` : 'Cambios guardados', () => {
      state.tasks[id] = { id, ...data };
      const from = colOf(id);
      if (from !== col) { if (from) state.cols[from] = state.cols[from].filter(x => x !== id); state.cols[col].push(id); }
      flashId = id; focusId = id;
    });
  }
  $('#taskForm').addEventListener('submit', e => { e.preventDefault(); saveEdit(); });
  $('#fCancel').addEventListener('click', () => dlgTask.close());
  $('#fDelete').addEventListener('click', () => { const id = editingId; dlgTask.close(); delTask(id); });
  $('#fTitle').addEventListener('input', () => { if ($('#fTitle').value.trim()) { $('#fTitleErr').hidden = true; $('#fTitle').removeAttribute('aria-invalid'); } });
  dlgTask.addEventListener('keydown', e => { if (e.key === 'Enter' && (e.ctrlKey || e.metaKey)) { e.preventDefault(); saveEdit(); } });
  dlgTask.addEventListener('close', () => { if (editingId && !focusId) board.querySelector(`.card[data-id="${CSS.escape(editingId)}"]`)?.focus(); });

  // ---------- clics en el tablero ----------
  board.addEventListener('click', e => {
    if (suppressClick) { suppressClick = false; return; }
    const add = e.target.closest('[data-add]');
    if (add) { quickCol = add.dataset.add; render(); return; }
    if (e.target.closest('[data-qa-close]')) { const c = quickCol; quickCol = null; render(); board.querySelector(`[data-add="${c}"]`)?.focus(); return; }
    const hint = e.target.closest('[data-hint]');
    if (hint) { const i = $('#qaInput'); i.value = (i.value.trim() + ' ' + hint.dataset.hint + ' ').replace(/^\s+/, ''); i.focus(); updatePreview(); return; }
    const card = e.target.closest('.card'); if (!card) return;
    const id = card.dataset.id, act = e.target.closest('[data-act]')?.dataset.act;
    if (act === 'left') shiftCol(id, -1);
    else if (act === 'right') shiftCol(id, 1);
    else if (act === 'done') moveTask(id, 'done', 0);
    else if (act === 'del') delTask(id);
    else openEdit(id);
  });
  board.addEventListener('submit', e => { if (e.target.id === 'qaForm') { e.preventDefault(); addQuick(e.target); } });
  board.addEventListener('input', e => { if (e.target.id === 'qaInput') { $('#qaErr').hidden = true; e.target.removeAttribute('aria-invalid'); updatePreview(); } });

  // ---------- arrastrar y soltar (ratón y pantalla táctil) [H7] ----------
  let pending = null, drag = null, suppressClick = false, raf = 0;
  board.addEventListener('pointerdown', e => {
    const card = e.target.closest('.card');
    if (!card || e.button > 0 || e.target.closest('button,input,a')) return;
    pending = { id: card.dataset.id, card, x: e.clientX, y: e.clientY, type: e.pointerType };
    if (e.pointerType === 'touch') pending.timer = setTimeout(() => { if (pending) beginDrag(pending.x, pending.y); }, 280); // mantener pulsado
  });
  board.addEventListener('contextmenu', e => { if (e.target.closest('.card') && (pending || drag)) e.preventDefault(); });
  window.addEventListener('pointermove', e => {
    if (drag) { e.preventDefault(); moveDrag(e.clientX, e.clientY); return; }
    if (!pending) return;
    const dist = Math.hypot(e.clientX - pending.x, e.clientY - pending.y);
    if (pending.type === 'touch') { if (dist > 10) { clearTimeout(pending.timer); pending = null; } return; }
    if (dist > 6) beginDrag(e.clientX, e.clientY);
  });
  document.addEventListener('touchmove', e => { if (drag) e.preventDefault(); }, { passive: false });
  window.addEventListener('pointerup', () => { if (drag) endDrag(true); else if (pending) { clearTimeout(pending.timer); pending = null; } });
  window.addEventListener('pointercancel', () => { if (drag) endDrag(false); else if (pending) { clearTimeout(pending.timer); pending = null; } });

  function beginDrag(x, y) {
    const { card, id } = pending; pending = null;
    const r = card.getBoundingClientRect();
    const ghost = card.cloneNode(true);
    ghost.classList.add('ghost-card'); ghost.removeAttribute('tabindex');
    Object.assign(ghost.style, { width: r.width + 'px', left: r.left + 'px', top: r.top + 'px' });
    document.body.appendChild(ghost);
    const ph = document.createElement('div');
    ph.className = 'ph'; ph.style.height = r.height + 'px';
    card.after(ph); card.hidden = true;
    drag = { id, card, ghost, ph, dx: x - r.left, dy: y - r.top, x, y, from: colOf(id) };
    document.body.classList.add('dragging');
    if (navigator.vibrate) { try { navigator.vibrate(12); } catch { /* sin vibración */ } }
    moveDrag(x, y);
    autoScroll();
  }
  function moveDrag(x, y) {
    drag.x = x; drag.y = y;
    drag.ghost.style.left = (x - drag.dx) + 'px';
    drag.ghost.style.top = (y - drag.dy) + 'px';
    const under = document.elementFromPoint(x, y);
    const col = under?.closest('.col');
    board.querySelectorAll('.col.drop').forEach(c => c !== col && c.classList.remove('drop'));
    if (!col) return;
    col.classList.add('drop');
    const list = col.querySelector('.list');
    const cards = [...list.querySelectorAll('.card')].filter(c => !c.hidden);
    const before = cards.find(c => { const r = c.getBoundingClientRect(); return y < r.top + r.height / 2; });
    if (before) { if (before.previousElementSibling !== drag.ph) list.insertBefore(drag.ph, before); }
    else { const emptyMsg = list.querySelector('.empty'); if (emptyMsg) emptyMsg.hidden = true; if (list.lastElementChild !== drag.ph) list.appendChild(drag.ph); }
  }
  function autoScroll() {
    cancelAnimationFrame(raf);
    const step = () => {
      if (!drag) return;
      const edge = 60, vw = innerWidth, vh = innerHeight;
      if (drag.y < edge) scrollBy(0, -12); else if (drag.y > vh - edge) scrollBy(0, 12);
      const br = board.getBoundingClientRect();
      if (board.scrollWidth > board.clientWidth) {
        if (drag.x < br.left + edge) board.scrollLeft -= 14; else if (drag.x > Math.min(br.right, vw) - edge) board.scrollLeft += 14;
      }
      moveDrag(drag.x, drag.y);
      raf = requestAnimationFrame(step);
    };
    raf = requestAnimationFrame(step);
  }
  function endDrag(ok) {
    const d = drag; drag = null; cancelAnimationFrame(raf);
    document.body.classList.remove('dragging');
    d.ghost.remove();
    board.querySelectorAll('.col.drop').forEach(c => c.classList.remove('drop'));
    suppressClick = true; setTimeout(() => { suppressClick = false; }, 0);
    const list = d.ph.parentElement;
    if (!ok || !list) { d.ph.remove(); d.card.hidden = false; render(); if (!ok) toast('Movimiento cancelado', false); return; }
    const toCol = list.closest('.col').dataset.col;
    let prev = d.ph.previousElementSibling; while (prev && (prev.hidden || !prev.classList.contains('card'))) prev = prev.previousElementSibling;
    let next = d.ph.nextElementSibling; while (next && (next.hidden || !next.classList.contains('card'))) next = next.nextElementSibling;
    d.ph.remove();
    const arr = state.cols[toCol].filter(x => x !== d.id);
    const idx = prev ? arr.indexOf(prev.dataset.id) + 1 : next ? arr.indexOf(next.dataset.id) : arr.length;
    const sameSpot = toCol === d.from && state.cols[toCol].indexOf(d.id) === idx;
    if (sameSpot) { d.card.hidden = false; render(); return; }
    moveTask(d.id, toCol, idx, true);
  }

  // ---------- teclado [H7][H4] ----------
  const typing = el => el && (el.matches('input,textarea,select') || el.isContentEditable);
  const anyDialog = () => document.querySelector('dialog[open]');
  function focusCol(ci) {
    const c = COLS[ci]; if (!c) return;
    const first = board.querySelector(`.col[data-col="${c.id}"] .card`);
    (first || board.querySelector(`[data-add="${c.id}"]`))?.focus();
    board.querySelector(`.col[data-col="${c.id}"]`)?.scrollIntoView({ block: 'nearest', inline: 'nearest' });
  }
  function navFrom(card, key) {
    const colEl = card.closest('.col'), ci = COLS.findIndex(c => c.id === colEl.dataset.col);
    const cards = [...colEl.querySelectorAll('.card')], pos = cards.indexOf(card);
    if (key === 'ArrowDown') (cards[pos + 1] || colEl.querySelector('.add'))?.focus();
    if (key === 'ArrowUp') cards[pos - 1]?.focus();
    if (key === 'ArrowLeft' || key === 'ArrowRight') {
      for (let n = ci + (key === 'ArrowLeft' ? -1 : 1); n >= 0 && n < COLS.length; n += (key === 'ArrowLeft' ? -1 : 1)) {
        const list = [...board.querySelectorAll(`.col[data-col="${COLS[n].id}"] .card`)];
        if (list.length) { list[Math.min(pos, list.length - 1)].focus(); list[Math.min(pos, list.length - 1)].scrollIntoView({ block: 'nearest', inline: 'nearest' }); return; }
      }
    }
  }
  function newTask() {
    const fc = document.activeElement?.closest?.('.col')?.dataset.col;
    quickCol = fc || 'todo'; render();
  }

  document.addEventListener('keydown', e => {
    if (e.key === 'Escape' && drag) { e.preventDefault(); endDrag(false); return; }
    const mod = e.ctrlKey || e.metaKey;
    if (mod && e.key.toLowerCase() === 'k') { e.preventDefault(); if (!anyDialog()) openCmd(); return; }
    if (anyDialog()) return;
    const t = e.target;
    if (typing(t)) {
      if (e.key === 'Escape') {
        if (t.id === 'qaInput') { const c = quickCol; quickCol = null; render(); board.querySelector(`[data-add="${c}"]`)?.focus(); }
        else if (t.id === 'q') { t.value = ''; filters.q = ''; render(); t.blur(); }
      }
      return;
    }
    if (mod && e.key.toLowerCase() === 'z') { e.preventDefault(); e.shiftKey ? redo() : undo(); return; }
    if (mod && e.key.toLowerCase() === 'y') { e.preventDefault(); redo(); return; }
    if (mod || e.altKey) return;
    const card = t.closest?.('.card');
    if (card) {
      const id = card.dataset.id;
      if (e.shiftKey && e.key.startsWith('Arrow')) {
        e.preventDefault();
        if (e.key === 'ArrowLeft') shiftCol(id, -1); if (e.key === 'ArrowRight') shiftCol(id, 1);
        if (e.key === 'ArrowUp') shiftPos(id, -1); if (e.key === 'ArrowDown') shiftPos(id, 1);
        return;
      }
      if (e.key.startsWith('Arrow')) { e.preventDefault(); navFrom(card, e.key); return; }
      if (e.key === 'Enter' || e.key.toLowerCase() === 'e') { e.preventDefault(); openEdit(id); return; }
      if (e.key === 'Delete' || e.key === 'Backspace') { e.preventDefault(); delTask(id); return; }
      if (e.key.toLowerCase() === 'd' && colOf(id) !== 'done') { e.preventDefault(); moveTask(id, 'done', 0); return; }
    }
    if (e.key === '/') { e.preventDefault(); $('#q').focus(); return; }
    if (e.key === '?') { e.preventDefault(); openHelp(); return; }
    if (e.key.toLowerCase() === 'n') { e.preventDefault(); newTask(); return; }
    if (/^[1-4]$/.test(e.key)) { e.preventDefault(); focusCol(Number(e.key) - 1); return; }
  });

  // ---------- paleta de comandos (Ctrl + K) [H7][H6] ----------
  const dlgCmd = $('#dlgCmd');
  let cmdSel = 0, cmdItems = [];
  function commands() {
    const list = [
      { t: 'Nueva tarea', k: 'N', run: () => { quickCol = 'todo'; render(); } },
      { t: 'Nueva tarea con todos los detalles', k: '', run: () => openEdit(null, 'todo') },
      { t: 'Buscar tareas', k: '/', run: () => $('#q').focus() },
      { t: 'Deshacer el último cambio', k: 'Ctrl Z', run: undo },
      { t: 'Rehacer', k: 'Ctrl Y', run: redo },
      ...COLS.map((c, i) => ({ t: `Ir a la columna «${c.name}»`, k: c.key, run: () => focusCol(i) })),
      ...MEMBERS.map(m => ({ t: `Ver solo las tareas de ${m.name}`, k: '', run: () => { filters.who = [m.id]; render(); } })),
      { t: 'Ver solo prioridad alta', k: '', run: () => { filters.pr = ['alta']; render(); } },
      { t: 'Quitar todos los filtros', k: '', run: clearFilters },
      { t: document.body.classList.contains('show-kbd') ? 'Ocultar atajos en pantalla' : 'Mostrar atajos en pantalla', k: '', run: () => { $('#kbdToggle').click(); } },
      { t: 'Ayuda y atajos de teclado', k: '?', run: openHelp },
      { t: 'Volver al tablero de ejemplo', k: '', run: () => commit('Tablero de ejemplo restaurado', () => { state = sample(); }) }
    ];
    return list;
  }
  function openCmd() {
    $('#cmdQ').value = ''; cmdSel = 0; drawCmd(); dlgCmd.showModal(); $('#cmdQ').focus();
  }
  function drawCmd() {
    const q = norm($('#cmdQ').value.trim());
    cmdItems = commands().filter(c => !q || q.split(/\s+/).every(w => norm(c.t).includes(w)));
    cmdSel = Math.min(cmdSel, Math.max(0, cmdItems.length - 1));
    $('#cmdList').innerHTML = cmdItems.length
      ? cmdItems.map((c, i) => `<li role="option" data-i="${i}" aria-selected="${i === cmdSel}">${esc(c.t)}${c.k ? `<span class="k">${esc(c.k)}</span>` : ''}</li>`).join('')
      : '<li class="none">No hay ningún comando con ese nombre.</li>';
    $('#cmdList').querySelector('[aria-selected=true]')?.scrollIntoView({ block: 'nearest' });
  }
  function runCmd(i) { const c = cmdItems[i]; if (!c) return; dlgCmd.close(); setTimeout(c.run, 0); }
  $('#cmdQ').addEventListener('input', () => { cmdSel = 0; drawCmd(); });
  $('#cmdQ').addEventListener('keydown', e => {
    if (e.key === 'ArrowDown') { e.preventDefault(); cmdSel = (cmdSel + 1) % Math.max(1, cmdItems.length); drawCmd(); }
    if (e.key === 'ArrowUp') { e.preventDefault(); cmdSel = (cmdSel - 1 + cmdItems.length) % Math.max(1, cmdItems.length); drawCmd(); }
    if (e.key === 'Enter') { e.preventDefault(); runCmd(cmdSel); }
  });
  $('#cmdList').addEventListener('click', e => { const li = e.target.closest('[data-i]'); if (li) runCmd(Number(li.dataset.i)); });
  dlgCmd.addEventListener('click', e => { if (e.target === dlgCmd) dlgCmd.close(); });

  // ---------- ayuda [H10] ----------
  const KEYS = [
    [['N'], 'Nueva tarea en la columna donde estás'],
    [['Ctrl', 'K'], 'Buscar cualquier comando'],
    [['/'], 'Buscar tareas'],
    [['1', '2', '3', '4'], 'Ir a una columna'],
    [['↑', '↓', '←', '→'], 'Moverte entre tarjetas'],
    [['Shift', '+ flechas'], 'Mover la tarjeta de columna o de lugar'],
    [['Enter'], 'Editar la tarjeta'],
    [['D'], 'Marcar la tarjeta como hecha'],
    [['Supr'], 'Eliminar la tarjeta (se puede deshacer)'],
    [['Ctrl', 'Z'], 'Deshacer'],
    [['Ctrl', 'Y'], 'Rehacer'],
    [['Esc'], 'Cerrar o cancelar (también cancela un arrastre)'],
    [['?'], 'Esta ayuda']
  ];
  $('#keysBody').innerHTML = KEYS.map(([k, d]) => `<tr><td>${k.map(x => `<kbd>${esc(x)}</kbd>`).join('')}</td><td>${esc(d)}</td></tr>`).join('');
  const dlgHelp = $('#dlgHelp');
  function openHelp() { dlgHelp.showModal(); $('#helpClose').focus(); }
  $('#helpClose').addEventListener('click', () => dlgHelp.close());
  dlgHelp.addEventListener('click', e => { if (e.target === dlgHelp) dlgHelp.close(); });

  // ---------- barra superior y filtros ----------
  function clearFilters() { filters = { q: '', who: [], pr: [] }; $('#q').value = ''; render(); }
  $('#btnNew').addEventListener('click', () => openEdit(null, 'todo'));
  $('#btnCmd').addEventListener('click', openCmd);
  $('#btnHelp').addEventListener('click', openHelp);
  $('#clearF').addEventListener('click', clearFilters);
  $('#q').addEventListener('input', e => { filters.q = e.target.value; render(); e.target.focus(); });
  $('#fMembers').addEventListener('click', e => { const b = e.target.closest('[data-who]'); if (!b) return; const id = b.dataset.who; filters.who = filters.who.includes(id) ? filters.who.filter(x => x !== id) : [...filters.who, id]; render(); $(`[data-who="${id}"]`)?.focus(); });
  $('#fPrio').addEventListener('click', e => { const b = e.target.closest('[data-pr]'); if (!b) return; const id = b.dataset.pr; filters.pr = filters.pr.includes(id) ? filters.pr.filter(x => x !== id) : [...filters.pr, id]; render(); $(`[data-pr="${id}"]`)?.focus(); });
  $('#toastUndo').addEventListener('click', e => { e.currentTarget.dataset.act === 'redo' ? redo() : undo(); });

  // [H7] atajos visibles para quien quiera aprenderlos; se pueden ocultar
  const kbdPref = pref('taskflow-kbd');
  const showKbd = kbdPref === null ? true : kbdPref === '1';
  $('#kbdToggle').checked = showKbd;
  document.body.classList.toggle('show-kbd', showKbd);
  $('#kbdToggle').addEventListener('change', e => { document.body.classList.toggle('show-kbd', e.target.checked); pref('taskflow-kbd', e.target.checked ? '1' : '0'); });

  // [H10] consejo para quien entra por primera vez
  if (pref('taskflow-tip') !== 'off') $('#tip').hidden = false;
  $('#tipClose').addEventListener('click', () => { $('#tip').hidden = true; pref('taskflow-tip', 'off'); });

  render();
  save();
}
