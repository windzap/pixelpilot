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
  function val(f, n) { var el = f.elements[n]; return el ? el.value.trim() : ""; }
  document.querySelectorAll("form[data-lead]").forEach(function (f) {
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
        fetch(FORM_ENDPOINT, { method: "POST", headers: { "Content-Type": "application/json" }, body: JSON.stringify(data) })
          .then(function (r) { if (!r.ok) throw 0; f.reset(); say(thanks); })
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
  });
})();
