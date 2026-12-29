/* Phantom website script.
   No tracking, no cookies, no storage: nothing a visitor types is kept by this site. */
(function () {
  "use strict";

  /* ==================================================================
     SETTINGS: the two things you may need to change.
     ================================================================== */

  // The address the enquiry form writes to (email app) and names in its messages.
  // The same address also appears as plain text in the HTML pages: see README.md.
  var CONTACT_EMAIL = "mayank@thephantom.in";

  // Where the enquiry form sends its data.
  //   ""                 -> the visitor's email app opens with the enquiry written out (default)
  //   "https://..."      -> the form POSTs JSON there: {name, email, phone, company, service,
  //                         budget, message, page, submitted_at}. See README.md.
  var FORM_ENDPOINT = "";

  /* ================================================================== */

  var reduceMotion = !!(window.matchMedia && window.matchMedia("(prefers-reduced-motion: reduce)").matches);

  function scrollToEl(el, block) {
    if (el) el.scrollIntoView({ behavior: reduceMotion ? "auto" : "smooth", block: block || "start" });
  }

  // Footer year
  var year = String(new Date().getFullYear());
  document.querySelectorAll("[data-year]").forEach(function (el) { el.textContent = year; });

  var form = document.getElementById("enquiry");
  var serviceNote = document.getElementById("n-service");

  /* ------------------------------------------------------ quick check */
  var check = document.getElementById("check");
  if (check) {
    check.hidden = false; // the check needs JavaScript, so it stays hidden without it

    var questions = Array.prototype.slice.call(check.querySelectorAll(".q"));
    var idle = check.querySelector("[data-idle]");
    var results = Array.prototype.slice.call(check.querySelectorAll("[data-result]"));
    var useBtn = check.querySelector("[data-use]");
    var ORDER = ["ads", "product", "agents", "automation"]; // ties go to whichever a lead meets first
    var current = null;

    var evaluate = function () {
      var score = { ads: 0, product: 0, agents: 0, automation: 0 };
      var answered = 0;
      questions.forEach(function (q) {
        var picked = q.querySelector("input:checked");
        if (!picked) return;
        answered += 1;
        if (picked.value === q.getAttribute("data-flag")) score[q.getAttribute("data-area")] += 1;
      });
      var best = null;
      ORDER.forEach(function (k) {
        if (score[k] > 0 && (best === null || score[k] > score[best])) best = k;
      });
      if (best === null && answered === questions.length) best = "none";
      current = best;
      idle.hidden = best !== null;
      results.forEach(function (r) { r.hidden = r.getAttribute("data-result") !== best; });
      useBtn.hidden = best === null;
    };

    check.addEventListener("change", function (e) {
      if (e.target && e.target.type === "radio") evaluate();
    });

    useBtn.addEventListener("click", function () {
      if (!current || !form) return;
      var r = check.querySelector('[data-result="' + current + '"]');
      var service = r ? r.getAttribute("data-service") : "";
      var select = form.elements.namedItem("service");
      if (select && service) {
        select.value = service;
        if (serviceNote) serviceNote.hidden = false;
      }
      scrollToEl(document.getElementById("contact"));
      var heading = document.getElementById("contact-title");
      if (heading) heading.focus({ preventScroll: true });
    });
  }

  /* --------------------------------------------------- enquiry form */
  if (!form) return;
  form.noValidate = true; // we show our own messages; without JavaScript the browser's own checks apply

  function field(name) { return form.elements.namedItem(name); }
  var statusBox = document.getElementById("form-status");
  var summary = document.getElementById("error-summary");
  var note = document.getElementById("form-note");
  var submitBtn = form.querySelector('button[type="submit"]');

  if (FORM_ENDPOINT && note) {
    note.textContent = "Your enquiry goes straight to Team Phantom. This website keeps no copy.";
  }
  var service = field("service");
  if (service && serviceNote) service.addEventListener("change", function () { serviceNote.hidden = true; });

  var EMAIL_RE = /^[^\s@]+@[^\s@]+\.[^\s@]{2,}$/;
  var rules = {
    name: function (v) { return v.trim() ? "" : "Please tell us your name."; },
    email: function (v) {
      v = v.trim();
      if (!v) return "We need an email address to reply to.";
      if (v.indexOf("@") === -1) return "That email address is missing an @.";
      return EMAIL_RE.test(v) ? "" : "That email address looks incomplete. Check the part after the @.";
    },
    phone: function (v) {
      if (!v.trim()) return "";
      var digits = v.replace(/\D/g, "").length;
      if (digits < 10) return "That number looks too short. Check it, or leave the field empty.";
      if (digits > 15) return "That number looks too long. Check it, or leave the field empty.";
      return "";
    },
    message: function (v) { return v.trim() ? "" : "A line or two about what’s stuck, please."; },
    consent: function (v, el) { return el.checked ? "" : "Please tick this box so we can reply to you."; }
  };
  var names = Object.keys(rules);
  var attempted = false;

  function messageFor(name) {
    var el = field(name);
    return rules[name](el.value || "", el);
  }
  function show(name, msg) {
    var el = field(name);
    var err = document.getElementById("e-" + name);
    if (msg) {
      el.setAttribute("aria-invalid", "true");
      err.textContent = msg;
      err.hidden = false;
    } else {
      el.removeAttribute("aria-invalid");
      err.textContent = "";
      err.hidden = true;
    }
  }
  function anyErrors() { return names.some(function (n) { return !!messageFor(n); }); }

  names.forEach(function (name) {
    var el = field(name);
    var live = function () {
      if (!attempted) return;
      show(name, messageFor(name));
      if (!anyErrors()) summary.hidden = true;
    };
    el.addEventListener(el.type === "checkbox" ? "change" : "input", live);
    if (el.type !== "checkbox") {
      // check a field when the visitor leaves it, but only once they have typed something
      el.addEventListener("blur", function () { if (attempted || el.value.trim()) show(name, messageFor(name)); });
    }
  });

  function collect() {
    function v(n) { var el = field(n); return el ? String(el.value || "").trim() : ""; }
    return {
      name: v("name"),
      email: v("email"),
      phone: v("phone"),
      company: v("company"),
      service: v("service"),
      budget: v("budget"),
      message: v("message"),
      page: window.location.href,
      submitted_at: new Date().toISOString()
    };
  }

  function mailLink() {
    var a = document.createElement("a");
    a.href = "mailto:" + CONTACT_EMAIL;
    a.textContent = CONTACT_EMAIL;
    return a;
  }

  // Status messages are built from text nodes only: nothing the visitor typed is put into HTML.
  function showStatus(kind, parts, copyText) {
    statusBox.textContent = "";
    statusBox.classList.toggle("is-error", kind === "error");
    var p = document.createElement("p");
    parts.forEach(function (part) {
      p.appendChild(typeof part === "string" ? document.createTextNode(part) : part);
    });
    statusBox.appendChild(p);
    if (copyText && navigator.clipboard && window.isSecureContext) {
      var p2 = document.createElement("p");
      var b = document.createElement("button");
      b.type = "button";
      b.className = "linkish";
      b.textContent = "Copy the enquiry instead";
      b.addEventListener("click", function () {
        navigator.clipboard.writeText(copyText).then(function () {
          b.textContent = "Copied. Paste it into an email to " + CONTACT_EMAIL + ".";
        }, function () {
          b.textContent = "Copying didn’t work. Please write to " + CONTACT_EMAIL + ".";
        });
      });
      p2.appendChild(b);
      statusBox.appendChild(p2);
    }
    statusBox.hidden = false;
    statusBox.focus({ preventScroll: true });
    scrollToEl(statusBox, "center");
  }

  function emailBody(d) {
    var lines = ["Name: " + d.name, "Email: " + d.email];
    if (d.phone) lines.push("Phone: " + d.phone);
    if (d.company) lines.push("Company: " + d.company);
    if (d.service) lines.push("Service: " + d.service);
    if (d.budget) lines.push("Budget: " + d.budget);
    lines.push("", "Message:", d.message.replace(/\r?\n/g, "\r\n"), "", "Sent from the enquiry form on thephantom.in");
    return lines.join("\r\n");
  }

  function openEmailApp(d) {
    var topic = d.service && d.service !== "Not sure yet" ? d.service : "General";
    var subject = "Enquiry — " + topic;
    var body = emailBody(d);
    showStatus("info", [
      "Your email app should now be open with your enquiry ready. Press send there to reach us. If nothing opened, write to ",
      mailLink(), "."
    ], "To: " + CONTACT_EMAIL + "\r\nSubject: " + subject + "\r\n\r\n" + body);
    window.location.href = "mailto:" + CONTACT_EMAIL + "?subject=" + encodeURIComponent(subject) +
      "&body=" + encodeURIComponent(body);
  }

  function sendToEndpoint(d) {
    var label = submitBtn.textContent;
    submitBtn.disabled = true;
    submitBtn.textContent = "Sending your enquiry…";
    var ctrl = typeof AbortController === "function" ? new AbortController() : null;
    var timer = ctrl ? setTimeout(function () { ctrl.abort(); }, 15000) : null;
    var done = function () {
      if (timer) clearTimeout(timer);
      submitBtn.disabled = false;
      submitBtn.textContent = label;
    };
    fetch(FORM_ENDPOINT, {
      method: "POST",
      headers: { "Content-Type": "application/json", "Accept": "application/json" },
      body: JSON.stringify(d),
      credentials: "omit",
      signal: ctrl ? ctrl.signal : undefined
    }).then(function (res) {
      if (!res.ok) throw new Error("HTTP " + res.status);
      done();
      form.reset();
      attempted = false;
      if (serviceNote) serviceNote.hidden = true;
      showStatus("ok", ["Thank you. Your enquiry is with Team Phantom, and you’ll get a reply within one working day."]);
    }).catch(function () {
      done();
      showStatus("error", ["That didn’t go through. Please try again, or email ", mailLink(), "."]);
    });
  }

  form.addEventListener("submit", function (e) {
    e.preventDefault();
    attempted = true;
    statusBox.hidden = true;

    // Honeypot: people never see this field, so only a bot fills it. Say thanks and send nothing.
    var trap = field("website");
    if (trap && trap.value) {
      form.reset();
      showStatus("ok", ["Thank you. Your enquiry is with Team Phantom, and you’ll get a reply within one working day."]);
      return;
    }

    var firstBad = null;
    names.forEach(function (n) {
      var msg = messageFor(n);
      show(n, msg);
      if (msg && !firstBad) firstBad = field(n);
    });
    if (firstBad) {
      summary.hidden = false;
      firstBad.focus();
      return;
    }
    summary.hidden = true;

    var data = collect();
    if (FORM_ENDPOINT) sendToEndpoint(data);
    else openEmailApp(data);
  });
})();
