import { useState, useEffect, useRef, useMemo } from "react";
import { useApp } from "../App";
import { fmt } from "./Shared";

// ─── GEOCODAGE (Nominatim / OpenStreetMap — gratuit) ─────────────────────────
var geocodeCache = {};
async function geocode(adresse) {
  if (geocodeCache[adresse]) return geocodeCache[adresse];
  try {
    var q = encodeURIComponent(adresse + ", Amiens, France");
    var r = await fetch("https://nominatim.openstreetmap.org/search?format=json&q=" + q + "&limit=1", { headers: { "Accept-Language": "fr" } });
    var d = await r.json();
    if (d && d[0]) {
      var coords = { lat: parseFloat(d[0].lat), lng: parseFloat(d[0].lon) };
      geocodeCache[adresse] = coords;
      return coords;
    }
  } catch(e) {}
  return null;
}

// ─── CONFIG FILTRES ───────────────────────────────────────────────────────────
var FILTRES = [
  { id:"mandat",    label:"Mandats",      emoji:"🏠", color:"#1D3557", dot:"#1D3557"  },
  { id:"compromis", label:"Compromis",    emoji:"🤝", color:"#2196F3", dot:"#2196F3"  },
  { id:"vendu",     label:"Vendus",       emoji:"✅", color:"#4CAF50", dot:"#4CAF50"  },
  { id:"location",  label:"Locations",    emoji:"🔑", color:"#FF9800", dot:"#FF9800"  },
  { id:"gestion",   label:"Gestion loc.", emoji:"🏘️", color:"#9C27B0", dot:"#9C27B0"  },
  { id:"offmarket", label:"Off market",   emoji:"🔒", color:"#E63946", dot:"#E63946"  },
];

export default function CarteInteractive({ onNavigate }) {
  var ctx = useApp();
  var agenceId = ctx.currentUser.agenceId;
  var users    = ctx.users || [];
  var mandats   = (ctx.mandats  ||[]).filter(function(m){ return m.agenceId===agenceId; });
  var locations = (ctx.locations||[]).filter(function(l){ return l.agenceId===agenceId; });
  var gestion   = (ctx.gestion  ||[]).filter(function(g){ return g.agenceId===agenceId && g.actif; });
  var offmarket = (ctx.offmarket||[]).filter(function(o){ return o.agenceId===agenceId && o.actif; });

  var [filtresActifs, setFiltresActifs] = useState({"mandat":true,"compromis":true,"vendu":true,"location":true,"gestion":false,"offmarket":true});
  var [points,        setPoints]        = useState([]);
  var [geocoding,     setGeocoding]     = useState(false);
  var [filtreAgent,   setFiltreAgent]   = useState("");
  var [filtreBien,    setFiltreBien]    = useState("");
  var [searchTexte,   setSearchTexte]   = useState("");
  var mapRef    = useRef(null);
  var mapObj    = useRef(null);
  var markersRef= useRef([]);

  var agents = users.filter(function(u){ return (u.role==="agent"||u.role==="manager") && u.agenceId===agenceId && u.actif; });

  // ─── CONSTRUIRE LISTE DE BIENS À GÉOCODER ─────────────────────────────────
  var allBiens = useMemo(function() {
    var list = [];
    mandats.forEach(function(m) {
      list.push({ id:m.id, type:m.statut==="vendu"?"vendu":m.statut==="compromis"?"compromis":"mandat", adresse:m.adresse, prix:m.prix, ref:m.ref, agentId:m.agentId, typeBien:m.typeBien||"", extra:{commission:m.commission, typeMandat:m.typeMandat, statut:m.statut, typeBien:m.typeBien} });
    });
    locations.forEach(function(l) {
      list.push({ id:l.id, type:"location", adresse:l.adresse, prix:l.loyer, ref:l.ref, agentId:l.agentId, typeBien:"local_pro_location", extra:{locataire:l.locataireNom?(l.locatairePrenom+" "+l.locataireNom):"Disponible", loyer:l.loyer} });
    });
    gestion.forEach(function(g) {
      list.push({ id:g.id, type:"gestion", adresse:g.adresse, prix:g.loyer, ref:g.ref, agentId:g.agentId, typeBien:g.typeLogement||"", extra:{proprio:g.proprietairePrenom+" "+g.proprietaireNom, comm:g.commissionMensuelle} });
    });
    offmarket.forEach(function(o) {
      list.push({ id:o.id, type:"offmarket", adresse:o.adresse, prix:o.prix, ref:o.ref, agentId:o.agentId, typeBien:o.typeLogement||"", extra:{contact:o.proprietairePrenom+" "+o.proprietaireNom, tel:o.proprietaireTel, motivation:o.motivation, notes:o.notes} });
    });
    return list;
  }, [mandats, locations, gestion, offmarket]);

  // ─── GEOCODAGE AUTOMATIQUE ─────────────────────────────────────────────────
  useEffect(function() {
    var cancelled = false;
    async function doGeocode() {
      setGeocoding(true);
      var results = [];
      for (var i=0; i<allBiens.length; i++) {
        if (cancelled) break;
        var b = allBiens[i];
        var coords = await geocode(b.adresse);
        if (coords) results.push({...b, lat:coords.lat, lng:coords.lng});
        // Pause pour respecter les limites Nominatim
        await new Promise(function(r){ setTimeout(r, 400); });
      }
      if (!cancelled) { setPoints(results); setGeocoding(false); }
    }
    doGeocode();
    return function(){ cancelled=true; };
  }, [allBiens.length]);

  // ─── INITIALISER LEAFLET ───────────────────────────────────────────────────
  useEffect(function() {
    if (!mapRef.current) return;
    if (mapObj.current) return; // déjà initialisé

    // Leaflet via CDN
    var linkEl = document.createElement("link");
    linkEl.rel = "stylesheet";
    linkEl.href = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.css";
    document.head.appendChild(linkEl);

    var script = document.createElement("script");
    script.src = "https://unpkg.com/leaflet@1.9.4/dist/leaflet.js";
    script.onload = function() {
      var L = window.L;
      var map = L.map(mapRef.current, { zoomControl: true }).setView([49.894, 2.296], 13);
      L.tileLayer("https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png", {
        attribution: "© OpenStreetMap", maxZoom: 19
      }).addTo(map);
      mapObj.current = map;
    };
    document.head.appendChild(script);
  }, []);

  // ─── METTRE À JOUR LES MARQUEURS ──────────────────────────────────────────
  useEffect(function() {
    if (!mapObj.current || !window.L) return;
    var L = window.L;
    // Supprimer anciens marqueurs
    markersRef.current.forEach(function(m){ mapObj.current.removeLayer(m); });
    markersRef.current = [];

    var filteredPoints = points.filter(function(p) {
      if (!filtresActifs[p.type]) return false;
      if (filtreAgent && p.agentId!==filtreAgent) return false;
      if (filtreBien && p.typeBien!==filtreBien) return false;
      if (searchTexte) {
        var q = searchTexte.toLowerCase();
        if (!(p.adresse||"").toLowerCase().includes(q) && !(p.ref||"").toLowerCase().includes(q)) return false;
      }
      return true;
    });

    filteredPoints.forEach(function(p) {
      var cfg = FILTRES.find(function(f){ return f.id===p.type; }) || FILTRES[0];
      var icon = L.divIcon({
        className: "",
        html: '<div style="width:28px;height:28px;border-radius:14px;background:'+cfg.color+';border:3px solid #fff;box-shadow:0 2px 8px rgba(0,0,0,0.35);display:flex;align-items:center;justify-content:center;font-size:13px;cursor:pointer;">'+cfg.emoji+'</div>',
        iconSize: [28, 28],
        iconAnchor: [14, 14],
      });
      var marker = L.marker([p.lat, p.lng], { icon }).addTo(mapObj.current);
      marker.on("click", function() {
        if (onNavigate) {
          // Déterminer l'onglet cible selon le type
          var tabMap = { mandat:"mandats", compromis:"mandats", vendu:"mandats", location:"locations", gestion:"gestion", offmarket:"offmarket" };
          onNavigate(tabMap[p.type] || "mandats", p.id, p.type);
        }
      });
      markersRef.current.push(marker);
    });
  }, [points, filtresActifs, filtreAgent]);

  function toggleFiltre(id) {
    setFiltresActifs(function(prev){ return {...prev, [id]:!prev[id]}; });
  }

  // ─── STATS CARTE ──────────────────────────────────────────────────────────
  var statsVisible = useMemo(function() {
    return points.filter(function(p){
      if (!filtresActifs[p.type]) return false;
      if (filtreAgent && p.agentId!==filtreAgent) return false;
      if (filtreBien && p.typeBien!==filtreBien) return false;
      if (searchTexte) { var q=searchTexte.toLowerCase(); if (!(p.adresse||"").toLowerCase().includes(q) && !(p.ref||"").toLowerCase().includes(q)) return false; }
      return true;
    }).length;
  }, [points, filtresActifs, filtreAgent, filtreBien, searchTexte]);

  return (
    <div style={{display:"flex",flexDirection:"column",gap:0,height:"100%"}}>
      {/* Légende / filtres */}
      <div style={{background:"#fff",borderRadius:12,border:"1px solid var(--g200)",padding:"12px 14px",marginBottom:10}}>
        <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
          <span style={{fontWeight:800,color:"var(--navy)",fontSize:13}}>{"🗺️ Filtres carte"}</span>
          <div style={{display:"flex",gap:6,alignItems:"center"}}>
            {geocoding && <span style={{fontSize:11,color:"var(--g400)"}}>{"⏳ Géocodage…"}</span>}
            <span style={{background:"var(--g100)",borderRadius:20,padding:"2px 10px",fontSize:11,fontWeight:700,color:"var(--navy)"}}>{statsVisible+" bien(s)"}</span>
          </div>
        </div>
        <div style={{display:"flex",gap:6,flexWrap:"wrap",marginBottom:8}}>
          {FILTRES.map(function(f) {
            var actif = filtresActifs[f.id];
            return (
              <button key={f.id} onClick={function(){toggleFiltre(f.id);}} style={{display:"flex",alignItems:"center",gap:5,padding:"5px 11px",borderRadius:20,border:"2px solid "+(actif?f.color:"var(--g200)"),background:actif?f.color+"18":"#fff",cursor:"pointer",fontSize:12,fontWeight:700,color:actif?f.color:"var(--g400)",transition:"all 0.15s"}}>
                <span>{f.emoji}</span>
                <span>{f.label}</span>
              </button>
            );
          })}
        </div>
        <input
          className="form-input"
          value={searchTexte}
          onChange={function(e){setSearchTexte(e.target.value);}}
          placeholder="🔍 Adresse ou référence…"
          style={{fontSize:12,marginBottom:6}}
        />
        <div style={{display:"flex",gap:6,flexWrap:"wrap"}}>
        <select className="form-select" style={{width:"auto",fontSize:12}} value={filtreBien} onChange={function(e){setFiltreBien(e.target.value);}}>
          <option value="">{"Tous types de bien"}</option>
          <option value="appartement">{"🏢 Appartement"}</option>
          <option value="maison">{"🏠 Maison"}</option>
          <option value="terrain">{"🌿 Terrain"}</option>
          <option value="immeuble">{"🏗️ Immeuble"}</option>
          <option value="garage">{"🚗 Garage"}</option>
          <option value="local_pro_location">{"🏬 Local à louer"}</option>
          <option value="local_pro_vente">{"🏪 Local à vendre"}</option>
        </select>
        <select className="form-select" style={{width:"auto",fontSize:12}} value={filtreAgent} onChange={function(e){setFiltreAgent(e.target.value);}}>
          <option value="">{"Tous les agents"}</option>
          {agents.map(function(a){ return <option key={a.id} value={a.id}>{a.nom}</option>; })}
        </select>
        {(searchTexte||filtreBien||filtreAgent) && (
          <button className="btn btn-secondary btn-sm" onClick={function(){setSearchTexte("");setFiltreBien("");setFiltreAgent("");}}>{"✕ Effacer"}</button>
        )}
        </div>
      </div>

      {/* Carte */}
      <div style={{position:"relative",borderRadius:12,overflow:"hidden",border:"1px solid var(--g200)",flex:1,minHeight:380}}>
        <div ref={mapRef} style={{width:"100%",height:380}}/>

        <div style={{position:"absolute",top:10,right:10,zIndex:999,background:"rgba(255,255,255,0.92)",borderRadius:8,padding:"5px 10px",fontSize:11,color:"var(--g500)",fontWeight:600,pointerEvents:"none"}}>
          {"👆 Clic = ouvrir le bien"}
        </div>
      </div>

      {/* Message si pas encore géocodé */}
      {points.length === 0 && !geocoding && (
        <div style={{textAlign:"center",padding:"16px",color:"var(--g400)",fontSize:12,marginTop:8}}>
          {"Les biens seront positionnés automatiquement sur la carte via leur adresse."}
        </div>
      )}
      {geocoding && (
        <div style={{textAlign:"center",padding:"10px",fontSize:12,color:"var(--g400)"}}>
          {"⏳ Géocodage des adresses en cours — les marqueurs apparaissent progressivement…"}
        </div>
      )}
    </div>
  );
}
