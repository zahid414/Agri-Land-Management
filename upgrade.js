/* Agri-Land Management - account, sync and demo upgrade
   Add this file after the existing inline application script in index.html:
   <script src="upgrade.js"></script>
*/
(function () {
  "use strict";

  var OWNER_ID = "27d9a387-161b-4dd1-97cc-27bd19c00673";
  var LEGACY_KEY = "farmrec1";
  var ACTIVE_USER = null;
  var DEMO_VIEW = true;
  var DEMO_PUBLIC = false;
  var DEMO_SOURCE = "generic";
  var SYNC_VERSION = 0;
  var SYNC_UPDATED_AT = null;
  var SYNC_TIMER = null;
  var SYNC_BUSY = false;
  var SYNC_CONFLICT = false;
  var LOCAL_DIRTY = false;
  var REMOTE_POLL = null;
  var SYNC_STATUS = "Loading demonstration…";
  var ORIGINAL_setv = window.setv;
  var ORIGINAL_save = window.save;
  var ORIGINAL_cloudInit = window.cloudInit;

  function emptyFarm() {
    return {plots: [], entries: [], general: [], pays: [], tasks: [], tdone: {}, cfg: {
      title: "My Farm", sub: "Your private farm workspace"
    }, nid: 10};
  }

  function genericFarm() {
    return {
      plots: [
        {id:1,name:"North Field",place:"Demo Village",acres:10,size:10,unit:"acre",crop:"Wheat",sow:"2026-11-10",season:"Rabi 2026-27",pts:[],loc:null,color:"#2a7a46"},
        {id:2,name:"Canal Side",place:"Demo Village",acres:6,size:6,unit:"acre",crop:"Maize",sow:"2026-10-20",season:"Kharif 2026",pts:[],loc:null,color:"#c8921a"},
        {id:3,name:"East Block",place:"Demo Village",acres:4,size:4,unit:"acre",crop:"Berseem",sow:"2026-11-18",season:"Rabi 2026-27",pts:[],loc:null,color:"#2a7f9e"}
      ],
      entries: [
        {id:11,plot:1,date:"2026-11-10",season:"Rabi 2026-27",cat:"Seed",name:"Certified wheat seed",qty:120,unit:"kg",amt:42000,pd:42000},
        {id:12,plot:1,date:"2026-11-12",season:"Rabi 2026-27",cat:"Land preparation",name:"Tractor work",qty:8,unit:"hours",amt:18000,pd:18000},
        {id:13,plot:2,date:"2026-10-20",season:"Kharif 2026",cat:"Fertilizer",name:"DAP",qty:8,unit:"bag (50 kg)",amt:52000,pd:40000},
        {id:14,plot:3,date:"2026-11-18",season:"Rabi 2026-27",cat:"Seed",name:"Berseem seed",qty:20,unit:"kg",amt:14000,pd:14000}
      ],
      general:[], pays:[], tasks:[], tdone:{}, nid:20,
      cfg:{title:"Demo Farm",sub:"Example farm records · Demonstration only"}
    };
  }

  function safeFix(data) {
    try {
      if (!data || !Array.isArray(data.plots) || !Array.isArray(data.entries)) return emptyFarm();
      return typeof window.fix === "function" ? window.fix(data) : data;
    } catch (_) { return emptyFarm(); }
  }

  function setStatus(message) {
    SYNC_STATUS = message;
    var chip = document.querySelector(".appbar-meta .status-chip");
    if (chip) chip.innerHTML = '<i class="status-dot"></i>' + escText(message);
    var status = document.getElementById("accountSyncStatus");
    if (status) status.textContent = message;
  }

  function escText(value) {
    return String(value == null ? "" : value).replace(/[&<>"]/g, function (c) {
      return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;"}[c];
    });
  }

  function localKey(userId) { return LEGACY_KEY + "_user_" + userId; }

  function saveLocalForUser() {
    if (!ACTIVE_USER || DEMO_VIEW) return;
    try { localStorage.setItem(localKey(ACTIVE_USER), JSON.stringify(window.S)); } catch (_) {}
  }

  function showGenericDemo() {
    DEMO_VIEW = true;
    DEMO_SOURCE = "generic";
    DEMO_PUBLIC = false;
    window.S = safeFix(genericFarm());
    window.T = "dash";
    setStatus("Public demo · generic sample");
    drawSafely();
  }

  async function loadPublicDemo() {
    DEMO_VIEW = true;
    ACTIVE_USER = null;
    window.SBUSER = null;
    DEMO_SOURCE = "generic";
    DEMO_PUBLIC = false;
    setStatus("Loading public demo…");
    try {
      if (window.SB) {
        var result = await window.SB.from("farm_demo")
          .select("data,is_public,updated_at")
          .eq("id", true)
          .maybeSingle();
        if (result.error) throw result.error;
        if (result.data && result.data.is_public && result.data.data) {
          window.S = safeFix(result.data.data);
          DEMO_SOURCE = "owner";
          DEMO_PUBLIC = true;
          setStatus("Public demo · farm showcase");
          drawSafely();
          return;
        }
      }
    } catch (error) {
      console.warn("Public demo could not be loaded; using generic demo.", error);
    }
    showGenericDemo();
  }

  function drawSafely() {
    try { window.kp(); } catch (_) {}
    try { window.draw(); } catch (error) { console.error(error); }
    try { applyDemoLock(); } catch (_) {}
  }

  function applyDemoLock() {
    document.body.classList.toggle("demo-readonly", !!DEMO_VIEW);
    if (!DEMO_VIEW) return;
    /* The account screen remains interactive so visitors can register or sign in. */
    if (window.T !== "settings") {
      document.querySelectorAll("#app input,#app select,#app textarea").forEach(function (el) { el.disabled = true; });
    }
    var banner = document.getElementById("demoReadOnlyBanner");
    if (!banner) {
      banner = document.createElement("div");
      banner.id = "demoReadOnlyBanner";
      banner.style.cssText = "position:sticky;top:6px;z-index:20;background:#fff4d6;color:#654a13;border:1px solid #ead49a;border-radius:12px;padding:10px 13px;margin:0 0 12px;font-size:12px;font-weight:750;box-shadow:0 4px 15px rgba(0,0,0,.06)";
      var app = document.getElementById("app");
      if (app) app.insertBefore(banner, app.children[1] || null);
    }
    if (banner) banner.textContent = DEMO_SOURCE === "owner"
      ? "PUBLIC DEMO · Your farm showcase · Read only"
      : "PUBLIC DEMO · Generic sample farm · Read only";
  }

  /* Public demo interactions may navigate between screens and operate map controls,
     but cannot submit forms or invoke data-changing buttons. */
  document.addEventListener("click", function (event) {
    if (!DEMO_VIEW) return;
    var button = event.target && event.target.closest ? event.target.closest("button") : null;
    if (!button) return;
    if (button.closest("#nav")) return;
    var action = button.getAttribute("onclick") || "";
    if (/go\s*\(/.test(action) || /pg\s*\(/.test(action) || /fsr\s*\(/.test(action) || button.hasAttribute("data-a")) return;
    if (window.T === "settings" && /signIn|signUp|resetPassword/.test(action)) return;
    event.preventDefault();
    event.stopImmediatePropagation();
    if (window.toast) window.toast("Demo mode is read-only. Sign in to manage your own farm.");
  }, true);

  /* Replace the old global save hook. In demo mode nothing is written.
     Signed-in users are isolated by their Supabase user ID. */
  window.save = function () {
    if (DEMO_VIEW || !ACTIVE_USER) {
      if (DEMO_VIEW && window.toast) window.toast("Demo mode is read-only.");
      return;
    }
    saveLocalForUser();
    LOCAL_DIRTY = true;
    /* Do not auto-write a shared folder: account data stays in its own cache/cloud row. */
    queueCloudSync();
  };

  async function activateUser(user) {
    if (!user) {
      if (REMOTE_POLL) { clearInterval(REMOTE_POLL); REMOTE_POLL = null; }
      ACTIVE_USER = null;
      LOCAL_DIRTY = false;
      window.SBUSER = null;
      await loadPublicDemo();
      return;
    }
    if (ACTIVE_USER === user.id && !DEMO_VIEW) return;

    if (REMOTE_POLL) { clearInterval(REMOTE_POLL); REMOTE_POLL = null; }
    ACTIVE_USER = user.id;
    LOCAL_DIRTY = false;
    SYNC_CONFLICT = false;
    window.SBUSER = user;
    /* Preserve the original browser database before choosing the cloud copy. */
    if (user.id === OWNER_ID) {
      try {
        var legacyBackup = localStorage.getItem(LEGACY_KEY);
        if (legacyBackup && !localStorage.getItem(LEGACY_KEY + "_pre_upgrade_backup")) {
          localStorage.setItem(LEGACY_KEY + "_pre_upgrade_backup", legacyBackup);
        }
      } catch (_) {}
    }
    DEMO_VIEW = false;
    document.body.classList.remove("demo-readonly");
    var oldBanner = document.getElementById("demoReadOnlyBanner");
    if (oldBanner) oldBanner.remove();
    setStatus("Loading your private farm…");

    try {
      var response = await window.SB.from("farm_data")
        .select("data,version,updated_at")
        .eq("user_id", user.id)
        .maybeSingle();
      if (response.error) throw response.error;

      if (response.data && response.data.data) {
        window.S = safeFix(response.data.data);
        SYNC_VERSION = Number(response.data.version || 1);
        SYNC_UPDATED_AT = response.data.updated_at || null;
        saveLocalForUser();
        LOCAL_DIRTY = false;
        setStatus("Cloud data loaded · " + (user.email || "account"));
      } else {
        var cached = null;
        try { cached = localStorage.getItem(localKey(user.id)); } catch (_) {}
        /* Only the known original account may migrate the old un-namespaced key.
           New accounts never inspect or inherit farmrec1. */
        if (!cached && user.id === OWNER_ID) {
          try { cached = localStorage.getItem(LEGACY_KEY); } catch (_) {}
        }
        window.S = cached ? safeFix(JSON.parse(cached)) : safeFix(emptyFarm());
        SYNC_VERSION = 0;
        SYNC_UPDATED_AT = null;
        saveLocalForUser();
        LOCAL_DIRTY = true;
        setStatus("New private farm · preparing cloud sync");
        queueCloudSync(300);
      }

      await loadOwnerDemoSettings(user);
      startRemotePolling();
      window.T = "dash";
      drawSafely();
    } catch (error) {
      console.error(error);
      setStatus("Could not load cloud data · local copy preserved");
      try {
        var fallback = localStorage.getItem(localKey(user.id));
        if (fallback) window.S = safeFix(JSON.parse(fallback));
        else if (user.id === OWNER_ID && localStorage.getItem(LEGACY_KEY)) window.S = safeFix(JSON.parse(localStorage.getItem(LEGACY_KEY)));
        else window.S = safeFix(emptyFarm());
      } catch (_) { window.S = safeFix(emptyFarm()); }
      drawSafely();
      if (window.toast) window.toast("Cloud load failed. Your local copy was not overwritten.");
    }
  }

  async function loadOwnerDemoSettings(user) {
    DEMO_PUBLIC = false;
    if (!user || user.id !== OWNER_ID) return;
    try {
      var r = await window.SB.from("farm_demo").select("is_public")
        .eq("owner_id", user.id).maybeSingle();
      if (!r.error && r.data) DEMO_PUBLIC = !!r.data.is_public;
    } catch (_) {}
  }

  function queueCloudSync(delay) {
    if (!ACTIVE_USER || DEMO_VIEW || !window.SB || SYNC_CONFLICT) return;
    clearTimeout(SYNC_TIMER);
    SYNC_TIMER = setTimeout(syncCloud, delay == null ? 1400 : delay);
    setStatus(navigator.onLine === false ? "Offline · changes saved on this device" : "Changes waiting to sync…");
  }

  async function syncCloud() {
    SYNC_TIMER = null;
    if (!ACTIVE_USER || DEMO_VIEW || !window.SB || SYNC_BUSY || navigator.onLine === false) return;
    SYNC_BUSY = true;
    setStatus("Syncing your farm…");
    try {
      var result = await window.SB.rpc("sync_my_farm", {
        p_data: window.S,
        p_expected_version: SYNC_VERSION
      });
      if (result.error) throw result.error;
      var answer = result.data || {};
      if (answer.status === "conflict") {
        SYNC_CONFLICT = true;
        setStatus("Sync conflict · cloud has newer changes");
        drawSafely();
        return;
      }
      if (answer.status !== "saved") throw new Error("Unexpected sync response");
      SYNC_VERSION = Number(answer.version || (SYNC_VERSION + 1));
      SYNC_UPDATED_AT = answer.updated_at || new Date().toISOString();
      SYNC_CONFLICT = false;
      LOCAL_DIRTY = false;
      saveLocalForUser();
      setStatus("All changes synced · " + new Date().toLocaleTimeString());
      if (ACTIVE_USER === OWNER_ID && DEMO_PUBLIC) await publishDemoSnapshot();
      var status = document.getElementById("accountSyncStatus");
      if (status) status.textContent = SYNC_STATUS;
    } catch (error) {
      console.error(error);
      setStatus("Sync paused · will retry when online");
      if (ACTIVE_USER && !SYNC_CONFLICT && navigator.onLine !== false) queueCloudSync(8000);
    } finally {
      SYNC_BUSY = false;
    }
  }

  function startRemotePolling() {
    if (REMOTE_POLL) clearInterval(REMOTE_POLL);
    REMOTE_POLL = setInterval(checkRemoteUpdates, 20000);
  }

  async function checkRemoteUpdates() {
    if (!ACTIVE_USER || DEMO_VIEW || !window.SB || SYNC_BUSY || navigator.onLine === false) return;
    try {
      var r = await window.SB.from("farm_data").select("data,version,updated_at")
        .eq("user_id", ACTIVE_USER).maybeSingle();
      if (r.error || !r.data) return;
      var remoteVersion = Number(r.data.version || 1);
      if (remoteVersion <= SYNC_VERSION) return;
      if (LOCAL_DIRTY || SYNC_TIMER || SYNC_CONFLICT) {
        SYNC_CONFLICT = true;
        setStatus("Another device changed the farm · review sync conflict");
        if (window.T === "settings") drawSafely();
        return;
      }
      window.S = safeFix(r.data.data);
      SYNC_VERSION = remoteVersion;
      SYNC_UPDATED_AT = r.data.updated_at || null;
      saveLocalForUser();
      setStatus("Updated from another device · " + new Date().toLocaleTimeString());
      drawSafely();
    } catch (error) { console.warn("Background cloud check failed", error); }
  }

  async function publishDemoSnapshot() {
    if (!ACTIVE_USER || ACTIVE_USER !== OWNER_ID || !DEMO_PUBLIC) return;
    var r = await window.SB.from("farm_demo")
      .update({data:window.S, updated_at:new Date().toISOString()})
      .eq("owner_id", OWNER_ID);
    if (r.error) throw r.error;
  }

  async function setPublicDemo(enabled) {
    if (!ACTIVE_USER || ACTIVE_USER !== OWNER_ID) {
      alert("Only the farm owner can change the public demo setting.");
      return;
    }
    if (enabled && !confirm("Publish your current farm records as a read-only public demonstration? Visitors will be able to view the farm data, maps and reports.")) return;
    if (!enabled && !confirm("Turn off your farm showcase? Visitors will see the generic sample farm. Your private farm records will remain unchanged.")) return;
    try {
      var r = await window.SB.from("farm_demo").upsert({
        id:true, owner_id:OWNER_ID, data:window.S,
        is_public:!!enabled, updated_at:new Date().toISOString()
      }, {onConflict:"id"});
      if (r.error) throw r.error;
      DEMO_PUBLIC = !!enabled;
      setStatus(enabled ? "Your farm is the public demo" : "Public demo switched to generic sample");
      if (window.toast) window.toast(enabled ? "Your farm demo is now public and read-only." : "Generic demo is now shown to visitors.");
      drawSafely();
    } catch (error) {
      alert("Could not change public demo setting: " + (error.message || error));
    }
  }

  async function signIn() {
    var email = (document.getElementById("accountEmail") || {}).value || "";
    var password = (document.getElementById("accountPassword") || {}).value || "";
    if (!email.trim() || password.length < 8) {
      alert("Enter your email and password (at least 8 characters).");
      return;
    }
    setStatus("Signing in…");
    var r = await window.SB.auth.signInWithPassword({email:email.trim(),password:password});
    if (r.error) { setStatus("Sign in failed"); alert(r.error.message); return; }
    await activateUser(r.data.user);
  }

  async function signUp() {
    var email = (document.getElementById("accountEmail") || {}).value || "";
    var password = (document.getElementById("accountPassword") || {}).value || "";
    if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) || password.length < 8) {
      alert("Enter a valid email and a password of at least 8 characters.");
      return;
    }
    var r = await window.SB.auth.signUp({
      email:email.trim(), password:password,
      options:{emailRedirectTo:location.href.split("#")[0]}
    });
    if (r.error) { alert(r.error.message); return; }
    if (r.data && r.data.session && r.data.user) {
      await activateUser(r.data.user);
    } else {
      alert("Registration created. Check your email to confirm the account, then sign in.");
    }
  }

  async function resetPassword() {
    var email = (document.getElementById("accountEmail") || {}).value || "";
    if (!email.trim()) { alert("Enter your account email first."); return; }
    var r = await window.SB.auth.resetPasswordForEmail(email.trim(), {
      redirectTo:location.href.split("#")[0]
    });
    if (r.error) alert(r.error.message);
    else alert("Password reset email sent. Open the link, return to the app, then use the password update form.");
  }

  async function updatePassword() {
    var password = (document.getElementById("newAccountPassword") || {}).value || "";
    if (password.length < 8) { alert("Use at least 8 characters."); return; }
    var r = await window.SB.auth.updateUser({password:password});
    if (r.error) alert(r.error.message);
    else { alert("Password updated."); drawSafely(); }
  }

  async function signOut() {
    if (!confirm("Sign out of this account on this device? Your synced farm data remains online.")) return;
    if (REMOTE_POLL) { clearInterval(REMOTE_POLL); REMOTE_POLL = null; }
    var r = await window.SB.auth.signOut({scope:"local"});
    if (r.error) { alert(r.error.message); return; }
    ACTIVE_USER = null;
    window.SBUSER = null;
    await loadPublicDemo();
  }

  function downloadLegacyBackup() {
    try {
      var raw = localStorage.getItem(LEGACY_KEY + "_pre_upgrade_backup") || localStorage.getItem(LEGACY_KEY);
      if (!raw) { alert("No previous local backup was found on this device."); return; }
      var blob = new Blob([raw], {type:"application/json"});
      var link = document.createElement("a");
      link.href = URL.createObjectURL(blob);
      link.download = "farm-data-before-account-upgrade.json";
      document.body.appendChild(link); link.click();
      setTimeout(function(){ URL.revokeObjectURL(link.href); link.remove(); }, 500);
    } catch (error) { alert("Could not export the previous local backup: " + (error.message || error)); }
  }

  async function resolveCloudConflict() {
    if (!ACTIVE_USER || !SYNC_CONFLICT) return;
    if (!confirm("Load the latest cloud version? Your current device copy will first be saved as a separate safety file.")) return;
    try {
      localStorage.setItem(localKey(ACTIVE_USER) + "_conflict_backup", JSON.stringify(window.S));
      var r = await window.SB.from("farm_data").select("data,version,updated_at")
        .eq("user_id", ACTIVE_USER).single();
      if (r.error) throw r.error;
      window.S = safeFix(r.data.data);
      SYNC_VERSION = Number(r.data.version || 1);
      SYNC_UPDATED_AT = r.data.updated_at || null;
      SYNC_CONFLICT = false;
      LOCAL_DIRTY = false;
      saveLocalForUser();
      setStatus("Latest cloud version loaded · previous local copy backed up");
      drawSafely();
    } catch (error) {
      alert("Could not load cloud version: " + (error.message || error));
    }
  }

  function cloudCardUpgrade() {
    if (!window.SB) return '<div class="card n"><h2>Account</h2><p class="note">Cloud service is unavailable. Check your connection and reload.</p></div>';
    if (ACTIVE_USER) {
      var owner = ACTIVE_USER === OWNER_ID;
      return '<div class="card n"><div class="top"><h2>Account & automatic sync</h2><span class="badge">Private account</span></div>' +
        '<p class="note">Signed in as <b>' + escText(window.SBUSER && window.SBUSER.email || "") + '</b>. Your farm data is stored separately under this account and automatically syncs across devices.</p>' +
        '<div class="t"><small>Sync status</small><b id="accountSyncStatus">' + escText(SYNC_STATUS) + '</b></div>' +
        (SYNC_CONFLICT ? '<p class="note" style="color:var(--red)">A newer cloud version exists. Your local edits are preserved and have not overwritten it.</p><button class="btn o" onclick="resolveCloudConflict()">Review and load cloud version (keeps local safety copy)</button>' : '') +
        '<label>Set or change password</label><input id="newAccountPassword" type="password" autocomplete="new-password" placeholder="New password (8+ characters)"><button class="btn o" onclick="updatePassword()">Update password</button>' +
        (owner ? '<div class="divider" style="height:1px;background:var(--line);margin:16px 0"></div><h2>Public demo control</h2><p class="note">When enabled, visitors see your farm records in read-only mode. When disabled, they see the generic sample. Your private account is unaffected.</p><label class="ck"><input type="checkbox" '+(DEMO_PUBLIC?'checked':'')+' onchange="setPublicDemo(this.checked)"> Show my farm as the public demo</label><div class="note">'+(DEMO_PUBLIC?'Your farm showcase is currently public.':'Visitors currently see the generic sample farm.')+'</div>' : '') +
        '<button class="btn d o" onclick="signOut()">Sign out</button></div>';
    }
    return '<div class="card n"><h2>Sign in or create your farm account</h2><p class="note">Each account has its own private farm. New accounts start empty. Your farm data is never copied into another user account.</p>' +
      '<label>Email</label><input id="accountEmail" type="email" autocomplete="email" placeholder="you@example.com">' +
      '<label>Password</label><input id="accountPassword" type="password" autocomplete="current-password" placeholder="At least 8 characters">' +
      '<div class="bs"><button class="btn" onclick="signIn()">Sign in</button><button class="btn o" onclick="signUp()">Create account</button></div>' +
      '<button class="btn o" onclick="resetPassword()">Forgot password / set password for an existing account</button>' +
      '<p class="note">If you previously used email magic links, use password reset with the same email. This keeps the same account and its existing cloud records.</p></div>';
  }

  function settingsUpgrade() {
    var html = '<div class="section-head"><div><h1>Settings & data</h1><p>Account, sync, preferences and manual safety backups.</p></div></div>';
    html += cloudCardUpgrade();
    if (DEMO_VIEW) return html;
    html += '<div class="card n"><h2>Presentation settings</h2><label>Report title</label><input value="' + escText(window.S.cfg.title || "") + '" placeholder="Farm Performance Report" onchange="S.cfg.title=this.value;save();kp()"><label>Subtitle / farm location</label><input value="' + escText(window.S.cfg.sub || "") + '" placeholder="Village, district" onchange="S.cfg.sub=this.value;save();kp()"><label>Exchange rate, Rs per US$ (optional)</label><input type="number" step="any" value="' + (window.S.cfg.usd || "") + '" onchange="S.cfg.usd=parseFloat(this.value)||0;save()"></div>';
    html += priceCard();
    html += '<div class="card n"><h2>Manual backup</h2><p class="note">Automatic cloud sync is the normal protection. Use JSON export as an additional offline safety copy.</p><button class="btn o" onclick="dlJson()">Download JSON backup</button>' + (ACTIVE_USER === OWNER_ID && localStorage.getItem(LEGACY_KEY + "_pre_upgrade_backup") ? '<button class="btn o" onclick="downloadLegacyBackup()">Download pre-upgrade local backup</button>' : '') + '<label>Restore a JSON backup</label><input type="file" accept=".json,application/json" onchange="restoreFile(this.files[0])"><p class="note">Restoring replaces the currently signed-in account local data and then syncs it. Export a backup first.</p></div>';
    html += '<div class="card n"><h2>Local storage</h2><p class="note">Your device keeps a local copy for offline use. Cloud sync resumes when internet returns.</p><div class="note">' + (navigator.storage && navigator.storage.persist ? 'Persistent browser storage is supported.' : 'Browser storage may be cleared by the device.') + '</div></div>';
    return html;
  }

  /* Preserve the complete existing land editor but remove settings and backup
     from its bottom. */
  window.setv = function () {
    var html = ORIGINAL_setv();
    return html.replace(/<div class="card n" style="margin-top:14px"><h2>(Expected price and yield|Presentation settings)<\/h2>[\s\S]*$/, "");
  };

  window.morev = function () {
    return '<div class="section-head"><div><h1>More tools</h1><p>Planning, reports and app preferences.</p></div></div><div class="more-grid">' +
      '<button class="more-tile" onclick="go(\'todo\')"><span class="tile-icon">' + ico("check") + '</span><b>Tasks & reminders</b><small>Crop-stage work and your own tasks</small></button>' +
      '<button class="more-tile" onclick="go(\'stg\')"><span class="tile-icon">' + ico("calendar") + '</span><b>Crop stages</b><small>Track the current stage for each crop</small></button>' +
      '<button class="more-tile" onclick="go(\'settings\')"><span class="tile-icon">' + ico("settings") + '</span><b>Settings & account</b><small>Login, sync and preferences</small></button>' +
      '<button class="more-tile" onclick="PI=0;go(\'pres\')"><span class="tile-icon">' + ico("chart") + '</span><b>Farm report</b><small>Presentation and performance summary</small></button>' +
      '<button class="more-tile" onclick="go(\'home\')"><span class="tile-icon">' + ico("book") + '</span><b>Land summaries</b><small>Crop costs, yield and irrigation</small></button></div>';
  };

  var originalDraw = window.draw;
  window.draw = function () {
    if (window.T === "settings") {
      window.nav();
      var navButtons = document.querySelectorAll("#nav button");
      if (navButtons.length) navButtons[navButtons.length - 1].classList.add("on");
      document.body.className = "";
      document.getElementById("app").innerHTML = window.appHeader() + settingsUpgrade();
      applyDemoLock();
      return;
    }
    originalDraw();
    applyDemoLock();
  };

  window.signIn = signIn;
  window.signUp = signUp;
  window.resetPassword = resetPassword;
  window.updatePassword = updatePassword;
  window.signOut = signOut;
  window.setPublicDemo = setPublicDemo;
  window.resolveCloudConflict = resolveCloudConflict;
  window.downloadLegacyBackup = downloadLegacyBackup;

  window.cloudInit = function () {
    try {
      if (!window.supabase || !window.supabase.createClient) {
        setStatus("Cloud library unavailable · demo only");
        loadPublicDemo();
        return;
      }
      if (!window.SB) window.SB = window.supabase.createClient(
        "https://amfhzkhkxuovwfygepss.supabase.co",
        "sb_publishable__kj2T-bsueA0BH2dQcIaZw_S2Z88Raj"
      );
      window.SB.auth.onAuthStateChange(function (_event, session) {
        setTimeout(function () { activateUser(session && session.user ? session.user : null); }, 0);
      });
      window.SB.auth.getSession().then(function (response) {
        var session = response.data && response.data.session;
        return activateUser(session && session.user ? session.user : null);
      }).catch(function (error) {
        console.error(error);
        loadPublicDemo();
      });
    } catch (error) {
      console.error(error);
      loadPublicDemo();
    }
  };

  window.addEventListener("online", function () {
    if (ACTIVE_USER) queueCloudSync(250);
  });

  /* Start from an empty in-memory state. Never render the browser's legacy
     farmrec1 data to an anonymous visitor. The old key is only read for the
     original account after it authenticates. */
  window.S = safeFix(emptyFarm());
  window.T = "dash";
  window.draw = window.draw;
  window.cloudInit();
})();
