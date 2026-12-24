// Shared behaviour for every line page.
// Loaded by each page in public/lines/. Everything here is optional-by-design:
// a page without the markup a feature needs simply doesn't get that feature,
// so this file is safe to include on any line page from the start.

// Evidence filter on the generation spine.
// Reads data-conf="doc|part|tree" off each .gen and hides the rest.
// "Partly sourced" deliberately appears under BOTH "Documented" and
// "Needs proof" — it is genuinely both.
(function () {
  var spine = document.getElementById("spine");
  var buttons = Array.prototype.slice.call(document.querySelectorAll(".seg button"));
  if (!spine || !buttons.length) return;

  function apply(mode) {
    var gens = spine.querySelectorAll(".gen");
    for (var i = 0; i < gens.length; i++) {
      var c = gens[i].getAttribute("data-conf");
      var show =
        mode === "all" ||
        (mode === "doc" && (c === "doc" || c === "part")) ||
        (mode === "tree" && (c === "tree" || c === "part"));
      gens[i].classList.toggle("hushed", !show);
    }
    buttons.forEach(function (b) {
      b.setAttribute("aria-pressed", b.getAttribute("data-f") === mode ? "true" : "false");
    });
  }

  buttons.forEach(function (b) {
    b.addEventListener("click", function () {
      apply(b.getAttribute("data-f"));
    });
  });
})();

// Section nav: mark the section currently being read.
// The nav links already carry a transparent bottom border for this; without
// it the underline was dead styling.
//
// Deliberately a scroll handler rather than an IntersectionObserver: the
// "current" section is the last one whose top has passed under the sticky
// nav, which is a position question, not a visibility one. Reading it
// directly is simpler than deriving it from intersection events, and it
// gives the right answer for the final section, which is often too short to
// ever fill an observer's band.
(function () {
  var nav = document.querySelector(".nav");
  if (!nav) return;

  var links = {};
  var ids = [];
  Array.prototype.forEach.call(nav.querySelectorAll('a[href^="#"]'), function (a) {
    var id = a.getAttribute("href").slice(1);
    if (document.getElementById(id)) {
      links[id] = a;
      ids.push(id);
    }
  });
  if (!ids.length) return;

  var current = null;

  function update() {
    // The line just under the sticky nav. Whatever section owns this line is
    // what the reader is looking at.
    var line = nav.getBoundingClientRect().bottom + 1;
    var found = null;

    for (var i = 0; i < ids.length; i++) {
      if (document.getElementById(ids[i]).getBoundingClientRect().top <= line) {
        found = ids[i];
      }
    }
    // Past the bottom of the page, the last section wins even if it never
    // reached the line.
    if (window.innerHeight + window.scrollY >= document.body.scrollHeight - 2) {
      found = ids[ids.length - 1];
    }
    if (found === current) return;

    if (current && links[current]) {
      links[current].style.borderBottomColor = "";
      links[current].style.color = "";
      links[current].removeAttribute("aria-current");
    }
    current = found;
    if (current) {
      links[current].style.borderBottomColor = "currentColor";
      links[current].style.color = "var(--ink)";
      links[current].setAttribute("aria-current", "true");
    }
  }

  var queued = false;
  function onScroll() {
    if (queued) return;
    queued = true;
    requestAnimationFrame(function () {
      queued = false;
      update();
    });
  }

  addEventListener("scroll", onScroll, { passive: true });
  addEventListener("resize", onScroll);
  update();
})();

// ---------------------------------------------------------------------------
// People: every person named on a page gets an address (#p-their-name), so the
// tree and the name search on the home page can go straight to them.
// ---------------------------------------------------------------------------
var Family = (function () {
  function slug(s) {
    return s
      .normalize("NFD")
      .replace(/[\u0300-\u036f]/g, "")
      .toLowerCase()
      .replace(/[^a-z0-9]+/g, "-")
      .replace(/^-|-$/g, "")
      .slice(0, 80);
  }

  // The name itself, without the small print that sits inside the same element.
  function nameOf(el) {
    var copy = el.cloneNode(true);
    Array.prototype.forEach.call(copy.querySelectorAll("small,.alt,.yr"), function (x) {
      x.remove();
    });
    return copy.textContent.replace(/\s+/g, " ").trim();
  }

  function people(root) {
    var found = [];
    var used = {};
    function add(el, name, detail) {
      if (!name) return;
      var id = el.id || "p-" + slug(name);
      if (used[id]) return;
      used[id] = true;
      el.id = id;
      found.push({ id: id, name: name, detail: detail, el: el });
    }
    function each(selector, fn) {
      Array.prototype.forEach.call(root.querySelectorAll(selector), fn);
    }
    function text(el, selector) {
      var x = el.querySelector(selector);
      return x ? x.textContent.replace(/\s+/g, " ").trim() : "";
    }
    each(".gen", function (el) {
      add(el, nameOf(el.querySelector("h3")), text(el, ".gen-num") + " · " + text(el, ".dates"));
    });
    each(".bro", function (el) {
      add(el, nameOf(el.querySelector("h3")), text(el, ".eyebrow"));
    });
    each(".lineblock li", function (el) {
      add(el, nameOf(el.querySelector("b")), text(el, ".yr"));
    });
    each(".kin li", function (el) {
      add(el, nameOf(el.querySelector("span")), text(el, "span:last-child"));
    });
    each("table.graves tbody tr", function (el) {
      add(el, nameOf(el.querySelector(".n")), text(el, ".d") + " · grave");
    });
    return found;
  }

  function el(tag, attrs, children) {
    var node = document.createElement(tag);
    Object.keys(attrs || {}).forEach(function (k) {
      if (k === "text") node.textContent = attrs[k];
      else if (k.slice(0, 2) === "on") node.addEventListener(k.slice(2), attrs[k]);
      else if (attrs[k] !== false) node.setAttribute(k, attrs[k] === true ? "" : attrs[k]);
    });
    (children || []).forEach(function (c) {
      if (c) node.append(c);
    });
    return node;
  }

  return { slug: slug, people: people, el: el, here: people(document) };
})();

// Name search on the home page. It reads the line pages themselves, so a person
// added to a page is findable without keeping a second list.
(function () {
  var box = document.getElementById("find-name");
  var list = document.getElementById("find-results");
  if (!box || !list) return;
  var el = Family.el;
  var all = null;
  var pages = Array.prototype.map.call(document.querySelectorAll("a.door"), function (a) {
    return { url: a.getAttribute("href"), title: a.querySelector("h2").textContent };
  });

  function load() {
    all = all || Promise.all(
      pages.map(function (p) {
        return fetch(p.url)
          .then(function (r) {
            if (!r.ok) throw new Error(r.status);
            return r.text();
          })
          .then(function (html) {
            var doc = new DOMParser().parseFromString(html, "text/html");
            return Family.people(doc).map(function (x) {
              return { name: x.name, detail: x.detail, page: p.title, href: p.url + "#" + x.id };
            });
          });
      })
    ).then(function (lists) {
      return [].concat.apply([], lists);
    });
    return all;
  }

  function show() {
    var words = Family.slug(box.value).split("-").filter(Boolean);
    if (!words.length) {
      list.textContent = "";
      return;
    }
    load().then(
      function (everyone) {
        var hits = everyone.filter(function (x) {
          var name = Family.slug(x.name + " " + x.detail);
          return words.every(function (w) {
            return ("-" + name).indexOf("-" + w) >= 0;
          });
        });
        list.textContent = "";
        hits.slice(0, 12).forEach(function (x) {
          list.append(
            el("li", {}, [el("a", { href: x.href }, [el("b", { text: x.name }), el("span", { text: x.detail + " · " + x.page })])])
          );
        });
        if (!hits.length) {
          list.append(el("li", { class: "none", text: "No one by that name yet. You can add them below." }));
        }
      },
      function () {
        all = null;
        list.textContent = "";
        list.append(el("li", { class: "none", text: "The search did not load. Please try again." }));
      }
    );
  }
  box.addEventListener("input", show);
})();

// ---------------------------------------------------------------------------
// Notes: relatives can comment, correct or add information beside any section
// or person. Everything a visitor typed is put on the page as plain text.
// ---------------------------------------------------------------------------
(function () {
  var el = Family.el;
  var page = document.body.getAttribute("data-page");
  if (!page) return;

  var KIND = { comment: "Comment", correction: "Correction", information: "New information" };
  var editor = false;
  var spots = {};
  var recent = document.getElementById("recent-notes");

  function memory(key, value) {
    try {
      if (value === undefined) return localStorage.getItem(key) || "";
      localStorage.setItem(key, value);
    } catch (e) {
      /* private browsing: the site still works, it just forgets your name */
    }
    return "";
  }

  function send(data) {
    return fetch("/api/notes", {
      method: "POST",
      headers: { "Content-Type": "application/json" },
      body: JSON.stringify(data),
    }).then(function (r) {
      return r.json().then(function (answer) {
        if (!r.ok) throw new Error(answer.error);
        return answer;
      });
    });
  }

  function when(iso) {
    return new Date(iso).toLocaleDateString(undefined, { day: "numeric", month: "long", year: "numeric" });
  }

  function noteCard(note, changed) {
    var key = memory("note-key-" + note.id);
    var problem = el("p", { class: "note-problem", role: "alert" });
    function act(data) {
      send(data).then(changed, function (e) {
        problem.textContent = e.message || "That did not work. Please try again.";
      });
    }
    return el("li", { class: "note" + (note.done ? " done" : "") }, [
      el("p", { class: "note-head" }, [
        el("b", { text: note.name }),
        el("span", { text: KIND[note.kind] + " · " + when(note.at) + (note.done ? " · added to the page" : "") }),
      ]),
      el("p", { class: "note-text", text: note.text }),
      note.source ? el("p", { class: "note-source", text: "How they know: " + note.source }) : null,
      editor || key
        ? el("p", { class: "note-tools" }, [
            editor
              ? el("button", {
                  type: "button",
                  text: note.done ? "Mark as not added yet" : "Mark as added to the page",
                  onclick: function () {
                    act({ op: "done", id: note.id, done: !note.done });
                  },
                })
              : null,
            el("button", {
              type: "button",
              text: "Remove",
              onclick: function () {
                if (confirm("Remove this note?")) act({ op: "remove", id: note.id, key: key });
              },
            }),
          ])
        : null,
      problem,
    ]);
  }

  var count = 0;
  function form(spot, saved) {
    var n = "note-" + ++count;
    var status = el("p", { class: "note-problem", role: "alert" });
    var button = el("button", { type: "submit", class: "primary", text: "Save" });
    var about = spot.open ? el("input", { id: n + "-about", maxlength: 160, autocomplete: "off" }) : null;
    var name = el("input", { id: n + "-name", required: true, maxlength: 80, autocomplete: "name", value: memory("note-name") });
    var text = el("textarea", { id: n + "-text", required: true, maxlength: 4000, rows: 4 });
    var source = el("input", { id: n + "-source", maxlength: 400, autocomplete: "off" });
    var kinds = Object.keys(KIND).map(function (k, i) {
      return el("label", {}, [
        el("input", { type: "radio", name: n + "-kind", value: k, checked: spot.open ? k === "information" : i === 0 }),
        " " + KIND[k],
      ]);
    });
    function field(id, label, input) {
      return el("p", {}, [el("label", { for: id, text: label }), input]);
    }
    var f = el("form", { class: "note-form" }, [
      el("fieldset", {}, [el("legend", { text: "What is it?" })].concat(kinds)),
      about ? field(n + "-about", "Who or what is it about?", about) : null,
      field(n + "-text", "Your note", text),
      field(n + "-source", "How do you know? (optional: “Mom told me”, a Bible page, a photo)", source),
      field(n + "-name", "Your name", name),
      el("p", { class: "note-actions" }, [button, el("span", { text: "Everyone with the family password can read it." })]),
      status,
    ]);
    f.addEventListener("submit", function (e) {
      e.preventDefault();
      button.disabled = true;
      status.textContent = "";
      send({
        op: "add",
        page: page,
        spot: spot.id,
        about: about ? about.value : spot.label,
        kind: f.querySelector("input[type=radio]:checked").value,
        name: name.value,
        text: text.value,
        source: source.value,
      }).then(
        function (answer) {
          memory("note-name", answer.note.name);
          memory("note-key-" + answer.note.id, answer.key);
          saved();
        },
        function (e) {
          button.disabled = false;
          status.textContent = (e.message || "It was not saved.") + " Your note is still here.";
        }
      );
    });
    return f;
  }

  function attach(id, label, place) {
    var spot = { id: id, label: label, open: id === "" };
    var panel = el("div", { class: "note-panel", hidden: true });
    var toggle = el("button", { type: "button", class: "note-toggle", "aria-expanded": "false" });
    var list = el("ul", { class: "note-list" });
    var thanks = el("p", { class: "note-thanks", role: "status" });
    var mine = [];
    function open(yes) {
      panel.hidden = !yes;
      toggle.setAttribute("aria-expanded", String(yes));
      if (yes && !panel.querySelector("form")) {
        panel.append(
          form(spot, function () {
            panel.querySelector("form").remove();
            open(false);
            thanks.textContent = "Saved. Thank you.";
            refresh().then(function () {
              toggle.focus();
            });
          })
        );
      }
    }
    toggle.addEventListener("click", function () {
      thanks.textContent = "";
      open(toggle.getAttribute("aria-expanded") !== "true");
    });
    spot.draw = function (notes) {
      mine = notes;
      list.textContent = "";
      mine.forEach(function (note) {
        list.append(noteCard(note, refresh));
      });
      toggle.textContent = spot.open ? "Add something new" : mine.length ? "Add to this" : "Comment or add to this";
      toggle.setAttribute("aria-label", toggle.textContent + ": " + label);
    };
    place(el("div", { class: "notes" }, [list, thanks, toggle, panel]));
    spots[id] = spot;
  }

  function build() {
    Array.prototype.forEach.call(document.querySelectorAll("section[id] > .sec-head"), function (head) {
      var section = head.parentNode;
      if (section.querySelector("[data-notes-open]") || section.hasAttribute("data-no-notes")) return;
      attach(section.id, head.querySelector("h2").textContent, function (box) {
        section.append(box);
      });
    });
    Family.here.forEach(function (person) {
      if (person.el.matches(".gen")) {
        attach(person.id, person.name, function (box) {
          person.el.querySelector(".gen-body").append(box);
        });
      } else if (person.el.matches(".bro, .lineblock li")) {
        attach(person.id, person.name, function (box) {
          person.el.append(box);
        });
      }
    });
    var open = document.querySelector("[data-notes-open]");
    if (open) attach("", "anything not on the site yet", function (box) { open.append(box); });
  }

  function draw(notes) {
    var homeless = [];
    Object.keys(spots).forEach(function (id) {
      spots[id].draw(notes.filter(function (n) { return n.page === page && n.spot === id && n.spot !== ""; }));
    });
    notes.forEach(function (n) {
      if (n.page === page && !(n.spot && spots[n.spot])) homeless.push(n);
    });
    if (spots[""]) {
      spots[""].draw(homeless);
    } else {
      // A note whose person or section has since been renamed is still shown.
      var old = document.getElementById("other-notes");
      if (old) old.remove();
      if (homeless.length) {
        document.querySelector("footer").before(
          el("section", { id: "other-notes" }, [
            el("div", { class: "sec-head" }, [el("h2", { text: "Other notes on this page" })]),
            el("ul", { class: "note-list" }, homeless.map(function (n) { return noteCard(n, refresh); })),
          ])
        );
      }
    }
    if (recent) {
      recent.textContent = "";
      notes.slice(-8).reverse().forEach(function (n) {
        var where = (n.page === "home" ? "/" : "/" + n.page) + (n.spot ? "#" + n.spot : "#contribute");
        recent.append(
          el("li", {}, [
            el("a", { href: where }, [
              el("b", { text: n.about || "The family record" }),
              el("span", { text: n.name + " · " + KIND[n.kind] + " · " + when(n.at) }),
              el("em", { text: n.text.length > 140 ? n.text.slice(0, 140) + "…" : n.text }),
            ]),
          ])
        );
      });
      document.getElementById("recent").hidden = !notes.length;
    }
  }

  function refresh() {
    return fetch("/api/notes")
      .then(function (r) {
        if (!r.ok) throw new Error(r.status);
        return r.json();
      })
      .then(function (data) {
        if (!data.enabled) return;
        editor = data.editor;
        document.documentElement.classList.add("notes-on");
        if (!Object.keys(spots).length) build();
        draw(data.notes);
        jump();
      })
      .catch(function (e) {
        console.warn("Notes did not load:", e.message);
      });
  }

  // A link to a person arrives before that person has an address, and notes
  // push the page down, so go to the right place once each is ready.
  var jumped = false;
  function jump() {
    if (jumped) return;
    jumped = true;
    if (!location.hash) return;
    var target = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (target) target.scrollIntoView({ behavior: "instant" });
  }
  if (location.hash.slice(0, 3) === "#p-") {
    var person = document.getElementById(decodeURIComponent(location.hash.slice(1)));
    if (person) person.scrollIntoView({ behavior: "instant" });
  }
  refresh();
})();
