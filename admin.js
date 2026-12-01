// Панель администратора сайта «Софи».
// Изменения сохраняются прямо в репозиторий GitHub (папка content/ и images/),
// после чего GitHub Pages обновляет сайт примерно за 1–2 минуты.
// Вход: пароль расшифровывает ключ доступа GitHub, сохранённый в content/admin-key.json.
(function () {
  "use strict";

  var CFG = window.SOFI || {};
  var GH = CFG.github || { owner: "iuriimenkov", repo: "Sofi_site", branch: "main" };
  var API = "https://api.github.com/repos/" + GH.owner + "/" + GH.repo + "/contents/";
  var KEY_PATH = "content/admin-key.json";
  var TOKEN_STORE = "sofi-admin-token";

  var app = document.getElementById("app");
  var toastEl = document.getElementById("toast");
  var logoutBtn = document.getElementById("logout");

  var token = null;
  var files = {};        // имя -> { data, sha, dirty }
  var previews = {};     // путь картинки -> dataURL (пока сайт не обновился)
  var currentTab = "pages";

  // ---------- Описание разделов админки ----------
  var TABS = [
    { id: "pages", label: "Тексты", file: "pages", kind: "object", fields: [
      { key: "home_title", label: "Главная — заголовок", type: "string" },
      { key: "home", label: "Главная — текст", type: "rich" },
      { key: "about", label: "О салоне", type: "rich" },
      { key: "prices", label: "Цены — текст над таблицей", type: "rich" },
      { key: "promos", label: "Акции — текст, если акций нет", type: "rich" },
      { key: "certificates", label: "Подарочные сертификаты", type: "rich" },
      { key: "career", label: "Вакансии", type: "rich" },
      { key: "partners", label: "Партнёры (пусто — раздел не показывается)", type: "rich" }
    ]},
    { id: "services", label: "Услуги", file: "services", kind: "list", itemName: "услугу", titleKey: "title",
      newItem: function () { return { id: "s" + Date.now().toString(36), title: "Новая услуга", featured: false, hidden: false, options: [], text: "", image: "" }; },
      hint: "Это меню услуг слева на сайте. Порядок меняется стрелками. «Скрыть с сайта» — раздел остаётся здесь, но не виден гостям.",
      fields: [
        { key: "title", label: "Название", type: "string" },
        { key: "options", label: "Варианты для записи (каждый с новой строки)", type: "lines" },
        { key: "text", label: "Описание", type: "rich" },
        { key: "image", label: "Фото", type: "image" },
        { key: "featured", label: "Показывать карточкой на главной", type: "bool" },
        { key: "hidden", label: "Скрыть с сайта", type: "bool" }
      ]},
    { id: "prices", label: "Цены", file: "prices", kind: "list", itemName: "строку", titleKey: "name",
      newItem: function () { return { group: "", name: "", price: "" }; },
      hint: "Строки с одинаковым «Разделом» собираются в одну таблицу.",
      fields: [
        { key: "group", label: "Раздел (например, Ногтевая студия)", type: "string" },
        { key: "name", label: "Услуга", type: "string" },
        { key: "price", label: "Цена (например, от 1500 ₽)", type: "string" }
      ]},
    { id: "promos", label: "Акции", file: "promos", kind: "list", itemName: "акцию", titleKey: "title",
      newItem: function () { return { title: "Новая акция", text: "", image: "", hidden: false }; },
      fields: [
        { key: "title", label: "Название", type: "string" },
        { key: "text", label: "Описание", type: "rich" },
        { key: "image", label: "Картинка", type: "image" },
        { key: "hidden", label: "Скрыть с сайта", type: "bool" }
      ]},
    { id: "reviews", label: "Отзывы", file: "reviews", kind: "list", itemName: "отзыв", titleKey: "name",
      newItem: function () { var d = new Date(); return { name: "", date: ("0" + d.getDate()).slice(-2) + "." + ("0" + (d.getMonth() + 1)).slice(-2) + "." + d.getFullYear(), text: "", hidden: false }; },
      fields: [
        { key: "name", label: "Имя", type: "string" },
        { key: "date", label: "Дата", type: "string" },
        { key: "text", label: "Отзыв", type: "text" },
        { key: "hidden", label: "Скрыть с сайта", type: "bool" }
      ]},
    { id: "gallery", label: "Фото", file: "gallery", kind: "list", itemName: "фото", titleKey: "caption", multiUpload: true,
      newItem: function () { return { image: "", caption: "", hidden: false }; },
      hint: "Фотогалерея в разделе «О салоне». Пока фото нет, пункт на сайте не показывается.",
      fields: [
        { key: "image", label: "Фото", type: "image" },
        { key: "caption", label: "Подпись (необязательно)", type: "string" },
        { key: "hidden", label: "Скрыть с сайта", type: "bool" }
      ]},
    { id: "settings", label: "Контакты", file: "settings", kind: "object", fields: [
      { key: "phones", label: "Телефоны (каждый с новой строки, первый — главный)", type: "lines" },
      { key: "email", label: "Почта для заявок", type: "string" },
      { key: "hours", label: "Часы работы", type: "string" },
      { key: "whatsapp", label: "WhatsApp для заявок (номер, необязательно)", type: "string" },
      { key: "telegram", label: "Telegram для заявок (имя без @, необязательно)", type: "string" }
    ]}
  ];

  // ---------- Помощники ----------
  function h(tag, attrs, kids) {
    var el = document.createElement(tag);
    if (attrs) Object.keys(attrs).forEach(function (k) {
      var v = attrs[k];
      if (v == null || v === false) return;
      if (k === "class") el.className = v;
      else if (k === "text") el.textContent = v;
      else if (k === "html") el.innerHTML = v;
      else if (k.slice(0, 2) === "on") el.addEventListener(k.slice(2), v);
      else el.setAttribute(k, v === true ? "" : v);
    });
    (kids || []).forEach(function (c) { if (c != null) el.appendChild(typeof c === "string" ? document.createTextNode(c) : c); });
    return el;
  }
  var toastTimer;
  function toast(msg, bad) {
    toastEl.textContent = msg;
    toastEl.className = "a-toast" + (bad ? " is-bad" : "");
    toastEl.hidden = false;
    clearTimeout(toastTimer);
    toastTimer = setTimeout(function () { toastEl.hidden = true; }, bad ? 6000 : 3500);
  }
  function b64enc(str) {
    var bytes = new TextEncoder().encode(str), bin = "";
    for (var i = 0; i < bytes.length; i += 0x8000) bin += String.fromCharCode.apply(null, bytes.subarray(i, i + 0x8000));
    return btoa(bin);
  }
  function b64dec(b64) {
    var bin = atob((b64 || "").replace(/\s/g, "")), bytes = new Uint8Array(bin.length);
    for (var i = 0; i < bin.length; i++) bytes[i] = bin.charCodeAt(i);
    return new TextDecoder().decode(bytes);
  }
  function bufToB64(buf) { var b = new Uint8Array(buf), s = ""; for (var i = 0; i < b.length; i++) s += String.fromCharCode(b[i]); return btoa(s); }
  function b64ToBuf(b64) { var s = atob(b64), b = new Uint8Array(s.length); for (var i = 0; i < s.length; i++) b[i] = s.charCodeAt(i); return b; }
  function store(get, val) {
    try {
      if (get) return localStorage.getItem(TOKEN_STORE) || sessionStorage.getItem(TOKEN_STORE);
      if (val === null) { localStorage.removeItem(TOKEN_STORE); sessionStorage.removeItem(TOKEN_STORE); }
    } catch (e) {}
    return null;
  }
  function remember(tok, persist) {
    try { (persist ? localStorage : sessionStorage).setItem(TOKEN_STORE, tok); } catch (e) {}
  }

  // ---------- GitHub ----------
  function gh(path, opts) {
    opts = opts || {};
    var url = API + path.split("/").map(encodeURIComponent).join("/");
    if (!opts.method) url += "?ref=" + encodeURIComponent(GH.branch) + "&t=" + Date.now();
    var headers = { "Accept": "application/vnd.github+json", "X-GitHub-Api-Version": "2022-11-28" };
    if (token) headers.Authorization = "Bearer " + token;
    return fetch(url, { method: opts.method || "GET", headers: headers, body: opts.body, cache: "no-store" }).then(function (r) {
      if (r.ok) return r.json();
      return r.json().catch(function () { return {}; }).then(function (j) {
        var e = new Error(j.message || ("HTTP " + r.status)); e.status = r.status; throw e;
      });
    });
  }
  function readFile(path) {
    return gh(path).then(function (j) { return { text: b64dec(j.content), sha: j.sha }; });
  }
  function writeFile(path, contentB64, sha, message) {
    var body = { message: message, content: contentB64, branch: GH.branch };
    if (sha) body.sha = sha;
    return gh(path, { method: "PUT", body: JSON.stringify(body) }).then(function (j) { return j.content && j.content.sha; });
  }
  function errText(e) {
    if (!e) return "Неизвестная ошибка";
    if (e.status === 401) return "Ключ GitHub не подходит или истёк. Войдите заново по ключу.";
    if (e.status === 403) return "У ключа нет права записи в репозиторий (нужно Contents: Read and write).";
    if (e.status === 404) return "Репозиторий не найден или ключ не даёт к нему доступа.";
    if (e.status === 409) return "Файл успел измениться. Обновите страницу и повторите.";
    if (e instanceof TypeError) return "Нет связи с GitHub. Проверьте интернет.";
    return e.message;
  }

  // ---------- Шифрование ключа паролем ----------
  function deriveKey(password, salt) {
    return crypto.subtle.importKey("raw", new TextEncoder().encode(password), "PBKDF2", false, ["deriveKey"]).then(function (base) {
      return crypto.subtle.deriveKey({ name: "PBKDF2", salt: salt, iterations: 310000, hash: "SHA-256" },
        base, { name: "AES-GCM", length: 256 }, false, ["encrypt", "decrypt"]);
    });
  }
  function encryptToken(tok, password) {
    var salt = crypto.getRandomValues(new Uint8Array(16)), iv = crypto.getRandomValues(new Uint8Array(12));
    return deriveKey(password, salt).then(function (key) {
      return crypto.subtle.encrypt({ name: "AES-GCM", iv: iv }, key, new TextEncoder().encode(tok));
    }).then(function (ct) {
      return { v: 1, salt: bufToB64(salt), iv: bufToB64(iv), data: bufToB64(ct) };
    });
  }
  function decryptToken(blob, password) {
    return deriveKey(password, b64ToBuf(blob.salt)).then(function (key) {
      return crypto.subtle.decrypt({ name: "AES-GCM", iv: b64ToBuf(blob.iv) }, key, b64ToBuf(blob.data));
    }).then(function (pt) { return new TextDecoder().decode(pt); });
  }
  function loadKeyBlob() {
    // сначала без ключа через API (свежая версия), если не вышло — с сайта
    return gh(KEY_PATH).then(function (j) { return JSON.parse(b64dec(j.content)); })
      .catch(function () {
        return fetch(KEY_PATH + "?t=" + Date.now(), { cache: "no-store" }).then(function (r) { return r.ok ? r.json() : null; }).catch(function () { return null; });
      });
  }

  // ---------- Экраны входа ----------
  function screen(title, lead, body) {
    app.innerHTML = "";
    app.appendChild(h("section", { class: "a-login" }, [
      h("h1", { class: "a-h1", text: title }),
      lead ? h("p", { class: "a-muted", html: lead }) : null
    ].concat(body)));
  }

  function showPassword(blob) {
    var pw = h("input", { type: "password", autocomplete: "current-password", required: true });
    var rem = h("input", { type: "checkbox", checked: true });
    var err = h("p", { class: "a-error", hidden: true });
    var btn = h("button", { type: "submit", class: "btn btn--block", text: "Войти" });
    var form = h("form", { class: "a-form", onsubmit: function (e) {
      e.preventDefault(); err.hidden = true; btn.disabled = true; btn.textContent = "Проверяю…";
      decryptToken(blob, pw.value).then(function (tok) {
        token = tok;
        return gh("content/pages.json");
      }).then(function () {
        remember(token, rem.checked); openPanel();
      }).catch(function (e2) {
        token = null;
        err.textContent = e2 && e2.status ? errText(e2) : "Неверный пароль.";
        err.hidden = false; btn.disabled = false; btn.textContent = "Войти";
      });
    }}, [
      h("label", { class: "field" }, [h("span", { text: "Пароль" }), pw]),
      h("label", { class: "a-check" }, [rem, h("span", { text: "Запомнить на этом устройстве" })]),
      err, btn,
      h("button", { type: "button", class: "a-link a-link--small", text: "Забыли пароль? Войти по ключу GitHub", onclick: function () { showSetup(true); } })
    ]);
    screen("Вход для администратора", "Мастерская красоты «Софи»", [form]);
    pw.focus();
  }

  function showSetup(reset) {
    var tok = h("input", { type: "password", autocomplete: "off", required: true, placeholder: "github_pat_…" });
    var p1 = h("input", { type: "password", autocomplete: "new-password", required: true, minlength: 8 });
    var p2 = h("input", { type: "password", autocomplete: "new-password", required: true });
    var err = h("p", { class: "a-error", hidden: true });
    var btn = h("button", { type: "submit", class: "btn btn--block", text: "Сохранить и войти" });
    var how = h("details", { class: "a-how" }, [
      h("summary", { text: "Как получить ключ GitHub (5 минут, один раз)" }),
      h("ol", { html:
        "<li>Войдите на github.com в аккаунт, где лежит репозиторий <b>" + GH.repo + "</b>.</li>" +
        '<li>Откройте <a href="https://github.com/settings/personal-access-tokens/new" target="_blank" rel="noopener">создание ключа (Fine-grained token)</a>.</li>' +
        "<li><b>Token name</b> — например «Админка Софи». <b>Expiration</b> — максимально долгий срок.</li>" +
        "<li><b>Repository access</b> → <i>Only select repositories</i> → выберите <b>" + GH.repo + "</b>.</li>" +
        "<li><b>Permissions → Repository permissions → Contents</b> → <i>Read and write</i>.</li>" +
        "<li>Нажмите <b>Generate token</b>, скопируйте ключ и вставьте сюда.</li>" })
    ]);
    var form = h("form", { class: "a-form", onsubmit: function (e) {
      e.preventDefault(); err.hidden = true;
      if (p1.value.length < 8) { err.textContent = "Пароль — минимум 8 символов."; err.hidden = false; return; }
      if (p1.value !== p2.value) { err.textContent = "Пароли не совпадают."; err.hidden = false; return; }
      btn.disabled = true; btn.textContent = "Проверяю ключ…";
      token = tok.value.trim();
      var keySha = null;
      gh("content/pages.json").then(function () {
        return gh(KEY_PATH).then(function (j) { keySha = j.sha; }).catch(function () {});
      }).then(function () {
        return encryptToken(token, p1.value);
      }).then(function (blob) {
        return writeFile(KEY_PATH, b64enc(JSON.stringify(blob, null, 2) + "\n"), keySha, "Админка: новый пароль входа");
      }).then(function () {
        remember(token, false); toast("Пароль сохранён. Теперь входите по паролю с любого устройства."); openPanel();
      }).catch(function (e2) {
        token = null; err.textContent = errText(e2); err.hidden = false; btn.disabled = false; btn.textContent = "Сохранить и войти";
      });
    }}, [
      how,
      h("label", { class: "field" }, [h("span", { text: "Ключ GitHub" }), tok]),
      h("label", { class: "field" }, [h("span", { text: "Придумайте пароль для входа (от 8 символов)" }), p1]),
      h("label", { class: "field" }, [h("span", { text: "Повторите пароль" }), p2]),
      err, btn
    ]);
    screen(reset ? "Вход по ключу GitHub" : "Первый вход",
      reset ? "Вставьте ключ GitHub и задайте новый пароль — старый перестанет действовать."
            : "Чтобы сайт мог сохранять изменения, один раз нужен ключ доступа GitHub. Дальше вход — только по вашему паролю, с телефона или компьютера.",
      [form]);
  }

  // ---------- Панель ----------
  var DEFAULT_SETTINGS = function () {
    return {
      phones: (CFG.phones || []).map(function (p) { return p.display; }),
      email: CFG.email || "", hours: CFG.hours || "", whatsapp: CFG.whatsapp || "", telegram: CFG.telegram || ""
    };
  };

  function openPanel() {
    logoutBtn.hidden = false;
    app.innerHTML = '<p class="a-muted">Загружаю содержимое сайта…</p>';
    var names = TABS.map(function (t) { return t.file; });
    Promise.all(names.map(function (n) {
      return readFile("content/" + n + ".json").then(function (f) {
        files[n] = { data: JSON.parse(f.text), sha: f.sha, dirty: false };
      }).catch(function (e) {
        if (e.status === 404) {
          var t = TABS.filter(function (x) { return x.file === n; })[0];
          files[n] = { data: n === "settings" ? DEFAULT_SETTINGS() : (t.kind === "list" ? [] : {}), sha: null, dirty: false };
        } else throw e;
      });
    })).then(renderPanel).catch(function (e) {
      if (e.status === 401) { store(false, null); token = null; boot(); toast(errText(e), true); return; }
      app.innerHTML = ""; app.appendChild(h("p", { class: "a-error", text: "Не удалось загрузить: " + errText(e) }));
    });
  }

  var saveBar, saveBtn, saveInfo, tabBody, tabNav;

  function anyDirty() { return Object.keys(files).some(function (k) { return files[k].dirty; }); }
  function markDirty(name) {
    files[name].dirty = true;
    updateSaveBar();
  }
  function updateSaveBar() {
    var d = anyDirty();
    saveBtn.disabled = !d;
    saveInfo.textContent = d ? "Есть несохранённые изменения" : "Все изменения сохранены";
    saveBar.classList.toggle("is-dirty", d);
    tabNav.querySelectorAll("button").forEach(function (b) {
      var t = TABS.filter(function (x) { return x.id === b.dataset.tab; })[0];
      b.classList.toggle("has-dot", files[t.file] && files[t.file].dirty);
    });
  }

  function renderPanel() {
    app.innerHTML = "";
    tabNav = h("nav", { class: "a-tabs" }, TABS.map(function (t) {
      return h("button", { type: "button", "data-tab": t.id, class: t.id === currentTab ? "is-active" : "", text: t.label, onclick: function () {
        currentTab = t.id;
        tabNav.querySelectorAll("button").forEach(function (b) { b.classList.toggle("is-active", b.dataset.tab === t.id); });
        renderTab();
        window.scrollTo(0, 0);
      }});
    }));
    tabBody = h("div", { class: "a-body" });
    saveInfo = h("span", { class: "a-save__info" });
    saveBtn = h("button", { type: "button", class: "btn", text: "Сохранить", onclick: saveAll });
    saveBar = h("div", { class: "a-save" }, [h("div", { class: "wrap a-save__inner" }, [saveInfo, saveBtn])]);
    app.appendChild(tabNav);
    app.appendChild(tabBody);
    document.body.appendChild(saveBar);
    renderTab();
    updateSaveBar();
  }

  function renderTab() {
    var t = TABS.filter(function (x) { return x.id === currentTab; })[0];
    var f = files[t.file];
    tabBody.innerHTML = "";
    if (t.hint) tabBody.appendChild(h("p", { class: "a-hint", text: t.hint }));
    if (t.kind === "object") {
      tabBody.appendChild(h("div", { class: "a-card" }, t.fields.map(function (fd) { return field(fd, f.data, t.file); })));
    } else {
      renderList(t, f);
    }
  }

  function renderList(t, f) {
    var list = f.data;
    if (t.multiUpload) {
      var multi = h("input", { type: "file", accept: "image/*", multiple: true, hidden: true, onchange: function () {
        var fl = Array.prototype.slice.call(multi.files);
        if (!fl.length) return;
        toast("Загружаю фото: " + fl.length + "…");
        fl.reduce(function (p, file) {
          return p.then(function () { return uploadImage(file); }).then(function (path) {
            list.push({ image: path, caption: "", hidden: false });
          });
        }, Promise.resolve()).then(function () {
          markDirty(t.file); renderTab(); toast("Фото загружены. Нажмите «Сохранить».");
        }).catch(function (e) { toast("Ошибка загрузки: " + errText(e), true); renderTab(); });
      }});
      tabBody.appendChild(h("div", { class: "a-toolbar" }, [
        multi,
        h("button", { type: "button", class: "btn", text: "+ Загрузить фото", onclick: function () { multi.click(); } })
      ]));
    }
    if (!list.length) tabBody.appendChild(h("p", { class: "a-muted a-empty", text: "Пока пусто." }));
    list.forEach(function (item, i) {
      var title = (item[t.titleKey] || "").toString().trim() || (t.id === "gallery" ? "Фото " + (i + 1) : "Без названия");
      var open = item.__open;
      var del = h("button", { type: "button", class: "a-icon a-icon--del", title: "Удалить", text: "✕", onclick: function (e) {
        e.stopPropagation();
        if (del.dataset.sure) { list.splice(i, 1); markDirty(t.file); renderTab(); }
        else { del.dataset.sure = "1"; del.textContent = "Удалить?"; del.classList.add("is-sure"); setTimeout(function () { if (del.isConnected) { delete del.dataset.sure; del.textContent = "✕"; del.classList.remove("is-sure"); } }, 3000); }
      }});
      var head = h("div", { class: "a-item__head", onclick: function () { item.__open = !item.__open; renderTab(); } }, [
        t.id === "gallery" && item.image ? h("img", { class: "a-thumb", src: imgSrc(item.image), alt: "" }) : null,
        h("span", { class: "a-item__title" + (item.hidden ? " is-hidden" : ""), text: title }),
        item.hidden ? h("span", { class: "a-badge", text: "скрыто" }) : null,
        h("span", { class: "a-item__tools" }, [
          h("button", { type: "button", class: "a-icon", title: "Выше", text: "↑", disabled: i === 0, onclick: function (e) { e.stopPropagation(); move(list, i, -1, t); } }),
          h("button", { type: "button", class: "a-icon", title: "Ниже", text: "↓", disabled: i === list.length - 1, onclick: function (e) { e.stopPropagation(); move(list, i, 1, t); } }),
          del
        ]),
        h("span", { class: "a-item__chev", text: open ? "▴" : "▾" })
      ]);
      var body = open ? h("div", { class: "a-item__body" }, t.fields.map(function (fd) { return field(fd, item, t.file, function () {
        var nt = (item[t.titleKey] || "").toString().trim();
        if (nt) head.querySelector(".a-item__title").textContent = nt;
      }); })) : null;
      tabBody.appendChild(h("div", { class: "a-item" + (open ? " is-open" : "") }, [head, body]));
    });
    tabBody.appendChild(h("button", { type: "button", class: "btn btn--ghost a-add", text: "+ Добавить " + t.itemName, onclick: function () {
      var it = t.newItem(); it.__open = true; list.push(it); markDirty(t.file); renderTab();
      var items = tabBody.querySelectorAll(".a-item"); if (items.length) items[items.length - 1].scrollIntoView({ behavior: "smooth", block: "center" });
    }}));
  }

  function move(list, i, dir, t) {
    var j = i + dir; if (j < 0 || j >= list.length) return;
    var tmp = list[i]; list[i] = list[j]; list[j] = tmp;
    markDirty(t.file); renderTab();
  }

  function imgSrc(path) { return previews[path] || (path || "").replace(/^\/+/, ""); }

  // ---------- Поля ----------
  function field(fd, obj, fileName, onChange) {
    function changed() { markDirty(fileName); if (onChange) onChange(); }
    var wrap;
    if (fd.type === "string") {
      var inp = h("input", { type: "text", value: obj[fd.key] || "", oninput: function () { obj[fd.key] = inp.value; changed(); } });
      wrap = h("label", { class: "field" }, [h("span", { text: fd.label }), inp]);
    } else if (fd.type === "text") {
      var ta = h("textarea", { rows: 5, oninput: function () { obj[fd.key] = ta.value; changed(); } });
      ta.value = obj[fd.key] || "";
      wrap = h("label", { class: "field" }, [h("span", { text: fd.label }), ta]);
    } else if (fd.type === "lines") {
      var tl = h("textarea", { rows: 4, oninput: function () {
        obj[fd.key] = tl.value.split("\n").map(function (s) { return s.trim(); }).filter(Boolean); changed();
      }});
      tl.value = (obj[fd.key] || []).join("\n");
      wrap = h("label", { class: "field" }, [h("span", { text: fd.label }), tl]);
    } else if (fd.type === "bool") {
      var cb = h("input", { type: "checkbox", checked: !!obj[fd.key], onchange: function () { obj[fd.key] = cb.checked; changed(); } });
      wrap = h("label", { class: "a-check" }, [cb, h("span", { text: fd.label })]);
    } else if (fd.type === "rich") {
      wrap = h("div", { class: "field" }, [h("span", { text: fd.label }), richEditor(obj, fd.key, changed)]);
    } else if (fd.type === "image") {
      wrap = h("div", { class: "field" }, [h("span", { text: fd.label }), imageField(obj, fd.key, changed)]);
    }
    return wrap;
  }

  function richEditor(obj, key, changed) {
    var ed = h("div", { class: "a-rich__area", contenteditable: "true", html: obj[key] || "" });
    function sync() { obj[key] = ed.innerHTML.replace(/<br>$/, "").trim() === "" ? "" : ed.innerHTML; changed(); }
    ed.addEventListener("input", sync);
    ed.addEventListener("paste", function (e) {
      // вставляем как обычный текст — без «чужих» шрифтов и стилей
      e.preventDefault();
      var text = (e.clipboardData || window.clipboardData).getData("text/plain");
      document.execCommand("insertText", false, text);
    });
    function cmd(name, val) { return function (e) { e.preventDefault(); ed.focus(); document.execCommand(name, false, val); sync(); }; }
    var bar = h("div", { class: "a-rich__bar" }, [
      h("button", { type: "button", title: "Жирный", html: "<b>Ж</b>", onclick: cmd("bold") }),
      h("button", { type: "button", title: "Курсив", html: "<i>К</i>", onclick: cmd("italic") }),
      h("button", { type: "button", title: "Подзаголовок", text: "Заголовок", onclick: cmd("formatBlock", "h3") }),
      h("button", { type: "button", title: "Обычный текст", text: "Абзац", onclick: cmd("formatBlock", "p") }),
      h("button", { type: "button", title: "Список", text: "• Список", onclick: cmd("insertUnorderedList") }),
      h("button", { type: "button", title: "Ссылка", text: "Ссылка", onclick: function (e) {
        e.preventDefault();
        var sel = window.getSelection();
        if (!sel || sel.isCollapsed) { toast("Сначала выделите слово, которое станет ссылкой."); return; }
        var range = sel.getRangeAt(0);
        var box = bar.querySelector(".a-rich__link");
        if (box) box.remove();
        var inp = h("input", { type: "url", placeholder: "https://…" });
        box = h("span", { class: "a-rich__link" }, [inp,
          h("button", { type: "button", text: "OK", onclick: function (ev) {
            ev.preventDefault();
            var url = inp.value.trim(); if (!url) { box.remove(); return; }
            if (!/^(https?:|mailto:|tel:|#)/.test(url)) url = "https://" + url;
            sel.removeAllRanges(); sel.addRange(range);
            document.execCommand("createLink", false, url);
            ed.querySelectorAll('a[href^="http"]').forEach(function (a) { if (a.host !== location.host) { a.target = "_blank"; a.rel = "noopener"; } });
            box.remove(); sync();
          }})
        ]);
        bar.appendChild(box); inp.focus();
      }}),
      h("button", { type: "button", title: "Очистить оформление выделенного текста", text: "Очистить стиль", onclick: function (e) {
        e.preventDefault(); ed.focus(); document.execCommand("removeFormat"); document.execCommand("unlink"); document.execCommand("formatBlock", false, "p"); sync();
      }})
    ]);
    // не даём кнопкам панели забирать фокус и выделение из текста (мышь и палец)
    bar.addEventListener("pointerdown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
    bar.addEventListener("mousedown", function (e) { if (e.target.closest("button")) e.preventDefault(); });
    return h("div", { class: "a-rich" }, [bar, ed]);
  }

  function imageField(obj, key, changed) {
    var box = h("div", { class: "a-img" });
    function draw() {
      box.innerHTML = "";
      var file = h("input", { type: "file", accept: "image/*", hidden: true, onchange: function () {
        var f = file.files[0]; if (!f) return;
        box.classList.add("is-busy");
        toast("Загружаю фото…");
        uploadImage(f).then(function (path) {
          obj[key] = path; changed(); draw(); toast("Фото загружено. Нажмите «Сохранить».");
        }).catch(function (e) { toast("Ошибка загрузки: " + errText(e), true); }).then(function () { box.classList.remove("is-busy"); });
      }});
      box.appendChild(file);
      if (obj[key]) box.appendChild(h("img", { src: imgSrc(obj[key]), alt: "" }));
      box.appendChild(h("div", { class: "a-img__btns" }, [
        h("button", { type: "button", class: "btn btn--small", text: obj[key] ? "Заменить фото" : "Загрузить фото", onclick: function () { file.click(); } }),
        obj[key] ? h("button", { type: "button", class: "a-link a-link--small", text: "Убрать", onclick: function () { obj[key] = ""; changed(); draw(); } }) : null
      ]));
    }
    draw();
    return box;
  }

  // Уменьшаем фото до 1000 px по длинной стороне (JPG) и загружаем в images/
  function uploadImage(file) {
    return new Promise(function (resolve, reject) {
      var reader = new FileReader();
      reader.onerror = function () { reject(new Error("Не удалось прочитать файл")); };
      reader.onload = function () {
        var im = new Image();
        im.onerror = function () { reject(new Error("Это не картинка или формат не поддерживается")); };
        im.onload = function () {
          var max = 1000, w = im.naturalWidth, hgt = im.naturalHeight, k = Math.min(1, max / Math.max(w, hgt));
          var c = document.createElement("canvas"); c.width = Math.round(w * k); c.height = Math.round(hgt * k);
          var ctx = c.getContext("2d"); ctx.fillStyle = "#fff"; ctx.fillRect(0, 0, c.width, c.height); ctx.drawImage(im, 0, 0, c.width, c.height);
          var dataUrl = c.toDataURL("image/jpeg", 0.85);
          var base = (file.name || "photo").replace(/\.[^.]+$/, "").toLowerCase().replace(/[^a-z0-9]+/g, "-").replace(/^-|-$/g, "").slice(0, 30) || "photo";
          var path = "images/" + Date.now().toString(36) + "-" + base + ".jpg";
          writeFile(path, dataUrl.split(",")[1], null, "Админка: фото " + path).then(function () {
            previews[path] = dataUrl; resolve(path);
          }).catch(reject);
        };
        im.src = reader.result;
      };
      reader.readAsDataURL(file);
    });
  }

  // ---------- Сохранение ----------
  function clean(data) {
    return JSON.parse(JSON.stringify(data, function (k, v) { return k.slice(0, 2) === "__" ? undefined : v; }));
  }
  function saveAll() {
    var names = Object.keys(files).filter(function (k) { return files[k].dirty; });
    if (!names.length) return;
    saveBtn.disabled = true; saveBtn.textContent = "Сохраняю…";
    names.reduce(function (p, n) {
      return p.then(function () {
        var f = files[n];
        var text = JSON.stringify(clean(f.data), null, 2) + "\n";
        return writeFile("content/" + n + ".json", b64enc(text), f.sha, "Админка: " + n).then(function (sha) { f.sha = sha; f.dirty = false; });
      });
    }, Promise.resolve()).then(function () {
      toast("Сохранено! На сайте изменения появятся через 1–2 минуты.");
    }).catch(function (e) {
      toast("Не сохранилось: " + errText(e), true);
    }).then(function () { saveBtn.textContent = "Сохранить"; updateSaveBar(); });
  }

  window.addEventListener("beforeunload", function (e) {
    if (Object.keys(files).length && anyDirty()) { e.preventDefault(); e.returnValue = ""; }
  });

  logoutBtn.addEventListener("click", function () {
    if (anyDirty() && !logoutBtn.dataset.sure) { logoutBtn.dataset.sure = "1"; logoutBtn.textContent = "Не сохранено! Выйти?"; return; }
    store(false, null); location.reload();
  });

  // ---------- Запуск ----------
  function boot() {
    if (!window.crypto || !crypto.subtle) {
      screen("Вход для администратора", "Откройте админку по адресу с <b>https://</b> — иначе браузер не разрешит вход.", []);
      return;
    }
    var saved = store(true);
    if (saved) {
      token = saved;
      gh("content/pages.json").then(openPanel).catch(function () { token = null; store(false, null); boot(); });
      return;
    }
    loadKeyBlob().then(function (blob) {
      if (blob && blob.data) showPassword(blob); else showSetup(false);
    });
  }
  boot();
})();
