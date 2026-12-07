/* Agri-Land offline account bootstrap.
   Loaded after the Supabase CDN script and before the app's inline code.
   It provides local-only account identity only when offline and a previously
   authenticated device has a cached Supabase user/local farm copy. */
(function(){
"use strict";
var PROJECT="amfhzkhkxuovwfygepss";
function cachedUser(){
 var user=null;
 try{
  var savedId=localStorage.getItem("farm_last_user_id"),savedEmail=localStorage.getItem("farm_last_user_email")||"";
  if(savedId)user={id:savedId,email:savedEmail||"Saved account"};
  var key="sb-"+PROJECT+"-auth-token",raw=localStorage.getItem(key);
  if(raw){
   var obj=JSON.parse(raw),u=obj&&obj.user?obj.user:(obj&&obj.session&&obj.session.user?obj.session.user:null);
   if(u&&u.id)user={id:u.id,email:u.email||savedEmail||"Saved account"};
  }
 }catch(e){}
 return user;
}
function offlineClient(user){
 var session=user?{user:user,access_token:"offline-local-only",refresh_token:"offline-local-only"}:null;
 function failed(){return Promise.resolve({data:null,error:new Error("Offline mode: data is saved locally and will sync after reconnection.")});}
 function builder(){
  var q={select:function(){return q;},eq:function(){return q;},order:function(){return q;},limit:function(){return q;},maybeSingle:failed,single:failed,then:function(resolve,reject){return failed().then(resolve,reject);},update:function(){return q;},upsert:failed,insert:failed,delete:function(){return q;}};
  return q;
 }
 return {
  auth:{
   onAuthStateChange:function(callback){setTimeout(function(){callback("INITIAL_SESSION",session);},0);return{data:{subscription:{unsubscribe:function(){}}}};},
   getSession:function(){return Promise.resolve({data:{session:session},error:null});},
   signOut:function(){session=null;try{localStorage.removeItem("farm_last_user_id");localStorage.removeItem("farm_last_user_email");}catch(e){}return Promise.resolve({error:null});},
   signInWithPassword:failed,signUp:failed,resetPasswordForEmail:failed,updateUser:failed
  },
  from:function(){return builder();},
  rpc:failed
 };
}
if(!window.supabase||!window.supabase.createClient){
  var user=cachedUser();
  window.__AGRI_OFFLINE_STUB__=true;
  window.supabase={createClient:function(){return offlineClient(user);}};
  window.__AGRI_OFFLINE_USER__=user;
  console.info("Agri-Land: local-only bootstrap",user?"for cached account":"without a cached account");
  if(navigator.onLine!==false){
   try{var retry=document.createElement("script");retry.src="https://cdn.jsdelivr.net/npm/@supabase/supabase-js@2";retry.onload=function(){try{location.reload();}catch(e){}};document.head.appendChild(retry);}catch(e){}
  }
}
window.addEventListener("online",function(){
 if(window.__AGRI_OFFLINE_STUB__){try{location.reload();}catch(e){}}
});
})();