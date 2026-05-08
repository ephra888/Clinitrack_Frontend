import { useState, useEffect } from "react";
import axios from "axios";
import Sidebar from "../components/Sidebar";

const api = () => axios.create({
  baseURL: "http://localhost:8000",
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const navItems = [
  { icon:"🏠", label:"Accueil",     id:"accueil" },
  { icon:"📋", label:"Ordonnances", id:"ordonnances" },
  { icon:"✅", label:"Dispensées",  id:"dispensees" },
];

// Parse l'ordonnance en liste de médicaments
const parseMedicaments = (ordonnance) => {
  if (!ordonnance) return [];
  return ordonnance.split("\n").map(l => l.trim()).filter(Boolean);
};

export default function EspacePharmacien({ user, onLogout }) {
  const [page, setPage]           = useState("accueil");
  const [consultations, setConsultations] = useState([]);
  const [dispensees, setDispensees]       = useState([]);
  const [loading, setLoading]     = useState(false);
  const [message, setMessage]     = useState(null);
  const [selected, setSelected]   = useState(null);
  // médicaments cochés : { [consultationId]: Set(indices cochés) }
  const [medsCochs, setMedsCochs] = useState({});

  const showMsg = (text, type="success") => { setMessage({text,type}); setTimeout(()=>setMessage(null),4000); };

  const loadOrdonnances = async () => {
    setLoading(true);
    try {
      const r = await api().get("/consultations/ordonnances-en-attente");
      setConsultations(r.data.filter(c => !c.dispensee));
      setDispensees(r.data.filter(c => c.dispensee));
    } catch { showMsg("Erreur de chargement","error"); }
    finally { setLoading(false); }
  };

  useEffect(() => { loadOrdonnances(); }, []);
  useEffect(() => { const t = setInterval(loadOrdonnances, 30000); return () => clearInterval(t); }, []);

  const toggleMed = (consultId, idx) => {
    setMedsCochs(prev => {
      const set = new Set(prev[consultId] || []);
      set.has(idx) ? set.delete(idx) : set.add(idx);
      return { ...prev, [consultId]: set };
    });
  };

  const toutCocher = (consultId, total) => {
    setMedsCochs(prev => {
      const set = new Set(prev[consultId] || []);
      const tousCoches = set.size === total;
      return { ...prev, [consultId]: tousCoches ? new Set() : new Set([...Array(total).keys()]) };
    });
  };

  const marquerDispensee = async (consultationId) => {
    try {
      await api().patch(`/consultations/${consultationId}/dispenser`);
      showMsg("Ordonnance dispensée ✅");
      loadOrdonnances();
      setSelected(null);
    } catch { showMsg("Erreur","error"); }
  };

  const signalerIndisponibles = async (consultationId, medsIndispos) => {
    try {
      await api().patch(`/consultations/${consultationId}/medicaments-indisponibles`, {
        medicaments_indisponibles: medsIndispos
      });
      showMsg("Médecin notifié — médicaments indisponibles signalés ⚠️");
      loadOrdonnances();
      setSelected(null);
    } catch { showMsg("Erreur lors du signalement","error"); }
  };

  const typeVisiteBadge = (type) => {
    if (type === "maladie_tropicale") return { label:"🦟 Maladie tropicale", bg:"#fef3c7", color:"#b45309" };
    if (type === "vaccination")       return { label:"💉 Vaccination",       bg:"#dbeafe", color:"#0369a1" };
    return                                   { label:"🩺 Consultation",      bg:"#d1fae5", color:"#0a6640" };
  };

  const enAttente = consultations.filter(c => c.ordonnance);

  // Panneau détail ordonnance avec médicaments cochables + indisponibles
  const DetailPanel = ({ c }) => {
    const meds = parseMedicaments(c.ordonnance);
    const coches   = medsCochs[c.id] || new Set();
    // état indisponible par médicament : Set d'indices
    const [indispos, setIndispos] = useState(new Set());
    const nbCoches   = coches.size;
    const nbIndispos = indispos.size;
    const tousCoches = nbCoches === meds.length;
    const b = typeVisiteBadge(c.type_visite);

    const toggleIndispo = (idx) => {
      // si déjà coché comme vendu, on l'enlève d'abord
      if (coches.has(idx)) toggleMed(c.id, idx);
      setIndispos(prev => {
        const s = new Set(prev);
        s.has(idx) ? s.delete(idx) : s.add(idx);
        return s;
      });
    };

    const medsIndisposList = meds.filter((_, i) => indispos.has(i));

    return (
      <div style={{width:370,flexShrink:0}}>
        <div style={{background:"#fff",borderRadius:18,padding:"22px",border:"1px solid #d1fae5",boxShadow:"0 4px 20px rgba(10,102,64,0.1)",position:"sticky",top:0,maxHeight:"90vh",overflowY:"auto"}}>
          {/* Header */}
          <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:14}}>
            <h3 style={{fontSize:15,fontWeight:700,color:"#063c25",margin:0,fontFamily:"'Playfair Display',serif"}}>Détail ordonnance</h3>
            <button onClick={()=>setSelected(null)} style={{background:"none",border:"none",fontSize:18,cursor:"pointer",color:"#94a3b8"}}>✕</button>
          </div>

          {/* Patient */}
          <div style={{background:"linear-gradient(135deg,#063c25,#0a6640)",borderRadius:12,padding:"12px 16px",marginBottom:14}}>
            <div style={{fontSize:10,color:"rgba(255,255,255,0.6)",textTransform:"uppercase",letterSpacing:"1px",marginBottom:3}}>Patient</div>
            <div style={{fontSize:15,fontWeight:700,color:"#fff"}}>{c.patient?.prenom} {c.patient?.nom}</div>
            <div style={{fontSize:11,color:"rgba(255,255,255,0.65)",marginTop:2}}>{new Date(c.date_consultation).toLocaleString("fr-FR")}</div>
          </div>

          {/* Badge type */}
          <div style={{background:b.bg,border:`1px solid ${b.color}30`,borderRadius:10,padding:"7px 12px",marginBottom:14,fontSize:12,fontWeight:600,color:b.color}}>{b.label}</div>

          {/* Diagnostic */}
          {c.diagnostic && (
            <div style={{marginBottom:14}}>
              <div style={{fontSize:10,fontWeight:700,color:"#374151",textTransform:"uppercase",letterSpacing:"1px",marginBottom:6}}>Diagnostic</div>
              <div style={{fontSize:13,color:"#475569",background:"#f8fafc",borderRadius:10,padding:"10px 12px",border:"1px solid #e2e8f0",borderLeft:"3px solid #0a6640"}}>{c.diagnostic}</div>
            </div>
          )}

          {/* Légende */}
          <div style={{display:"flex",gap:10,marginBottom:10,flexWrap:"wrap"}}>
            <div style={{display:"flex",alignItems:"center",gap:5,fontSize:11,color:"#065f46"}}><div style={{width:10,height:10,borderRadius:2,background:"#0a6640"}}/> Vendu</div>
            <div style={{display:"flex",alignItems:"center",gap:5,fontSize:11,color:"#b45309"}}><div style={{width:10,height:10,borderRadius:2,background:"#dc2626"}}/> Indisponible</div>
            <div style={{display:"flex",alignItems:"center",gap:5,fontSize:11,color:"#94a3b8"}}><div style={{width:10,height:10,borderRadius:2,background:"#e2e8f0"}}/> En attente</div>
          </div>

          {/* Médicaments */}
          <div style={{marginBottom:14}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:8}}>
              <div style={{fontSize:10,fontWeight:700,color:"#374151",textTransform:"uppercase",letterSpacing:"1px"}}>
                {nbCoches}/{meds.length} vendus{nbIndispos>0?` · ${nbIndispos} indisponible${nbIndispos>1?"s":""}`:""}</div>
              <button onClick={()=>toutCocher(c.id, meds.length)}
                style={{fontSize:11,fontWeight:600,color:"#0a6640",background:"#f0fdf4",border:"1px solid #a7f3d0",borderRadius:6,padding:"3px 10px",cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}}>
                {tousCoches?"Tout décocher":"Tout cocher"}
              </button>
            </div>

            <div style={{display:"flex",flexDirection:"column",gap:6}}>
              {meds.map((med, idx) => {
                const coche   = coches.has(idx);
                const indispo = indispos.has(idx);
                const bg      = coche?"#ecfdf5":indispo?"#fef2f2":"#f8fafc";
                const border  = coche?"#6ee7b7":indispo?"#fca5a5":"#e2e8f0";
                return (
                  <div key={idx} style={{display:"flex",alignItems:"center",gap:8,padding:"10px 12px",borderRadius:10,border:`1.5px solid ${border}`,background:bg,transition:"all 0.15s"}}>
                    {/* Checkbox vendu */}
                    <div onClick={()=>{ if(!indispo) toggleMed(c.id,idx); }}
                      style={{width:20,height:20,borderRadius:5,background:coche?"#0a6640":"#fff",border:`2px solid ${coche?"#0a6640":"#cbd5e1"}`,display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,cursor:indispo?"not-allowed":"pointer",transition:"all 0.15s",opacity:indispo?0.4:1}}>
                      {coche && <svg width="11" height="11" viewBox="0 0 11 11" fill="none"><path d="M2 5.5L4.5 8L9 3" stroke="white" strokeWidth="1.8" strokeLinecap="round" strokeLinejoin="round"/></svg>}
                    </div>
                    {/* Nom médicament */}
                    <span style={{fontSize:13,color:coche?"#065f46":indispo?"#dc2626":"#374151",fontWeight:coche||indispo?600:400,flex:1,lineHeight:1.4,transition:"color 0.15s",textDecoration:indispo?"line-through":"none"}}>{med}</span>
                    {/* Statut */}
                    {coche   && <span style={{fontSize:10,fontWeight:700,color:"#0a6640",flexShrink:0}}>Vendu</span>}
                    {indispo && <span style={{fontSize:10,fontWeight:700,color:"#dc2626",flexShrink:0}}>Indispo.</span>}
                    {/* Bouton indisponible */}
                    {!coche && (
                      <button onClick={()=>toggleIndispo(idx)}
                        style={{padding:"3px 8px",borderRadius:6,border:`1px solid ${indispo?"#fca5a5":"#e2e8f0"}`,background:indispo?"#fef2f2":"#fff",color:indispo?"#dc2626":"#94a3b8",fontSize:10,fontWeight:700,cursor:"pointer",flexShrink:0,fontFamily:"'DM Sans',sans-serif",transition:"all 0.15s"}}>
                        {indispo?"✓ Annuler":"✕ Indispo"}
                      </button>
                    )}
                  </div>
                );
              })}
            </div>
          </div>

          {/* Alerte indisponibles */}
          {nbIndispos > 0 && (
            <div style={{background:"#fef2f2",border:"1px solid #fca5a5",borderRadius:10,padding:"10px 14px",marginBottom:12}}>
              <div style={{fontSize:11,fontWeight:700,color:"#dc2626",marginBottom:4}}>⚠️ {nbIndispos} médicament{nbIndispos>1?"s":""} indisponible{nbIndispos>1?"s":""}</div>
              <div style={{fontSize:11,color:"#7f1d1d"}}>Le médecin sera notifié et une alerte apparaîtra sur le dossier patient.</div>
            </div>
          )}

          {/* Boutons d'action */}
          <div style={{display:"flex",flexDirection:"column",gap:8}}>
            {nbCoches > 0 && (
              <button onClick={()=>marquerDispensee(c.id)}
                style={{width:"100%",padding:"12px",background:tousCoches&&nbIndispos===0?"linear-gradient(135deg,#063c25,#0a6640)":"linear-gradient(135deg,#0369a1,#0284c7)",color:"#fff",border:"none",borderRadius:12,fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"}}>
                {tousCoches && nbIndispos===0 ? "✅ Entièrement dispensée" : `💊 Confirmer (${nbCoches}/${meds.length})`}
              </button>
            )}
            {nbIndispos > 0 && (
              <button onClick={()=>signalerIndisponibles(c.id, medsIndisposList)}
                style={{width:"100%",padding:"12px",background:"linear-gradient(135deg,#7f1d1d,#dc2626)",color:"#fff",border:"none",borderRadius:12,fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"}}>
                ⚠️ Notifier le médecin ({nbIndispos} indisponible{nbIndispos>1?"s":""})
              </button>
            )}
            {nbCoches === 0 && nbIndispos === 0 && (
              <div style={{textAlign:"center",padding:"12px",fontSize:13,color:"#94a3b8",background:"#f8fafc",borderRadius:10,border:"1px dashed #e2e8f0"}}>
                Cochez les médicaments vendus ou signalez les indisponibles
              </div>
            )}
          </div>
        </div>
      </div>
    );
  };

  return (
    <div style={{display:"flex",minHeight:"100vh",background:"#f0f4f0",fontFamily:"'DM Sans',sans-serif"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=DM+Sans:wght@400;500;600;700&display=swap');
        .rx-card:hover{border-color:#6ee7b7!important;box-shadow:0 6px 20px rgba(10,102,64,0.1)!important;}
        @keyframes pulse{0%,100%{opacity:1}50%{opacity:0.5}}
      `}</style>

      <Sidebar user={user} page={page} setPage={setPage} onLogout={onLogout} navItems={navItems}/>

      <div style={{flex:1,padding:"36px 44px",overflowY:"auto"}}>

        {message && (
          <div style={{position:"fixed",top:20,right:20,padding:"14px 20px",borderRadius:12,border:"1px solid",fontSize:14,zIndex:1000,fontWeight:600,...(message.type==="error"?{background:"#fef2f2",borderColor:"#fecaca",color:"#dc2626"}:{background:"#ecfdf5",borderColor:"#6ee7b7",color:"#065f46"})}}>
            {message.type==="error"?"❌":"✅"} {message.text}
          </div>
        )}

        {/* ══ ACCUEIL ══ */}
        {page==="accueil" && (
          <div style={{maxWidth:860}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:36}}>
              <div>
                <h1 style={{fontSize:30,fontWeight:700,color:"#063c25",margin:"0 0 6px",fontFamily:"'Playfair Display',serif"}}>Bonjour, {user.prenom} 👋</h1>
                <p style={{fontSize:14,color:"#64748b",margin:0}}>Espace pharmacien — gestion des ordonnances</p>
              </div>
              <div style={{background:"#063c25",borderRadius:12,padding:"10px 18px",fontSize:13,color:"#a7f3d0",fontWeight:600}}>
                📅 {new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}
              </div>
            </div>

            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:16,marginBottom:28}}>
              {[
                { icon:"📋", label:"En attente",    val:enAttente.length,     color:"#b45309", bg:"linear-gradient(135deg,#92400e,#b45309)", urgent:enAttente.length>0 },
                { icon:"✅", label:"Dispensées",    val:dispensees.length,    color:"#0a6640", bg:"linear-gradient(135deg,#063c25,#0a6640)" },
                { icon:"📊", label:"Total du jour", val:consultations.length, color:"#0369a1", bg:"linear-gradient(135deg,#1e40af,#0369a1)" },
              ].map((s,i)=>(
                <div key={i} style={{borderRadius:16,padding:"22px 24px",background:s.bg,boxShadow:`0 4px 16px ${s.color}44`,position:"relative",overflow:"hidden"}}>
                  {s.urgent && <div style={{position:"absolute",top:12,right:12,width:10,height:10,borderRadius:"50%",background:"#fbbf24",animation:"pulse 1.5s infinite"}}/>}
                  <div style={{fontSize:28,marginBottom:8}}>{s.icon}</div>
                  <div style={{fontSize:32,fontWeight:700,color:"#fff",marginBottom:4}}>{s.val}</div>
                  <div style={{fontSize:13,color:"rgba(255,255,255,0.75)"}}>{s.label}</div>
                </div>
              ))}
            </div>

            {enAttente.length > 0 ? (
              <div>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:16}}>
                  <div style={{width:10,height:10,borderRadius:"50%",background:"#ef4444",animation:"pulse 1.5s infinite"}}/>
                  <h2 style={{fontSize:16,fontWeight:700,color:"#063c25",margin:0,fontFamily:"'Playfair Display',serif"}}>
                    {enAttente.length} ordonnance{enAttente.length>1?"s":""} en attente
                  </h2>
                </div>
                {enAttente.slice(0,3).map(c=>(
                  <OrdonnanceCard key={c.id} c={c} typeVisiteBadge={typeVisiteBadge} onSelect={()=>{setSelected(c);setPage("ordonnances");}} compact/>
                ))}
                {enAttente.length > 3 && (
                  <button onClick={()=>setPage("ordonnances")} style={{width:"100%",padding:"12px",background:"#f0fdf4",border:"1.5px dashed #6ee7b7",borderRadius:12,color:"#0a6640",fontSize:14,fontWeight:600,cursor:"pointer",marginTop:8}}>
                    Voir toutes les ordonnances →
                  </button>
                )}
              </div>
            ) : (
              <div style={{background:"#fff",borderRadius:16,padding:"40px",textAlign:"center",border:"1px solid #d1fae5"}}>
                <div style={{fontSize:48,marginBottom:12}}>✅</div>
                <p style={{fontSize:16,fontWeight:600,color:"#0a6640",marginBottom:4}}>Aucune ordonnance en attente</p>
                <p style={{fontSize:13,color:"#64748b"}}>Toutes les ordonnances ont été dispensées</p>
              </div>
            )}
          </div>
        )}

        {/* ══ ORDONNANCES EN ATTENTE ══ */}
        {page==="ordonnances" && (
          <div style={{maxWidth:940,display:"flex",gap:24}}>
            <div style={{flex:1}}>
              <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
                <div>
                  <h1 style={{fontSize:24,fontWeight:700,color:"#063c25",margin:"0 0 4px",fontFamily:"'Playfair Display',serif"}}>Ordonnances en attente</h1>
                  <p style={{fontSize:13,color:"#64748b",margin:0}}>{enAttente.length} ordonnance{enAttente.length>1?"s":""} à dispenser</p>
                </div>
                <button onClick={loadOrdonnances} style={{padding:"8px 16px",background:"#f0fdf4",border:"1px solid #a7f3d0",borderRadius:10,fontSize:13,color:"#0a6640",fontWeight:600,cursor:"pointer"}}>
                  🔄 Actualiser
                </button>
              </div>

              {enAttente.length === 0 ? (
                <div style={{background:"#fff",borderRadius:16,padding:"48px",textAlign:"center",border:"1px solid #d1fae5"}}>
                  <div style={{fontSize:48,marginBottom:12}}>✅</div>
                  <p style={{fontSize:15,fontWeight:600,color:"#0a6640"}}>Aucune ordonnance en attente !</p>
                </div>
              ) : enAttente.map(c=>(
                <OrdonnanceCard key={c.id} c={c} typeVisiteBadge={typeVisiteBadge}
                  onSelect={()=>setSelected(selected?.id===c.id?null:c)}
                  selected={selected?.id===c.id}/>
              ))}
            </div>

            {selected && <DetailPanel c={selected}/>}
          </div>
        )}

        {/* ══ DISPENSÉES ══ */}
        {page==="dispensees" && (
          <div style={{maxWidth:860}}>
            <h1 style={{fontSize:24,fontWeight:700,color:"#063c25",margin:"0 0 4px",fontFamily:"'Playfair Display',serif"}}>Ordonnances dispensées</h1>
            <p style={{fontSize:13,color:"#64748b",margin:"0 0 24px"}}>{dispensees.length} ordonnance{dispensees.length>1?"s":""} dispensée{dispensees.length>1?"s":""}</p>
            {dispensees.length === 0 ? (
              <div style={{background:"#fff",borderRadius:16,padding:"48px",textAlign:"center",border:"1px solid #d1fae5"}}>
                <div style={{fontSize:48,marginBottom:12}}>📋</div>
                <p style={{fontSize:15,color:"#64748b"}}>Aucune ordonnance dispensée pour l'instant</p>
              </div>
            ) : dispensees.map(c=><OrdonnanceCard key={c.id} c={c} typeVisiteBadge={typeVisiteBadge} dispensee/>)}
          </div>
        )}
      </div>
    </div>
  );
}

function OrdonnanceCard({ c, typeVisiteBadge, onSelect, selected, compact, dispensee }) {
  const b = typeVisiteBadge(c.type_visite);
  const isMaladie = c.type_visite === "maladie_tropicale";
  const nbMeds = c.ordonnance ? c.ordonnance.split("\n").filter(Boolean).length : 0;
  return (
    <div className="rx-card" onClick={onSelect}
      style={{background:"#fff",borderRadius:14,padding:compact?"14px 18px":"18px 22px",marginBottom:10,border:`1.5px solid ${selected?"#0a6640":dispensee?"#d1fae5":"#fde68a"}`,cursor:onSelect?"pointer":"default",transition:"all 0.15s",boxShadow:selected?"0 4px 16px rgba(10,102,64,0.15)":"0 2px 8px rgba(0,0,0,0.04)"}}>
      <div style={{display:"flex",alignItems:"center",gap:14}}>
        <div style={{width:44,height:44,borderRadius:"50%",background:"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:14,flexShrink:0}}>
          {c.patient?.prenom?.[0]}{c.patient?.nom?.[0]}
        </div>
        <div style={{flex:1,minWidth:0}}>
          <div style={{display:"flex",alignItems:"center",gap:8,marginBottom:4,flexWrap:"wrap"}}>
            <span style={{fontSize:15,fontWeight:700,color:"#063c25"}}>{c.patient?.prenom} {c.patient?.nom}</span>
            <span style={{background:b.bg,color:b.color,fontSize:10,fontWeight:700,padding:"2px 8px",borderRadius:6}}>{b.label}</span>
            {isMaladie && <span style={{background:"#fef2f2",color:"#dc2626",fontSize:10,fontWeight:700,padding:"2px 8px",borderRadius:6,animation:"pulse 2s infinite"}}>⚠️ URGENT</span>}
            {dispensee && <span style={{background:"#d1fae5",color:"#065f46",fontSize:10,fontWeight:700,padding:"2px 8px",borderRadius:6}}>✅ Dispensée</span>}
            {nbMeds > 0 && <span style={{background:"#f0fdf4",color:"#0a6640",fontSize:10,fontWeight:600,padding:"2px 8px",borderRadius:6}}>💊 {nbMeds} médicament{nbMeds>1?"s":""}</span>}
          </div>
          <div style={{fontSize:12,color:"#64748b",display:"flex",gap:12,flexWrap:"wrap"}}>
            <span>🕐 {new Date(c.date_consultation).toLocaleString("fr-FR")}</span>
            {c.medecin && <span>👨‍⚕️ Dr. {c.medecin.nom}</span>}
          </div>
        </div>
        {!dispensee && onSelect && (
          <div style={{padding:"8px 14px",background:selected?"#0a6640":"#f0fdf4",color:selected?"#fff":"#0a6640",border:`1.5px solid ${selected?"#0a6640":"#a7f3d0"}`,borderRadius:8,fontSize:12,fontWeight:700,flexShrink:0}}>
            {selected?"Ouvert":"Voir →"}
          </div>
        )}
      </div>
    </div>
  );
}
