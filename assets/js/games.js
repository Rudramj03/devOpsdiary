/* ==========================================================================
   DevOps Diary — the arcade
   Seven vanilla-JS games. Each init() is a no-op when its markup is absent.
   ========================================================================== */

(function () {
  "use strict";

  function $(sel, root) { return (root || document).querySelector(sel); }
  function $$(sel, root) { return Array.prototype.slice.call((root || document).querySelectorAll(sel)); }
  function el(tag, cls, text) {
    var n = document.createElement(tag);
    if (cls) n.className = cls;
    if (text != null) n.textContent = text;
    return n;
  }
  function shuffle(arr) {
    var a = arr.slice();
    for (var i = a.length - 1; i > 0; i--) {
      var j = Math.floor(Math.random() * (i + 1));
      var t = a[i]; a[i] = a[j]; a[j] = t;
    }
    return a;
  }
  function say(node, text, kind) {
    if (!node) return;
    node.textContent = text;
    if (kind) { node.setAttribute("data-kind", kind); } else { node.removeAttribute("data-kind"); }
  }

  /* =======================================================================
     GAME 01 — Pipeline Builder
     ======================================================================= */

  var PIPELINE = [
    { id: "checkout", label: "checkout code", note: "Nothing can happen before the runner has the commit." },
    { id: "build", label: "install deps & build", note: "Compile once, reuse the same artifact everywhere after this." },
    { id: "test", label: "run automated tests", note: "Test the build you just made, before you spend money packaging it." },
    { id: "scan", label: "scan deps & secrets", note: "Cheap checks belong before you ship, not after users are exposed." },
    { id: "image", label: "build container image", note: "Package the tested build into an immutable image." },
    { id: "push", label: "push image to registry", note: "You can only push an image that exists." },
    { id: "staging", label: "deploy to staging + smoke test", note: "Prove it starts and answers /health somewhere harmless first." },
    { id: "prod", label: "canary to production", note: "Last step, smallest blast radius, easiest rollback." }
  ];

  var PIPELINE_TRAPS = {
    "scan-after-prod": "Your scanner found a leaked API key — in production, 40 minutes after real users started hitting it. Scans are cheap: run them before the deploy.",
    "test-after-image": "You built and pushed an image, then discovered the tests fail. You just paid for packaging a broken build.",
    "push-before-image": "You cannot push an image you have not built yet. The registry has nothing to receive.",
    "prod-before-staging": "Production found the bug that staging was supposed to find. Staging exists so users are not your smoke test."
  };

  function initPipeline() {
    var tray = $("[data-pipeline-tray]");
    var slotBox = $("[data-pipeline-slots]");
    if (!tray || !slotBox) return;
    var msg = $("[data-pipeline-msg]");
    var score = $("[data-pipeline-score]");
    var picked = null;

    function build() {
      tray.innerHTML = "";
      slotBox.innerHTML = "";
      picked = null;
      say(msg, "");
      if (score) score.textContent = "0";

      shuffle(PIPELINE).forEach(function (stage) {
        tray.appendChild(makePiece(stage));
      });

      PIPELINE.forEach(function (_, i) {
        var slot = el("div", "slot");
        slot.setAttribute("data-slot", String(i));
        slot.appendChild(el("span", "slot__n", String(i + 1).padStart(2, "0")));
        slot.addEventListener("dragover", function (e) { e.preventDefault(); slot.classList.add("is-over"); });
        slot.addEventListener("dragleave", function () { slot.classList.remove("is-over"); });
        slot.addEventListener("drop", function (e) {
          e.preventDefault();
          slot.classList.remove("is-over");
          var id = e.dataTransfer.getData("text/plain");
          var piece = document.getElementById("piece-" + id);
          if (piece) place(piece, slot);
        });
        slot.addEventListener("click", function () {
          if (picked) place(picked, slot);
        });
        slotBox.appendChild(slot);
      });
    }

    function makePiece(stage) {
      var p = el("button", "piece", stage.label);
      p.type = "button";
      p.id = "piece-" + stage.id;
      p.setAttribute("data-id", stage.id);
      p.draggable = true;
      p.addEventListener("dragstart", function (e) {
        e.dataTransfer.setData("text/plain", stage.id);
        p.classList.add("is-dragging");
      });
      p.addEventListener("dragend", function () { p.classList.remove("is-dragging"); });
      p.addEventListener("click", function (e) {
        e.stopPropagation();
        if (p.parentNode !== tray) {           /* already placed → take it back */
          p.classList.remove("is-placed");
          p.removeAttribute("aria-pressed");
          tray.appendChild(p);
          clearVerdicts();
          return;
        }
        if (picked === p) { picked = null; p.removeAttribute("aria-pressed"); return; }
        if (picked) picked.removeAttribute("aria-pressed");
        picked = p;
        p.setAttribute("aria-pressed", "true");
        var free = firstFreeSlot();
        if (free) place(p, free);
      });
      return p;
    }

    function firstFreeSlot() {
      return $$(".slot", slotBox).filter(function (s) { return !s.querySelector(".piece"); })[0];
    }

    function place(piece, slot) {
      var sitting = slot.querySelector(".piece");
      if (sitting && sitting !== piece) {
        sitting.classList.remove("is-placed");
        tray.appendChild(sitting);
      }
      piece.classList.add("is-placed");
      piece.removeAttribute("aria-pressed");
      slot.appendChild(piece);
      picked = null;
      clearVerdicts();
    }

    function clearVerdicts() {
      $$(".slot", slotBox).forEach(function (s) { s.removeAttribute("data-verdict"); });
      say(msg, "");
    }

    function positions() {
      var map = {};
      $$(".slot", slotBox).forEach(function (s, i) {
        var p = s.querySelector(".piece");
        if (p) map[p.getAttribute("data-id")] = i;
      });
      return map;
    }

    function check() {
      var slots = $$(".slot", slotBox);
      var right = 0, filled = 0;
      slots.forEach(function (s, i) {
        var p = s.querySelector(".piece");
        if (!p) return;
        filled += 1;
        var ok = p.getAttribute("data-id") === PIPELINE[i].id;
        s.setAttribute("data-verdict", ok ? "right" : "wrong");
        if (ok) right += 1;
      });
      if (score) score.textContent = String(right);

      if (filled < PIPELINE.length) {
        say(msg, "Place all eight stages first — " + (PIPELINE.length - filled) + " still in the tray.", "wrong");
        return;
      }
      if (right === PIPELINE.length) {
        say(msg, "All green. Commit to canary in eight stages, and every expensive step happens after a cheap one has vouched for it.", "right");
        return;
      }

      var p = positions();
      var trap = null;
      if (p.scan > p.prod) trap = PIPELINE_TRAPS["scan-after-prod"];
      else if (p.test > p.image) trap = PIPELINE_TRAPS["test-after-image"];
      else if (p.push < p.image) trap = PIPELINE_TRAPS["push-before-image"];
      else if (p.prod < p.staging) trap = PIPELINE_TRAPS["prod-before-staging"];

      var firstWrong = null;
      slots.forEach(function (s, i) {
        if (firstWrong === null && s.getAttribute("data-verdict") === "wrong") firstWrong = i;
      });
      say(msg, trap || ("Slot " + (firstWrong + 1) + " is the first one out of place. Hint: " + PIPELINE[firstWrong].note), "wrong");
    }

    $("[data-pipeline-check]").addEventListener("click", check);
    $("[data-pipeline-reset]").addEventListener("click", build);
    tray.addEventListener("dragover", function (e) { e.preventDefault(); });
    tray.addEventListener("drop", function (e) {
      e.preventDefault();
      var id = e.dataTransfer.getData("text/plain");
      var piece = document.getElementById("piece-" + id);
      if (piece) { piece.classList.remove("is-placed"); tray.appendChild(piece); clearVerdicts(); }
    });

    build();
  }

  /* =======================================================================
     GAME 02 — Terminal Trainer
     ======================================================================= */

  var TASKS = [
    { cat: "linux", task: "Show every file in the current folder — hidden ones included — with permissions and sizes.",
      accept: [/^ls\s+-(?=[a-z]*a)(?=[a-z]*l)[a-z]+$/i, /^ls\s+-l\s+-a$/i, /^ls\s+-a\s+-l$/i],
      answer: "ls -la", hint: "One command, two flags: long format and all files." },
    { cat: "linux", task: "Print the full path of the folder you are currently standing in.",
      accept: [/^pwd$/i], answer: "pwd", hint: "Three letters: print working directory." },
    { cat: "linux", task: "Follow the last 50 lines of /var/log/nginx/error.log live, as new lines arrive.",
      accept: [/^(?=.*tail)(?=.*f)(?=.*50)(?=.*error\.log).*$/i],
      answer: "tail -f -n 50 /var/log/nginx/error.log", hint: "tail, with the follow flag and a line count." },
    { cat: "linux", task: "Search this folder and everything under it for the text TODO, ignoring upper/lowercase.",
      accept: [/^(?=.*grep)(?=.*-[a-z]*r)(?=.*-?[a-z]*i)(?=.*todo).*$/i],
      answer: "grep -ri TODO .", hint: "grep with recursive and case-insensitive flags." },
    { cat: "linux", task: "Make the file deploy.sh executable so you can run ./deploy.sh.",
      accept: [/^chmod\s+(\+x|u\+x|a\+x|755|0755)\s+\.?\/?deploy\.sh$/i],
      answer: "chmod +x deploy.sh", hint: "chmod, and the x bit." },
    { cat: "linux", task: "Find out which process is listening on port 8080.",
      accept: [/^(?=.*(ss|lsof|netstat|fuser))(?=.*8080).*$/i],
      answer: "ss -ltnp | grep 8080", hint: "ss (or lsof) plus the port number." },
    { cat: "linux", task: "Show how much memory the machine has free, in human-readable units.",
      accept: [/^free\s+-[a-z]*h[a-z]*$/i, /^free$/i],
      answer: "free -h", hint: "Two words. The flag means human-readable." },
    { cat: "linux", task: "Show how full every mounted disk is, in GB rather than blocks.",
      accept: [/^df\s+-[a-z]*h[a-z]*$/i],
      answer: "df -h", hint: "Disk free, human-readable." },
    { cat: "linux", task: "Copy report.tar.gz from your laptop into /tmp on the server web-01 over SSH.",
      accept: [/^(?=.*scp)(?=.*report\.tar\.gz)(?=.*web-01)(?=.*\/tmp).*$/i, /^(?=.*rsync)(?=.*report\.tar\.gz)(?=.*web-01).*$/i],
      answer: "scp report.tar.gz web-01:/tmp/", hint: "scp source user@host:/path" },
    { cat: "linux", task: "Restart the nginx service using systemd.",
      accept: [/^(sudo\s+)?systemctl\s+restart\s+nginx(\.service)?$/i],
      answer: "sudo systemctl restart nginx", hint: "systemctl, then the verb, then the unit." },
    { cat: "linux", task: "Read the last 100 journal log lines belonging to the nginx unit.",
      accept: [/^(?=.*journalctl)(?=.*nginx).*$/i],
      answer: "journalctl -u nginx -n 100", hint: "journalctl -u <unit> -n <lines>" },
    { cat: "linux", task: "List files under /etc that were modified in the last 24 hours.",
      accept: [/^(?=.*find)(?=.*\/etc)(?=.*(mtime|mmin)).*$/i],
      answer: "find /etc -mtime -1", hint: "find <path> -mtime -1" },

    { cat: "git", task: "Create a branch called feat/cache and switch onto it, in one command.",
      accept: [/^git\s+(checkout\s+-b|switch\s+-c)\s+feat\/cache$/i],
      answer: "git switch -c feat/cache", hint: "switch -c, or the older checkout -b." },
    { cat: "git", task: "Stage every tracked change and commit it with the message: add redis cache",
      accept: [/^(?=.*git\s+commit)(?=.*-[a-z]*a)(?=.*add redis cache).*$/i],
      answer: "git commit -am \"add redis cache\"", hint: "commit with -a and -m together." },
    { cat: "git", task: "Show the last 5 commits, one line each.",
      accept: [/^(?=.*git\s+log)(?=.*oneline)(?=.*5).*$/i],
      answer: "git log --oneline -5", hint: "git log --oneline -<n>" },
    { cat: "git", task: "Show the changes you have made but not staged yet.",
      accept: [/^git\s+diff$/i],
      answer: "git diff", hint: "Two words, no flags." },
    { cat: "git", task: "Replay your branch's commits on top of the latest origin/main.",
      accept: [/^(?=.*git)(?=.*rebase)(?=.*origin\/main).*$/i],
      answer: "git rebase origin/main", hint: "Not merge — the other one." },
    { cat: "git", task: "Undo the last commit but keep all its changes staged in your working copy.",
      accept: [/^(?=.*git\s+reset)(?=.*soft)(?=.*head).*$/i],
      answer: "git reset --soft HEAD~1", hint: "reset, the gentlest mode, one commit back." },

    { cat: "docker", task: "Build an image from the Dockerfile in this folder and tag it api:v2.",
      accept: [/^(?=.*docker\s+build)(?=.*-t\s*api:v2)(?=.*\.).*$/i],
      answer: "docker build -t api:v2 .", hint: "Do not forget the build context at the end." },
    { cat: "docker", task: "Run api:v2 in the background with host port 8080 mapped to container port 3000.",
      accept: [/^(?=.*docker\s+run)(?=.*-[a-z]*d)(?=.*8080:3000)(?=.*api:v2).*$/i],
      answer: "docker run -d -p 8080:3000 api:v2", hint: "-d for detached, -p host:container." },
    { cat: "docker", task: "List the containers that are currently running.",
      accept: [/^docker\s+(ps|container\s+ls)$/i],
      answer: "docker ps", hint: "Two words." },
    { cat: "docker", task: "Open an interactive shell inside the running container named api.",
      accept: [/^(?=.*docker\s+exec)(?=.*-[a-z]*i)(?=.*-?[a-z]*t)(?=.*\bapi\b)(?=.*(sh|bash)).*$/i],
      answer: "docker exec -it api sh", hint: "exec -it <name> sh" },
    { cat: "docker", task: "Follow the log output of the container named api.",
      accept: [/^(?=.*docker\s+logs)(?=.*-[a-z]*f)(?=.*api).*$/i],
      answer: "docker logs -f api", hint: "Same follow flag as tail." },
    { cat: "docker", task: "Start every service in docker-compose.yml in the background.",
      accept: [/^(?=.*docker)(?=.*compose)(?=.*up)(?=.*-[a-z]*d).*$/i],
      answer: "docker compose up -d", hint: "compose up, detached." },

    { cat: "kubernetes", task: "List all pods in the payments namespace.",
      accept: [/^(?=.*kubectl\s+get\s+pods?)(?=.*(-n|--namespace)\s*payments).*$/i],
      answer: "kubectl get pods -n payments", hint: "get pods, and tell it which namespace." },
    { cat: "kubernetes", task: "Show the events and container status for the pod api-7c9 to find out why it will not start.",
      accept: [/^(?=.*kubectl\s+describe\s+pod)(?=.*api-7c9).*$/i],
      answer: "kubectl describe pod api-7c9", hint: "describe is where the Events list lives." },
    { cat: "kubernetes", task: "Follow the logs of the pod api-7c9 as they are written.",
      accept: [/^(?=.*kubectl\s+logs)(?=.*-[a-z]*f)(?=.*api-7c9).*$/i],
      answer: "kubectl logs -f api-7c9", hint: "logs -f <pod>" },
    { cat: "kubernetes", task: "Change the api deployment to run 5 replicas.",
      accept: [/^(?=.*kubectl\s+scale)(?=.*api)(?=.*5).*$/i],
      answer: "kubectl scale deployment api --replicas=5", hint: "scale deployment <name> --replicas=<n>" },
    { cat: "kubernetes", task: "Reach service api from your laptop by forwarding local port 8080 to its port 80.",
      accept: [/^(?=.*kubectl\s+port-forward)(?=.*8080:80).*$/i],
      answer: "kubectl port-forward svc/api 8080:80", hint: "port-forward svc/<name> local:remote" },

    { cat: "terraform", task: "Show what Terraform would create, change or destroy — without touching anything.",
      accept: [/^terraform\s+plan.*$/i],
      answer: "terraform plan", hint: "The dry run." }
  ];

  function initTrainer() {
    var input = $("[data-trainer-input]");
    if (!input) return;
    var taskEl = $("[data-trainer-task]");
    var tagEl = $("[data-trainer-tag]");
    var verdict = $("[data-trainer-verdict]");
    var scoreEl = $("[data-trainer-score]");
    var streakEl = $("[data-trainer-streak]");
    var order = shuffle(TASKS);
    var i = 0, solved = 0, streak = 0, best = 0;

    function render() {
      var t = order[i];
      tagEl.textContent = "task " + (i + 1) + " of " + order.length + " · " + t.cat;
      taskEl.textContent = t.task;
      input.value = "";
      say(verdict, "");
      input.focus();
    }

    function normalise(s) {
      return s.trim().replace(/\s+/g, " ").replace(/^\$\s*/, "");
    }

    function advance() {
      i = (i + 1) % order.length;
      if (i === 0) order = shuffle(order);
      render();
    }

    function check() {
      var t = order[i];
      var value = normalise(input.value);
      if (!value) { say(verdict, "Type something — guessing is part of learning.", "hint"); return; }
      var ok = t.accept.some(function (re) { return re.test(value); });
      if (ok) {
        solved += 1; streak += 1; best = Math.max(best, streak);
        scoreEl.textContent = String(solved);
        streakEl.textContent = String(streak);
        say(verdict, "✓ correct" + (streak >= 3 ? " · " + streak + " in a row" : "") + " — a working answer is: " + t.answer, "right");
        setTimeout(advance, 1400);
      } else {
        streak = 0;
        streakEl.textContent = "0";
        say(verdict, "✗ not quite. Hint: " + t.hint, "wrong");
      }
    }

    $("[data-trainer-submit]").addEventListener("click", check);
    input.addEventListener("keydown", function (e) { if (e.key === "Enter") { e.preventDefault(); check(); } });
    $("[data-trainer-hint]").addEventListener("click", function () {
      say(verdict, "Hint: " + order[i].hint, "hint");
      input.focus();
    });
    $("[data-trainer-skip]").addEventListener("click", function () {
      streak = 0;
      streakEl.textContent = "0";
      say(verdict, "Answer: " + order[i].answer, "hint");
      setTimeout(advance, 2200);
    });

    render();
  }

  /* =======================================================================
     GAME 03 — Container or VM?
     ======================================================================= */

  var SORTER = [
    { t: "shares the host's kernel", bin: "container" },
    { t: "boots in well under a second", bin: "container" },
    { t: "image is typically 10–200 MB", bin: "container" },
    { t: "isolated with namespaces and cgroups", bin: "container" },
    { t: "described by a Dockerfile", bin: "container" },
    { t: "50+ of them fit comfortably on one host", bin: "container" },
    { t: "its processes are visible in the host's ps output", bin: "container" },
    { t: "thrown away and rebuilt on every deploy", bin: "container" },
    { t: "runs a full kernel of its own", bin: "vm" },
    { t: "takes 30 seconds to several minutes to boot", bin: "vm" },
    { t: "disk image measured in gigabytes", bin: "vm" },
    { t: "isolated by a hypervisor", bin: "vm" },
    { t: "can run Windows on top of a Linux host", bin: "vm" },
    { t: "you snapshot the entire machine state", bin: "vm" },
    { t: "has its own /boot, init system and kernel modules", bin: "vm" },
    { t: "the stronger boundary for running untrusted code", bin: "vm" }
  ];

  function initSorter() {
    var tray = $("[data-sorter-tray]");
    if (!tray) return;
    var bins = $$("[data-bin]");
    var msg = $("[data-sorter-msg]");
    var scoreEl = $("[data-sorter-score]");
    var picked = null;

    function count() {
      var placed = 0;
      bins.forEach(function (b) { placed += $$(".piece", b).length; });
      if (scoreEl) scoreEl.textContent = String(placed);
    }

    function makeItem(item, idx) {
      var p = el("button", "piece", item.t);
      p.type = "button";
      p.id = "sort-" + idx;
      p.setAttribute("data-bin-answer", item.bin);
      p.draggable = true;
      p.addEventListener("dragstart", function (e) { e.dataTransfer.setData("text/plain", p.id); p.classList.add("is-dragging"); });
      p.addEventListener("dragend", function () { p.classList.remove("is-dragging"); });
      p.addEventListener("click", function (e) {
        e.stopPropagation();
        if (p.parentNode !== tray) { reset(p); return; }
        if (picked === p) { picked = null; p.removeAttribute("aria-pressed"); return; }
        if (picked) picked.removeAttribute("aria-pressed");
        picked = p;
        p.setAttribute("aria-pressed", "true");
        say(msg, "Now tap the bin it belongs in.");
      });
      return p;
    }

    function reset(p) {
      p.removeAttribute("data-verdict");
      p.style.borderColor = "";
      p.removeAttribute("aria-pressed");
      tray.appendChild(p);
      count();
      say(msg, "");
    }

    function drop(bin, p) {
      p.removeAttribute("aria-pressed");
      $(".bin__items", bin).appendChild(p);
      picked = null;
      p.removeAttribute("data-verdict");
      p.style.borderColor = "";
      count();
      say(msg, "");
    }

    bins.forEach(function (bin) {
      bin.addEventListener("dragover", function (e) { e.preventDefault(); bin.classList.add("is-over"); });
      bin.addEventListener("dragleave", function () { bin.classList.remove("is-over"); });
      bin.addEventListener("drop", function (e) {
        e.preventDefault();
        bin.classList.remove("is-over");
        var p = document.getElementById(e.dataTransfer.getData("text/plain"));
        if (p) drop(bin, p);
      });
      bin.addEventListener("click", function () { if (picked) drop(bin, picked); });
    });

    function build() {
      tray.innerHTML = "";
      bins.forEach(function (b) { $(".bin__items", b).innerHTML = ""; });
      shuffle(SORTER.map(function (item, i) { return { item: item, i: i }; })).forEach(function (o) {
        tray.appendChild(makeItem(o.item, o.i));
      });
      picked = null;
      count();
      say(msg, "");
    }

    $("[data-sorter-check]").addEventListener("click", function () {
      var right = 0, wrong = 0, left = $$(".piece", tray).length;
      bins.forEach(function (bin) {
        var name = bin.getAttribute("data-bin");
        $$(".piece", bin).forEach(function (p) {
          var ok = p.getAttribute("data-bin-answer") === name;
          p.style.borderColor = ok ? "var(--ok)" : "var(--magenta)";
          if (ok) { right += 1; } else { wrong += 1; }
        });
      });
      if (left) {
        say(msg, left + " statement" + (left === 1 ? "" : "s") + " still unsorted — " + right + " right so far.", "wrong");
      } else if (!wrong) {
        say(msg, "Sixteen out of sixteen. The short version to remember: a container shares the kernel and ships the app; a VM brings its own kernel and ships a whole machine.", "right");
      } else {
        say(msg, right + " right, " + wrong + " in the wrong bin (outlined pink). Ask of each one: does this need its own kernel?", "wrong");
      }
    });
    $("[data-sorter-reset]").addEventListener("click", build);

    build();
  }

  /* =======================================================================
     GAME 04 — YAML Doctor
     ======================================================================= */

  var PATIENTS = [
    {
      brief: "Patient 1 · kubectl apply says: no matches for kind \"Deployment\" in version \"v1\"",
      lines: [
        "apiVersion: v1",
        "kind: Deployment",
        "metadata:",
        "  name: notes-api",
        "spec:",
        "  replicas: 2",
        "  selector:",
        "    matchLabels:",
        "      app: notes-api",
        "  template:",
        "    metadata:",
        "      labels:",
        "        app: notes-api",
        "    spec:",
        "      containers:",
        "        - name: api",
        "          image: notes-api:v2"
      ],
      bad: 0,
      why: "Deployments live in the apps/v1 API group, not core v1. Only the oldest objects — Pod, Service, ConfigMap, Secret, Namespace — sit in plain v1. When the error says \"no matches for kind\", the apiVersion is almost always the culprit."
    },
    {
      brief: "Patient 2 · The Deployment is accepted, pods start, but the Deployment reports 0 ready replicas forever.",
      lines: [
        "apiVersion: apps/v1",
        "kind: Deployment",
        "metadata:",
        "  name: web",
        "spec:",
        "  replicas: 3",
        "  selector:",
        "    matchLabels:",
        "      app: web",
        "  template:",
        "    metadata:",
        "      labels:",
        "        app: web-frontend",
        "    spec:",
        "      containers:",
        "        - name: web",
        "          image: nginx:1.27"
      ],
      bad: 12,
      why: "The selector hunts for pods labelled app: web, but the template stamps out pods labelled app: web-frontend. The Deployment can never find the children it just created. Selector labels and template labels must match exactly."
    },
    {
      brief: "Patient 3 · Pods are healthy and listening on 3000, but curl against the Service just hangs.",
      lines: [
        "apiVersion: v1",
        "kind: Service",
        "metadata:",
        "  name: notes-api",
        "spec:",
        "  selector:",
        "    app: notes-api",
        "  ports:",
        "    - name: http",
        "      port: 80",
        "      targetPort: 8080"
      ],
      bad: 10,
      why: "port is the door on the Service; targetPort is the door on the container. The app listens on 3000, so targetPort must be 3000. Traffic was being posted through a door nothing stands behind."
    },
    {
      brief: "Patient 4 · GitHub Actions fails immediately: Can't find action 'npm ci'.",
      lines: [
        "name: ci",
        "on:",
        "  push:",
        "    branches: [main]",
        "jobs:",
        "  test:",
        "    runs-on: ubuntu-latest",
        "    steps:",
        "      - uses: actions/checkout@v4",
        "      - uses: actions/setup-node@v4",
        "        with:",
        "          node-version: 20",
        "      - uses: npm ci",
        "      - run: npm test"
      ],
      bad: 12,
      why: "uses pulls in a published action; run executes a shell command. Installing dependencies is a shell command, so the step must be `- run: npm ci`. Mixing the two up is the single most common first-workflow mistake."
    },
    {
      brief: "Patient 5 · The API server rejects the pod: cannot unmarshal number into Go struct field .value of type string",
      lines: [
        "apiVersion: v1",
        "kind: Pod",
        "metadata:",
        "  name: notes-api",
        "spec:",
        "  containers:",
        "    - name: api",
        "      image: notes-api:v2",
        "      env:",
        "        - name: PORT",
        "          value: 3000",
        "      ports:",
        "        - containerPort: 3000"
      ],
      bad: 10,
      why: "Environment variables are always strings, so the value must be quoted: value: \"3000\". containerPort on the other hand is genuinely a number, which is why the line below it is fine. YAML guesses types, and Kubernetes does not forgive the guess."
    }
  ];

  function initYaml() {
    var code = $("[data-yaml-code]");
    if (!code) return;
    var brief = $("[data-yaml-brief]");
    var msg = $("[data-yaml-msg]");
    var scoreEl = $("[data-yaml-score]");
    var nextBtn = $("[data-yaml-next]");
    var idx = 0, cured = 0;

    function render() {
      var p = PATIENTS[idx];
      brief.textContent = p.brief;
      code.innerHTML = "";
      say(msg, "Click the line that is wrong.");
      nextBtn.hidden = true;

      p.lines.forEach(function (line, i) {
        var b = el("button");
        b.type = "button";
        var ln = el("span", "ln", String(i + 1).padStart(2, " "));
        b.appendChild(ln);
        b.appendChild(document.createTextNode(line));
        b.addEventListener("click", function () {
          if (code.getAttribute("data-done") === "true") return;
          code.setAttribute("data-done", "true");
          var ok = i === p.bad;
          b.setAttribute("data-verdict", ok ? "right" : "wrong");
          if (!ok) $$("button", code)[p.bad].setAttribute("data-verdict", "right");
          $$("button", code).forEach(function (x) { x.disabled = true; });
          if (ok) { cured += 1; scoreEl.textContent = String(cured); }
          say(msg, (ok ? "✓ Cured. " : "✗ The real problem is line " + (p.bad + 1) + ". ") + p.why, ok ? "right" : "wrong");
          nextBtn.hidden = idx >= PATIENTS.length - 1;
          if (idx >= PATIENTS.length - 1) {
            say(msg, (ok ? "✓ Cured. " : "✗ The real problem is line " + (p.bad + 1) + ". ") + p.why +
              "  ——  Ward round over: " + cured + " of " + PATIENTS.length + " cured.", ok ? "right" : "wrong");
          }
        });
        code.appendChild(b);
      });
      code.removeAttribute("data-done");
    }

    nextBtn.addEventListener("click", function () {
      idx = Math.min(idx + 1, PATIENTS.length - 1);
      render();
    });

    render();
  }

  /* =======================================================================
     GAME 05 — Incident Room
     ======================================================================= */

  var INCIDENT = {
    start: {
      stage: "03:14 · page received",
      text: "Your phone buzzes: checkout_error_rate above 5% for five minutes. You are the on-call engineer. What do you do first?",
      choices: [
        { label: "Acknowledge the page, then open the checkout dashboard", cost: 1, next: "dash", log: "you ack the page — nobody else gets woken up" },
        { label: "Restart the checkout service straight away", cost: 4, next: "blind", log: "you restart checkout without looking at anything" },
        { label: "Nothing. These usually clear themselves.", cost: 16, next: "worse", log: "page ignored" }
      ]
    },
    blind: {
      stage: "03:19 · restarted, still broken",
      text: "Pods restart cleanly and the error rate does not move. Worse: the crashed containers are gone, and their logs with them. You are now debugging with less evidence than you started with.",
      choices: [
        { label: "Open the dashboard and actually look at the data", cost: 1, next: "dash", log: "lesson learned: look before you touch" }
      ]
    },
    worse: {
      stage: "03:30 · escalated",
      text: "Sixteen minutes later, checkout is failing for everyone, support tickets are stacking up, and your manager is calling. Ignoring a page does not make it untrue.",
      choices: [
        { label: "Get up properly and open the dashboard", cost: 2, next: "dash", log: "incident now customer-visible" }
      ]
    },
    dash: {
      stage: "dashboard open",
      text: "Errors are 34% on POST /checkout and began at 03:06. Latency and CPU are normal. The deploy timeline shows payments-api v412 shipped at 03:04.",
      choices: [
        { label: "Declare an incident in #inc-checkout and say what you know so far", cost: 1, next: "triage", log: "incident declared · you are incident commander" },
        { label: "Start reading the payments-api source to find the bug", cost: 9, next: "reading", log: "you begin reading code while users keep failing" },
        { label: "Roll back payments-api to v411 right now", cost: 3, next: "rollback", log: "rollback started (nobody else knows yet)" }
      ]
    },
    reading: {
      stage: "03:2x · deep in the code",
      text: "You find something suspicious in a caching change, but nine minutes have passed and nothing is fixed. During an incident, stop the bleeding first and diagnose second.",
      choices: [
        { label: "Declare the incident and mitigate first", cost: 1, next: "triage", log: "switching from diagnosis to mitigation" }
      ]
    },
    triage: {
      stage: "incident declared",
      text: "You are commander now, with a channel and a scribe. Errors started two minutes after a deploy. What is your next move?",
      choices: [
        { label: "Treat the 03:04 deploy as the prime suspect and roll it back", cost: 2, next: "rollback", log: "correlating errors with deploy v412" },
        { label: "Scale the deployment from 3 to 10 replicas", cost: 5, next: "scale", log: "scaled to 10 replicas" },
        { label: "Page the database team — it is probably the DB", cost: 6, next: "wrongteam", log: "DB team paged with no evidence" }
      ]
    },
    scale: {
      stage: "scaled up, no change",
      text: "Ten replicas now return the same error ten times faster. Scaling fixes saturation, and nothing was saturated: CPU and latency were normal all along.",
      choices: [
        { label: "Back to the deploy correlation — roll back v412", cost: 2, next: "rollback", log: "scale-up reverted" }
      ]
    },
    wrongteam: {
      stage: "03:2x · wrong tree",
      text: "The database on-call joins, checks, and reports healthy connections and normal query times. You have burned six minutes and someone else's sleep.",
      choices: [
        { label: "Apologise, then roll back the 03:04 deploy", cost: 2, next: "rollback", log: "DB ruled out" }
      ]
    },
    rollback: {
      stage: "rolling back",
      text: "kubectl rollout undo deployment/payments-api. Ninety seconds later the error rate falls from 34% to 0.3% and keeps falling.",
      choices: [
        { label: "Run a real test checkout, then post \"mitigated\" with the numbers", cost: 2, next: "mitigated", log: "synthetic checkout succeeded · mitigated posted" },
        { label: "Close the incident and go back to bed", cost: 1, next: "sloppy", log: "incident closed without verification" }
      ]
    },
    sloppy: {
      stage: "04:10 · reopened",
      text: "You are woken again at 04:10. The rollback only covered two of three regions, and you never checked. The graph you did not look at would have shown it.",
      choices: [
        { label: "Verify every region, then post \"mitigated\" properly", cost: 4, next: "mitigated", log: "third region rolled back too" }
      ]
    },
    mitigated: {
      stage: "mitigated",
      text: "Customers are fine. The bad code is still on a branch and the cause is still unknown. What closes this out well?",
      choices: [
        { label: "Keep the incident open, write up a timeline, file follow-up actions, hand over", cost: 2, next: "good", log: "postmortem doc created · 3 action items filed" },
        { label: "Redeploy v412 to see whether it fails again", cost: 11, next: "bad", log: "v412 redeployed in production" }
      ]
    },
    good: { stage: "resolved", end: true, grade: true,
      text: "Handover written, blameless postmortem scheduled, and two action items that will make the next one shorter: a canary stage for payments-api, and an alert on checkout error rate per region." },
    bad: { stage: "resolved (the hard way)", end: true, grade: true,
      text: "It failed again, for real users, at 04:30. Production is not a test environment — that experiment belonged in staging with a copy of the traffic." }
  };

  function initIncident() {
    var textEl = $("[data-incident-text]");
    if (!textEl) return;
    var stageEl = $("[data-incident-stage]");
    var choiceBox = $("[data-incident-choices]");
    var logBox = $("[data-incident-log]");
    var clockEl = $("[data-incident-clock]");
    var minutes = 0;

    function clock() {
      var m = String(Math.floor(minutes)).padStart(2, "0");
      clockEl.textContent = m + ":00";
    }

    function pushLog(text) {
      var line = el("div");
      line.innerHTML = "<b>+" + String(minutes).padStart(2, "0") + "m</b> " + text;
      logBox.appendChild(line);
      logBox.scrollTop = logBox.scrollHeight;
    }

    function render(key) {
      var node = INCIDENT[key];
      stageEl.textContent = node.stage;
      textEl.textContent = node.text;
      choiceBox.innerHTML = "";

      if (node.end) {
        var verdict = el("p", "game__msg");
        var kind, line;
        if (minutes <= 12) { kind = "right"; line = "Mitigated in " + minutes + " minutes. That is a good night: you looked before you touched, correlated with the deploy, and verified the fix."; }
        else if (minutes <= 22) { kind = "right"; line = "Mitigated in " + minutes + " minutes. Solid. The time went into detours — every minute you spent diagnosing before mitigating was a minute of failing checkouts."; }
        else { kind = "wrong"; line = "Mitigated in " + minutes + " minutes. Long. The pattern to keep: acknowledge, look at data, suspect the most recent change, roll back, verify, then investigate."; }
        verdict.textContent = line;
        verdict.setAttribute("data-kind", kind);
        choiceBox.appendChild(verdict);
        pushLog("incident closed · MTTR " + minutes + "m");
        return;
      }

      node.choices.forEach(function (c) {
        var b = el("button", "opt");
        b.type = "button";
        b.appendChild(el("span", "opt__key", "→"));
        b.appendChild(el("span", null, c.label + "  (+" + c.cost + "m)"));
        b.addEventListener("click", function () {
          minutes += c.cost;
          clock();
          pushLog(c.log);
          render(c.next);
        });
        choiceBox.appendChild(b);
      });
    }

    function restart() {
      minutes = 0;
      clock();
      logBox.innerHTML = "";
      pushLog("alert fired: checkout_error_rate &gt; 5%");
      render("start");
    }

    $("[data-incident-restart]").addEventListener("click", restart);
    restart();
  }

  /* =======================================================================
     GAME 06 — Tool Match
     ======================================================================= */

  var PAIRS = [
    { tool: "Terraform", job: "create cloud infrastructure from code" },
    { tool: "Ansible", job: "configure servers that already exist" },
    { tool: "Docker", job: "package an app with its dependencies" },
    { tool: "Kubernetes", job: "keep N copies of a container running" },
    { tool: "Prometheus", job: "store metrics and fire alerts" },
    { tool: "Grafana", job: "draw dashboards from those metrics" },
    { tool: "Git", job: "keep the history of every change" },
    { tool: "Argo CD", job: "make the cluster match a Git repo" }
  ];

  function initMatch() {
    var grid = $("[data-match-grid]");
    if (!grid) return;
    var scoreEl = $("[data-match-score]");
    var flipEl = $("[data-match-flips]");
    var msg = $("[data-match-msg]");
    var open = [], found = 0, flips = 0, busy = false;

    function build() {
      grid.innerHTML = "";
      open = []; found = 0; flips = 0; busy = false;
      scoreEl.textContent = "0";
      flipEl.textContent = "0";
      say(msg, "");

      var cards = [];
      PAIRS.forEach(function (p, i) {
        cards.push({ pair: i, text: p.tool, kind: "tool" });
        cards.push({ pair: i, text: p.job, kind: "job" });
      });

      shuffle(cards).forEach(function (c) {
        var b = el("button", "card-tile", c.text);
        b.type = "button";
        b.setAttribute("data-face", "down");
        b.setAttribute("data-pair", String(c.pair));
        b.setAttribute("aria-label", "hidden card");
        b.addEventListener("click", function () { flip(b); });
        grid.appendChild(b);
      });
    }

    function flip(b) {
      if (busy || b.getAttribute("data-face") === "up" || b.getAttribute("data-state") === "matched") return;
      b.setAttribute("data-face", "up");
      b.setAttribute("aria-label", b.textContent);
      open.push(b);
      flips += 1;
      flipEl.textContent = String(flips);
      if (open.length < 2) return;

      busy = true;
      var a = open[0], c = open[1];
      if (a.getAttribute("data-pair") === c.getAttribute("data-pair")) {
        a.setAttribute("data-state", "matched");
        c.setAttribute("data-state", "matched");
        found += 1;
        scoreEl.textContent = String(found);
        open = [];
        busy = false;
        if (found === PAIRS.length) {
          say(msg, "All eight matched in " + flips + " flips. Perfect play is 16 — anything under 24 means you know your toolbox.", "right");
        } else {
          say(msg, "Pair found.", "right");
        }
      } else {
        a.setAttribute("data-state", "wrong");
        c.setAttribute("data-state", "wrong");
        say(msg, "Not a pair.", "wrong");
        setTimeout(function () {
          [a, c].forEach(function (x) {
            x.removeAttribute("data-state");
            x.setAttribute("data-face", "down");
            x.setAttribute("aria-label", "hidden card");
          });
          open = [];
          busy = false;
        }, 750);
      }
    }

    $("[data-match-reset]").addEventListener("click", build);
    build();
  }

  /* =======================================================================
     GAME 07 — Interview Blitz
     ======================================================================= */

  var BLITZ = [
    { q: "What does continuous integration actually do on every push?", o: ["Builds and tests the code automatically", "Deploys straight to production", "Reviews the code for style only", "Backs up the repository"], a: 0,
      w: "CI merges everyone's work often and proves each change builds and passes tests. Deploying is CD's job." },
    { q: "Which DORA metric measures how long a commit takes to reach production?", o: ["Lead time for changes", "Deployment frequency", "Change failure rate", "Time to restore service"], a: 0,
      w: "Lead time for changes is commit → production. Deployment frequency counts releases; time to restore measures recovery." },
    { q: "Your Dockerfile copies source before installing dependencies. What is the effect?", o: ["The dependency cache is destroyed on every code change", "The image will not build", "Dependencies get installed twice", "The container cannot start"], a: 0,
      w: "Layers cache in order. Copying source first invalidates every layer after it, so npm/pip runs again on every commit." },
    { q: "What is the difference between an image and a container?", o: ["Image is the template, container is a running instance", "They are the same thing", "Image runs, container stores", "Containers hold images"], a: 0,
      w: "Recipe card versus tonight's dish. One image, many containers." },
    { q: "A pod shows CrashLoopBackOff. Which command do you reach for first?", o: ["kubectl logs <pod> --previous", "kubectl delete pod", "kubectl scale deployment", "kubectl get nodes"], a: 0,
      w: "The crashed container's logs say why it died. --previous reads the instance that just exited. Deleting destroys the evidence." },
    { q: "What does a Kubernetes Service give you?", o: ["A stable address and load balancing across matching pods", "Persistent disk storage", "A container registry", "Automatic TLS certificates"], a: 0,
      w: "Pods come and go with new IPs. A Service is the phone number that keeps working." },
    { q: "What is the Terraform state file for?", o: ["Recording which real resources Terraform manages", "Storing your cloud credentials", "Caching provider downloads", "Logging past runs"], a: 0,
      w: "State maps your code to real resource IDs. Lose it and Terraform no longer knows what it owns." },
    { q: "Which change should you never make by hand in a console?", o: ["Anything already defined in Terraform", "Reading a log", "Viewing a dashboard", "Running a query"], a: 0,
      w: "Manual edits create drift: the code no longer describes reality, and the next apply may undo your fix." },
    { q: "Idempotent means:", o: ["Running it repeatedly leaves the same end state", "It runs only once", "It cannot fail", "It runs faster each time"], a: 0,
      w: "Ansible's promise: 'ensure this line exists' can run a hundred times and the file ends up the same." },
    { q: "Blue-green deployment means:", o: ["Two identical environments; switch traffic when the new one is ready", "Deploying twice a day", "Splitting traffic 50/50 forever", "Rolling one pod at a time"], a: 0,
      w: "Rollback is a traffic switch back, which is why blue-green is one of the safest patterns." },
    { q: "A canary release sends:", o: ["A small slice of real traffic to the new version first", "All traffic to a test copy", "Synthetic traffic only", "Traffic to the oldest version"], a: 0,
      w: "Small blast radius: if error rates rise on 5% of traffic, you stop before the other 95% notices." },
    { q: "Which of these is a metric rather than a log?", o: ["http_requests_total", "\"user 42 failed login\"", "A stack trace", "A request payload"], a: 0,
      w: "Metrics are numbers over time and are cheap to keep. Logs are individual events with detail and cost far more to store." },
    { q: "What is an SLI?", o: ["A measurement of one aspect of service quality", "A legal contract with customers", "A team's target headcount", "A dashboard tool"], a: 0,
      w: "SLI = the measurement (e.g. % of requests under 300 ms). The SLO is the target you set on it. The SLA is the contract with penalties." },
    { q: "An error budget of 0.1% per month means:", o: ["You may be unhealthy for roughly 43 minutes", "You may deploy 43 times", "Errors are forbidden", "You get 0.1% of the infra budget"], a: 0,
      w: "0.1% of 30 days ≈ 43 minutes. Budget left means you can keep shipping; budget spent means you slow down and fix reliability." },
    { q: "Which alert is well designed?", o: ["Checkout error rate above 2% for 5 minutes", "CPU touched 90% once", "A pod restarted", "Disk is 61% full"], a: 0,
      w: "Alert on symptoms users feel, with a duration to avoid flapping. Alerting on every restart or spike trains people to ignore pages." },
    { q: "Where should application secrets live?", o: ["A secret manager or CI secret store, injected at runtime", "In the repo, gitignored", "In the Dockerfile", "In a shared spreadsheet"], a: 0,
      w: "Anything committed lives in history forever. Inject secrets as environment variables or mounted files at runtime." },
    { q: "'Shift left' on security means:", o: ["Run security checks early in the pipeline", "Move servers to another region", "Give developers admin rights", "Audit once a year"], a: 0,
      w: "A dependency scan on a pull request costs seconds; the same vulnerability found in production costs a weekend." },
    { q: "What is the point of a multi-stage Docker build?", o: ["Build with a big toolchain, ship only the artifact", "Build two images at once", "Run tests in stages", "Compress layers"], a: 0,
      w: "Compilers, headers and dev dependencies stay in the build stage. The final image is smaller, starts faster and has less to attack." },
    { q: "git rebase differs from git merge because it:", o: ["Rewrites your commits on top of the target branch", "Deletes the branch", "Merges without conflicts", "Only works on main"], a: 0,
      w: "Rebase gives linear history but rewrites commit hashes — which is why you avoid it on branches other people have pulled." },
    { q: "You committed a secret and pushed. What is the first step?", o: ["Rotate the credential", "Force-push a rewritten history", "Delete the repo", "Add it to .gitignore"], a: 0,
      w: "Assume it is compromised the moment it is pushed. Rotate first; scrubbing history is cleanup, not containment." },
    { q: "A readiness probe failing means Kubernetes will:", o: ["Stop sending traffic to that pod", "Restart the container", "Delete the pod", "Scale the deployment"], a: 0,
      w: "Readiness controls traffic; liveness controls restarts. Confusing them causes restart loops during slow start-up." },
    { q: "What does 'declarative' mean in IaC?", o: ["You describe the desired end state", "You list commands to run in order", "You click through a console", "You script with retries"], a: 0,
      w: "Declarative: 'three servers of this type exist.' The tool works out the steps, so re-running is safe." },
    { q: "Which HTTP status means the server understood but refuses to fulfil the request?", o: ["403", "404", "500", "301"], a: 0,
      w: "403 Forbidden: authenticated but not allowed. 401 means not authenticated, 404 means not found, 500 means the server broke." },
    { q: "A 502 from your reverse proxy usually means:", o: ["The upstream app is down or refusing connections", "The client sent bad data", "DNS does not resolve", "TLS expired"], a: 0,
      w: "Bad Gateway = nginx is fine but got nothing usable from the app behind it. Check the app's process and port first." },
    { q: "DNS returns the wrong IP after a change. The likely reason?", o: ["A cached record has not hit its TTL yet", "The record type is wrong", "The domain expired", "The proxy is down"], a: 0,
      w: "Resolvers cache for the TTL. Lower the TTL before a planned migration, not during one." },
    { q: "What does 'immutable infrastructure' mean?", o: ["Replace servers instead of patching them in place", "Never change anything", "Read-only filesystems everywhere", "Manual approvals for all changes"], a: 0,
      w: "Build a new image, boot new instances, remove old ones. No snowflake servers, no undocumented hand-edits." },
    { q: "Where does a load balancer sit?", o: ["In front of several app instances, spreading requests", "Inside the database", "In the CI runner", "On the client device"], a: 0,
      w: "It spreads traffic, removes unhealthy instances from rotation, and is what makes horizontal scaling and zero-downtime deploys possible." },
    { q: "Horizontal scaling means:", o: ["Adding more machines", "Adding CPU to one machine", "Adding disk", "Adding cache"], a: 0,
      w: "Out, not up. Vertical scaling (a bigger box) has a ceiling and a single point of failure." },
    { q: "The main risk of a very long-lived feature branch is:", o: ["Painful merges and delayed feedback", "Running out of disk", "Slower CI runners", "Losing commit history"], a: 0,
      w: "Trunk-based development keeps branches short and hides unfinished work behind feature flags instead of behind a branch." },
    { q: "What is a feature flag for?", o: ["Turning behaviour on or off without deploying", "Tagging a Git release", "Marking a bug as fixed", "Labelling a Kubernetes pod"], a: 0,
      w: "It separates deploy from release: ship the code dark, turn it on for 1% of users, turn it off in seconds if it misbehaves." },
    { q: "GitOps means:", o: ["Git is the source of truth and an agent syncs the cluster to it", "Running Git on the cluster", "Storing logs in Git", "Reviewing infra by email"], a: 0,
      w: "Argo CD or Flux watches the repo and reconciles reality to it, so every change is a reviewed commit and rollback is a revert." },
    { q: "Which command shows why a pod is stuck in Pending?", o: ["kubectl describe pod <name>", "kubectl logs <name>", "kubectl top pod", "kubectl exec -it <name> sh"], a: 0,
      w: "Pending means it is not scheduled yet, so there are no logs. The Events section of describe names the reason — usually insufficient CPU/memory or an unbound volume." },
    { q: "What does a container resource 'request' do?", o: ["Reserves capacity used for scheduling decisions", "Caps how much the container may use", "Sets a priority class", "Reserves disk space"], a: 0,
      w: "Requests are for the scheduler; limits are the hard ceiling. Setting neither is how one noisy pod starves a whole node." },
    { q: "A test that fails sometimes with no code change is:", o: ["Flaky, and it must be fixed or quarantined", "Fine, just retry it", "A CI runner bug", "Proof of a race in CI only"], a: 0,
      w: "Tolerated flakiness teaches the team to re-run red builds without reading them, which is how a real failure ships." },
    { q: "Why pin a base image to a digest or exact version?", o: ["So the same build produces the same image tomorrow", "To make it smaller", "To speed up pulls", "To avoid registry fees"], a: 0,
      w: "latest is a moving target. Pinning makes builds reproducible and upgrades a deliberate, reviewable commit." },
    { q: "What is an SBOM?", o: ["An inventory of everything inside your artifact", "A backup format", "A build cache", "A security scanner"], a: 0,
      w: "Software Bill of Materials. When the next big CVE lands, it answers 'are we affected?' in minutes rather than days." },
    { q: "Least privilege for a CI deploy role means:", o: ["Only the permissions that pipeline needs, nothing more", "Admin, for convenience", "Read-only everywhere", "One shared account for all pipelines"], a: 0,
      w: "A leaked scoped token deploys one service. A leaked admin token loses the whole account." },
    { q: "A blameless postmortem focuses on:", o: ["The conditions that let the mistake happen", "Who typed the command", "Avoiding written records", "Whether to fire someone"], a: 0,
      w: "If people fear blame they hide detail, and you lose the information needed to prevent a repeat. Fix systems, not people." },
    { q: "MTTR stands for:", o: ["Mean time to restore service", "Maximum time to release", "Mean time to review", "Minimum test time required"], a: 0,
      w: "How fast you recover matters more than how rarely you break, because failure is guaranteed and recovery is a skill you can practise." },
    { q: "Why keep the same artifact across staging and production?", o: ["So what you tested is exactly what runs", "To save registry space", "Because tags cannot repeat", "To speed up builds"], a: 0,
      w: "Build once, promote the same digest. Rebuilding per environment reintroduces the 'works in staging' class of bug." },
    { q: "You have one hour to make a legacy manual deploy safer. What first?", o: ["Write down the exact steps as a runbook, then script them", "Adopt Kubernetes", "Rewrite the app", "Buy a monitoring product"], a: 0,
      w: "You cannot automate what nobody has written down. A runbook turns tribal knowledge into a script, and a script into a pipeline." }
  ];

  function initBlitz() {
    var qEl = $("[data-blitz-q]");
    if (!qEl) return;
    var optBox = $("[data-blitz-opts]");
    var whyEl = $("[data-blitz-why]");
    var countEl = $("[data-blitz-count]");
    var scoreEl = $("[data-blitz-score]");
    var streakEl = $("[data-blitz-streak]");
    var timerEl = $("[data-blitz-timer]");
    var startBtn = $("[data-blitz-start]");
    var nextBtn = $("[data-blitz-next]");
    var keys = ["A", "B", "C", "D"];
    var order = [], i = 0, score = 0, streak = 0, best = 0, left = 20, tick = null, locked = true;

    function stopTimer() { if (tick) { clearInterval(tick); tick = null; } }

    function startTimer() {
      stopTimer();
      left = 20;
      timerEl.textContent = "20";
      tick = setInterval(function () {
        left -= 1;
        timerEl.textContent = String(Math.max(left, 0));
        if (left <= 0) { stopTimer(); resolve(null); }
      }, 1000);
    }

    function render() {
      var item = order[i];
      locked = false;
      countEl.textContent = "question " + (i + 1) + " of " + order.length;
      qEl.textContent = item.q;
      whyEl.hidden = true;
      nextBtn.hidden = true;
      optBox.innerHTML = "";

      /* options are authored with the answer first, so shuffle per render */
      var opts = shuffle(item.o.map(function (text, idx) { return { text: text, correct: idx === item.a }; }));
      opts.forEach(function (o, n) {
        var b = el("button", "opt");
        b.type = "button";
        b.appendChild(el("span", "opt__key", keys[n]));
        b.appendChild(el("span", null, o.text));
        b.addEventListener("click", function () { if (!locked) resolve(o.correct, b); });
        optBox.appendChild(b);
      });
      startTimer();
    }

    function resolve(correct, chosen) {
      if (locked) return;
      locked = true;
      stopTimer();
      var item = order[i];
      $$(".opt", optBox).forEach(function (b) {
        b.disabled = true;
        var text = b.lastChild.textContent;
        if (text === item.o[item.a]) b.setAttribute("data-verdict", "right");
      });
      if (correct === true) {
        score += 1; streak += 1; best = Math.max(best, streak);
      } else {
        streak = 0;
        if (chosen && !chosen.hasAttribute("data-verdict")) chosen.setAttribute("data-verdict", "wrong");
      }
      scoreEl.textContent = String(score);
      streakEl.textContent = String(streak);
      whyEl.textContent = (correct === true ? "Correct. " : correct === null ? "Time. " : "Not that one. ") + item.w;
      whyEl.hidden = false;
      nextBtn.hidden = false;
      nextBtn.focus();
    }

    startBtn.addEventListener("click", function () {
      order = shuffle(BLITZ);
      i = 0; score = 0; streak = 0; best = 0;
      scoreEl.textContent = "0";
      streakEl.textContent = "0";
      startBtn.textContent = "Restart";
      render();
    });

    nextBtn.addEventListener("click", function () {
      i += 1;
      if (i >= order.length) {
        stopTimer();
        countEl.textContent = "run complete";
        qEl.textContent = "You scored " + score + " out of " + order.length + " · best streak " + best;
        optBox.innerHTML = "";
        whyEl.textContent = score >= 34
          ? "Interview-ready. Now make sure you can tell a story about doing each of these, not just defining them."
          : score >= 24
            ? "Good base. Re-read the chapters behind the ones you missed — they cluster, and the gaps are usually one topic wide."
            : "Plenty to learn, which is the point. Work through chapters 01–06 and run this again; the jump is usually dramatic.";
        whyEl.hidden = false;
        nextBtn.hidden = true;
        return;
      }
      render();
    });
  }

  /* ------------------------------------------------------------------ boot */

  function boot() {
    initPipeline();
    initTrainer();
    initSorter();
    initYaml();
    initIncident();
    initMatch();
    initBlitz();
  }

  if (document.readyState === "loading") {
    document.addEventListener("DOMContentLoaded", boot);
  } else {
    boot();
  }
})();
