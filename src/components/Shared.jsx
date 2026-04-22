import { useState } from "react";
import { useApp } from "../App";

// ─── HELPERS ──────────────────────────────────────────────────────────────────
export var todayStr = new Date().toISOString().slice(0,10);
export function fmt(n) { return n != null ? n.toLocaleString("fr-FR",{style:"currency",currency:"EUR",maximumFractionDigits:0})+" HT" : "—"; }
export function fmtDate(d) { return d ? new Date(d).toLocaleDateString("fr-FR") : "—"; }
export function diffDays(a, b) { return Math.round((new Date(b)-new Date(a))/86400000); }
export function inPeriod(dateStr, period, from, to) {
  if (!dateStr || period==="all") return true;
  var d = new Date(dateStr), t = new Date();
  if (period==="custom") return (!from||dateStr>=from)&&(!to||dateStr<=to);
  if (period==="month")   return d.getMonth()===t.getMonth()&&d.getFullYear()===t.getFullYear();
  if (period==="quarter") return d.getFullYear()===t.getFullYear()&&Math.floor(d.getMonth()/3)===Math.floor(t.getMonth()/3);
  if (period==="year")    return d.getFullYear()===t.getFullYear();
  return true;
}

var AC = ["#E63946","#F59E0B","#3B82F6","#10B981","#8B5CF6","#EC4899","#06B6D4","#84CC16"];
export function avatarColor(str) {
  var h = 0;
  for (var i = 0; i < (str||"").length; i++) h = (h*31+str.charCodeAt(i))&0xffff;
  return AC[h%AC.length];
}

// ─── LOGO ─────────────────────────────────────────────────────────────────────
export function OrpiLogo() {
  return (
    <div style={{display:"flex",alignItems:"center",gap:8}}>
      <div style={{background:"#E63946",borderRadius:8,padding:"5px 10px",display:"flex",alignItems:"center",justifyContent:"center"}}>
        <span style={{color:"#fff",fontWeight:900,fontSize:15,letterSpacing:0.5}}>ORPI</span>
      </div>
      <div>
        <div style={{color:"#fff",fontWeight:900,fontSize:13,lineHeight:1}}>DÉCLIC</div>
        <div style={{color:"rgba(255,255,255,0.4)",fontSize:9,letterSpacing:2,textTransform:"uppercase"}}>IMMO</div>
      </div>
    </div>
  );
}

// ─── SAVE BANNER ──────────────────────────────────────────────────────────────
export function SaveBanner() {
  var ctx = useApp();
  return (
    <div className="save-banner">
      <div style={{flex:1}}>
        <div className="save-banner-text">{"💾 Sauvegarde des données"}</div>
        <div className="save-banner-sub">{"Données stockées localement · Exportez régulièrement pour sécuriser"}</div>
      </div>
      {ctx.saveMsg && <div style={{background:"rgba(255,255,255,0.15)",borderRadius:8,padding:"4px 12px",fontSize:12,color:"#fff",fontWeight:700}}>{ctx.saveMsg}</div>}
      <button className="btn btn-sm" style={{background:"rgba(255,255,255,0.15)",color:"#fff",border:"none"}} onClick={ctx.handleExport}>
        {"⬇️ Exporter"}
      </button>
      <label className="btn btn-sm" style={{background:"rgba(255,255,255,0.1)",color:"#fff",border:"none",cursor:"pointer"}}>
        {"⬆️ Importer"}
        <input type="file" accept=".json" style={{display:"none"}} onChange={function(e){ if(e.target.files[0]){ctx.handleImport(e.target.files[0]);e.target.value="";} }}/>
      </label>
    </div>
  );
}

// ─── SHELL (layout desktop + mobile) ─────────────────────────────────────────
export function AppShell({ navItems, children, title, topbarActions }) {
  var ctx = useApp();

  return (
    <div className="shell">
      {/* SIDEBAR DESKTOP */}
      <aside className="sidebar">
        <div className="sidebar-logo">
          <OrpiLogo/>
        </div>
        <nav className="sidebar-nav">
          {navItems.map(function(item) {
            if (item.type==="section") return (
              <div key={item.label} className="nav-section">{item.label}</div>
            );
            return (
              <button key={item.id} className={"nav-item"+(item.active?" active":"")} onClick={item.onClick}>
                <span className="icon">{item.icon}</span>
                <span>{item.label}</span>
                {item.badge != null && <span className="nav-badge">{item.badge}</span>}
              </button>
            );
          })}
        </nav>
        <div className="sidebar-footer">
          <div className="sidebar-user">
            <div className="avatar" style={{background:avatarColor(ctx.currentUser&&ctx.currentUser.nom),width:32,height:32,fontSize:11}}>{ctx.currentUser&&ctx.currentUser.avatar}</div>
            <div>
              <div className="sidebar-user-name">{ctx.currentUser&&ctx.currentUser.nom}</div>
              <div className="sidebar-user-role">{ctx.currentUser&&ctx.currentUser.role}</div>
            </div>
          </div>
          <button className="sidebar-logout" onClick={ctx.handleLogout}>{"↩ Déconnexion"}</button>
        </div>
      </aside>

      {/* MAIN */}
      <div className="main">
        {/* TOPBAR DESKTOP */}
        <div className="topbar">
          <span className="topbar-title">{title}</span>
          <div style={{display:"flex",alignItems:"center",gap:8}}>
            {topbarActions}
          </div>
        </div>

        {/* TOPBAR MOBILE */}
        <div className="mob-topbar">
          <OrpiLogo/>
          <span className="mob-topbar-title">{title}</span>
          <button style={{background:"none",border:"none",color:"rgba(255,255,255,0.6)",fontSize:22,cursor:"pointer"}} onClick={ctx.handleLogout}>{"↩"}</button>
        </div>

        <div className="content">
          {children}
        </div>
      </div>

      {/* BOTTOM NAV MOBILE */}
      <div className="bottom-nav">
        <div className="bottom-nav-inner">
          {navItems.filter(function(i){return i.type!=="section";}).map(function(item) {
            return (
              <button key={item.id} className={"bnav-item"+(item.active?" active":"")} onClick={item.onClick}>
                {item.badge != null && item.badge > 0 && <span className="bnav-dot"></span>}
                <span className="bnav-icon">{item.icon}</span>
                <span className="bnav-label">{item.shortLabel||item.label}</span>
              </button>
            );
          })}
        </div>
      </div>
    </div>
  );
}

// ─── MODAL ────────────────────────────────────────────────────────────────────
export function Modal({ title, onClose, children, footer, wide }) {
  return (
    <div className="modal-overlay" onClick={onClose}>
      <div className="modal" style={wide?{maxWidth:720}:{}} onClick={function(e){e.stopPropagation();}}>
        <div className="modal-header">
          <span className="modal-title">{title}</span>
          <button className="modal-close" onClick={onClose}>{"×"}</button>
        </div>
        <div className="modal-body">{children}</div>
        {footer && <div className="modal-footer">{footer}</div>}
      </div>
    </div>
  );
}

// ─── KPI CARD ─────────────────────────────────────────────────────────────────
export function KpiCard({ label, value, sub, color, icon, trend }) {
  var c = color || "var(--navy)";
  return (
    <div className="kpi-card" style={{borderLeftColor:c}}>
      <div className="kpi-label">{icon&&<span style={{marginRight:4}}>{icon}</span>}{label}</div>
      <div className="kpi-value" style={{color:c}}>{value}</div>
      {sub && <div className="kpi-sub">{sub}</div>}
      {trend !== undefined && (
        <div style={{fontSize:11,fontWeight:700,color:trend>0?"#10B981":trend<0?"#EF4444":"#94A3B8",marginTop:4}}>
          {trend>0?"▲":trend<0?"▼":"—"} {Math.abs(trend)}% vs période préc.
        </div>
      )}
    </div>
  );
}

// ─── PERIOD SELECTOR ──────────────────────────────────────────────────────────
export function PeriodSelector({ value, onChange, customFrom, customTo, onCustomFrom, onCustomTo }) {
  var opts = [["month","Ce mois"],["quarter","Trimestre"],["year","Année"],["all","Tout"],["custom","Perso"]];
  return (
    <div style={{display:"flex",gap:6,alignItems:"center",flexWrap:"wrap"}}>
      {opts.map(function(pair) {
        return (
          <button key={pair[0]} onClick={function(){onChange(pair[0]);}} style={{padding:"6px 12px",borderRadius:20,border:"1.5px solid "+(value===pair[0]?"var(--red)":"var(--g200)"),background:value===pair[0]?"var(--red)":"#fff",color:value===pair[0]?"#fff":"var(--g500)",fontWeight:700,fontSize:12,cursor:"pointer",fontFamily:"var(--font)"}}>
            {pair[1]}
          </button>
        );
      })}
      {value==="custom" && (
        <div style={{display:"flex",gap:6,alignItems:"center"}}>
          <input type="date" value={customFrom} onChange={function(e){onCustomFrom(e.target.value);}} className="form-input" style={{width:"auto",fontSize:12}}/>
          <span style={{color:"var(--g400)"}}>{"→"}</span>
          <input type="date" value={customTo}   onChange={function(e){onCustomTo(e.target.value);}}   className="form-input" style={{width:"auto",fontSize:12}}/>
        </div>
      )}
    </div>
  );
}

// ─── BADGES ───────────────────────────────────────────────────────────────────
export function BadgeStatut({ statut }) {
  var map = { mandat:"badge-mandat", sous_offre:"badge-sous-offre", compromis:"badge-compromis", vendu:"badge-vendu" };
  var lbl = { mandat:"Mandat", sous_offre:"🤝 Sous offre", compromis:"Compromis", vendu:"Vendu" };
  return <span className={"badge "+(map[statut]||"badge-mandat")}>{lbl[statut]||statut}</span>;
}
export function BadgeType({ type }) {
  return <span className={"badge "+(type==="exclusif"?"badge-exclusif":"badge-simple")}>{type==="exclusif"?"⭐ Exclusif":"Simple"}</span>;
}
export function BadgeNiveau({ niveau }) {
  return <span className={"badge "+(niveau==="senior"?"badge-senior":"badge-junior")}>{niveau==="senior"?"🏆 Senior":"🌱 Junior"}</span>;
}

// ─── MANDAT FORM ──────────────────────────────────────────────────────────────
export function MandatForm({ initial, agents, agenceId, onSave, onCancel }) {
  var init = initial || {};
  var today2 = new Date().toISOString().slice(0,10);
  var [f, setF] = useState({
    ref:"", typeMandat:"simple", adresse:"", prix:"", commission:"",
    statut:"mandat", agentId:"", agenceId:agenceId||"",
    dateMandat:today2, dateExpiration:"", dateCompromis:"",
    dateSignature:"", clausesSuspensivesLevees:false, ...init,
  });
  function set(k, v) { setF(function(p) { return {...p,[k]:v}; }); }

  return (
    <Modal title={init.id?"✏️ Modifier le mandat":"➕ Nouveau mandat"} onClose={onCancel}
      footer={
        <div style={{display:"flex",gap:8,width:"100%"}}>
          <button className="btn btn-secondary" onClick={onCancel}>Annuler</button>
          <button className="btn btn-primary" style={{flex:1}} onClick={function(){onSave(f);}}>
            {init.id?"Enregistrer les modifications":"Créer le mandat"}
          </button>
        </div>
      }>
      <div className="form-grid">
        <div className="form-group">
          <label className="form-label">Référence</label>
          <input className="form-input" value={f.ref} onChange={function(e){set("ref",e.target.value);}} placeholder="MAN-016"/>
        </div>
        <div className="form-group">
          <label className="form-label">Type de mandat</label>
          <select className="form-select" value={f.typeMandat} onChange={function(e){set("typeMandat",e.target.value);}}>
            <option value="simple">Simple</option>
            <option value="exclusif">Exclusif</option>
          </select>
        </div>
        <div className="form-group form-full">
          <label className="form-label">Adresse</label>
          <input className="form-input" value={f.adresse} onChange={function(e){set("adresse",e.target.value);}} placeholder="5 Rue de la Paix, Amiens"/>
        </div>
        <div className="form-group">
          <label className="form-label">Prix (€)</label>
          <input className="form-input" type="number" value={f.prix} onChange={function(e){set("prix",Number(e.target.value));}}/>
        </div>
        <div className="form-group">
          <label className="form-label">Commission HT (€)</label>
          <input className="form-input" type="number" value={f.commission} onChange={function(e){set("commission",Number(e.target.value));}}/>
        </div>
        <div className="form-group">
          <label className="form-label">Statut</label>
          <select className="form-select" value={f.statut} onChange={function(e){set("statut",e.target.value);}}>
            <option value="mandat">Mandat</option>
            <option value="sous_offre">🤝 Sous offre</option>
            <option value="compromis">Compromis</option>
            <option value="vendu">Vendu</option>
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Agent co.</label>
          <select className="form-select" value={f.agentId} onChange={function(e){set("agentId",e.target.value);}}>
            <option value="">— Choisir —</option>
            {(agents||[]).map(function(a) { return <option key={a.id} value={a.id}>{a.nom}</option>; })}
          </select>
        </div>
        <div className="form-group">
          <label className="form-label">Date mandat</label>
          <input className="form-input" type="date" value={f.dateMandat||""} onChange={function(e){set("dateMandat",e.target.value);}}/>
        </div>
        <div className="form-group">
          <label className="form-label">Date expiration</label>
          <input className="form-input" type="date" value={f.dateExpiration||""} onChange={function(e){set("dateExpiration",e.target.value);}}/>
        </div>
        {(f.statut==="sous_offre"||f.statut==="compromis"||f.statut==="vendu") && (
          <div className="form-group">
            <label className="form-label">Date compromis</label>
            <input className="form-input" type="date" value={f.dateCompromis||""} onChange={function(e){set("dateCompromis",e.target.value);}}/>
          </div>
        )}
        {(f.statut==="sous_offre"||f.statut==="compromis"||f.statut==="vendu") && (
          <div className="form-group">
            <label className="form-label">Signature prévisionnelle</label>
            <input className="form-input" type="date" value={f.dateSignature||""} onChange={function(e){set("dateSignature",e.target.value);}}/>
          </div>
        )}
        {(f.statut==="sous_offre"||f.statut==="compromis"||f.statut==="vendu") && (
          <div className="checkbox-row form-full" onClick={function(){set("clausesSuspensivesLevees",!f.clausesSuspensivesLevees);}}>
            <input type="checkbox" checked={!!f.clausesSuspensivesLevees} onChange={function(){}} style={{width:18,height:18}}/>
            <label>{"✅ Clauses suspensives levées — commission encaissable"}</label>
          </div>
        )}
        <div className="form-group form-full">
          <label className="form-label">{"📷 Photos du bien"}</label>
          <label style={{display:"flex",alignItems:"center",justifyContent:"center",gap:8,border:"2px dashed var(--g200)",borderRadius:10,padding:"12px",cursor:"pointer",background:"var(--g50)"}}>
            <input type="file" accept="image/*" multiple style={{display:"none"}} onChange={function(e){
              var files = Array.from(e.target.files);
              Promise.all(files.map(function(file){ return new Promise(function(resolve){ var r=new FileReader(); r.onload=function(ev){resolve(ev.target.result);}; r.readAsDataURL(file); }); })).then(function(results){ set("photos",[...(f.photos||[]),...results]); });
            }}/>
            <span style={{fontSize:18}}>{"📷"}</span>
            <div>
              <div style={{fontWeight:700,fontSize:12,color:"var(--navy)"}}>{"Ajouter des photos"}</div>
              <div style={{fontSize:10,color:"var(--g400)",marginTop:1}}>{"Façade, intérieur — idéal pour les Réels"}</div>
            </div>
          </label>
          {(f.photos||[]).length>0 && (
            <div style={{display:"flex",gap:8,flexWrap:"wrap",marginTop:8}}>
              {(f.photos||[]).map(function(p, i){
                return (
                  <div key={i} style={{position:"relative"}}>
                    <img src={p} alt="" style={{width:72,height:72,objectFit:"cover",borderRadius:9,border:"1px solid var(--g200)"}}/>
                    <button onClick={function(){set("photos",(f.photos||[]).filter(function(_,idx){return idx!==i;}));}} style={{position:"absolute",top:-6,right:-6,width:20,height:20,borderRadius:"50%",background:"#EF4444",border:"2px solid #fff",color:"#fff",fontSize:11,cursor:"pointer",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:800,lineHeight:1}}>{"×"}</button>
                  </div>
                );
              })}
            </div>
          )}
        </div>
      </div>
    </Modal>
  );
}
