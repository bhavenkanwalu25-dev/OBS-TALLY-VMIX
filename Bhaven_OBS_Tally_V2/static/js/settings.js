let cfg=null, built=false;
const IDS=["OBS1","OBS2","OBS3","OBS4","OBS5","OBS6"];

function fill(c){
  cfg=c;
  $("mode").value=c.atem.mode; $("atemIp").value=c.atem.ip; $("me").value=String(c.atem.me);
  $("bind").value=c.server.bind; $("adv").value=c.server.advertised_ip; $("port").value=c.server.port;
  $("hbI").value=c.heartbeat.interval; $("hbT").value=c.heartbeat.timeout;
  $("mapRows").innerHTML=IDS.map(id=>{
    const opts=Array.from({length:40},(_,i)=>`<option value="${i+1}" ${c.observers[id].input===i+1?"selected":""}>Input ${i+1}</option>`).join("");
    return `<tr id="row-${id}"><td class="id">${id}</td><td><select data-in="${id}">${opts}</select></td>
      <td><input data-camera="${id}" value="${esc(c.observers[id].camera_name||id)}" placeholder="e.g. CAM 1"></td>
      <td><input data-pc="${id}" value="${esc(c.observers[id].pc_ip)}" placeholder="PC IP, just a note"></td><td id="live-${id}">...</td></tr>`}).join("");
  $("mapRows").onchange=checkDups; checkDups(); built=true;
}
function checkDups(){
  const seen={}; IDS.forEach(id=>{const v=document.querySelector(`[data-in="${id}"]`).value;(seen[v]=seen[v]||[]).push(id)});
  IDS.forEach(id=>$("row-"+id).classList.remove("dup"));
  const msgs=[];
  Object.entries(seen).forEach(([inp,ids])=>{ if(ids.length>1){ids.forEach(id=>$("row-"+id).classList.add("dup")); msgs.push(`Input ${inp} is used by ${ids.join(" and ")}. They'll light up together.`)}});
  $("dupMsg").innerHTML=msgs.map(m=>`<div class="msg warn">${m}</div>`).join("");
}
function collect(){
  const o={};
  IDS.forEach(id=>o[id]={input:+document.querySelector(`[data-in="${id}"]`).value,camera_name:document.querySelector(`[data-camera="${id}"]`).value,pc_ip:document.querySelector(`[data-pc="${id}"]`).value});
  return {atem:{mode:$("mode").value,ip:$("atemIp").value,me:+$("me").value},
          server:{bind:$("bind").value,advertised_ip:$("adv").value,port:$("port").value},
          heartbeat:{interval:$("hbI").value,timeout:$("hbT").value},observers:o};
}
function show(kind,lines){ $("result").innerHTML=lines.map(l=>`<div class="msg ${kind}">${esc(l)}</div>`).join("") }

$("save").onclick=async()=>{
  const r=await api("/api/config",collect());
  if(!r.ok){show("err",r.data.errors||["Couldn't save."]);return}
  const lines=["Saved. Your settings will still be here after a restart."];
  show("ok",lines);
  (r.data.warnings||[]).forEach(w=>$("result").insertAdjacentHTML("beforeend",`<div class="msg warn">${esc(w)}</div>`));
  if(r.data.restart_needed)$("result").insertAdjacentHTML("beforeend",'<div class="msg warn">You changed the server address or port. Press Restart server for it to take effect. Observers will need the new port too.</div>');
};
$("discoverAtem").onclick=async()=>{
  $("discoverAtem").disabled=true; $("discoverAtem").textContent="Searching...";
  try{
    const r=await api("/api/atem/discover",{});
    if(r.ok && r.data.ok && r.data.candidates.length){
      const choices=r.data.candidates;
      if(choices.length===1) $("atemIp").value=choices[0];
      else { const picked=prompt("Possible ATEM devices found:\n"+choices.join("\n")+"\n\nEnter the correct IP address:",choices[0]); if(picked!==null) $("atemIp").value=picked.trim(); }
    }
    show(r.ok&&r.data.ok&&r.data.candidates.length?"ok":"warn",[r.data.message||"Discovery finished."]);
  }catch(e){show("err",["ATEM discovery failed. Enter the IP manually."]);}
  finally{$("discoverAtem").disabled=false; $("discoverAtem").textContent="Find ATEM on this LAN";}
};
$("reconnect").onclick=async()=>{await api("/api/atem/reconnect",{});show("ok",["Asked the ATEM connection to start over."])};
$("restart").onclick=async()=>{
  const r=await api("/api/server/restart",{}); show("ok",[r.data.message||"Restarting."]);
};

liveStatus(s=>{
  const a=s.atem, sv=s.server;
  $("atemLine").textContent=a.online?(a.source==="simulator"?"Simulator is running. The tallies are pretend.":"Connected. Program is "+a.program_label+", Preview is "+a.preview_label+"."):(a.error||"Not connected.");
  $("srvLine").textContent=sv.running?`Running. Observers should use ${sv.ip} and port ${sv.port}.`:(sv.error||"Not running.");
  s.observers.forEach(o=>{const el=$("live-"+o.id); if(el) el.textContent=({online:"Tuned in",late:"Slow heartbeat",offline:"Dropped off",never:"Not seen yet"})[o.connection]+(o.age!==null?", "+ago(o.age):"")});
  $("banners").innerHTML=a.source==="simulator"?'<div class="banner sim">SIMULATOR MODE. Tallies are made up for testing.</div>':"";
  if(!built) api("/api/config").then(r=>{if(r.ok&&!built)fill(r.data)});
},()=>{});
