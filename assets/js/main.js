/* PixelPilot — word animations. Respects reduced motion; content stays readable without JS. */
(function () {
  var reduce = window.matchMedia("(prefers-reduced-motion: reduce)").matches;

  // 1. Split headings into words that rise in one after another.
  document.querySelectorAll("[data-split]").forEach(function (el) {
    var text = el.textContent.trim();
    el.setAttribute("aria-label", text);
    el.innerHTML = text.split(/\s+/).map(function (w, i) {
      return '<span class="w" aria-hidden="true"><span style="--i:' + i + '">' + w + "</span></span>";
    }).join(" ");
  });

  // 2. Reveal when scrolled into view.
  var targets = document.querySelectorAll("[data-split], .fade");
  if (reduce || !("IntersectionObserver" in window)) {
    targets.forEach(function (el) { el.classList.add("in"); });
  } else {
    var io = new IntersectionObserver(function (entries) {
      entries.forEach(function (e) {
        if (e.isIntersecting) { e.target.classList.add("in"); io.unobserve(e.target); }
      });
    }, { threshold: 0.2 });
    targets.forEach(function (el) { io.observe(el); });
  }

  // 3. Rotating word: Google, ChatGPT, Gemini, Google AI.
  if (reduce) return;
  document.querySelectorAll("[data-rotate]").forEach(function (box) {
    var items = box.children, i = 0;
    setInterval(function () {
      var cur = items[i], next = items[(i + 1) % items.length];
      cur.classList.remove("on"); cur.classList.add("out");
      next.classList.remove("out"); next.classList.add("on");
      setTimeout(function () { cur.classList.remove("out"); }, 600);
      i = (i + 1) % items.length;
    }, 2200);
  });
})();

/* Lead forms (free scan + monthly guides email).
   FORM_ENDPOINT: when set, details are POSTed there as JSON. Until then the form opens a ready-filled email,
   so nothing typed is lost. */
(function () {
  var FORM_ENDPOINT = "https://kampung-1.tail08d431.ts.net:8443/form";
  var TO = "hello@pixelpilot.my";
  /* every call gives up after 40 s, so a button never stays stuck on "Scanning…" */
  function post(url, opts) {
    if (!window.AbortController) return fetch(url, opts);
    var c = new AbortController(), t = setTimeout(function () { c.abort(); }, 40000);
    opts.signal = c.signal;
    return fetch(url, opts).then(function (r) { clearTimeout(t); return r; }, function (e) { clearTimeout(t); throw e; });
  }
  function val(f, n) { var el = f.elements[n]; return el ? el.value.trim() : ""; }
  /* Free scan step 2: we email a 6-digit code; the request only reaches us once it's typed in. */
  function askCode(f, id, email, thanks, say) {
    var box = document.createElement("div");
    box.className = "code-step";
    box.innerHTML = '<p class="code-lead">We sent a 6-digit code to <b></b>. Type it here to confirm your free scan.</p>' +
      '<div class="code-row"><input name="code" inputmode="numeric" autocomplete="one-time-code" maxlength="6" placeholder="123456" aria-label="6-digit code">' +
      '<button type="button" class="btn">Confirm</button></div>' +
      '<p class="code-help">It can take a minute. Not there? Check your Spam, Updates or Promotions tab, or <a href="#" data-back>change your email</a>.</p>';
    box.querySelector("b").textContent = email;
    var fields = Array.prototype.filter.call(f.children, function (c) { return !c.classList.contains("form-msg"); });
    fields.forEach(function (c) { c.hidden = true; });
    f.insertBefore(box, f.querySelector(".form-msg"));
    say("");
    var inp = box.querySelector("input"), ok = box.querySelector("button");
    inp.focus();
    function back() { box.remove(); fields.forEach(function (c) { c.hidden = false; }); }
    box.querySelector("[data-back]").addEventListener("click", function (e) { e.preventDefault(); back(); say(""); });
    function send() {
      var code = inp.value.replace(/\D/g, "");
      if (code.length !== 6) { say("The code has 6 digits.", true); return; }
      ok.disabled = true;
      post(FORM_ENDPOINT + "/verify", { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify({ id: id, code: code }) })
        .then(function (r) {
          if (r.ok) { back(); f.reset(); say(thanks); return; }
          return r.json().catch(function () { return {}; }).then(function (j) {
            if (r.status === 400) say("That code doesn't match. " + (j.left || "A few") + " tries left.", true);
            else { back(); say(r.status === 410 ? "That code expired. Please send the form again." : "Too many wrong codes. Please send the form again.", true); }
          });
        })
        .catch(function () { say("Sorry, that didn't send. Please email " + TO + ".", true); })
        .then(function () { ok.disabled = false; });
    }
    ok.addEventListener("click", send);
    inp.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); send(); } });
  }
  function bindLead(f) {
    var kind = f.getAttribute("data-lead"), msg = f.querySelector(".form-msg");
    function say(t, bad) { if (msg) { msg.textContent = t; msg.classList.toggle("bad", !!bad); } }
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var email = val(f, "email");
      if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email)) { say("Please check your email address.", true); return; }
      if (kind === "scan" && (!val(f, "website") || !val(f, "what"))) { say("Please add your website and what you sell.", true); return; }
      var data = { kind: kind, website: val(f, "website"), what: val(f, "what"), competitors: val(f, "competitors"),
                   email: email, page: location.pathname, company_url: val(f, "company_url") };
      var thanks = kind === "scan"
        ? "Thank you! We'll check your site by hand and email you within 2 working days."
        : "You're on the list. The next guide will reach your inbox.";
      if (FORM_ENDPOINT) {
        var btn = f.querySelector("button"); btn.disabled = true;
        post(FORM_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
          .then(function (r) {
            if (r.status === 429) { say("Too many tries. Please wait a few minutes, or email " + TO + ".", true); return; }
            if (!r.ok) throw 0;
            return r.json().then(function (j) {
              if (j.verify) { askCode(f, j.verify, email, thanks, say); return; }
              f.reset();
              if (j.confirm) say("Almost there: we've emailed you a link. Click it to confirm (check Updates or Promotions if it's not in your inbox).");
              else if (j.already) say("You're already on the list. The next guide will reach your inbox.");
              else say(thanks);
            });
          })
          .catch(function () { say("Sorry, that didn't send. Please email " + TO + ".", true); })
          .then(function () { btn.disabled = false; });
        return;
      }
      var subject = kind === "scan" ? "Free search scan" : "Monthly guides";
      var body = kind === "scan"
        ? "Website: " + data.website + "\nWhat we sell and where: " + data.what +
          (data.competitors ? "\nCompetitors: " + data.competitors : "") + "\nEmail: " + email
        : "Please add me to the monthly guides email: " + email;
      location.href = "mailto:" + TO + "?subject=" + encodeURIComponent(subject) + "&body=" + encodeURIComponent(body);
      say("Your email app should open with everything filled in. Just press send. If nothing opens, email " + TO + ".");
    });
  }
  document.querySelectorAll("form[data-lead]").forEach(bindLead);

  /* Instant scan: one homepage, ~10 seconds, shown right on the page. The full hand-checked scan is offered after. */
  function el(tag, cls, text) { var e = document.createElement(tag); if (cls) e.className = cls; if (text != null) e.textContent = text; return e; }
  function showResult(out, r, site) {
    out.innerHTML = ""; out.hidden = false; out.classList.add("is-result");
    out.setAttribute("aria-label", "Your instant scan result");
    var top = el("div", "sc-top"); top.appendChild(el("span", "", "Instant scan · homepage")); top.appendChild(el("span", "", r.site)); out.appendChild(top);
    var band = r.score >= 80 ? "good" : r.score >= 50 ? "mid" : "low";
    var big = el("div", "sc-score " + band);
    big.appendChild(el("b", "", String(r.score)));
    big.appendChild(el("span", "", band === "good" ? "/100 · solid basics. The next gains are in content and AI answers."
      : band === "mid" ? "/100 · a few basics are holding you back." : "/100 · the basics need work first. Good news: they're fixable."));
    out.appendChild(big);
    var pv = el("div", "sc-preview");
    pv.appendChild(el("span", "sc-lbl", "How Google may show your homepage"));
    pv.appendChild(el("i", "", r.preview.url));
    pv.appendChild(el("b", r.preview.title_missing ? "miss" : "", r.preview.title_missing ? "(no page title: Google will make one up)" : r.preview.title));
    pv.appendChild(el("p", r.preview.desc_missing ? "miss" : "", r.preview.desc_missing ? "(no description: Google picks random text from the page)" : r.preview.desc));
    out.appendChild(pv);
    var ul = el("ul", "sc-checks");
    r.checks.slice().sort(function (a, b) { return a.ok - b.ok; }).forEach(function (c) {
      var li = el("li", c.ok ? "ok" : "no"); li.appendChild(el("span", "", c.ok ? "✓" : "✗")); li.appendChild(document.createTextNode(c.label)); ul.appendChild(li);
    });
    out.appendChild(ul);
    if (r.fixes.length) {
      var ol = el("ol", "sc-fix");
      r.fixes.slice(0, 3).forEach(function (x) { var li = el("li"); li.appendChild(el("b", "", x.what + " ")); li.appendChild(document.createTextNode(x.fix)); ol.appendChild(li); });
      out.appendChild(ol);
    }
    out.appendChild(el("p", "sc-foot", "Not checked here: " + r.not_checked.join(" · ") + ". The full scan covers these, checked by a person."));
    var full = out.getAttribute("data-full");
    if (full) {                              /* free-scan page: full form is right below */
      var f2 = document.querySelector(full + " ~ form[data-lead]");
      if (f2 && f2.elements.website) f2.elements.website.value = site;
      var go = el("a", "btn sc-go", "Get the full scan ↓"); go.href = full; out.appendChild(go);
    } else {                                 /* homepage: ask right here */
      var f = el("form", "lead-form mini-lead"); f.setAttribute("data-lead", "scan"); f.noValidate = true;
      f.innerHTML = '<p class="mini-h">Want the full scan, checked by a person?</p>' +
        '<input class="hp" name="company_url" type="text" tabindex="-1" autocomplete="off" aria-hidden="true">' +
        '<input type="hidden" name="website">' +
        '<input name="what" type="text" placeholder="What you sell, and where" aria-label="What you sell, and where" required>' +
        '<input name="email" type="email" placeholder="Your email" aria-label="Email" required>' +
        '<button class="btn" type="submit">Send me the full scan</button>' +
        '<p class="form-msg" role="status" aria-live="polite"></p>';
      f.elements.website.value = site;
      out.appendChild(f); bindLead(f);
    }
    if (out.getBoundingClientRect().top > window.innerHeight * 0.6) out.scrollIntoView({ behavior: "smooth", block: "start" });
    out.focus({ preventScroll: true });
  }
  document.querySelectorAll("form[data-instant]").forEach(function (f) {
    var msg = f.querySelector(".form-msg"), btn = f.querySelector("button");
    var out = f.parentNode.parentNode.querySelector("[data-instant-out]") || document.querySelector("[data-instant-out]");
    function say(t, bad) { msg.textContent = t; msg.classList.toggle("bad", !!bad); }
    f.addEventListener("submit", function (ev) {
      ev.preventDefault();
      var site = val(f, "website");
      if (!/^(https?:\/\/)?[^\s\/]+\.[^\s\/]{2,}/i.test(site)) { say("Please type your website, e.g. yourbusiness.com.my", true); return; }
      btn.disabled = true; var label = btn.textContent; btn.textContent = "Scanning…";
      say("Looking at your homepage. This takes about 10 seconds.");
      post(FORM_ENDPOINT + "/scan", { method: "POST", headers: { "Content-Type": "application/json" },
        body: JSON.stringify({ website: site, company_url: val(f, "company_url") }) })
        .then(function (r) {
          if (r.status === 429) throw "Please wait a minute before the next scan.";
          if (!r.ok) throw "The scanner is busy right now. Please try again in a few minutes.";
          return r.json();
        })
        .then(function (r) {
          if (!r.ok) { say(r.error, true); return; }
          say(""); showResult(out, r, site);
        })
        .catch(function (e) { say(typeof e === "string" ? e : "Sorry, the scan didn't run. Please try again, or email " + TO + ".", true); })
        .then(function () { btn.disabled = false; btn.textContent = label; });
    });
  });
})();
