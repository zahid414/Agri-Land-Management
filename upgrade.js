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
  var LOCAL_REVISION = 0;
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

  function farmRecordCount(data) {
    if (!data || typeof data !== "object") return 0;
    return ["plots","entries","general","pays","tasks","stock","stockMoves","dairy"].reduce(function(total,key) {
      return total + (Array.isArray(data[key]) ? data[key].length : 0);
    }, 0);
  }
  function readFarmCandidate(key) {
    try {
      var raw = localStorage.getItem(key);
      if (!raw) return null;
      var parsed = JSON.parse(raw);
      if (!parsed || !Array.isArray(parsed.plots) || !Array.isArray(parsed.entries)) return null;
      return {key:key, raw:raw, data:safeFix(parsed), count:farmRecordCount(parsed)};
    } catch (_) { return null; }
  }

  function saveLocalForUser() {
    if (!ACTIVE_USER || DEMO_VIEW) return;
    try {
      localStorage.setItem(localKey(ACTIVE_USER), JSON.stringify(window.S));
      localStorage.setItem(localKey(ACTIVE_USER)+"_sync", JSON.stringify({dirty:LOCAL_DIRTY,version:SYNC_VERSION}));
    } catch (e) {
      console.error(e);
      alert("Could not save on this device (storage may be full). Download a JSON backup from Settings now.");
    }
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
    if (button.closest("#nav") || button.closest("#gate") || button.closest("#agriDockHandle,#agriDlg,#agriMsg,#gLang")) return;
    var action = button.getAttribute("onclick") || "";
    if (/go\s*\(/.test(action) || /pg\s*\(/.test(action) || /fsr\s*\(/.test(action) || /agri(LogF|LogMore|CatAll|Open|Lang|HideWelcome)\s*\(/.test(action) || button.hasAttribute("data-a")) return;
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
    LOCAL_REVISION++;
    LOCAL_DIRTY = true;
    saveLocalForUser();
    /* Do not auto-write a shared folder: account data stays in its own cache/cloud row. */
    queueCloudSync();
  };

  async function activateUser(user) {
    if (!user) {
      if (REMOTE_POLL) { clearInterval(REMOTE_POLL); REMOTE_POLL = null; }
      ACTIVE_USER = null; LOCAL_DIRTY = false; LOCAL_REVISION = 0;
      window.SBUSER = null; await loadPublicDemo(); return;
    }
    if (ACTIVE_USER === user.id && !DEMO_VIEW) return;
    if (REMOTE_POLL) { clearInterval(REMOTE_POLL); REMOTE_POLL = null; }
    ACTIVE_USER = user.id; LOCAL_DIRTY = false; LOCAL_REVISION = 0;
    SYNC_CONFLICT = false; window.SBUSER = user;
    var keys = [localKey(user.id), localKey(user.id) + "_pre_cloud_backup"];
    if (user.id === OWNER_ID) {
      keys.push(LEGACY_KEY, LEGACY_KEY + "_pre_upgrade_backup");
      try {
        var legacyBackup = localStorage.getItem(LEGACY_KEY);
        if (legacyBackup && !localStorage.getItem(LEGACY_KEY + "_pre_upgrade_backup"))
          localStorage.setItem(LEGACY_KEY + "_pre_upgrade_backup", legacyBackup);
      } catch (_) {}
    }
    var candidates = [];
    keys.forEach(function(key) { var item=readFarmCandidate(key); if(item)candidates.push(item); });
    candidates.sort(function(x,y) { return y.count-x.count; });
    // The live account copy wins over older, larger backups (which may hold deleted records).
    var current = candidates.filter(function(c){return c.key===localKey(user.id);})[0];
    var bestLocal = current || candidates[0] || null;
    var meta = null;
    try { meta = JSON.parse(localStorage.getItem(localKey(user.id)+"_sync")); } catch (_) {}
    var pending = !!(meta && meta.dirty && current);
    SYNC_VERSION = Number(meta && meta.version || 0);
    if (bestLocal) {
      try {
        var backupKey=localKey(user.id)+"_pre_cloud_backup";
        if (!localStorage.getItem(backupKey)) localStorage.setItem(backupKey,bestLocal.raw);
      } catch (_) {}
    }
    DEMO_VIEW = false; document.body.classList.remove("demo-readonly");
    var oldBanner=document.getElementById("demoReadOnlyBanner"); if(oldBanner)oldBanner.remove();
    setStatus("Loading your private farm…");
    try {
      var response=await window.SB.from("farm_data").select("data,version,updated_at")
        .eq("user_id",user.id).maybeSingle();
      if(response.error)throw response.error;
      var cloudData=response.data&&response.data.data;
      var cloudCount=farmRecordCount(cloudData);
      if(pending) {
        // Unsynced edits from an earlier session: never overwrite them with the cloud copy.
        window.S=current.data; LOCAL_DIRTY=true;
        SYNC_CONFLICT=Number(response.data&&response.data.version||0)!==SYNC_VERSION;
        if(SYNC_CONFLICT) {
          try { localStorage.setItem(localKey(user.id)+"_conflict_backup",current.raw); } catch (_) {}
        }
        setStatus(SYNC_CONFLICT?"Sync conflict · your offline edits are kept on this device":"Offline edits found · syncing");
      } else if(response.data&&cloudData&&cloudCount>0) {
        window.S=safeFix(cloudData); SYNC_VERSION=Number(response.data.version||1);
        SYNC_UPDATED_AT=response.data.updated_at||null; LOCAL_DIRTY=false; saveLocalForUser();
        setStatus("Cloud data loaded · "+(user.email||"account"));
      } else if(bestLocal&&bestLocal.count>cloudCount) {
        window.S=bestLocal.data; SYNC_VERSION=Number(response.data&&response.data.version||0);
        SYNC_UPDATED_AT=response.data&&response.data.updated_at||null; LOCAL_DIRTY=true; saveLocalForUser();
        setStatus("Recovered local farm · preparing safe cloud sync");
      } else if(response.data) {
        window.S=safeFix(cloudData||emptyFarm()); SYNC_VERSION=Number(response.data.version||1);
        SYNC_UPDATED_AT=response.data.updated_at||null; LOCAL_DIRTY=false; saveLocalForUser();
        setStatus("Cloud farm is empty · ready for your records");
      } else {
        window.S=bestLocal?bestLocal.data:safeFix(emptyFarm()); SYNC_VERSION=0; SYNC_UPDATED_AT=null;
        LOCAL_DIRTY=!!(bestLocal&&bestLocal.count); saveLocalForUser();
        setStatus(LOCAL_DIRTY?"Local farm found · preparing cloud sync":"New private farm · ready");
      }
      await loadOwnerDemoSettings(user);
      if(LOCAL_DIRTY)queueCloudSync(4500);
      startRemotePolling(); window.T="dash"; drawSafely();
    } catch(error) {
      console.error(error); setStatus("Could not load cloud data · local copy preserved");
      try { window.S=bestLocal?bestLocal.data:safeFix(emptyFarm()); } catch(_) { window.S=safeFix(emptyFarm()); }
      drawSafely();
      if(window.toast)window.toast("Cloud load failed. Your local copy was not overwritten.");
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
    SYNC_TIMER=null;
    if(!ACTIVE_USER||DEMO_VIEW||!window.SB||SYNC_BUSY||navigator.onLine===false)return;
    SYNC_BUSY=true;
    var sentUser=ACTIVE_USER, sentRevision=LOCAL_REVISION, sentSnapshot;
    try { sentSnapshot=JSON.parse(JSON.stringify(window.S)); } catch(_) { sentSnapshot=window.S; }
    setStatus("Syncing your farm…");
    try {
      var result=await window.SB.rpc("sync_my_farm",{p_data:sentSnapshot,p_expected_version:SYNC_VERSION});
      if(result.error)throw result.error;
      if(ACTIVE_USER!==sentUser)return;
      var answer=result.data||{};
      if(answer.status==="conflict") {
        SYNC_CONFLICT=true; setStatus("Sync conflict · cloud has newer changes"); drawSafely(); return;
      }
      if(answer.status!=="saved")throw new Error("Unexpected sync response");
      SYNC_VERSION=Number(answer.version||(SYNC_VERSION+1));
      SYNC_UPDATED_AT=answer.updated_at||new Date().toISOString();
      SYNC_CONFLICT=false; LOCAL_DIRTY=LOCAL_REVISION!==sentRevision; saveLocalForUser();
      setStatus(LOCAL_DIRTY?"New edits waiting to sync…":"All changes synced · "+new Date().toLocaleTimeString());
      var status=document.getElementById("accountSyncStatus"); if(status)status.textContent=SYNC_STATUS;
    } catch(error) {
      console.error(error); setStatus("Sync paused · will retry when online");
      if(ACTIVE_USER&&!SYNC_CONFLICT&&navigator.onLine!==false)queueCloudSync(8000);
    } finally {
      SYNC_BUSY=false;
      if(ACTIVE_USER&&LOCAL_DIRTY&&!SYNC_CONFLICT&&navigator.onLine!==false&&!SYNC_TIMER)queueCloudSync(1200);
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

/* ---- Additional farm features merged into this same upgrade.js ---- */
/* Merged Agri-Land Management feature extension. */
(function () {
"use strict";
if (window.__FARM_UPGRADE_V1__) return;
window.__FARM_UPGRADE_V1__ = true;
var OWNER="27d9a387-161b-4dd1-97cc-27bd19c00673";
var S=window.S, old={
 addv:window.addv, morev:window.morev, dash:window.dash, draw:window.draw,
 saveE0:window.saveE0, edit:window.edit, del:window.del, mkMap:window.mkMap, initMaps:window.initMaps
};
function data(){return window.S||{}}
function stock(){var s=data();if(!Array.isArray(s.stock))s.stock=[];if(!Array.isArray(s.stockMoves))s.stockMoves=[];return s}
function esc(x){return String(x==null?"":x).replace(/[&<>"']/g,function(c){return {"&":"&amp;","<":"&lt;",">":"&gt;",'"':"&quot;","'":"&#39;"}[c]})}
function n(x){return Math.round((Number(x)||0)*100)/100}
function say(x){if(window.toast)window.toast(x);else alert(x)}
function today(){return window.today?window.today():new Date().toLocaleDateString('en-CA')}
function owner(){return !!(window.SBUSER&&window.SBUSER.id===OWNER)}

/* Seed quantity is explicitly maund; existing numeric values are preserved. */
if(window.FM&&window.FM.Seed)window.FM.Seed.q=["Quantity (maund)","maund"];

/* Stop upgrade.js from silently refreshing the public showcase after each private sync.
   The explicit publish action below uses the original Supabase .from method. */
var client=window.SB, rawFrom=client&&client.from?client.from.bind(client):null;
if(client&&rawFrom)try{
 client.from=function(table){
  var q=rawFrom(table);if(table!=="farm_demo")return q;
  return new Proxy(q,{get:function(t,p){
   if(p==="update")return function(){return{eq:function(){return Promise.resolve({data:null,error:null})}}};
   if(p==="upsert")return function(payload){
    var copy=Array.isArray(payload)?payload.map(function(x){return Object.assign({},x)}):Object.assign({},payload||{});
    (Array.isArray(copy)?copy:[copy]).forEach(function(row){if(row&&row.data&&typeof row.data==="object"){row.data=Object.assign({},row.data);delete row.data.stock;delete row.data.stockMoves;}});
    return t.upsert(copy);
   };
   var v=t[p];return typeof v==="function"?v.bind(t):v;
  }});
 };
}catch(e){console.warn("Public snapshot protection could not be installed",e)}
window.publishLatestFarmDemo=async function(){
 if(!owner()||!rawFrom){alert("Sign in with the farm-owner account and reconnect to the cloud.");return}
 if(!confirm("Publish the latest saved cloud farm data as the public demo snapshot? Visitors will see this copy until you publish again."))return;
 try{
  var c=await rawFrom("farm_data").select("data").eq("user_id",OWNER).maybeSingle();
  if(c.error)throw c.error;if(!c.data||!c.data.data)throw Error("No saved cloud farm data. Wait for sync to finish.");
  var publicCopy=Object.assign({},c.data.data);delete publicCopy.stock;delete publicCopy.stockMoves;
  var r=await rawFrom("farm_demo").update({data:publicCopy,updated_at:new Date().toISOString()}).eq("owner_id",OWNER);
  if(r.error)throw r.error;say("Public demo snapshot updated. Later private changes will stay private.");
 }catch(e){alert("Publish failed: "+(e.message||e))}
};

/* Stock screen */
function stockView(){
 if(!window.SBUSER)return '<div class="card n"><h2>Farm stock</h2><p class="note">Stock inventory is private. Sign in to manage your own farm inventory.</p><button class="btn o" onclick="go(\'settings\')">Sign in</button></div>';
 var s=stock(), rows=s.stock.map(function(x){return'<tr><td><b>'+esc(x.name)+'</b><small style="display:block">'+esc(x.category)+'</small></td><td class="r">'+n(x.qty)+' '+esc(x.unit)+'</td><td class="r">'+n(x.min)+'</td><td><button class="btn s o" onclick="editStock('+x.id+')">Edit</button> <button class="btn s d" onclick="deleteStock('+x.id+')">Delete</button></td></tr>'}).join("");
 var moves=s.stockMoves.slice().reverse().slice(0,40).map(function(x){return'<tr><td>'+esc(x.date)+'</td><td>'+esc(x.itemName)+'</td><td>'+esc(x.action)+'</td><td class="r">'+n(x.qty)+' '+esc(x.unit)+'</td><td>'+esc(x.note||"")+'</td></tr>'}).join("");
 return '<div class="section-head"><div><h1>Farm stock</h1><p>Track purchased materials and deduct them when used on crops.</p></div><button class="btn o" onclick="go(\'more\')">Back</button></div>'+
 '<div class="card n"><h2 id="stockTitle">Add stock item</h2><input id="stockId" type="hidden"><label>Item name</label><input id="stockName" placeholder="DAP, Urea, pesticide, seed..."><div class="g"><div><label>Category</label><select id="stockCat"><option>Fertilizer</option><option>Pesticide</option><option>Seed</option><option>Diesel</option><option>Other</option></select></div><div><label>Unit</label><select id="stockUnit"><option>bag (50 kg)</option><option>kg</option><option>litre</option><option>ml</option><option>gram</option><option>packet</option><option>maund</option><option>bags</option><option>units</option></select></div></div><div class="g"><div><label>Available quantity</label><input id="stockQty" type="number" min="0" step="any"></div><div><label>Low-stock alert at</label><input id="stockMin" type="number" min="0" step="any"></div></div><label>Note</label><input id="stockNote" placeholder="Purchase date, shop, batch..."><div class="bs"><button class="btn" onclick="saveStockItem()">Save item</button><button class="btn o" onclick="clearStockForm()">Clear</button></div></div>'+
 '<div class="card n"><h2>Current inventory</h2><div class="sc"><table class="tb"><tr><th>Item</th><th class="r">Available</th><th class="r">Alert</th><th>Actions</th></tr>'+(rows||'<tr><td colspan="4">No stock added yet.</td></tr>')+'</table></div></div>'+
 '<div class="card n"><h2>Stock movement history</h2><div class="sc"><table class="tb"><tr><th>Date</th><th>Item</th><th>Action</th><th class="r">Quantity</th><th>Details</th></tr>'+(moves||'<tr><td colspan="5">No movements yet.</td></tr>')+'</table></div></div>';
}
window.saveStockItem=function(){
 var s=stock(),id=Number(document.getElementById("stockId").value||0),name=document.getElementById("stockName").value.trim(),qty=Number(document.getElementById("stockQty").value),unit=document.getElementById("stockUnit").value;
 if(!name||!isFinite(qty)||qty<0){alert("Enter item name and valid quantity.");return}
 var it={id:id||Date.now(),name:name,category:document.getElementById("stockCat").value,qty:n(qty),unit:unit,min:n(document.getElementById("stockMin").value),note:document.getElementById("stockNote").value};
 if(id){var old=s.stock.find(function(x){return x.id===id});if(old){if(old.unit!==unit&&s.stockMoves.some(function(m){return m.itemId===id&&m.action==="Used"})){alert("Keep the unit unchanged for an item with usage history.");return}Object.assign(old,it)}}
 else s.stock.push(it);
 window.save();window.draw();say("Stock saved.");
};
window.clearStockForm=function(){["stockId","stockName","stockQty","stockMin","stockNote"].forEach(function(id){var e=document.getElementById(id);if(e)e.value=""});var t=document.getElementById("stockTitle");if(t)t.textContent="Add stock item"};
window.editStock=function(id){var x=stock().stock.find(function(i){return i.id===id});if(!x)return;document.getElementById("stockId").value=x.id;document.getElementById("stockName").value=x.name;document.getElementById("stockCat").value=x.category;document.getElementById("stockUnit").value=x.unit;document.getElementById("stockQty").value=x.qty;document.getElementById("stockMin").value=x.min||"";document.getElementById("stockNote").value=x.note||"";document.getElementById("stockTitle").textContent="Edit stock item";window.scrollTo(0,0)};
window.deleteStock=function(id){var s=stock(),x=s.stock.find(function(i){return i.id===id});if(!x||!confirm("Delete "+x.name+" from inventory? History will remain."))return;s.stock=s.stock.filter(function(i){return i.id!==id});window.save();window.draw()};
window.morev=function(){var h=old.morev?old.morev():"";if(!window.SBUSER)return h;var tile='<button class="more-tile" onclick="go(\'stock\')"><span class="tile-icon">'+window.ico("boxes")+'</span><b>Farm stock</b><small>Fertilizer, pesticide, seed and other inventory</small></button>',i=h.lastIndexOf("</div>");return i<0?h+tile:h.slice(0,i)+tile+h.slice(i)};

/* Stock-use selector is integrated with the activity form and supports safe edits. */
function movementsFor(id){return stock().stockMoves.filter(function(m){return m.action==="Used"&&(m.entryIds||[]).indexOf(Number(id))>=0})}
function movementFor(id){return movementsFor(id)[0]||null}
window.addv=function(){
 var h=old.addv?old.addv():"",cat=window.AT||"",editId=Number(window.ED||0),linked=editId?movementsFor(editId):[],current=linked.length?linked[0]:null;
 var items=stock().stock.filter(function(x){return x.category===cat&&(Number(x.qty)>0||(current&&x.id===current.itemId))});
 if(items.length&&["Fertilizer","Pesticide","Seed","Diesel","Other"].indexOf(cat)>=0){
  var block='<div class="card n" style="margin-top:10px"><h3>Deduct from existing stock</h3><label>Choose stock item</label><select id="stockUseId" onchange="stockUseChanged()"><option value="">Do not deduct from stock</option>'+items.map(function(x){return'<option value="'+x.id+'" '+(current&&x.id===current.itemId?'selected':'')+'>'+esc(x.name)+' · '+n(x.qty)+' '+esc(x.unit)+' available</option>'}).join("")+'</select><p class="note">The activity quantity is deducted when saved. Units must match. When editing, the previous stock movement is adjusted only after the entry saves.</p></div>';
  var saveBtn=/<button class="btn" onclick="saveE\(\)">[\s\S]*?<\/button>/;
  var match=h.match(saveBtn);
  if(match)h=h.replace(saveBtn,block+match[0]);else h+=block;
 }
 return h;
};
window.stockUseChanged=function(){var id=Number((document.getElementById("stockUseId")||{}).value||0),it=stock().stock.find(function(x){return x.id===id}),u=document.getElementById("fu");if(it&&u&&Array.prototype.some.call(u.options,function(o){return o.value===it.unit}))u.value=it.unit};

/* Delete first, then reverse stock only if the legacy delete actually succeeded. */
window.edit=function(id){if(old.edit)return old.edit(id)};
window.del=function(id){
 var s=stock(),e=(s.entries||[]).find(function(x){return Number(x.id)===Number(id)}),ids=e?(e.grp?(s.entries||[]).filter(function(x){return x.grp===e.grp}).map(function(x){return Number(x.id)}):[Number(id)]):[Number(id)];
 if(old.del)old.del(id);
 var stillExists=(s.entries||[]).some(function(x){return ids.indexOf(Number(x.id))>=0});
 if(stillExists)return;
 s.stockMoves.slice().forEach(function(m){
  if(m.action!=="Used"||!(m.entryIds||[]).some(function(x){return ids.indexOf(Number(x))>=0}))return;
  var it=s.stock.find(function(x){return Number(x.id)===Number(m.itemId)});
  if(it)it.qty=n(Number(it.qty)+Number(m.qty||0));
  s.stockMoves=s.stockMoves.filter(function(x){return x!==m});
 });
 window.save();
};
window.saveE0=function(){
 var editId=Number(window.ED||0),stockId=Number((document.getElementById("stockUseId")||{}).value||0);
 var s=stock(),entry=editId?(s.entries||[]).find(function(x){return Number(x.id)===editId}):null,oldQty=entry?Number(entry.qty||0):0;
 var linked=editId?movementsFor(editId):[],prior=linked[0]||null;
 if(linked.length>1){alert("This activity has multiple stock movements. It was not changed; please review the stock register first.");return}
 if(editId&&prior&&entry&&Number(prior.qty)+1e-7<oldQty){alert("The recorded stock movement is smaller than this activity quantity. No changes were made to protect stock balances.");return}
 if(editId&&prior&&!s.stock.some(function(x){return Number(x.id)===Number(prior.itemId)})){alert("The original stock item for this activity is missing. No changes were made; review the stock register first.");return}
 var selected=stockId?s.stock.find(function(x){return Number(x.id)===stockId}):null;
 if(stockId&&!selected){alert("Selected stock item not found.");return}
 var unitEl=document.getElementById("fu"),unit=unitEl?unitEl.value:((window.FM[window.AT]||{}).q||[])[1];if(Array.isArray(unit))unit=unit[0];
 var requested=Number((document.getElementById("fq")||{}).value||0);
 if(selected){
  if(String(unit)!==String(selected.unit)){alert("Unit mismatch: activity uses "+unit+" while stock uses "+selected.unit+".");return}
  var available=Number(selected.qty)||0;
  if(prior&&Number(prior.itemId)===Number(selected.id)&&entry)available+=oldQty;
  if(!requested||requested<0){alert("Enter a valid activity quantity.");return}
  if(requested>available+1e-7){alert("Insufficient stock. Available after reversing the previous issue: "+available+" "+selected.unit+".");return}
 }
 if(editId){
  if(old.saveE0)old.saveE0();
  if(Number(window.ED||0)===editId)return;
  var updated=(s.entries||[]).find(function(x){return Number(x.id)===editId});
  if(!updated)return;
  if(prior){
   var oldItem=s.stock.find(function(x){return Number(x.id)===Number(prior.itemId)});
   if(oldItem)oldItem.qty=n(Number(oldItem.qty)+oldQty);
   var remaining=(prior.entryIds||[]).filter(function(x){return Number(x)!==editId});
   if(remaining.length){prior.qty=n(Number(prior.qty)-oldQty);prior.entryIds=remaining;}
   else s.stockMoves=s.stockMoves.filter(function(x){return x!==prior});
  }
  if(selected){
   var q=n(updated.qty||0);
   if(q>Number(selected.qty)+1e-7){alert("The saved quantity exceeds available stock. Stock was not deducted; please review the entry and stock register.");window.save();return}
   selected.qty=n(Number(selected.qty)-q);
   s.stockMoves.push({id:Date.now(),itemId:selected.id,itemName:selected.name,action:"Used",qty:q,unit:selected.unit,date:today(),entryIds:[editId],note:"Adjusted on edited crop activity"});
  }
  window.save();say(selected?"Stock usage updated.":"Previous stock usage returned to inventory.");
  return;
 }
 if(!selected){if(old.saveE0)old.saveE0();return}
 var before=(s.entries||[]).length;
 if(old.saveE0)old.saveE0();
 var added=(s.entries||[]).slice(before);
 if(!added.length)return;
 var total=added.reduce(function(sum,e){return sum+(Number(e.qty)||0)},0);
 if(total<=0)return;
 if(total>Number(selected.qty)+1e-7){alert("Saved quantity exceeds available stock. Please review stock balances.");return}
 selected.qty=n(Number(selected.qty)-total);
 s.stockMoves.push({id:Date.now(),itemId:selected.id,itemName:selected.name,action:"Used",qty:n(total),unit:selected.unit,date:today(),entryIds:added.map(function(e){return e.id}),note:"Used on crop activity"});
 window.save();say(n(total)+" "+selected.unit+" deducted from "+selected.name+". Remaining: "+selected.qty+" "+selected.unit+".");
};
/* Excel workbook: full activity details, finance, stock and per-land sheets. */
function allActivity(entries){
 var r=[["Date","Season","Land","Crop","Activity","Product / variety","Method / source","Quantity","Unit","Workers","Days","Rate (Rs)","Amount (Rs)","Paid grain (maund)","Paid to","Paid (Rs)","Due (Rs)","Notes"]];
 entries.slice().sort(function(a,b){return(a.date||"").localeCompare(b.date||"")}).forEach(function(e){var p=window.pl(e.plot);r.push([e.date||"",e.season||"",p?window.dn(p):"",p?p.crop:"",e.cat||"",e.name||"",e.sub||e.src||"",n(e.qty),e.unit||"",e.n1||"",e.n2||"",n(e.r),n(e.amt),n(e.gq),e.ven||"",window.paidOf?n(window.paidOf(e)):n(e.pd),window.due?n(window.due(e)):0,e.note||""])});
 return r;
}
window.lrows=function(p){
 var c=window.calc(p),es=(data().entries||[]).filter(function(e){return e.plot===p.id}),r=[["Land",window.dn(p)],["Place",window.plc(p)||""],["Crop",p.crop],["Area (acres)",n(p.acres)],["Area (kanal)",n(p.acres*8)],["Sowing date",p.sow||""],["Season",p.season||""],[],["Total cost (Rs)",n(c.cost)],["Cost per acre (Rs)",p.acres?n(c.cost/p.acres):0],["Harvest (maund)",n(c.yq)],["Fodder cut (maund)",n(c.cut)],["Sales (Rs)",n(c.sale)],["Net (Rs)",n(c.sale-c.cost)],[],["Date","Season","Activity","Name/detail","Method/source","Quantity","Unit","Workers","Days","Rate (Rs)","Amount (Rs)","Paid grain (maund)","Paid to","Paid (Rs)","Due (Rs)","Note"]];
 es.sort(function(a,b){return(a.date||"").localeCompare(b.date||"")}).forEach(function(e){r.push([e.date||"",e.season||"",e.cat||"",e.name||"",e.sub||e.src||"",n(e.qty),e.unit||"",e.n1||"",e.n2||"",n(e.r),n(e.amt),n(e.gq),e.ven||"",window.paidOf?n(window.paidOf(e)):n(e.pd),window.due?n(window.due(e)):0,e.note||""])});
 return r;
};
window.dlSheets=function(lands,fn){
 var s=data(),used={summary:1},sh=[["Summary",window.srows(lands)]];
 sh.push(["All Activities",allActivity(s.entries||[])]);
 (lands||[]).forEach(function(p){sh.push([window.sn(window.dn(p),used),window.lrows(p)])});
 if((s.general||[]).length){sh.push(["Farm finances",window.farmFinanceRows()]);sh.push(["Person ledger",window.personLedgerRows()])}
 sh.push(["Stock inventory",[["Item","Category","Quantity","Unit","Low-stock alert","Notes"]].concat((s.stock||[]).map(function(x){return[x.name,x.category,n(x.qty),x.unit,n(x.min),x.note||""]}))]);
 sh.push(["Stock movements",[["Date","Item","Action","Quantity","Unit","Details"]].concat((s.stockMoves||[]).map(function(x){return[x.date,x.itemName,x.action,n(x.qty),x.unit,x.note||""]}))]);
 if(window.agriAccountingSheets){window.agriAccountingSheets().forEach(function(sheet){sh.push([sheet[0],sheet[1]]);});}
 var blob=window.xlsx(sh),a=document.createElement("a");a.href=URL.createObjectURL(blob);a.download=(fn||"Farm_records")+"_"+today()+".xlsx";document.body.appendChild(a);a.click();setTimeout(function(){document.body.removeChild(a);URL.revokeObjectURL(a.href)},700);say("Downloading complete Excel workbook.");
};
window.dlAll=function(){window.dlSheets(window.LV(),"Farm_all_lands")};
window.dash=function(){var h=old.dash?old.dash():"";return h.replace('ico("file",20)','<svg viewBox="0 0 24 24" width="20" height="20" fill="none" stroke="currentColor" stroke-width="1.8"><rect x="3" y="3" width="18" height="18" rx="2"/><path d="M3 9h18M3 15h18M9 3v18M15 3v18"/></svg>')};

/* Maps: proper full-screen button and better GPS error guidance. */
function gpsError(e){var m="Could not get location.";if(e&&e.code===1)m="Location permission denied. Allow location for this website in Android/Chrome settings.";else if(e&&e.code===2)m="Device cannot determine location. Turn on Location/GPS and try outdoors.";else if(e&&e.code===3)m="GPS timed out. Turn on Location and retry.";alert(m+" You can paste coordinates from Google Maps instead.")}
window.gps=function(id,mode){
 if(!navigator.geolocation){alert("GPS is unavailable in this browser.");return}
 navigator.geolocation.getCurrentPosition(function(r){var p=window.tgt(id);if(!p)return;var c=[r.coords.latitude,r.coords.longitude];if(mode)p.pts.push(c);else p.loc=c;if(id){window.save();window.draw()}else window.ua();say("GPS captured: "+c[0].toFixed(6)+", "+c[1].toFixed(6))},gpsError,{enableHighAccuracy:true,maximumAge:0,timeout:30000});
};
var css=document.createElement("style");css.textContent='.map{position:relative}.map-fullscreen-btn{position:absolute;z-index:15;right:10px;bottom:10px;background:#17432f;color:white;border:1px solid #fff8;border-radius:10px;padding:9px 12px;font-weight:700;box-shadow:0 2px 10px #0004}.map:fullscreen{width:100vw!important;height:100vh!important;background:#111}.map:fullscreen .mv{height:100vh!important}.map.map-expanded{position:fixed!important;inset:0!important;z-index:99999!important;height:100dvh!important;background:#111!important}.map.map-expanded .mv{height:100dvh!important}.map.map-expanded .map-fullscreen-btn{position:fixed;top:12px;right:12px;bottom:auto}';document.head.appendChild(css);
if(old.mkMap)window.mkMap=function(el){old.mkMap(el);if(el&&!el.querySelector(".map-fullscreen-btn")){var b=document.createElement("button");b.className="map-fullscreen-btn";b.type="button";b.textContent="⛶ Full screen";b.onclick=function(e){e.preventDefault();e.stopPropagation();if(el.requestFullscreen){var p=el.requestFullscreen();if(p&&p.catch)p.catch(function(){el.classList.toggle("map-expanded")})}else el.classList.toggle("map-expanded")};el.appendChild(b)}};
if(old.initMaps)window.initMaps=function(){old.initMaps();document.querySelectorAll(".map .mc").forEach(function(c){if(c.dataset.gpsfix)return;c.dataset.gpsfix="1";c.addEventListener("click",function(e){var b=e.target.closest&&e.target.closest('[data-a="loc"]');if(!b)return;e.preventDefault();e.stopImmediatePropagation();var el=c.closest(".map"),key=el&&el.getAttribute("data-m");if(!navigator.geolocation){alert("GPS unavailable.");return}navigator.geolocation.getCurrentPosition(function(p){if(window.MV&&key&&window.MV[key]){window.MV[key].c=[p.coords.latitude,p.coords.longitude];window.MV[key].z=Math.max(window.MV[key].z||14,17);window.mkMap(el)}},gpsError,{enableHighAccuracy:true,maximumAge:0,timeout:30000})},true)})};

/* Settings: owner gets a deliberate manual publish button. */
var baseDraw=window.draw;
window.draw=function(){
 if(window.T==="stock"){window.nav();document.body.className="";document.getElementById("app").innerHTML=window.appHeader()+stockView();return}
 if(baseDraw)baseDraw();
 if(window.T==="settings"&&owner()&&!document.getElementById("publishSnapshotCard")){
  var app=document.getElementById("app"),card=document.createElement("div");card.id="publishSnapshotCard";card.className="card n";
  card.innerHTML='<h2>Public demo snapshot</h2><p class="note">The public demo is a fixed snapshot. Private changes made after publishing will not appear to visitors until you publish again.</p><button class="btn o" onclick="publishLatestFarmDemo()">Publish latest cloud data to public demo</button>';app.appendChild(card);
 }
};
/* Farm-wide 7-day weather dashboard. One dashboard icon; location is derived
   from the registered farm map coordinates, not the phone's live GPS. */
var FARM_WX=null,FARM_WX_LOADING=false,FARM_WX_ERROR="",FARM_WX_CACHE_FRESH=false;
var FARM_WX_SELECTED_ID="all";
var FARM_WX_REQUEST_KEY="";
function farmWeatherLocations(){
 var roots=(window.TOP?window.TOP():[]), candidates=[];
 function add(p,index){
  if(!p)return;
  var pts=Array.isArray(p.pts)?p.pts:[],c=null;
  if(pts.length){var la=0,lo=0,count=0;pts.forEach(function(q){if(q&&isFinite(Number(q[0]))&&isFinite(Number(q[1]))){la+=Number(q[0]);lo+=Number(q[1]);count++}});if(count)c=[la/count,lo/count]}
  else if(p.loc&&p.loc.length>=2)c=[Number(p.loc[0]),Number(p.loc[1])];
  if(c&&isFinite(c[0])&&isFinite(c[1]))candidates.push({id:String(p.id!=null?p.id:index),c:c,p:p});
 }
 roots.forEach(add);
 if(!candidates.length)(window.LV?window.LV():[]).forEach(add);
 return candidates;
}
function farmWeatherLocation(){
 var candidates=farmWeatherLocations(); if(!candidates.length)return null;
 if(FARM_WX_SELECTED_ID!=="all"){
  var selected=candidates.find(function(x){return x.id===String(FARM_WX_SELECTED_ID)});
  if(selected)return {lat:selected.c[0],lon:selected.c[1],count:1,id:selected.id,place:(window.plc?window.plc(selected.p):selected.p.place)||selected.p.name||"Selected land"};
  FARM_WX_SELECTED_ID="all";
 }
 var lat=0,lon=0;candidates.forEach(function(x){lat+=x.c[0];lon+=x.c[1]});
 return {lat:lat/candidates.length,lon:lon/candidates.length,count:candidates.length,id:"all",place:"All mapped farm areas · average"};
}
window.setFarmWeatherLocation=function(id){
 FARM_WX_SELECTED_ID=String(id||"all"); FARM_WX=null; FARM_WX_ERROR=""; FARM_WX_CACHE_FRESH=false; farmWeatherLoad(true);
};

function farmWeatherCode(code){var m={0:["☀️","Clear sky"],1:["🌤️","Mainly clear"],2:["⛅","Partly cloudy"],3:["☁️","Overcast"],45:["🌫️","Fog"],48:["🌫️","Depositing rime fog"],51:["🌦️","Light drizzle"],53:["🌦️","Drizzle"],55:["🌧️","Dense drizzle"],56:["🌧️","Freezing drizzle"],57:["🌧️","Heavy freezing drizzle"],61:["🌦️","Light rain"],63:["🌧️","Rain"],65:["🌧️","Heavy rain"],66:["🌧️","Freezing rain"],67:["🌧️","Heavy freezing rain"],71:["🌨️","Light snowfall"],73:["🌨️","Snowfall"],75:["❄️","Heavy snowfall"],77:["🌨️","Snow grains"],80:["🌦️","Rain showers"],81:["🌧️","Showers"],82:["⛈️","Heavy showers"],85:["🌨️","Snow showers"],86:["❄️","Heavy snow showers"],95:["⛈️","Thunderstorm"],96:["⛈️","Thunderstorm with hail"],99:["⛈️","Severe thunderstorm with hail"]};return m[Number(code)]||["🌡️","Weather conditions"]}
function farmWeatherLoad(force){
 var loc=farmWeatherLocation();
 if(!loc){FARM_WX_ERROR="No registered farm location found. Add a GPS pin or map corners to at least one land, then reopen Weather.";window.draw();return}
 var requestKey=loc.lat.toFixed(4)+","+loc.lon.toFixed(4);
 try{var cache=JSON.parse(localStorage.getItem("farm_weather_v2")||"null");if(!force&&cache&&cache.data&&Date.now()-cache.t<7200000&&Math.abs(cache.lat-loc.lat)<.015&&Math.abs(cache.lon-loc.lon)<.015){FARM_WX=cache.data;FARM_WX_CACHE_FRESH=true;}else FARM_WX_CACHE_FRESH=false;}catch(e){FARM_WX_CACHE_FRESH=false}
 if(FARM_WX&&!force&&FARM_WX_CACHE_FRESH){FARM_WX_ERROR="";window.draw();return}
 if(navigator.onLine===false){FARM_WX_ERROR=FARM_WX?"You are offline. Showing the last saved forecast.":"You are offline and no saved forecast is available yet.";window.draw();return}
 if(FARM_WX_LOADING){FARM_WX_REQUEST_KEY=requestKey;return}
 FARM_WX_LOADING=true;FARM_WX_ERROR="";FARM_WX_REQUEST_KEY=requestKey;window.draw();
 var fields="current=temperature_2m,relative_humidity_2m,apparent_temperature,is_day,precipitation,weather_code,wind_speed_10m,wind_direction_10m&daily=weather_code,temperature_2m_max,temperature_2m_min,precipitation_sum,precipitation_probability_max,wind_speed_10m_max,uv_index_max,sunrise,sunset";
 var url="https://api.open-meteo.com/v1/forecast?latitude="+loc.lat.toFixed(4)+"&longitude="+loc.lon.toFixed(4)+"&"+fields+"&timezone=auto&forecast_days=7";
 fetch(url).then(function(r){if(!r.ok)throw new Error("Weather service returned "+r.status);return r.json()}).then(function(j){
  if(!j.current||!j.daily||!j.daily.time)throw new Error("Forecast data is incomplete");
  var nowLoc=farmWeatherLocation(),nowKey=nowLoc&&nowLoc.lat.toFixed(4)+","+nowLoc.lon.toFixed(4);
  if(nowKey!==requestKey)return;
  FARM_WX=j;FARM_WX_CACHE_FRESH=true;FARM_WX_ERROR="";
  try{localStorage.setItem("farm_weather_v2",JSON.stringify({t:Date.now(),lat:loc.lat,lon:loc.lon,data:j}))}catch(e){}
 }).catch(function(e){FARM_WX_ERROR=FARM_WX?"Could not refresh. Showing the last saved forecast.":"Weather could not be loaded. Check your internet connection and try again.";console.warn("Farm weather:",e)}).then(function(){
  FARM_WX_LOADING=false;
  var latest=farmWeatherLocation(),latestKey=latest&&latest.lat.toFixed(4)+","+latest.lon.toFixed(4);
  if(latestKey!==requestKey&&window.T==="weather"){FARM_WX=null;farmWeatherLoad(true);return}
  if(window.T==="weather")window.draw();
 });
}

function farmWeatherInsights(d){var a=[],rain=0,cold=99,hot=0;for(var i=0;i<Math.min(3,d.time.length);i++){rain+=Number(d.precipitation_sum[i])||0;cold=Math.min(cold,Number(d.temperature_2m_min[i])||99);hot=Math.max(hot,Number(d.temperature_2m_max[i])||0)}if(rain>=10)a.push({i:"🌧️",t:"Rainfall expected",d:"Around "+rain.toFixed(1)+" mm is forecast over the next three days. Recheck field moisture before planned irrigation."});else if(rain>=3)a.push({i:"🌦️",t:"Some rainfall possible",d:"Rain is forecast over the next three days. Review irrigation needs against actual field conditions."});if(cold<=3)a.push({i:"❄️",t:"Cool nights ahead",d:"Forecast minimum reaches "+Math.round(cold)+"°C. Monitor sensitive crops and local frost advisories."});if(hot>=35)a.push({i:"🌡️",t:"High daytime temperatures",d:"Temperatures may reach "+Math.round(hot)+"°C. Check crop water stress and irrigation timing."});if(!a.length)a.push({i:"🌱",t:"No major weather alert",d:"No strong rainfall, cold or heat signal appears in the next three days. Continue routine field scouting."});return a}
function farmWeatherView(){
 var loc=farmWeatherLocation(),j=FARM_WX,d=j&&j.daily,c=j&&j.current;
 var h='<div class="section-head"><div><h1>Farm weather</h1><p>7-day forecast for your registered farm location</p></div><div class="dash-actions"><button class="btn o s" onclick="go(\'dash\')">← Dashboard</button><button class="btn o s" onclick="farmWeatherLoad(true)" '+(FARM_WX_LOADING?'disabled':'')+'>↻ Refresh</button></div></div>';
 if(!loc)return h+'<div class="fw-empty"><div style="font-size:42px">📍</div><h2>Register your farm location</h2><p>Weather uses the saved GPS pin or map boundary of your land. It does not use your phone location.</p><button class="btn" onclick="go(\'set\')">Open land locations</button></div>';
 var wxPlaces=farmWeatherLocations();
 if(wxPlaces.length>1){
  var options='<option value="all" '+(FARM_WX_SELECTED_ID==="all"?'selected':'')+'>All mapped farm areas · average</option>';
  wxPlaces.forEach(function(x){var label=(window.plc?window.plc(x.p):x.p.place)||x.p.name||("Land "+x.id);options+='<option value="'+esc(x.id)+'" '+(String(FARM_WX_SELECTED_ID)===x.id?'selected':'')+'>'+esc(label)+'</option>'});
  h+='<div class="card n fw-location-card"><label for="farmWeatherLocationSelect">Forecast location</label><select id="farmWeatherLocationSelect" class="fw-location-select" onchange="setFarmWeatherLocation(this.value)">'+options+'</select><p class="note">Choose one registered land area or view the average location of all mapped areas.</p></div>';
 }
 if(FARM_WX_LOADING&&!j)h+='<div class="fw-empty"><div style="font-size:38px">⛅</div><h2>Loading your farm forecast…</h2><p>Fetching live weather for '+esc(loc.place)+'.</p></div>';
 if(FARM_WX_ERROR)h+='<div class="fw-alert">'+esc(FARM_WX_ERROR)+'</div>';
 if(!j)return h+'<div class="fw-empty"><p>Forecast is not available yet.</p><button class="btn" onclick="farmWeatherLoad(true)">Try again</button></div>';
 var cc=farmWeatherCode(c.weather_code),daily="";
 for(var i=0;i<d.time.length;i++){var w=farmWeatherCode(d.weather_code[i]),date=new Date(d.time[i]+"T12:00:00");daily+='<div class="fw-day"><b>'+(i===0?'Today':date.toLocaleDateString("en-GB",{weekday:"short"}))+'</b><span class="fw-day-icon">'+w[0]+'</span><small>'+w[1]+'</small><div class="fw-temp"><b>'+Math.round(d.temperature_2m_max[i])+'°</b><span>'+Math.round(d.temperature_2m_min[i])+'°</span></div><div class="fw-rain">💧 '+Math.round(d.precipitation_probability_max[i]||0)+'% · '+(Number(d.precipitation_sum[i]||0)).toFixed(1)+' mm</div></div>'}
 var uv=Number(d.uv_index_max&&d.uv_index_max[0])||0,uvLabel=uv<3?'Low':uv<6?'Moderate':uv<8?'High':uv<11?'Very high':'Extreme';
 var alerts=farmWeatherInsights(d).map(function(x){return'<div class="fw-insight"><span>'+x.i+'</span><div><b>'+esc(x.t)+'</b><p>'+esc(x.d)+'</p></div></div>'}).join("");
 var sunrise=d.sunrise&&d.sunrise[0]?new Date(d.sunrise[0]).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'—',sunset=d.sunset&&d.sunset[0]?new Date(d.sunset[0]).toLocaleTimeString([],{hour:'2-digit',minute:'2-digit'}):'—';
 h+='<div class="fw-hero"><div class="fw-hero-top"><div><span class="fw-kicker">REGISTERED FARM LOCATION</span><h2>'+esc(loc.place||"Farm location")+'</h2><small>'+loc.lat.toFixed(4)+'°, '+loc.lon.toFixed(4)+'° · '+loc.count+' mapped land area(s)</small></div><div class="fw-big-icon">'+cc[0]+'</div></div><div class="fw-now"><strong>'+Math.round(c.temperature_2m)+'°</strong><div><b>'+esc(cc[1])+'</b><span>Feels like '+Math.round(c.apparent_temperature)+'°C</span></div></div><div class="fw-hero-stats"><div><small>Humidity</small><b>'+Math.round(c.relative_humidity_2m)+'%</b></div><div><small>Wind</small><b>'+Math.round(c.wind_speed_10m)+' km/h</b></div><div><small>Rain now</small><b>'+Number(c.precipitation||0).toFixed(1)+' mm</b></div></div></div>';
 h+='<div class="fw-metrics"><div><small>UV index</small><b>'+uv.toFixed(1)+' · '+uvLabel+'</b></div><div><small>Next 3 days rain</small><b>'+d.precipitation_sum.slice(0,3).reduce(function(a,x){return a+(Number(x)||0)},0).toFixed(1)+' mm</b></div><div><small>Sunrise</small><b>🌅 '+sunrise+'</b></div><div><small>Sunset</small><b>🌇 '+sunset+'</b></div></div>';
 h+='<div class="dash-panel"><div class="top"><h3 style="margin:0">7-day forecast</h3><span class="badge">Daily outlook</span></div><div class="fw-days">'+daily+'</div></div>';
 h+='<div class="dash-panel"><h3>Farm & crop weather insights</h3><p class="panel-sub">Weather-based reminders, not a substitute for field inspection or local advisories.</p>'+alerts+'</div>';
 h+='<p class="note">Weather data: Open-Meteo · Updated '+new Date().toLocaleString()+' · Forecast location is calculated from saved farm map coordinates. '+(FARM_WX_LOADING?'Refreshing…':'')+'</p>';
 return h;
}
window.openFarmWeather=function(){window.T="weather";window.draw();farmWeatherLoad(false);window.scrollTo(0,0)};
/* The existing compact weather table is replaced by a single dashboard icon. */
var previousWeatherDash=window.dash;
window.dash=function(){var h=previousWeatherDash?previousWeatherDash():"";
 h=h.replace(/<div class="dash-panel"><div class="top"><h3 style="margin:0">Local weather<\/h3><span class="badge">7-day outlook<\/span><\/div><div id="wx">[\s\S]*?<\/div><\/div>/,'');
 var b='<button class="btn o icon-only fw-dash-button" aria-label="Open 7-day farm weather" title="7-day farm weather" onclick="openFarmWeather()">'+(window.ico?window.ico("cloud",20):'☁️')+'</button>';
 h=h.replace('<button class="btn" onclick="N=null;go(\'new\')">',b+'<button class="btn" onclick="N=null;go(\'new\')">');
 return h;
};
/* Stop the old first-land mini forecast; weather now loads on demand in its screen. */
window.wxGet=function(){};
var weatherCss=document.createElement("style");weatherCss.textContent=".fw-location-card{margin-bottom:12px}.fw-location-select{width:100%;padding:12px;border:1px solid var(--line);border-radius:12px;background:var(--surface);color:var(--text);font:inherit;font-size:13px}.fw-location-card label{display:block;font-weight:750;margin-bottom:7px}.fw-location-card .note{margin:7px 0 0}"+'.fw-dash-button{color:#2b83b7!important}.fw-hero{border-radius:22px;padding:20px;background:radial-gradient(circle at 90% 12%,rgba(255,255,255,.2),transparent 30%),linear-gradient(125deg,#15506e,#277fa0 60%,#62a8b5);color:#fff;box-shadow:0 12px 30px rgba(28,94,123,.18);margin-bottom:13px}.fw-hero-top{display:flex;justify-content:space-between;gap:12px}.fw-kicker{font-size:9px;letter-spacing:.15em;font-weight:850;color:#d8f1f4}.fw-hero h2{font-size:20px;margin:5px 0;color:#fff}.fw-hero small{color:#e0f1f4;font-size:11px}.fw-big-icon{font-size:52px}.fw-now{display:flex;align-items:center;gap:14px;margin:15px 0}.fw-now strong{font-size:64px;line-height:1;letter-spacing:-.07em}.fw-now b,.fw-now span{display:block}.fw-now b{font-size:16px}.fw-now span{font-size:11px;color:#e0f1f4;margin-top:4px}.fw-hero-stats{display:grid;grid-template-columns:repeat(3,1fr);gap:8px}.fw-hero-stats div{background:#ffffff20;border:1px solid #ffffff30;border-radius:13px;padding:10px}.fw-hero-stats small,.fw-metrics small{display:block;font-size:10px;opacity:.8}.fw-hero-stats b{font-size:16px}.fw-metrics{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px;margin-bottom:13px}.fw-metrics>div{padding:12px;border-radius:14px;border:1px solid var(--line);background:var(--surface)}.fw-metrics small{color:var(--muted);opacity:1}.fw-metrics b{display:block;font-size:14px;margin-top:4px}.fw-days{display:grid;grid-template-columns:repeat(2,minmax(0,1fr));gap:8px}.fw-day{background:var(--surface-2);border:1px solid var(--line);border-radius:14px;padding:11px;min-width:0}.fw-day> b{font-size:12px}.fw-day-icon{display:block;font-size:27px;margin:5px 0}.fw-day small{display:block;color:var(--muted);font-size:10px;min-height:27px}.fw-temp{display:flex;gap:9px;align-items:baseline;margin:7px 0}.fw-temp b{font-size:20px}.fw-temp span{color:var(--muted);font-size:13px}.fw-rain{font-size:10px;color:var(--blue)}.fw-insight{display:flex;gap:10px;padding:11px 0;border-bottom:1px solid var(--line)}.fw-insight:last-child{border:0}.fw-insight>span{font-size:22px}.fw-insight b{font-size:12px}.fw-insight p{font-size:11px;color:var(--muted);margin:3px 0 0}.fw-empty{padding:24px 18px;text-align:center;background:var(--surface);border:1px solid var(--line);border-radius:18px}.fw-empty p{font-size:12px;color:var(--muted)}.fw-alert{padding:11px 13px;margin:8px 0;border-radius:12px;background:#fff2d9;color:#704d13;border:1px solid #efd9a7;font-size:12px}@media(min-width:700px){.fw-days{grid-template-columns:repeat(4,minmax(0,1fr))}.fw-metrics{grid-template-columns:repeat(4,minmax(0,1fr))}}';document.head.appendChild(weatherCss);
var drawBeforeWeather=window.draw;
window.draw=function(){
 if(window.T==="weather"){
   if(window.nav)window.nav();document.body.className="wide";
   var app=document.getElementById("app");if(app)app.innerHTML=(window.appHeader?window.appHeader():"")+farmWeatherView();
   return;
 }
 if(drawBeforeWeather)drawBeforeWeather();
};

stock();
console.info("Farm upgrade loaded: Excel export, public snapshot, maps/GPS, stock and farm weather.");
})();
