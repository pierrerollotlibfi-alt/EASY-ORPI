import { useState, useEffect, useCallback, createContext, useContext } from "react";
import Login from "./components/Login";
import ManagerApp from "./components/ManagerApp";
import AgentApp from "./components/AgentApp";
import SetPassword from "./components/SetPassword";
import FirstPassword from "./components/FirstPassword";
import { supabaseConfigured, getClient, dbLoad, dbSave, dbSubscribe } from "./supabase";
import { registerSW, demanderPermission, permissionActuelle } from "./notifications";
import "./styles.css";

export const AppContext = createContext(null);
export const useApp = function() { return useContext(AppContext); };

// ─── HELPERS DATE ─────────────────────────────────────────────────────────────
var _today = new Date();
var daysAgo   = function(d) { return new Date(_today - d * 86400000).toISOString().slice(0,10); };
var daysAhead = function(d) { return new Date(_today.getTime() + d * 86400000).toISOString().slice(0,10); };

// ─── STORAGE KEYS (localStorage fallback) ─────────────────────────────────────
var SK = {
  users:       "orpi_data_users",
  agences:     "orpi_data_agences",
  mandats:     "orpi_data_mandats",
  locations:   "orpi_data_locations",
  gestion:     "orpi_data_gestion",
  invitations: "orpi_data_invitations",
  objectifs:   "orpi_data_objectifs",
  prospection: "orpi_data_prospection",
  prospConfig: "orpi_data_prosp_config",
  tasks:       "orpi_data_tasks",
  recherches:  "orpi_data_recherches",
  journal:     "orpi_data_journal",
  resets:      "orpi_data_resets",
  offmarket:   "orpi_data_offmarket",
  session:     "orpi_data_session",
};

// ─── DONNÉES INITIALES ────────────────────────────────────────────────────────
// ─── COMPTES MANAGERS ─────────────────────────────────────────────────────────
// Les agents sont créés par le manager depuis l'interface (onglet Agents → Inviter)
var INIT_USERS = [
  { id:"manager-1", nom:"Pierre Rollot",  email:"p.rollot@orpi.com",  password:"ORPI2026", role:"manager", agenceId:"agence-1", actif:true, createdAt:daysAgo(365), avatar:"PR", premierAcces:false, invitationAcceptee:true },
  { id:"manager-2", nom:"Frédéric Carré", email:"f.carre@orpi.com",   password:"ORPI2026", role:"manager", agenceId:"agence-1", actif:true, createdAt:daysAgo(365), avatar:"FC", premierAcces:false, invitationAcceptee:true },
];
var INIT_AGENCES = [
  { id:"agence-1", nom:"ORPI Pro Amiens", ville:"Amiens", adresse:"15 Rue des Trois Cailloux, 80000 Amiens", telephone:"03 22 71 00 00", email:"contact@orpi-amiens.fr", actif:true, createdAt:daysAgo(365) }
];
var INIT_MANDATS = [
  { id:"m1",  ref:"MAN-001", typeBien:"appartement", typeMandat:"exclusif", adresse:"12 Rue Saint-Leu, Amiens",       prix:285000, commission:8550,  statut:"mandat",    agentId:"agent-1", agenceId:"agence-1", dateMandat:daysAgo(15),  dateExpiration:daysAhead(75),  dateCompromis:null,        dateSignature:null,          clausesSuspensivesLevees:false },
  { id:"m2",  ref:"MAN-002", typeBien:"appartement", typeMandat:"simple",   adresse:"8 Bd de Belfort, Amiens",         prix:195000, commission:5850,  statut:"compromis", agentId:"agent-2", agenceId:"agence-1", dateMandat:daysAgo(45),  dateExpiration:daysAhead(45),  dateCompromis:daysAgo(10), dateSignature:daysAhead(80), clausesSuspensivesLevees:false },
  { id:"m3",  ref:"MAN-003", typeBien:"maison",      typeMandat:"exclusif", adresse:"45 Rue de Noyon, Amiens",         prix:340000, commission:10200, statut:"vendu",     agentId:"agent-3", agenceId:"agence-1", dateMandat:daysAgo(90),  dateExpiration:daysAhead(0),   dateCompromis:daysAgo(60), dateSignature:daysAhead(5),  clausesSuspensivesLevees:true  },
  { id:"m4",  ref:"MAN-004", typeBien:"appartement", typeMandat:"exclusif", adresse:"3 Place Gambetta, Amiens",        prix:420000, commission:12600, statut:"compromis", agentId:"agent-1", agenceId:"agence-1", dateMandat:daysAgo(30),  dateExpiration:daysAhead(60),  dateCompromis:daysAgo(5),  dateSignature:daysAhead(90), clausesSuspensivesLevees:true  },
  { id:"m5",  ref:"MAN-005", typeBien:"maison",      typeMandat:"simple",   adresse:"22 Rue Gresset, Amiens",          prix:167000, commission:5010,  statut:"mandat",    agentId:"agent-4", agenceId:"agence-1", dateMandat:daysAgo(5),   dateExpiration:daysAhead(85),  dateCompromis:null,        dateSignature:null,          clausesSuspensivesLevees:false },
  { id:"m6",  ref:"MAN-006", typeBien:"maison",      typeMandat:"simple",   adresse:"7 Allée des Acacias, Longueau",   prix:255000, commission:7650,  statut:"mandat",    agentId:"agent-2", agenceId:"agence-1", dateMandat:daysAgo(80),  dateExpiration:daysAhead(10),  dateCompromis:null,        dateSignature:null,          clausesSuspensivesLevees:false },
  { id:"m7",  ref:"MAN-007", typeBien:"appartement", typeMandat:"exclusif", adresse:"18 Rue de Paris, Amiens",         prix:310000, commission:9300,  statut:"compromis", agentId:"agent-5", agenceId:"agence-1", dateMandat:daysAgo(55),  dateExpiration:daysAhead(35),  dateCompromis:daysAgo(20), dateSignature:daysAhead(60), clausesSuspensivesLevees:false },
  { id:"m8",  ref:"MAN-008", typeBien:"maison",      typeMandat:"simple",   adresse:"29 Rue Victor Hugo, Amiens",      prix:189000, commission:5670,  statut:"vendu",     agentId:"agent-3", agenceId:"agence-1", dateMandat:daysAgo(120), dateExpiration:daysAgo(5),     dateCompromis:daysAgo(80), dateSignature:daysAgo(10),   clausesSuspensivesLevees:true  },
  { id:"m9",  ref:"MAN-009", typeBien:"appartement", typeMandat:"exclusif", adresse:"54 Rue Delambre, Amiens",         prix:375000, commission:11250, statut:"mandat",    agentId:"agent-5", agenceId:"agence-1", dateMandat:daysAgo(25),  dateExpiration:daysAhead(65),  dateCompromis:null,        dateSignature:null,          clausesSuspensivesLevees:false },
  { id:"m10", ref:"MAN-010", typeBien:"maison",      typeMandat:"simple",   adresse:"11 Impasse des Lilas, Rivery",    prix:210000, commission:6300,  statut:"compromis", agentId:"agent-4", agenceId:"agence-1", dateMandat:daysAgo(60),  dateExpiration:daysAhead(30),  dateCompromis:daysAgo(15), dateSignature:daysAhead(75), clausesSuspensivesLevees:false },
  { id:"m11", ref:"MAN-011", typeBien:"appartement", typeMandat:"exclusif", adresse:"6 Rue des Jacobins, Amiens",      prix:298000, commission:8940,  statut:"vendu",     agentId:"agent-1", agenceId:"agence-1", dateMandat:daysAgo(200), dateExpiration:daysAgo(80),    dateCompromis:daysAgo(150),dateSignature:daysAgo(30),   clausesSuspensivesLevees:true  },
  { id:"m12", ref:"MAN-012", typeBien:"appartement", typeMandat:"simple",   adresse:"33 Rue Vulfran Warmé, Amiens",    prix:145000, commission:4350,  statut:"vendu",     agentId:"agent-2", agenceId:"agence-1", dateMandat:daysAgo(180), dateExpiration:daysAgo(60),    dateCompromis:daysAgo(120),dateSignature:daysAgo(15),   clausesSuspensivesLevees:false },
  { id:"m13", ref:"MAN-013", typeBien:"local_pro_vente", typeMandat:"exclusif", adresse:"19 Bd du Port, Amiens",           prix:520000, commission:15600, statut:"compromis", agentId:"agent-5", agenceId:"agence-1", dateMandat:daysAgo(20),  dateExpiration:daysAhead(70),  dateCompromis:daysAgo(3),  dateSignature:daysAhead(95), clausesSuspensivesLevees:false },
  { id:"m14", ref:"MAN-014", typeBien:"terrain",    typeMandat:"simple",   adresse:"47 Av de la République, Amiens",  prix:175000, commission:5250,  statut:"mandat",    agentId:"agent-3", agenceId:"agence-1", dateMandat:daysAgo(10),  dateExpiration:daysAhead(80),  dateCompromis:null,        dateSignature:null,          clausesSuspensivesLevees:false },
  { id:"m15", ref:"MAN-015", typeBien:"immeuble",   typeMandat:"exclusif", adresse:"2 Rue du Maréchal Foch, Amiens",  prix:390000, commission:11700, statut:"vendu",     agentId:"agent-1", agenceId:"agence-1", dateMandat:daysAgo(300), dateExpiration:daysAgo(120),   dateCompromis:daysAgo(200),dateSignature:daysAgo(60),   clausesSuspensivesLevees:true  },
];
var INIT_LOCATIONS = [
  { id:"loc1", ref:"LOC-001", adresse:"5 Rue Delambre, Amiens",        loyer:750,  commission:750,  agentId:"agent-1", agenceId:"agence-1", dateSignature:daysAgo(10),  locataireNom:"Martin",  locatairePrenom:"Jean",   locataireTel:"06 12 34 56 78", locataireMail:"j.martin@email.fr",  locataireTrouve:true  },
  { id:"loc2", ref:"LOC-002", adresse:"12 Bd Jules Verne, Amiens",     loyer:920,  commission:920,  agentId:"agent-2", agenceId:"agence-1", dateSignature:daysAgo(25),  locataireNom:"Petit",   locatairePrenom:"Marie",  locataireTel:"06 23 45 67 89", locataireMail:"m.petit@email.fr",   locataireTrouve:true  },
  { id:"loc3", ref:"LOC-003", adresse:"8 Rue Saint-Leu, Amiens",       loyer:650,  commission:650,  agentId:"agent-3", agenceId:"agence-1", dateSignature:null,         locataireNom:"",        locatairePrenom:"",       locataireTel:"",               locataireMail:"",                   locataireTrouve:false },
  { id:"loc4", ref:"LOC-004", adresse:"33 Rue de Noyon, Amiens",       loyer:1100, commission:1100, agentId:"agent-1", agenceId:"agence-1", dateSignature:daysAgo(5),   locataireNom:"Durand",  locatairePrenom:"Pierre", locataireTel:"07 34 56 78 90", locataireMail:"p.durand@email.fr",  locataireTrouve:true  },
  { id:"loc5", ref:"LOC-005", adresse:"21 Av Faidherbe, Amiens",       loyer:880,  commission:880,  agentId:"agent-4", agenceId:"agence-1", dateSignature:null,         locataireNom:"",        locatairePrenom:"",       locataireTel:"",               locataireMail:"",                   locataireTrouve:false },
  { id:"loc6", ref:"LOC-006", adresse:"14 Rue Victor Hugo, Amiens",    loyer:590,  commission:590,  agentId:"agent-5", agenceId:"agence-1", dateSignature:daysAgo(40),  locataireNom:"Bernard", locatairePrenom:"Sophie", locataireTel:"06 45 67 89 01", locataireMail:"s.bernard@email.fr", locataireTrouve:true  },
];
var INIT_GESTION = [
  { id:"g1",  ref:"GES-001", adresse:"5 Rue Delambre, Amiens",         proprietaireNom:"Leclerc",  proprietairePrenom:"André",    loyer:750,  commissionPct:8, commissionMensuelle:60,  agentId:"agent-1", agenceId:"agence-1", dateDebutGestion:daysAgo(365), actif:true },
  { id:"g2",  ref:"GES-002", adresse:"12 Bd Jules Verne, Amiens",      proprietaireNom:"Rousseau", proprietairePrenom:"Isabelle", loyer:920,  commissionPct:8, commissionMensuelle:74,  agentId:"agent-2", agenceId:"agence-1", dateDebutGestion:daysAgo(290), actif:true },
  { id:"g3",  ref:"GES-003", adresse:"3 Rue Gresset, Amiens",          proprietaireNom:"Moreau",   proprietairePrenom:"Paul",     loyer:680,  commissionPct:8, commissionMensuelle:54,  agentId:"agent-3", agenceId:"agence-1", dateDebutGestion:daysAgo(180), actif:true },
  { id:"g4",  ref:"GES-004", adresse:"18 Rue de Paris, Amiens",        proprietaireNom:"Simon",    proprietairePrenom:"Claire",   loyer:1200, commissionPct:7, commissionMensuelle:84,  agentId:"agent-1", agenceId:"agence-1", dateDebutGestion:daysAgo(420), actif:true },
  { id:"g5",  ref:"GES-005", adresse:"45 Av de la République, Amiens", proprietaireNom:"Michel",   proprietairePrenom:"Laurent",  loyer:850,  commissionPct:8, commissionMensuelle:68,  agentId:"agent-4", agenceId:"agence-1", dateDebutGestion:daysAgo(95),  actif:true },
  { id:"g6",  ref:"GES-006", adresse:"9 Rue Vulfran Warmé, Amiens",    proprietaireNom:"Garcia",   proprietairePrenom:"Marie",    loyer:560,  commissionPct:8, commissionMensuelle:45,  agentId:"agent-5", agenceId:"agence-1", dateDebutGestion:daysAgo(200), actif:true },
  { id:"g7",  ref:"GES-007", adresse:"22 Rue Maréchal Foch, Amiens",   proprietaireNom:"Dupuis",   proprietairePrenom:"Robert",   loyer:1450, commissionPct:7, commissionMensuelle:102, agentId:"agent-2", agenceId:"agence-1", dateDebutGestion:daysAgo(510), actif:true },
  { id:"g8",  ref:"GES-008", adresse:"11 Bd de Belfort, Amiens",       proprietaireNom:"Fournier", proprietairePrenom:"Nathalie", loyer:790,  commissionPct:8, commissionMensuelle:63,  agentId:"agent-3", agenceId:"agence-1", dateDebutGestion:daysAgo(60),  actif:true },
];
var INIT_OFFMARKET = [
  { id:"om1", ref:"OFF-001", adresse:"17 Rue du Général Leclerc, Amiens",  typeLogement:"maison",      surface:145, nbPieces:6, prix:480000, motivation:"Fort", proprietaireNom:"Lefebvre",  proprietairePrenom:"Jacques", proprietaireTel:"06 11 22 33 44", proprietaireMail:"j.lefebvre@email.fr", agentId:"agent-1", agenceId:"agence-1", dateContact:daysAgo(12), notes:"Mutation professionnelle — vente souhaitée avant été. Bien en excellent état.", actif:true },
  { id:"om2", ref:"OFF-002", adresse:"4 Avenue d'Alsace, Amiens",           typeLogement:"appartement", surface:78,  nbPieces:3, prix:215000, motivation:"Moyen", proprietaireNom:"Lemaire",   proprietairePrenom:"Sylvie",  proprietaireTel:"07 22 33 44 55", proprietaireMail:"s.lemaire@email.fr",  agentId:"agent-2", agenceId:"agence-1", dateContact:daysAgo(5),  notes:"Héritière — pas pressée mais sensible au prix.", actif:true },
  { id:"om3", ref:"OFF-003", adresse:"28 Rue Delpech, Amiens",              typeLogement:"maison",      surface:112, nbPieces:5, prix:355000, motivation:"Fort", proprietaireNom:"Renard",    proprietairePrenom:"Éric",    proprietaireTel:"06 33 44 55 66", proprietaireMail:"e.renard@email.fr",   agentId:"agent-3", agenceId:"agence-1", dateContact:daysAgo(20), notes:"Divorce — très motivé. Disponible pour visite sous 48h.", actif:true },
];
var INIT_OBJECTIFS = [
  { agentId:"agent-1", agenceId:"agence-1", annee:2026, montantHT:40000 },
  { agentId:"agent-2", agenceId:"agence-1", annee:2026, montantHT:25000 },
  { agentId:"agent-3", agenceId:"agence-1", annee:2026, montantHT:35000 },
  { agentId:"agent-4", agenceId:"agence-1", annee:2026, montantHT:20000 },
  { agentId:"agent-5", agenceId:"agence-1", annee:2026, montantHT:38000 },
];

// ─── STORAGE LOCAL (fallback quand Supabase non configuré) ───────────────────
function lsave(key, val) {
  try { localStorage.setItem(key, JSON.stringify(val)); } catch(e) {}
}
function lload(key, fallback) {
  try { var v = localStorage.getItem(key); return v ? JSON.parse(v) : fallback; } catch(e) { return fallback; }
}
function loadOrInit(key, legacyKeys, init) {
  var v = lload(key, null);
  // Fusion spéciale pour les users : on s'assure que tous les INIT_USERS existent
  if (v !== null && key === SK.users && Array.isArray(init)) {
    var merged = v.slice();
    var changed = false;
    init.forEach(function(initUser) {
      var idx = merged.findIndex(function(u){ return u.id===initUser.id || u.email.toLowerCase()===initUser.email.toLowerCase(); });
      if (idx === -1) {
        merged.push(initUser);
        changed = true;
      } else if (merged[idx].role === "manager" && !merged[idx].password) {
        merged[idx] = {...merged[idx], password: initUser.password};
        changed = true;
      }
    });
    if (changed) { lsave(key, merged); }
    return merged;
  }
  if (v !== null) return v;
  for (var i = 0; i < legacyKeys.length; i++) {
    var old = lload(legacyKeys[i], null);
    if (old !== null) { lsave(key, old); try { localStorage.removeItem(legacyKeys[i]); } catch(e) {} return old; }
  }
  lsave(key, init);
  return init;
}

// ─── SESSION (toujours localStorage — propre à chaque appareil) ──────────────
var SESSION_DAYS = 30;
function saveSession(userId) {
  try { localStorage.setItem(SK.session, JSON.stringify({ userId, exp: Date.now() + SESSION_DAYS * 86400000 })); } catch(e) {}
}
function loadSession(users) {
  try {
    var raw = localStorage.getItem(SK.session);
    if (!raw) return null;
    var s = JSON.parse(raw);
    if (!s || !s.exp || Date.now() > s.exp) { localStorage.removeItem(SK.session); return null; }
    return (users || []).find(function(u) { return u.id === s.userId && u.actif; }) || null;
  } catch(e) { return null; }
}
function clearSession() {
  try { localStorage.removeItem(SK.session); } catch(e) {}
}

// ─── EXPORT / IMPORT ─────────────────────────────────────────────────────────
function exportAllData(data) {
  var blob = new Blob([JSON.stringify({version:"orpi_v3", exportedAt:new Date().toISOString(), ...data}, null, 2)], {type:"application/json"});
  var url  = URL.createObjectURL(blob);
  var a    = document.createElement("a");
  a.href = url; a.download = "SAUVEGARDE-ORPI-DECLIC-"+new Date().toISOString().slice(0,10)+".json";
  a.click(); URL.revokeObjectURL(url);
}
function importAllData(file, callbacks) {
  var reader = new FileReader();
  reader.onload = function(e) {
    try {
      var d = JSON.parse(e.target.result);
      if (!d.version || !d.version.startsWith("orpi")) { callbacks.onError("❌ Fichier invalide"); return; }
      if (d.users)       { callbacks.setUsers(d.users); }
      if (d.mandats)     { callbacks.setMandatsRaw(d.mandats); }
      if (d.locations)   { callbacks.setLocsRaw(d.locations); }
      if (d.gestion)     { callbacks.setGestRaw(d.gestion); }
      if (d.objectifs)   { callbacks.setObjRaw(d.objectifs); }
      if (d.prospection) { callbacks.setProspRaw(d.prospection); }
      if (d.tasks)       { callbacks.setTasksRaw(d.tasks); }
      callbacks.onSuccess("✅ Import réussi — "+new Date(d.exportedAt).toLocaleDateString("fr-FR"));
    } catch(err) { callbacks.onError("❌ Erreur de lecture du fichier"); }
  };
  reader.readAsText(file);
}
function makeInvitationEmail(nom, agence, link) {
  return "Objet : Invitation à rejoindre " + (agence || "ORPI Pro Amiens") + "\n\nBonjour " + nom + ",\n\nVotre manager vous invite à rejoindre l'application de pilotage commercial.\n\nCréez votre compte ici :\n👉 " + link + "\n\nCe lien est personnel et à usage unique.\n\nCordialement,\nLa direction — " + (agence || "ORPI Pro Amiens");
}

// ─── APP ──────────────────────────────────────────────────────────────────────
export default function App() {
  // Si un token d'invitation est dans l'URL, on n'affiche pas le loading
  var _hasInviteToken = (function(){ try { return !!new URLSearchParams(window.location.search).get("invite"); } catch(e){ return false; } })();
  var [loading, setLoading] = useState(supabaseConfigured && !_hasInviteToken);
  var [notifPerm, setNotifPerm] = useState(function(){ return permissionActuelle(); });
  var [syncMode, setSyncMode] = useState(supabaseConfigured ? "supabase" : "local");

  // Init depuis localStorage (toujours immédiat)
  var [users,       setUsersRaw]   = useState(function(){ return loadOrInit(SK.users,       ["orpi_data_users_v4","orpi_users_v4"],   INIT_USERS); });
  var [agences,     setAgencesRaw] = useState(function(){ return loadOrInit(SK.agences,     ["orpi_agences_v4"],                      INIT_AGENCES); });
  var [mandats,     setMandatsRaw] = useState(function(){ return loadOrInit(SK.mandats,     ["orpi_mandats_v4","orpi_mandats_v1"],    INIT_MANDATS); });
  var [locations,   setLocsRaw]    = useState(function(){ return loadOrInit(SK.locations,   ["orpi_locations_v4"],                    INIT_LOCATIONS); });
  var [gestion,     setGestRaw]    = useState(function(){ return loadOrInit(SK.gestion,     ["orpi_gestion_v4"],                      INIT_GESTION); });
  var [invitations, setInvRaw]     = useState(function(){ return loadOrInit(SK.invitations, ["orpi_invitations_v4"],                  []); });
  var [objectifs,   setObjRaw]     = useState(function(){ return loadOrInit(SK.objectifs,   ["orpi_objectifs_v4"],                    INIT_OBJECTIFS); });
  var [prospection, setProspRaw]   = useState(function(){ return loadOrInit(SK.prospection, [],                                       []); });
  var [prospConfig, setProspCfgRaw]= useState(function(){ return loadOrInit(SK.prospConfig, [],                                       {delaiRappelMois:2}); });
  var [tasks,       setTasksRaw]   = useState(function(){ return lload(SK.tasks, []); });
  var [recherches,  setRechercheRaw]= useState(function(){ return lload(SK.recherches, []); });
  var [journal,     setJournalRaw]   = useState(function(){ return lload(SK.journal, []); });
  var [resets,      setResetsRaw]    = useState(function(){ return lload(SK.resets, []); });
  var [offmarket,   setOffMktRaw]   = useState(function(){ return loadOrInit(SK.offmarket, [], INIT_OFFMARKET); });

  var [currentUser, setCurrentUser] = useState(function() { return loadSession(lload(SK.users, INIT_USERS)); });
  var [page,        setPage]        = useState(function() {
    try {
      if (new URLSearchParams(window.location.search).get("invite")) return "setpassword";
    } catch(e) {}
    return loadSession(lload(SK.users, INIT_USERS)) ? "app" : "login";
  });
  // Lire le token + uid directement au démarrage
  var [invToken,    setInvToken]    = useState(function() {
    try { return new URLSearchParams(window.location.search).get("invite") || null; } catch(e) { return null; }
  });
  var [invUserId,   setInvUserId]   = useState(function() {
    try { return new URLSearchParams(window.location.search).get("uid") || null; } catch(e) { return null; }
  });
  var [invAgenceId, setInvAgenceId] = useState(function() {
    try { return new URLSearchParams(window.location.search).get("ag") || null; } catch(e) { return null; }
  });
  var [pendingUser, setPendingUser] = useState(null);
  var [saveMsg,     setSaveMsg]     = useState(null);

  // ─── CHARGEMENT INITIAL DEPUIS SUPABASE ──────────────────────────────────────
  useEffect(function() {
    if (!supabaseConfigured) { setLoading(false); return; }
    var collections = [
      { name:"users",       setter:setUsersRaw,    sk:SK.users,       init:INIT_USERS },
      { name:"agences",     setter:setAgencesRaw,  sk:SK.agences,     init:INIT_AGENCES },
      { name:"mandats",     setter:setMandatsRaw,  sk:SK.mandats,     init:INIT_MANDATS },
      { name:"locations",   setter:setLocsRaw,     sk:SK.locations,   init:INIT_LOCATIONS },
      { name:"gestion",     setter:setGestRaw,     sk:SK.gestion,     init:INIT_GESTION },
      { name:"invitations", setter:setInvRaw,      sk:SK.invitations, init:[] },
      { name:"objectifs",   setter:setObjRaw,      sk:SK.objectifs,   init:INIT_OBJECTIFS },
      { name:"prospection", setter:setProspRaw,    sk:SK.prospection, init:[] },
      { name:"tasks",       setter:setTasksRaw,    sk:SK.tasks,       init:[] },
      { name:"recherches", setter:setRechercheRaw, sk:SK.recherches,  init:[] },
    ];
    Promise.all(collections.map(function(c) {
      return dbLoad(c.name, null).then(function(v) {
        if (v !== null) {
          // Pour les users : toujours fusionner avec INIT_USERS (managers garantis)
          var data = v;
          if (c.name === "users" && Array.isArray(c.init)) {
            var merged = v.slice();
            var changed = false;
            c.init.forEach(function(iu) {
              var idx = merged.findIndex(function(u){ return u.id===iu.id || u.email.toLowerCase()===iu.email.toLowerCase(); });
              if (idx === -1) {
                // Compte absent → l'ajouter
                merged.push(iu);
                changed = true;
              } else if (merged[idx].role === "manager" && !merged[idx].password) {
                // Manager sans mot de passe → restaurer le mot de passe initial
                merged[idx] = {...merged[idx], password: iu.password};
                changed = true;
              }
            });
            if (changed) { dbSave("users", merged); }
            data = merged;
          }
          c.setter(data);
          lsave(c.sk, data);
        } else {
          var local = lload(c.sk, c.init);
          dbSave(c.name, local);
        }
      });
    })).then(function() {
      setLoading(false);
      // Recharger le currentUser avec les users fraîchement chargés
      setUsersRaw(function(u) {
        var sess = loadSession(u);
        if (sess) { setCurrentUser(sess); setPage("app"); }
        return u;
      });
    }).catch(function() { setLoading(false); });
  }, []);

  // ─── ABONNEMENTS TEMPS RÉEL ──────────────────────────────────────────────────
  useEffect(function() {
    if (!supabaseConfigured) return;
    var unsubs = [
      dbSubscribe("users",       function(v){ setUsersRaw(v); lsave(SK.users, v); }),
      dbSubscribe("mandats",     function(v){ setMandatsRaw(v); lsave(SK.mandats, v); }),
      dbSubscribe("locations",   function(v){ setLocsRaw(v); lsave(SK.locations, v); }),
      dbSubscribe("gestion",     function(v){ setGestRaw(v); lsave(SK.gestion, v); }),
      dbSubscribe("invitations", function(v){ setInvRaw(v); lsave(SK.invitations, v); }),
      dbSubscribe("objectifs",   function(v){ setObjRaw(v); lsave(SK.objectifs, v); }),
      dbSubscribe("prospection", function(v){ setProspRaw(v); lsave(SK.prospection, v); }),
      dbSubscribe("tasks",       function(v){ setTasksRaw(v); lsave(SK.tasks, v); }),
      dbSubscribe("recherches",  function(v){ setRechercheRaw(v); lsave(SK.recherches, v); }),
      dbSubscribe("journal",      function(v){ setJournalRaw(v);  lsave(SK.journal, v);     }),
      dbSubscribe("resets",       function(v){ setResetsRaw(v);  lsave(SK.resets, v);      }),
    ];
    return function() { unsubs.forEach(function(u){ u && u(); }); };
  }, []);

  // ─── SETTERS (écrivent local + Supabase) ─────────────────────────────────────
  var setUsers       = useCallback(function(u){ var v=typeof u==="function"?u(users):u;       setUsersRaw(v);    lsave(SK.users,v);       if(supabaseConfigured)dbSave("users",v);       },[users]);
  var setAgences     = useCallback(function(u){ var v=typeof u==="function"?u(agences):u;     setAgencesRaw(v);  lsave(SK.agences,v);     if(supabaseConfigured)dbSave("agences",v);     },[agences]);
  var setMandats     = useCallback(function(u){ var v=typeof u==="function"?u(mandats):u;     setMandatsRaw(v);  lsave(SK.mandats,v);     if(supabaseConfigured)dbSave("mandats",v);     },[mandats]);
  var setLocations   = useCallback(function(u){ var v=typeof u==="function"?u(locations):u;   setLocsRaw(v);     lsave(SK.locations,v);   if(supabaseConfigured)dbSave("locations",v);   },[locations]);
  var setGestion     = useCallback(function(u){ var v=typeof u==="function"?u(gestion):u;     setGestRaw(v);     lsave(SK.gestion,v);     if(supabaseConfigured)dbSave("gestion",v);     },[gestion]);
  var setInvitations = useCallback(function(u){ var v=typeof u==="function"?u(invitations):u; setInvRaw(v);      lsave(SK.invitations,v); if(supabaseConfigured)dbSave("invitations",v); },[invitations]);
  var setObjectifs   = useCallback(function(u){ var v=typeof u==="function"?u(objectifs):u;   setObjRaw(v);      lsave(SK.objectifs,v);   if(supabaseConfigured)dbSave("objectifs",v);   },[objectifs]);
  var setProspection = useCallback(function(u){ var v=typeof u==="function"?u(prospection):u; setProspRaw(v);    lsave(SK.prospection,v); if(supabaseConfigured)dbSave("prospection",v); },[prospection]);
  var setProspConfig = useCallback(function(u){ var v=typeof u==="function"?u(prospConfig):u; setProspCfgRaw(v); lsave(SK.prospConfig,v); if(supabaseConfigured)dbSave("prospConfig",v); },[prospConfig]);
  var setTasks       = useCallback(function(u){ var v=typeof u==="function"?u(tasks):u;       setTasksRaw(v);    lsave(SK.tasks,v);       if(supabaseConfigured)dbSave("tasks",v);       },[tasks]);
  var setRecherches  = useCallback(function(u){ var v=typeof u==="function"?u(recherches):u;  setRechercheRaw(v);lsave(SK.recherches,v);if(supabaseConfigured)dbSave("recherches",v);},[recherches]);
  var setJournal     = useCallback(function(u){ var v=typeof u==="function"?u(journal):u;       setJournalRaw(v);  lsave(SK.journal,v);   if(supabaseConfigured)dbSave("journal",v);     },[journal]);
  var setResets      = useCallback(function(u){ var v=typeof u==="function"?u(resets):u;        setResetsRaw(v);   lsave(SK.resets,v);    if(supabaseConfigured)dbSave("resets",v);      },[resets]);

  // ─── TOKEN INVITATION (useEffect conservé pour compatibilité) ───────────────
  useEffect(function() {
    try {
      var token = new URLSearchParams(window.location.search).get("invite");
      if (token && !invToken) { setInvToken(token); setPage("setpassword"); }
    } catch(e) {}
  }, []);

  // ─── SERVICE WORKER + NOTIFICATIONS ─────────────────────────────────────────
  useEffect(function() {
    registerSW();
  }, []);

  // ─── AUTH ─────────────────────────────────────────────────────────────────────
  function handleLogin(email, pwd) {
    var u = users.find(function(x) { return x.email.toLowerCase()===email.toLowerCase() && x.actif; });
    if (!u) return "Email ou mot de passe incorrect";
    if (u.role==="manager" && u.premierAcces && !u.password) { setPendingUser(u); setPage("firstpassword"); return null; }
    if (!u.password || u.password!==pwd) return "Email ou mot de passe incorrect";
    var now = new Date().toISOString();
    var uWithLogin = {...u, derniereConnexion: now};
    setUsers(function(prev){ return prev.map(function(x){ return x.id===u.id ? uWithLogin : x; }); });
    saveSession(u.id); setCurrentUser(uWithLogin); setPage("app"); return null;
  }
  function handleLogout() { clearSession(); setCurrentUser(null); setPage("login"); }
  function handleFirstPassword(pwd) {
    var updated = {...pendingUser, password:pwd, premierAcces:false};
    setUsers(function(prev) { return prev.map(function(u) { return u.id===pendingUser.id ? updated : u; }); });
    var updatedWithLogin = {...updated, derniereConnexion: new Date().toISOString()};
    setUsers(function(prev){ return prev.map(function(u){ return u.id===updated.id ? updatedWithLogin : u; }); });
    saveSession(updatedWithLogin.id); setCurrentUser(updatedWithLogin); setPendingUser(null); setPage("app");
  }
  function inviterAgent(data, agenceId) {
    var agence  = agences.find(function(a) { return a.id===agenceId; });
    var exists = users.find(function(u){ return u.email.toLowerCase()===data.email.toLowerCase(); });
    // Si le compte existe et est actif → bloquer
    if (exists && exists.actif) return { success:false, error:"Un compte actif avec cet email existe déjà." };
    // Si le compte existe mais désactivé → le réactiver avec les nouvelles infos
    if (exists && !exists.actif) {
      var reactivated = {...exists, nom:data.nom, password:data.motDePasse, niveau:data.niveau||exists.niveau, actif:true, invitationAcceptee:true, premierAcces:false};
      setUsers(function(prev){ return prev.map(function(u){ return u.id===exists.id ? reactivated : u; }); });
      var appUrl2 = window.location.origin+window.location.pathname;
      var agence2 = agences.find(function(a){ return a.id===agenceId; });
      var msg2 = "Bonjour "+data.nom+","
        +"\n\nVotre compte ORPI Déclic Immo a été réactivé."
        +"\n\n👉 Application : "+appUrl2
        +"\n📧 Email : "+data.email
        +"\n🔑 Mot de passe : "+data.motDePasse
        +"\n\nCordialement,\nLa direction — "+(agence2?agence2.nom:"ORPI Pro Amiens");
      return { success:true, emailMessage:msg2, appUrl:appUrl2, motDePasse:data.motDePasse };
    }
    if (!data.motDePasse || data.motDePasse.length < 4) return { success:false, error:"Le mot de passe temporaire doit faire au moins 4 caractères." };
    var newUser = {
      id:"agent-"+Date.now(), nom:data.nom, email:data.email,
      password:data.motDePasse,
      role:"agent", niveau:data.niveau||"junior",
      agenceId:agenceId, actif:true, createdAt:new Date().toISOString().slice(0,10),
      avatar:data.nom.split(" ").map(function(n){return n[0]||"";}).join("").slice(0,2).toUpperCase(),
      invitationAcceptee:true, premierAcces:false,
    };
    setUsers(function(prev) { return [...prev, newUser]; });
    var appUrl = window.location.origin+window.location.pathname;
    var emailMsg = "Bonjour "+data.nom
      +",\n\nVotre compte ORPI Déclic Immo a été créé."
      +"\n\n👉 Application : "+appUrl
      +"\n📧 Email : "+data.email
      +"\n🔑 Mot de passe : "+data.motDePasse
      +"\n\nConnectez-vous directement avec ces identifiants."
      +"\n\nCordialement,\nLa direction — "+(agence?agence.nom:"ORPI Pro Amiens");
    return { success:true, emailMessage:emailMsg, appUrl:appUrl, motDePasse:data.motDePasse };
  }
  // Changement de mot de passe (appelé depuis le profil agent)
  function changerMotDePasse(userId, newPwd) {
    setUsers(function(prev){ return prev.map(function(u){ return u.id===userId ? {...u, password:newPwd} : u; }); });
  }

  // Demande de réinitialisation mot de passe (appelée par l'agent)
  function demanderResetMdp(userId) {
    var u = users.find(function(x){ return x.id===userId; });
    if (!u) return;
    var demande = { id:"reset-"+Date.now(), userId:userId, userNom:u.nom, userEmail:u.email, ts:new Date().toISOString(), traite:false };
    setResets(function(prev){ return [demande, ...prev.filter(function(r){ return r.userId!==userId || r.traite; })]; });
  }

  // Réinitialisation par le manager
  function resetMdpParManager(userId, newPwd) {
    setUsers(function(prev){ return prev.map(function(u){ return u.id===userId ? {...u, password:newPwd} : u; }); });
    setResets(function(prev){ return prev.map(function(r){ return r.userId===userId ? {...r, traite:true} : r; }); });
  }

  function activerCompte(token, pwd) {
    // Cherche d'abord dans le state local
    var inv = invitations.find(function(i) { return i.token===token && !i.used; });
    if (!inv) return "Lien invalide ou expiré";
    setUsers(function(prev) { return prev.map(function(u) { return u.id===inv.userId ? {...u, password:pwd, invitationAcceptee:true, premierAcces:false} : u; }); });
    setInvitations(function(prev) { return prev.map(function(i) { return i.token===token ? {...i, used:true} : i; }); });
    return null;
  }
  // Version async : fonctionne avec ou sans Supabase
  // Utilise uid du lien pour retrouver l'utilisateur sans dépendre du localStorage du manager
  async function activerCompteAsync(token, pwd, uidFromUrl, agFromUrl) {
    // 1. Charger les users (Supabase > localStorage > INIT)
    var currentUsers;
    if (supabaseConfigured) {
      currentUsers = await dbLoad("users", null);
    }
    if (!currentUsers || currentUsers.length === 0) {
      currentUsers = lload(SK.users, INIT_USERS);
    }

    // 2. Retrouver l'utilisateur — via uid du lien (fiable) ou via invitation
    var targetUser = null;
    if (uidFromUrl) {
      targetUser = currentUsers.find(function(u) { return u.id===uidFromUrl; });
    }

    // Si l'utilisateur n'existe pas encore (localStorage vierge sur cet appareil),
    // on le crée à partir des infos du lien
    if (!targetUser && uidFromUrl && agFromUrl) {
      var nomFromUrl = "";
      try { nomFromUrl = decodeURIComponent(new URLSearchParams(window.location.search).get("nom")||""); } catch(e){}
      targetUser = {
        id: uidFromUrl,
        nom: nomFromUrl,
        email: "",
        password: null,
        role: "agent",
        niveau: "junior",
        agenceId: agFromUrl,
        actif: true,
        createdAt: new Date().toISOString().slice(0,10),
        avatar: nomFromUrl.split(" ").map(function(n){return n[0]||"";}).join("").slice(0,2).toUpperCase()||"AG",
        invitationAcceptee: false,
        premierAcces: true,
      };
      currentUsers = [...currentUsers, targetUser];
    }

    if (!targetUser) {
      // Dernier recours : chercher via les invitations
      var currentInvs = supabaseConfigured ? (await dbLoad("invitations", null) || lload(SK.invitations, [])) : lload(SK.invitations, []);
      var inv = currentInvs.find(function(i){ return i.token===token && !i.used; });
      if (!inv) return "Lien invalide ou expiré. Demandez un nouveau lien à votre manager.";
      targetUser = currentUsers.find(function(u){ return u.id===inv.userId; });
      if (!targetUser) return "Compte introuvable. Contactez votre manager.";
    }

    // 3. Activer le compte
    var updatedUsers = currentUsers.map(function(u) {
      return u.id===targetUser.id
        ? {...u, password:pwd, invitationAcceptee:true, premierAcces:false}
        : u;
    });

    // 4. Sauvegarder partout
    setUsersRaw(updatedUsers);
    lsave(SK.users, updatedUsers);
    if (supabaseConfigured) await dbSave("users", updatedUsers);

    // 5. Marquer invitation utilisée si on l'a en local
    var localInvs = lload(SK.invitations, []);
    var updatedInvs = localInvs.map(function(i){ return i.token===token ? {...i, used:true} : i; });
    lsave(SK.invitations, updatedInvs);
    if (supabaseConfigured) {
      var sbInvs = await dbLoad("invitations", []) || [];
      var updSbInvs = sbInvs.map(function(i){ return i.token===token ? {...i, used:true} : i; });
      await dbSave("invitations", updSbInvs);
      setInvRaw(updSbInvs);
    }

    return null;
  }
  // ─── JOURNAL D'ACTIVITÉ ──────────────────────────────────────────────────────
  function addJournal(action) {
    // action = { type, description, cible, cibleId }
    var entry = {
      id:       "j-"+Date.now(),
      ts:       new Date().toISOString(),
      userId:   currentUser ? currentUser.id   : "?",
      userNom:  currentUser ? currentUser.nom  : "?",
      userRole: currentUser ? currentUser.role : "?",
      type:        action.type        || "modification",
      description: action.description || "",
      cible:       action.cible       || "",
      cibleId:     action.cibleId     || "",
    };
    setJournal(function(prev){
      // Garder les 500 dernières entrées max
      var next = [entry, ...prev].slice(0, 500);
      return next;
    });
  }

  function handleExport() {
    exportAllData({ users, agences, mandats, locations, gestion, objectifs, prospection, tasks });
    setSaveMsg("✅ Sauvegarde exportée !");
    setTimeout(function() { setSaveMsg(null); }, 3000);
  }
  function handleImport(file) {
    importAllData(file, {
      setUsers, setMandatsRaw, setLocsRaw, setGestRaw, setObjRaw, setProspRaw, setTasksRaw,
      onSuccess: function(msg) { setSaveMsg(msg); setTimeout(function() { setSaveMsg(null); }, 4000); },
      onError:   function(msg) { setSaveMsg(msg); setTimeout(function() { setSaveMsg(null); }, 5000); },
    });
  }

  // ─── ÉCRAN CHARGEMENT ────────────────────────────────────────────────────────
  if (loading) return (
    <div style={{display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",height:"100vh",gap:16,background:"#F0F4F8"}}>
      <div style={{width:48,height:48,border:"4px solid #E63946",borderTopColor:"transparent",borderRadius:"50%",animation:"spin 0.8s linear infinite"}}></div>
      <div style={{fontWeight:700,color:"#1D3557",fontSize:15}}>{"Chargement des données partagées…"}</div>
      <div style={{fontSize:12,color:"#94A3B8"}}>{"Synchronisation Supabase en cours"}</div>
      <style>{"@keyframes spin{to{transform:rotate(360deg)}}"}</style>
    </div>
  );

  var ctx = {
    currentUser, users, agences, mandats, locations, gestion, invitations, objectifs, prospection, prospConfig, tasks, recherches, journal, offmarket,
    setUsers, setAgences, setMandats, setLocations, setGestion, setInvitations, setObjectifs, setProspection, setProspConfig, setTasks, setRecherches, setJournal, addJournal, setOffMarket,
    handleLogout, inviterAgent, changerMotDePasse, demanderResetMdp, resetMdpParManager, handleExport, handleImport, saveMsg,
    resets, setResets,
    notifPerm, demanderPermission: async function(){ var r = await demanderPermission(); setNotifPerm(r); return r; },
    syncMode,
  };

  if (page==="setpassword") return (
    <AppContext.Provider value={ctx}>
      <SetPassword token={invToken} onSuccess={function() { setPage("login"); window.history.replaceState({}, "", window.location.pathname); }}/>
    </AppContext.Provider>
  );
  if (page==="firstpassword" && pendingUser) return (
    <AppContext.Provider value={ctx}>
      <FirstPassword user={pendingUser} onSuccess={handleFirstPassword} onCancel={function(){setPage("login");}}/>
    </AppContext.Provider>
  );
  if (page==="login" || !currentUser) return (
    <AppContext.Provider value={ctx}>
      <Login onLogin={handleLogin}/>
    </AppContext.Provider>
  );
  return (
    <AppContext.Provider value={ctx}>
      {currentUser.role==="manager" && <ManagerApp/>}
      {currentUser.role==="agent"   && <AgentApp/>}
    </AppContext.Provider>
  );
}
