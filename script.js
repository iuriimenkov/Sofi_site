// Мастерская красоты «Софи».
// Тексты, услуги, цены, акции, отзывы и фото лежат в папке content/ — их меняют через админку
// («войти как администратор» внизу сайта). Контакты — в config.js.
(function () {
  var S = window.SOFI || {};
  var phones = S.phones || [];
  var DATA = { pages: {}, services: [], prices: [], promos: [], reviews: [], gallery: [], settings: null };

  var CAREER_OPTIONS = ["Парикмахер", "Мастер маникюра и педикюра", "Косметолог", "Массажист", "Администратор", "Другое"];

  // ---------- Помощники ----------
  function esc(t) {
    return String(t == null ? "" : t).replace(/[&<>"]/g, function (c) {
      return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;" }[c];
    });
  }
  // Текст из админки: HTML оставляем как есть, обычный текст делим на абзацы
  function rich(t) {
    t = (t || "").trim();
    if (!t) return "";
    if (/<[a-z][\s\S]*>/i.test(t)) return t;
    return t.split(/\n{2,}/).map(function (p) { return "<p>" + esc(p).replace(/\n/g, "<br>") + "</p>"; }).join("");
  }
  // Путь к картинке: убираем ведущий «/», чтобы работало и в подпапке GitHub Pages
  function img(src) { return (src || "").replace(/^\/+/, ""); }
  function visible(list) { return (list || []).filter(function (x) { return x && !x.hidden; }); }
  function service(id) {
    for (var i = 0; i < DATA.services.length; i++) if (DATA.services[i].id === id) return DATA.services[i];
    return null;
  }
  function phoneLinks(sep) {
    return phones.map(function (p) { return '<a href="tel:' + p.tel + '">' + esc(p.display) + "</a>"; }).join(sep);
  }
  function crumbs(items) {
    var out = ['<a href="#home">Главная</a>'];
    items.forEach(function (it) { out.push(it[1] ? '<a href="#' + it[1] + '">' + esc(it[0]) + "</a>" : esc(it[0])); });
    return '<p class="crumbs">' + out.join(" / ") + "</p>";
  }
  function callBtn(label) {
    var p = phones[0];
    return p ? '<a class="btn btn--ghost" href="tel:' + p.tel + '">' + esc(label || "Позвонить") + "</a>" : "";
  }

  // ---------- Загрузка содержимого ----------
  function load(name) {
    return fetch("content/" + name + ".json", { cache: "no-cache" })
      .then(function (r) { if (!r.ok) throw new Error(name); return r.json(); })
      .then(function (d) { DATA[name] = d; })
      .catch(function () {});
  }

  // Номер для звонка из того, как он записан: 8 (902) … → +7902…
  function telOf(display) {
    var d = String(display || "").replace(/\D/g, "");
    if (d.length === 11 && d[0] === "8") d = "7" + d.slice(1);
    if (d.length === 10) d = "7" + d;
    return d ? "+" + d : "";
  }
  // Контакты из админки (content/settings.json) важнее config.js
  function applySettings() {
    var st = DATA.settings;
    if (!st) return;
    if (st.phones && st.phones.length) {
      phones = st.phones.filter(Boolean).map(function (p) { return { display: p, tel: telOf(p) }; });
      S.phones = phones;
    }
    ["email", "hours", "telegram"].forEach(function (k) { if (k in st) S[k] = st[k]; });
    if ("whatsapp" in st) S.whatsapp = String(st.whatsapp || "").replace(/\D/g, "").replace(/^8(\d{10})$/, "7$1");
    S.telegram = String(S.telegram || "").replace(/^@/, "");
  }

  // ---------- Постоянные части страницы ----------
  function fillStatic() {
    document.querySelectorAll(".js-phone").forEach(function (el) {
      var p = phones[+el.dataset.i || 0];
      if (p) { el.href = "tel:" + p.tel; el.textContent = p.display; } else el.remove();
    });
    document.querySelectorAll(".js-phone-btn").forEach(function (el) {
      var p = phones[+el.dataset.i || 0]; if (p) el.href = "tel:" + p.tel;
    });
    document.querySelectorAll(".js-phones").forEach(function (el) { el.innerHTML = phoneLinks(""); });
    document.querySelectorAll(".js-phones-inline").forEach(function (el) { el.innerHTML = phoneLinks(" · "); });
    document.querySelectorAll(".js-email").forEach(function (el) {
      if (S.email) { el.href = "mailto:" + S.email; el.textContent = S.email; }
    });
    document.querySelectorAll(".js-hours").forEach(function (el) { if (S.hours) el.textContent = S.hours; });
    var list = DATA.services.map(function (s) {
      return '<li><a href="#service-' + esc(s.id) + '" data-nav="service-' + esc(s.id) + '">' + esc(s.title) + "</a></li>";
    }).join("");
    document.querySelectorAll(".js-services-list").forEach(function (el) { el.innerHTML = list; });
  }

  // ---------- Страницы ----------

  function pageHome() {
    var p = DATA.pages;
    var featured = DATA.services.filter(function (s) { return s.featured; });
    var cards = featured.map(function (s) {
      return '<button type="button" class="card' + (s.id === "vip" ? " card--dark" : "") + '" data-open="' + esc(s.id) + '">' +
        '<span class="card__title">' + esc(s.title) + "</span>" +
        (s.options && s.options.length ? '<ul class="card__list">' + s.options.map(function (o) { return "<li>" + esc(o) + "</li>"; }).join("") + "</ul>" : "") +
        '<span class="card__more">Записаться →</span></button>';
    }).join("");
    return '<div class="welcome">' +
        '<h1 class="page-title">' + esc(p.home_title || "Добро пожаловать") + "</h1>" +
        '<div class="rich">' + rich(p.home) + "</div>" +
        '<div class="actions"><button type="button" class="btn" data-open="choose">Записаться</button>' + callBtn("Позвонить") + "</div>" +
      "</div>" +
      (cards ? '<h2 class="section-h">Популярные направления</h2><div class="cards">' + cards + "</div>" : "") +
      '<div class="info">' +
        "<div><span>Адрес</span><b>Б. Покровская, 71А, 3 этаж</b></div>" +
        "<div><span>Часы работы</span><b>" + esc(S.hours || "") + "</b></div>" +
        "<div><span>Телефон</span><b>" + (phones[0] ? '<a href="tel:' + phones[0].tel + '">' + esc(phones[0].display) + "</a>" : "") + "</b></div>" +
      "</div>";
  }

  function aboutNav(active) {
    var items = [["О салоне", "about"]];
    if (visible(DATA.gallery).length) items.push(["Фотогалерея", "gallery"]);
    items.push(["Вакансии", "career"]);
    if ((DATA.pages.partners || "").trim()) items.push(["Партнёры", "partners"]);
    return '<ul class="subnav">' + items.map(function (i) {
      return '<li><a href="#' + i[1] + '"' + (i[1] === active ? ' class="is-active"' : "") + ">" + i[0] + "</a></li>";
    }).join("") + "</ul>";
  }

  function pageAbout() {
    return crumbs([["О салоне"]]) + '<h1 class="page-title">О салоне</h1>' + aboutNav("about") +
      '<div class="rich">' + rich(DATA.pages.about) + "</div>";
  }

  function pageGallery() {
    var g = visible(DATA.gallery);
    return crumbs([["О салоне", "about"], ["Фотогалерея"]]) + '<h1 class="page-title">Фотогалерея</h1>' + aboutNav("gallery") +
      (g.length
        ? '<div class="gallery">' + g.map(function (x) {
            return '<figure><img src="' + esc(img(x.image)) + '" alt="' + esc(x.caption || "Фото салона «Софи»") + '" loading="lazy">' +
              (x.caption ? "<figcaption>" + esc(x.caption) + "</figcaption>" : "") + "</figure>";
          }).join("") + "</div>"
        : '<p class="note">Фотографии скоро появятся.</p>');
  }

  function pageCareer() {
    return crumbs([["О салоне", "about"], ["Вакансии"]]) + '<h1 class="page-title">Вакансии</h1>' + aboutNav("career") +
      '<div class="rich">' + rich(DATA.pages.career) + "</div>" +
      '<div class="actions"><button type="button" class="btn" data-open="career">Откликнуться</button>' + callBtn("Позвонить") + "</div>";
  }

  function pagePartners() {
    return crumbs([["О салоне", "about"], ["Партнёры"]]) + '<h1 class="page-title">Партнёры</h1>' + aboutNav("partners") +
      '<div class="rich">' + rich(DATA.pages.partners) + "</div>";
  }

  function pageServices() {
    var cards = DATA.services.map(function (s) {
      return '<a class="card' + (s.id === "vip" ? " card--dark" : "") + '" href="#service-' + esc(s.id) + '">' +
        '<span class="card__title">' + esc(s.title) + "</span>" +
        (s.options && s.options.length ? '<ul class="card__list">' + s.options.slice(0, 4).map(function (o) { return "<li>" + esc(o) + "</li>"; }).join("") + (s.options.length > 4 ? "<li>и другое</li>" : "") + "</ul>" : "") +
        '<span class="card__more">Подробнее →</span></a>';
    }).join("");
    return crumbs([["Услуги"]]) + '<h1 class="page-title">Услуги</h1><div class="cards">' + cards + "</div>";
  }

  function pageService(id) {
    var s = service(id);
    if (!s) return pageNotFound();
    var isGift = id === "gift";
    var text = rich(s.text) || (isGift ? rich(DATA.pages.certificates) : "");
    var opts = s.options && s.options.length
      ? '<h2 class="section-h">Записаться на услугу</h2><ul class="options">' + s.options.map(function (o) {
          return '<li><button type="button" class="option" data-open="' + esc(s.id) + '" data-preset="' + esc(o) + '">' + esc(o) + "</button></li>";
        }).join("") + "</ul>"
      : "";
    return crumbs([["Услуги", "services"], [s.title]]) +
      '<h1 class="page-title">' + esc(s.title) + "</h1>" +
      (s.image ? '<img class="service-photo" src="' + esc(img(s.image)) + '" alt="' + esc(s.title) + '">' : "") +
      (text ? '<div class="rich">' + text + "</div>" : '<p class="note">Подробности о процедурах и стоимость уточняйте у администратора.</p>') +
      opts +
      '<div class="actions"><button type="button" class="btn" data-open="' + esc(s.id) + '">' + (isGift ? "Заказать сертификат" : "Записаться") + "</button>" + callBtn("Позвонить") + "</div>";
  }

  function pagePrices() {
    var rows = DATA.prices || [];
    var groups = [], by = {};
    rows.forEach(function (r) {
      var g = r.group || "";
      if (!by[g]) { by[g] = []; groups.push(g); }
      by[g].push(r);
    });
    var table = groups.map(function (g) {
      return (g ? '<h2 class="price-group">' + esc(g) + "</h2>" : "") +
        '<table class="price-table">' + by[g].map(function (r) {
          return "<tr><td>" + esc(r.name) + "</td><td>" + esc(r.price) + "</td></tr>";
        }).join("") + "</table>";
    }).join("");
    return crumbs([["Цены"]]) + '<h1 class="page-title">Цены</h1>' +
      '<div class="rich">' + rich(DATA.pages.prices) + "</div>" + table +
      '<div class="actions">' + callBtn("Узнать цену по телефону") + '<button type="button" class="btn" data-open="choose">Записаться</button></div>';
  }

  function pagePromos() {
    var list = visible(DATA.promos);
    return crumbs([["Акции"]]) + '<h1 class="page-title">Акции</h1>' +
      (list.length
        ? list.map(function (a) {
            return '<article class="promo' + (a.image ? " has-img" : "") + '">' +
              (a.image ? '<img src="' + esc(img(a.image)) + '" alt="' + esc(a.title) + '" loading="lazy">' : "") +
              "<div><h3>" + esc(a.title) + '</h3><div class="rich">' + rich(a.text) + "</div></div></article>";
          }).join("")
        : '<div class="rich">' + rich(DATA.pages.promos) + "</div>") +
      '<div class="actions"><button type="button" class="btn" data-open="choose">Записаться</button>' + callBtn("Позвонить") + "</div>";
  }

  function pageReviews() {
    var list = visible(DATA.reviews);
    return crumbs([["Отзывы"]]) + '<h1 class="page-title">Отзывы</h1>' +
      (list.length
        ? list.map(function (r) {
            return '<div class="review"><div class="review__head"><span class="review__name">' + esc(r.name) + "</span>" +
              (r.date ? '<span class="review__date">' + esc(r.date) + "</span>" : "") + "</div><p>" + esc(r.text) + "</p></div>";
          }).join("")
        : '<p class="note">Отзывы наших гостей можно почитать на Яндекс Картах — там же можно оставить свой.</p>') +
      '<div class="actions"><a class="btn" href="' + esc(S.reviewsUrl) + '" target="_blank" rel="noopener">Отзывы на Яндекс Картах</a></div>';
  }

  function pageContacts() {
    return crumbs([["Контакты"]]) + '<h1 class="page-title">Контакты</h1>' +
      '<div class="contacts"><dl>' +
        "<dt>Адрес</dt><dd>Нижний Новгород,<br>Большая Покровская, 71А, 3 этаж</dd>" +
        "<dt>Часы работы</dt><dd>" + esc(S.hours || "") + "</dd>" +
        "<dt>Телефоны</dt><dd>" + phoneLinks("<br>") + "</dd>" +
        (S.email ? '<dt>Почта</dt><dd><a href="mailto:' + esc(S.email) + '">' + esc(S.email) + "</a></dd>" : "") +
      "</dl>" +
      '<div class="map"><iframe src="https://yandex.ru/map-widget/v1/org/sofi/1091689280/" title="«Софи» на карте" loading="lazy" allowfullscreen></iframe></div>' +
      "</div>" +
      '<div class="actions"><a class="btn" href="' + esc(S.mapUrl) + '" target="_blank" rel="noopener">Открыть в Яндекс Картах</a>' + callBtn("Позвонить") + "</div>";
  }

  function pageNotFound() {
    return '<h1 class="page-title">Страница не найдена</h1><p><a class="btn" href="#home">На главную</a></p>';
  }

  var ROUTES = {
    home: pageHome, about: pageAbout, gallery: pageGallery, career: pageCareer, partners: pagePartners,
    services: pageServices, prices: pagePrices, promos: pagePromos, reviews: pageReviews, contacts: pageContacts
  };
  // Какой пункт верхнего меню подсвечивать
  var SECTION = { gallery: "about", career: "about", partners: "about" };

  var content = document.getElementById("content");
  var header = document.querySelector(".top");

  function render() {
    var route = (location.hash || "#home").slice(1) || "home";
    var html;
    if (route.indexOf("service-") === 0) html = pageService(route.slice(8));
    else html = (ROUTES[route] || pageNotFound)();
    content.innerHTML = html;

    var top = route.indexOf("service-") === 0 ? "services" : (SECTION[route] || route);
    document.querySelectorAll("[data-nav]").forEach(function (a) {
      var n = a.dataset.nav;
      a.classList.toggle("is-active", n === route || n === top);
    });
    header.classList.remove("is-menu");
    burger.setAttribute("aria-expanded", "false");
    if (window._rendered) {
      var y = content.getBoundingClientRect().top + window.pageYOffset - (window.innerWidth <= 760 ? 84 : 16);
      window.scrollTo(0, Math.max(0, y));
    }
    window._rendered = true;
  }

  // ---------- Мобильное меню ----------
  var burger = document.querySelector(".burger");
  burger.addEventListener("click", function () {
    var open = header.classList.toggle("is-menu");
    burger.setAttribute("aria-expanded", open ? "true" : "false");
  });

  // ---------- Окно записи ----------
  var modal = document.getElementById("modal");
  var body = document.getElementById("modal-body");
  var state = {};

  function flow(id) {
    if (id === "career") return { id: "career", title: "Работа в «Софи»", lead: "Кем хотите работать?", options: CAREER_OPTIONS, career: true };
    var s = service(id);
    if (!s) return null;
    return { id: s.id, title: s.title, options: s.options || [], gift: s.id === "gift" };
  }

  function openModal(id, preset) {
    state = { f: id === "choose" ? null : flow(id) };
    if (id === "choose") renderChoose();
    else if (!state.f) return;
    else if (preset) { state.option = preset; renderForm(); }
    else start();
    modal.hidden = false;
    document.body.classList.add("no-scroll");
    requestAnimationFrame(function () { modal.classList.add("is-open"); });
  }
  function closeModal() {
    modal.classList.remove("is-open");
    document.body.classList.remove("no-scroll");
    setTimeout(function () { modal.hidden = true; }, 200);
  }
  function start() {
    if (state.f.options.length) renderOptions();
    else { state.option = ""; renderForm(); }
  }
  function steps(n) {
    var has = state.f.options.length > 0, total = has ? 3 : 2;
    if (!has) n -= 1;
    var out = "";
    for (var i = 1; i <= total; i++) out += '<span class="steps__dot' + (i <= n ? " is-on" : "") + '"></span>';
    return '<div class="steps">' + out + "</div>";
  }

  function renderChoose() {
    body.innerHTML =
      '<p class="modal__eyebrow">мастерская красоты «Софи»</p>' +
      '<h3 class="modal__title" id="modal-title">Куда записаться?</h3>' +
      '<div class="choices choices--top">' +
        DATA.services.map(function (s) {
          var o = s.options || [];
          return '<button type="button" class="choice" data-go="' + esc(s.id) + '">' + esc(s.title) +
            (o.length ? "<small>" + esc(o.slice(0, 3).join(", ").toLowerCase()) + (o.length > 3 ? "…" : "") + "</small>" : "") + "</button>";
        }).join("") +
      "</div>";
  }

  function renderOptions() {
    var f = state.f;
    body.innerHTML = steps(1) +
      '<h3 class="modal__title" id="modal-title">' + esc(f.title) + "</h3>" +
      '<p class="modal__lead">' + esc(f.lead || "Выберите услугу") + "</p>" +
      '<div class="choices">' + f.options.map(function (o) {
        return '<button type="button" class="choice" data-option="' + esc(o) + '">' + esc(o) + "</button>";
      }).join("") + "</div>";
  }

  function renderForm() {
    var f = state.f, extra;
    if (f.career) extra = '<label class="field"><span>Опыт работы</span><input name="exp" placeholder="Например, 3 года"></label>';
    else if (f.gift) extra = '<label class="field"><span>Сумма или услуга</span><input name="gift" placeholder="Например, 5000 ₽ или маникюр"></label>';
    else extra = '<div class="field-row">' +
        '<label class="field"><span>Желаемая дата</span><input name="date" type="date"></label>' +
        '<label class="field"><span>Время</span><select name="time"><option>Любое</option><option>Утро</option><option>День</option><option>Вечер</option></select></label>' +
      "</div>";
    body.innerHTML = steps(2) +
      '<h3 class="modal__title" id="modal-title">' + esc(state.option || f.title) + "</h3>" +
      '<p class="modal__lead">' + (f.career ? "Оставьте контакты — мы перезвоним." : "Оставьте контакты — администратор свяжется с вами.") + "</p>" +
      '<form class="form" novalidate>' +
        '<label class="field"><span>Имя</span><input name="name" required autocomplete="name"></label>' +
        '<label class="field"><span>Телефон</span><input name="phone" type="tel" required autocomplete="tel" placeholder="+7"></label>' +
        extra +
        '<label class="field"><span>Комментарий</span><textarea name="comment" rows="2"></textarea></label>' +
        '<p class="form__error" hidden>Укажите имя и телефон</p>' +
        '<div class="modal__actions">' +
          (f.options.length ? '<button type="button" class="btn btn--ghost" data-back>Назад</button>' : "") +
          '<button type="submit" class="btn">Далее</button>' +
        "</div></form>";
  }

  function renderSend(d) {
    var f = state.f;
    var head = f.career ? "Отклик на вакансию с сайта «Софи»" : f.gift ? "Заявка на подарочный сертификат с сайта «Софи»" : "Заявка на запись с сайта «Софи»";
    var lines = [head];
    if (f.career) lines.push("Должность: " + state.option);
    else if (!f.gift) lines.push("Услуга: " + f.title + (state.option ? " — " + state.option : ""));
    lines.push("Имя: " + d.name, "Телефон: " + d.phone);
    if (d.exp) lines.push("Опыт: " + d.exp);
    if (d.gift) lines.push("Сертификат: " + d.gift);
    if (d.date) lines.push("Дата: " + d.date.split("-").reverse().join("."));
    if (d.time) lines.push("Время: " + d.time);
    if (d.comment) lines.push("Комментарий: " + d.comment);
    var text = lines.join("\n");
    state.text = text;

    var calls = f.career && S.career && S.career.tel ? [S.career] : phones;
    var btns = "";
    if (S.whatsapp) btns += '<a class="btn" target="_blank" rel="noopener" href="https://wa.me/' + S.whatsapp + "?text=" + encodeURIComponent(text) + '">Отправить в WhatsApp</a>';
    if (S.telegram) btns += '<a class="btn" target="_blank" rel="noopener" href="https://t.me/' + S.telegram + "?text=" + encodeURIComponent(text) + '">Отправить в Telegram</a>';
    if (S.email) btns += '<a class="btn" href="mailto:' + S.email + "?subject=" + encodeURIComponent(head) + "&body=" + encodeURIComponent(text) + '">Отправить на почту</a>';
    calls.forEach(function (p) { btns += '<a class="btn btn--ghost" href="tel:' + p.tel + '">Позвонить ' + esc(p.display) + "</a>"; });

    body.innerHTML = steps(3) +
      '<h3 class="modal__title" id="modal-title">' + (f.career ? "Отклик готов" : "Заявка готова") + "</h3>" +
      '<p class="modal__lead">Отправьте её нам или позвоните — мы работаем ' + esc(S.hours || "") + ".</p>" +
      '<pre class="summary">' + esc(text) + "</pre>" +
      '<div class="modal__actions modal__actions--col">' + btns +
        '<button type="button" class="link-btn" data-copy>Скопировать текст заявки</button></div>';
  }

  document.addEventListener("click", function (e) {
    var t = e.target.closest("[data-open],[data-close],[data-go],[data-option],[data-back],[data-copy]");
    if (!t) return;
    if (t.dataset.open) openModal(t.dataset.open, t.dataset.preset);
    else if (t.hasAttribute("data-close")) closeModal();
    else if (t.dataset.go) { state.f = flow(t.dataset.go); start(); }
    else if (t.dataset.option) { state.option = t.dataset.option; renderForm(); }
    else if (t.hasAttribute("data-back")) renderOptions();
    else if (t.hasAttribute("data-copy")) {
      try { navigator.clipboard.writeText(state.text).then(function () { t.textContent = "Скопировано ✓"; }, function () {}); } catch (err) {}
    }
  });
  body.addEventListener("submit", function (e) {
    e.preventDefault();
    var form = e.target, d = {};
    Array.prototype.forEach.call(form.elements, function (el) { if (el.name) d[el.name] = el.value.trim(); });
    if (!d.name || d.phone.replace(/\D/g, "").length < 10) { form.querySelector(".form__error").hidden = false; return; }
    renderSend(d);
  });
  document.addEventListener("keydown", function (e) { if (e.key === "Escape" && !modal.hidden) closeModal(); });

  // ---------- Запуск ----------
  Promise.all(["pages", "services", "prices", "promos", "reviews", "gallery", "settings"].map(load)).then(function () {
    applySettings();
    DATA.services = visible(DATA.services);
    fillStatic();
    render();
    window.addEventListener("hashchange", render);
  });
})();
