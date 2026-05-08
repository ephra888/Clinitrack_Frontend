import { useState, useEffect } from "react";
import axios from "axios";
import Sidebar from "../components/Sidebar";

const api = () => axios.create({
  baseURL: "http://localhost:8000",
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const emptyPatient = {
  nom:"", prenom:"", date_naissance:"", sexe:"M",
  telephone:"", adresse:"", groupe_sanguin:"",
  allergies:"", antecedents_familiaux:"",
  personne_urgence_nom:"", personne_urgence_telephone:""
};

const navItems = [
  { icon:"🏠", label:"Accueil",         id:"accueil" },
  { icon:"➕", label:"Nouveau patient", id:"nouveau" },
  { icon:"👥", label:"Nouvelle visite", id:"recherche", activeOn:["motif","consultation","vaccination","maladie"] },
];

const MOTIFS = [
  { id:"consultation", icon:"🩺", label:"Consultation générale",  desc:"Constantes vitales pour une consultation médicale classique", color:"#0a6640", bg:"#d1fae5", border:"#6ee7b7" },
  { id:"vaccination",  icon:"💉", label:"Vaccination",            desc:"Enregistrement d'un vaccin administré ou rappel de vaccination", color:"#0369a1", bg:"#dbeafe", border:"#93c5fd" },
  { id:"maladie",      icon:"🦟", label:"Maladie tropicale",      desc:"Paludisme, typhoïde, fièvre jaune ou autre maladie tropicale", color:"#b45309", bg:"#fef3c7", border:"#fcd34d" },
];

export default function EspaceInfirmier({ user, onLogout }) {
  const [page, setPage]                         = useState("accueil");
  const [searchQuery, setSearchQuery]           = useState("");
  const [selectedPatient, setSelectedPatient]   = useState(null);
  const [vaccinsExistants, setVaccinsExistants] = useState([]);
  const [allPatients, setAllPatients]           = useState([]);
  const [newPatient, setNewPatient]             = useState(emptyPatient);
  const [message, setMessage]                   = useState(null);
  const [loading, setLoading]                   = useState(false);

  const [fConsult, setFConsult] = useState({ motif:"", tension_arterielle:"", poids:"", taille:"", temperature:"", glycemie:"" });
  const [fVaccin,  setFVaccin]  = useState({ nom_vaccin:"", date_vaccination: new Date().toISOString().split("T")[0], dose:"Dose unique", lot_vaccin:"", remarques:"", date_rappel:"" });
  const [fMaladie, setFMaladie] = useState({ maladie_suspectee:"paludisme", symptomes:[], temperature:"", date_debut_symptomes:"", zone_provenance:"", voyage_recent:"non", traitement_en_cours:"", remarques_maladie:"", tension_arterielle:"", poids:"" });

  useEffect(() => {
    api().get("/patients/").then(r => setAllPatients(r.data)).catch(()=>{});
  }, []);

  const showMsg = (text, type="success") => { setMessage({text,type}); setTimeout(()=>setMessage(null),4000); };

  const selectPatient = async (p) => {
    setSelectedPatient(p);
    try { const r = await api().get(`/patients/${p.id}/vaccinations`); setVaccinsExistants(r.data); }
    catch { setVaccinsExistants([]); }
    setPage("motif");
  };

  const handleCreatePatient = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      const r = await api().post("/patients/", newPatient);
      setAllPatients(prev => [r.data, ...prev]);
      showMsg("Patient créé avec succès !");
      setNewPatient(emptyPatient); setPage("accueil");
    } catch (err) { showMsg(err.response?.data?.detail||"Erreur","error"); }
    finally { setLoading(false); }
  };

  const handleConsultation = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      await api().post("/consultations/constantes", {
        patient_id: selectedPatient.id, motif: fConsult.motif,
        tension_arterielle: fConsult.tension_arterielle||null,
        poids: fConsult.poids?parseFloat(fConsult.poids):null,
        taille: fConsult.taille?parseFloat(fConsult.taille):null,
        temperature: fConsult.temperature?parseFloat(fConsult.temperature):null,
        glycemie: fConsult.glycemie?parseFloat(fConsult.glycemie):null,
      });
      showMsg("Constantes enregistrées — médecin notifié ✅");
      setFConsult({motif:"",tension_arterielle:"",poids:"",taille:"",temperature:"",glycemie:""});
      setSelectedPatient(null); setPage("accueil");
    } catch (err) { showMsg(err.response?.data?.detail||"Erreur","error"); }
    finally { setLoading(false); }
  };

  const handleVaccination = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      await api().post("/vaccinations", { patient_id: selectedPatient.id, ...fVaccin, dose: fVaccin.dose||null, lot_vaccin: fVaccin.lot_vaccin||null, remarques: fVaccin.remarques||null, date_rappel: fVaccin.date_rappel||null });
      showMsg("Vaccination enregistrée dans le dossier ✅");
      setFVaccin({nom_vaccin:"",date_vaccination:new Date().toISOString().split("T")[0],dose:"Dose unique",lot_vaccin:"",remarques:"",date_rappel:""});
      setSelectedPatient(null); setPage("accueil");
    } catch (err) { showMsg(err.response?.data?.detail||"Erreur","error"); }
    finally { setLoading(false); }
  };

  const handleMaladie = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      await api().post("/consultations/maladie-tropicale", {
        patient_id: selectedPatient.id, maladie_suspectee: fMaladie.maladie_suspectee,
        symptomes: fMaladie.symptomes.join(", "),
        temperature: fMaladie.temperature?parseFloat(fMaladie.temperature):null,
        date_debut_symptomes: fMaladie.date_debut_symptomes||null,
        zone_provenance: fMaladie.zone_provenance||null,
        voyage_recent: fMaladie.voyage_recent,
        traitement_en_cours: fMaladie.traitement_en_cours||null,
        remarques: fMaladie.remarques_maladie||null,
        tension_arterielle: fMaladie.tension_arterielle||null,
        poids: fMaladie.poids?parseFloat(fMaladie.poids):null,
      });
      showMsg("Dossier maladie tropicale enregistré ✅");
      setFMaladie({maladie_suspectee:"paludisme",symptomes:[],temperature:"",date_debut_symptomes:"",zone_provenance:"",voyage_recent:"non",traitement_en_cours:"",remarques_maladie:"",tension_arterielle:"",poids:""});
      setSelectedPatient(null); setPage("accueil");
    } catch (err) { showMsg(err.response?.data?.detail||"Erreur","error"); }
    finally { setLoading(false); }
  };

  const toggleSymptome = (s) => setFMaladie(prev => ({...prev, symptomes: prev.symptomes.includes(s) ? prev.symptomes.filter(x=>x!==s) : [...prev.symptomes, s]}));
  const age = (dob) => dob ? Math.floor((Date.now()-new Date(dob))/(1000*60*60*24*365.25))+" ans" : "";

  const filtered = allPatients.filter(p =>
    !searchQuery.trim() || `${p.prenom} ${p.nom}`.toLowerCase().includes(searchQuery.toLowerCase())
  );

  return (
    <div style={{display:"flex",minHeight:"100vh",background:"#f0f4f0",fontFamily:"'DM Sans',sans-serif"}}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=DM+Sans:wght@400;500;600;700&display=swap');
        .action-card:hover{transform:translateY(-3px)!important;box-shadow:0 12px 32px rgba(10,102,64,0.18)!important;}
        .motif-card:hover{transform:translateY(-2px)!important;box-shadow:0 10px 28px rgba(0,0,0,0.12)!important;}
        .pc-row:hover{background:#f0fdf4!important;border-color:#6ee7b7!important;}
        .sym-tag:hover{background:#d1fae5!important;border-color:#0a6640!important;color:#063c25!important;}
        input:focus,textarea:focus,select:focus{border-color:#0a6640!important;outline:none!important;background:#fff!important;box-shadow:0 0 0 3px rgba(10,102,64,0.08)!important;}
      `}</style>

      <Sidebar user={user} page={page} setPage={(p)=>{setPage(p);setSelectedPatient(null);}} onLogout={onLogout} navItems={navItems}/>

      <div style={{flex:1,padding:"36px 44px",overflowY:"auto"}}>

        {/* Toast */}
        {message && (
          <div style={{position:"fixed",top:20,right:20,padding:"14px 20px",borderRadius:12,border:"1px solid",fontSize:14,zIndex:1000,boxShadow:"0 8px 24px rgba(0,0,0,0.1)",fontWeight:600,...(message.type==="error"?{background:"#fef2f2",borderColor:"#fecaca",color:"#dc2626"}:{background:"#ecfdf5",borderColor:"#6ee7b7",color:"#065f46"})}}>
            {message.type==="error"?"❌":"✅"} {message.text}
          </div>
        )}

        {/* ══ ACCUEIL ══ */}
        {page==="accueil" && (
          <div style={{maxWidth:860}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:36}}>
              <div>
                <h1 style={{fontSize:30,fontWeight:700,color:"#063c25",margin:"0 0 6px",fontFamily:"'Playfair Display',serif"}}>Bonjour, {user.prenom} 👋</h1>
                <p style={{fontSize:14,color:"#64748b",margin:0}}>Que souhaitez-vous faire aujourd'hui ?</p>
              </div>
              <div style={{background:"#063c25",borderRadius:12,padding:"10px 18px",fontSize:13,color:"#a7f3d0",fontWeight:600,letterSpacing:"0.3px"}}>
                📅 {new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}
              </div>
            </div>

            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20,marginBottom:32}}>
              {/* Card Nouveau patient */}
              <div className="action-card" onClick={()=>setPage("nouveau")}
                style={{borderRadius:18,padding:"28px 24px",cursor:"pointer",background:"linear-gradient(135deg,#063c25 0%,#0a6640 100%)",border:"none",display:"flex",gap:20,alignItems:"center",transition:"all 0.2s",boxShadow:"0 4px 16px rgba(6,60,37,0.3)"}}>
                <div style={{width:56,height:56,borderRadius:16,background:"rgba(255,255,255,0.15)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:26,flexShrink:0,border:"1.5px solid rgba(255,255,255,0.2)"}}>➕</div>
                <div>
                  <div style={{fontSize:17,fontWeight:700,color:"#fff",marginBottom:5}}>Nouveau patient</div>
                  <div style={{fontSize:13,color:"rgba(255,255,255,0.7)",lineHeight:1.5}}>Enregistrer un nouveau patient dans le système</div>
                </div>
              </div>

              {/* Card Nouvelle visite */}
              <div className="action-card" onClick={()=>setPage("recherche")}
                style={{borderRadius:18,padding:"28px 24px",cursor:"pointer",background:"linear-gradient(135deg,#0d8a55 0%,#059669 100%)",border:"none",display:"flex",gap:20,alignItems:"center",transition:"all 0.2s",boxShadow:"0 4px 16px rgba(13,138,85,0.3)"}}>
                <div style={{width:56,height:56,borderRadius:16,background:"rgba(255,255,255,0.15)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:26,flexShrink:0,border:"1.5px solid rgba(255,255,255,0.2)"}}>👥</div>
                <div>
                  <div style={{fontSize:17,fontWeight:700,color:"#fff",marginBottom:5}}>Nouvelle visite</div>
                  <div style={{fontSize:13,color:"rgba(255,255,255,0.7)",lineHeight:1.5}}>Sélectionner un patient et saisir sa visite</div>
                </div>
              </div>
            </div>

            {/* Stats rapides */}
            <div style={{display:"grid",gridTemplateColumns:"repeat(3,1fr)",gap:14}}>
              {[
                {label:"Patients enregistrés", val:allPatients.length, icon:"👤", color:"#0a6640"},
                {label:"Aujourd'hui",           val:new Date().toLocaleDateString("fr-FR",{day:"numeric",month:"short"}), icon:"📅", color:"#0369a1"},
                {label:"Visites récentes",      val:"—", icon:"📋", color:"#b45309"},
              ].map((s,i)=>(
                <div key={i} style={{background:"#fff",borderRadius:14,padding:"18px 20px",border:"1px solid #d1fae5",boxShadow:"0 2px 8px rgba(10,102,64,0.06)"}}>
                  <div style={{fontSize:22,marginBottom:8}}>{s.icon}</div>
                  <div style={{fontSize:22,fontWeight:700,color:s.color,marginBottom:2}}>{s.val}</div>
                  <div style={{fontSize:12,color:"#64748b"}}>{s.label}</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══ NOUVEAU PATIENT ══ */}
        {page==="nouveau" && (
          <div style={{maxWidth:820}}>
            <button onClick={()=>setPage("accueil")} style={btnBack}>← Retour</button>
            <h1 style={pageTitle}>Nouveau patient</h1>
            <p style={pageSubtitle}>Remplissez les informations du patient</p>
            <form onSubmit={handleCreatePatient}>
              <div style={card}>
                <SH color="#0a6640" label="Informations personnelles"/>
                <div style={grid2}>
                  <F label="Nom *"><input style={inp} required value={newPatient.nom} onChange={e=>setNewPatient({...newPatient,nom:e.target.value})} placeholder="Nom de famille"/></F>
                  <F label="Prénom *"><input style={inp} required value={newPatient.prenom} onChange={e=>setNewPatient({...newPatient,prenom:e.target.value})} placeholder="Prénom"/></F>
                  <F label="Date de naissance *"><input style={inp} type="date" required value={newPatient.date_naissance} onChange={e=>setNewPatient({...newPatient,date_naissance:e.target.value})}/></F>
                  <F label="Sexe"><select style={inp} value={newPatient.sexe} onChange={e=>setNewPatient({...newPatient,sexe:e.target.value})}><option value="M">Masculin</option><option value="F">Féminin</option><option value="Autre">Autre</option></select></F>
                  <F label="Téléphone"><input style={inp} value={newPatient.telephone} onChange={e=>setNewPatient({...newPatient,telephone:e.target.value})} placeholder="+228 90 00 00 00"/></F>
                  <F label="Groupe sanguin"><select style={inp} value={newPatient.groupe_sanguin} onChange={e=>setNewPatient({...newPatient,groupe_sanguin:e.target.value})}><option value="">-- Sélectionner --</option>{["A+","A-","B+","B-","AB+","AB-","O+","O-"].map(g=><option key={g}>{g}</option>)}</select></F>
                  <F label="Adresse" full><input style={inp} value={newPatient.adresse} onChange={e=>setNewPatient({...newPatient,adresse:e.target.value})} placeholder="Quartier, ville..."/></F>
                  <F label="Allergies connues" full><textarea style={ta} value={newPatient.allergies} onChange={e=>setNewPatient({...newPatient,allergies:e.target.value})} placeholder="Ex: Pénicilline, arachides..."/></F>
                </div>
                <div style={{marginTop:24}}>
                  <SH color="#dc2626" label="Personne à prévenir en cas d'urgence"/>
                  <div style={grid2}>
                    <F label="Nom complet"><input style={inp} value={newPatient.personne_urgence_nom} onChange={e=>setNewPatient({...newPatient,personne_urgence_nom:e.target.value})} placeholder="Nom de la personne"/></F>
                    <F label="Téléphone"><input style={inp} value={newPatient.personne_urgence_telephone} onChange={e=>setNewPatient({...newPatient,personne_urgence_telephone:e.target.value})} placeholder="+228 90 00 00 00"/></F>
                  </div>
                </div>
              </div>
              <div style={{display:"flex",justifyContent:"flex-end",gap:12}}>
                <button type="button" onClick={()=>setPage("accueil")} style={btnCancel}>Annuler</button>
                <button type="submit" style={{...btnSubmit,opacity:loading?0.7:1}} disabled={loading}>{loading?"Enregistrement...":"Créer le patient →"}</button>
              </div>
            </form>
          </div>
        )}

        {/* ══ LISTE / RECHERCHE PATIENTS ══ */}
        {page==="recherche" && (
          <div style={{maxWidth:900}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:24}}>
              <div>
                <h1 style={pageTitle}>Nouvelle visite</h1>
                <p style={pageSubtitle}>Sélectionnez un patient pour enregistrer sa visite</p>
              </div>
              <button onClick={()=>setPage("nouveau")} style={btnSubmit}>➕ Nouveau patient</button>
            </div>

            {/* Barre filtre */}
            <div style={{position:"relative",marginBottom:20}}>
              <span style={{position:"absolute",left:16,top:"50%",transform:"translateY(-50%)",fontSize:16,pointerEvents:"none"}}>🔍</span>
              <input style={{width:"100%",padding:"13px 46px",border:"2px solid #0a6640",borderRadius:12,fontSize:14,background:"#fff",outline:"none",color:"#063c25",boxSizing:"border-box",boxShadow:"0 2px 8px rgba(10,102,64,0.08)"}}
                value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} placeholder="Filtrer par nom ou prénom..."/>
              {searchQuery && <button onClick={()=>setSearchQuery("")} style={{position:"absolute",right:14,top:"50%",transform:"translateY(-50%)",background:"#f1f5f9",border:"none",borderRadius:"50%",width:24,height:24,cursor:"pointer",fontSize:13,color:"#64748b",display:"flex",alignItems:"center",justifyContent:"center"}}>✕</button>}
            </div>

            <div style={{fontSize:12,color:"#64748b",marginBottom:12,fontWeight:600,letterSpacing:"0.5px"}}>
              {filtered.length} PATIENT{filtered.length>1?"S":""} {searchQuery?"TROUVÉ(S)":"ENREGISTRÉ(S)"}
            </div>

            {filtered.length===0 ? (
              <div style={{textAlign:"center",padding:"48px",background:"#fff",borderRadius:16,border:"1px solid #d1fae5"}}>
                <div style={{fontSize:40,marginBottom:12}}>🔍</div>
                <p style={{color:"#64748b",fontSize:14}}>Aucun patient trouvé pour "<strong>{searchQuery}</strong>"</p>
                <button onClick={()=>setPage("nouveau")} style={{...btnSubmit,marginTop:12}}>➕ Créer ce patient</button>
              </div>
            ) : (
              <div style={{display:"flex",flexDirection:"column",gap:8}}>
                {filtered.map(p=>(
                  <div key={p.id} className="pc-row" onClick={()=>selectPatient(p)}
                    style={{background:"#fff",borderRadius:14,padding:"14px 20px",display:"flex",alignItems:"center",gap:14,border:"1.5px solid #d1fae5",cursor:"pointer",transition:"all 0.15s",boxShadow:"0 2px 6px rgba(10,102,64,0.05)"}}>
                    {p.photo_url
                      ? <img src={`http://localhost:8000${p.photo_url}`} alt="" style={{width:46,height:46,borderRadius:"50%",objectFit:"cover",border:"2px solid #a7f3d0",flexShrink:0}}/>
                      : <div style={{width:46,height:46,borderRadius:"50%",background:"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:15,flexShrink:0}}>{p.prenom[0]}{p.nom[0]}</div>
                    }
                    <div style={{flex:1,minWidth:0}}>
                      <div style={{fontSize:15,fontWeight:700,color:"#063c25",marginBottom:3}}>{p.prenom} {p.nom}</div>
                      <div style={{display:"flex",alignItems:"center",gap:6,flexWrap:"wrap",fontSize:12,color:"#64748b"}}>
                        {age(p.date_naissance)}
                        {p.groupe_sanguin && <span style={{background:"#fef2f2",color:"#dc2626",fontSize:10,fontWeight:700,padding:"1px 8px",borderRadius:6}}>{p.groupe_sanguin}</span>}
                        {p.sexe && <span style={{background:"#f0fdf4",color:"#0a6640",fontSize:10,fontWeight:600,padding:"1px 8px",borderRadius:6}}>{p.sexe==="M"?"Homme":p.sexe==="F"?"Femme":p.sexe}</span>}
                        {p.telephone && <span>📞 {p.telephone}</span>}
                      </div>
                    </div>
                    <div style={{padding:"9px 18px",background:"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",borderRadius:10,fontSize:13,fontWeight:700,flexShrink:0}}>Visite →</div>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══ CHOIX DU MOTIF ══ */}
        {page==="motif" && selectedPatient && (
          <div style={{maxWidth:820}}>
            <button onClick={()=>setPage("recherche")} style={btnBack}>← Changer de patient</button>
            <PatientBanner patient={selectedPatient} age={age}/>
            <h2 style={{fontSize:22,fontWeight:700,color:"#063c25",margin:"0 0 6px",fontFamily:"'Playfair Display',serif"}}>Motif de la visite</h2>
            <p style={{fontSize:14,color:"#64748b",margin:"0 0 20px"}}>Choisissez le type de prise en charge</p>
            <div style={{display:"flex",flexDirection:"column",gap:14}}>
              {MOTIFS.map(m=>(
                <div key={m.id} className="motif-card" onClick={()=>setPage(m.id)}
                  style={{borderRadius:18,padding:"22px 24px",cursor:"pointer",background:m.bg,border:`2px solid ${m.border}`,display:"flex",alignItems:"center",gap:20,transition:"all 0.2s",boxShadow:"0 3px 12px rgba(0,0,0,0.07)"}}>
                  <div style={{width:60,height:60,borderRadius:16,background:m.color,display:"flex",alignItems:"center",justifyContent:"center",fontSize:28,flexShrink:0,boxShadow:`0 4px 12px ${m.color}44`}}>{m.icon}</div>
                  <div style={{flex:1}}>
                    <div style={{fontSize:17,fontWeight:700,color:m.color,marginBottom:5}}>{m.label}</div>
                    <div style={{fontSize:13,color:"#475569",lineHeight:1.5}}>{m.desc}</div>
                  </div>
                  <div style={{width:36,height:36,borderRadius:"50%",background:m.color,display:"flex",alignItems:"center",justifyContent:"center",color:"#fff",fontSize:18,flexShrink:0}}>›</div>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══ CONSULTATION ══ */}
        {page==="consultation" && selectedPatient && (
          <div style={{maxWidth:820}}>
            <button onClick={()=>setPage("motif")} style={btnBack}>← Changer de motif</button>
            <PatientBanner patient={selectedPatient} age={age}/>
            <VisitHeader icon="🩺" color="#0a6640" title="Consultation générale" sub="Saisie des constantes vitales"/>
            <form onSubmit={handleConsultation}>
              <div style={card}>
                <SH color="#0a6640" label="Motif de la consultation"/>
                <F label="Motif *" full><textarea style={{...ta,height:90}} required value={fConsult.motif} onChange={e=>setFConsult({...fConsult,motif:e.target.value})} placeholder="Décrivez les symptômes ou la raison de la visite..."/></F>
                <div style={{marginTop:22}}>
                  <SH color="#059669" label="Constantes vitales"/>
                  <div style={{display:"grid",gridTemplateColumns:"1fr 1fr 1fr",gap:16}}>
                    {[["Pression artérielle","tension_arterielle","120/80","mmHg","text"],["Température","temperature","37.2","°C","number"],["Poids","poids","70","kg","number"],["Taille","taille","170","cm","number"],["Glycémie","glycemie","0.90","g/L","number"]].map(([lb,key,ph,unit,type])=>(
                      <F key={key} label={lb}>
                        <div style={{position:"relative"}}>
                          <input style={{...inp,paddingRight:44}} type={type} step={type==="number"?"0.01":undefined} value={fConsult[key]} onChange={e=>setFConsult({...fConsult,[key]:e.target.value})} placeholder={ph}/>
                          <span style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",fontSize:10,color:"#94a3b8",fontWeight:700}}>{unit}</span>
                        </div>
                      </F>
                    ))}
                  </div>
                </div>
              </div>
              <FA onCancel={()=>setPage("motif")} loading={loading} label="Enregistrer et notifier le médecin →"/>
            </form>
          </div>
        )}

        {/* ══ VACCINATION ══ */}
        {page==="vaccination" && selectedPatient && (
          <div style={{maxWidth:820}}>
            <button onClick={()=>setPage("motif")} style={btnBack}>← Changer de motif</button>
            <PatientBanner patient={selectedPatient} age={age}/>
            <VisitHeader icon="💉" color="#0369a1" title="Vaccination" sub="Enregistrement dans le carnet de vaccination"/>

            {vaccinsExistants.length>0 && (
              <div style={{background:"#eff6ff",borderRadius:14,padding:"16px 20px",marginBottom:20,border:"2px solid #bfdbfe"}}>
                <div style={{fontSize:11,fontWeight:700,color:"#0369a1",marginBottom:10,textTransform:"uppercase",letterSpacing:"1.5px"}}>💉 Historique vaccinations</div>
                <div style={{display:"flex",flexWrap:"wrap",gap:8}}>
                  {vaccinsExistants.map(v=>{
                    const rappel=v.date_rappel?new Date(v.date_rappel):null;
                    const diff=rappel?Math.ceil((rappel-new Date())/(1000*60*60*24)):null;
                    const [bc,bg]=diff===null?["#0369a1","#dbeafe"]:diff<0?["#dc2626","#fef2f2"]:diff<=7?["#d97706","#fef3c7"]:["#059669","#d1fae5"];
                    return (
                      <div key={v.id} style={{background:bg,border:`1.5px solid ${bc}40`,borderRadius:10,padding:"8px 14px"}}>
                        <div style={{fontSize:12,fontWeight:700,color:bc}}>{v.nom_vaccin}</div>
                        <div style={{fontSize:10,color:"#64748b"}}>{v.dose} · {new Date(v.date_vaccination).toLocaleDateString("fr-FR")}</div>
                        {rappel&&<div style={{fontSize:10,color:bc,fontWeight:700,marginTop:2}}>{diff<0?"⚠️ Rappel dépassé":diff<=7?"🟡 Rappel dans "+diff+"j":"🟢 "+rappel.toLocaleDateString("fr-FR")}</div>}
                      </div>
                    );
                  })}
                </div>
              </div>
            )}

            <form onSubmit={handleVaccination}>
              <div style={card}>
                <SH color="#0369a1" label="Vaccin administré"/>
                <div style={grid2}>
                  <F label="Nom du vaccin *" full>
                    <select style={inp} required value={fVaccin.nom_vaccin} onChange={e=>setFVaccin({...fVaccin,nom_vaccin:e.target.value})}>
                      <option value="">-- Sélectionner le vaccin --</option>
                      {["BCG","Poliomyélite (VPO)","Poliomyélite (VPI)","DTP (Diphtérie-Tétanos-Coqueluche)","Hépatite B","Haemophilus influenzae (Hib)","Pneumocoque","Rotavirus","Rougeole","Rubéole","Oreillons (ROR)","Méningite A","Fièvre jaune","Typhoïde","Rage","HPV","COVID-19","Grippe saisonnière","Autre"].map(v=><option key={v}>{v}</option>)}
                    </select>
                  </F>
                  <F label="Date de vaccination *"><input style={inp} type="date" required value={fVaccin.date_vaccination} onChange={e=>setFVaccin({...fVaccin,date_vaccination:e.target.value})}/></F>
                  <F label="Dose"><select style={inp} value={fVaccin.dose} onChange={e=>setFVaccin({...fVaccin,dose:e.target.value})}>{["Dose unique","1ère dose","2ème dose","3ème dose","Rappel","Rappel 1","Rappel 2"].map(d=><option key={d}>{d}</option>)}</select></F>
                  <F label="N° de lot"><input style={inp} value={fVaccin.lot_vaccin} onChange={e=>setFVaccin({...fVaccin,lot_vaccin:e.target.value})} placeholder="Ex: LOT2024-001"/></F>
                  <F label="Date du prochain rappel"><input style={inp} type="date" value={fVaccin.date_rappel} onChange={e=>setFVaccin({...fVaccin,date_rappel:e.target.value})}/></F>
                  <F label="Remarques" full><textarea style={ta} value={fVaccin.remarques} onChange={e=>setFVaccin({...fVaccin,remarques:e.target.value})} placeholder="Réactions observées..."/></F>
                </div>
              </div>
              <FA onCancel={()=>setPage("motif")} loading={loading} label="Enregistrer dans le carnet →" color="#0369a1"/>
            </form>
          </div>
        )}

        {/* ══ MALADIE TROPICALE ══ */}
        {page==="maladie" && selectedPatient && (
          <div style={{maxWidth:820}}>
            <button onClick={()=>setPage("motif")} style={btnBack}>← Changer de motif</button>
            <PatientBanner patient={selectedPatient} age={age}/>
            <VisitHeader icon="🦟" color="#b45309" title="Maladie tropicale" sub="Formulaire spécifique — transmis au médecin en priorité"/>
            <form onSubmit={handleMaladie}>
              <div style={card}>
                <SH color="#b45309" label="Maladie suspectée"/>
                <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:20}}>
                  {[["paludisme","🦟","Paludisme"],["typhoide","🤒","Typhoïde"],["fievre_jaune","🟡","Fièvre jaune"],["dengue","🦟","Dengue"],["cholera","💧","Choléra"],["ebola","🔴","Ebola"],["autre","❓","Autre"]].map(([val,ic,lb])=>(
                    <button key={val} type="button" onClick={()=>setFMaladie({...fMaladie,maladie_suspectee:val})}
                      style={{padding:"10px 18px",borderRadius:10,border:`2px solid ${fMaladie.maladie_suspectee===val?"#b45309":"#e2e8f0"}`,background:fMaladie.maladie_suspectee===val?"#fef3c7":"#fff",color:fMaladie.maladie_suspectee===val?"#b45309":"#64748b",fontWeight:fMaladie.maladie_suspectee===val?700:500,cursor:"pointer",fontSize:13,transition:"all 0.15s",fontFamily:"'DM Sans',sans-serif",boxShadow:fMaladie.maladie_suspectee===val?"0 2px 8px rgba(180,83,9,0.2)":"none"}}>
                      {ic} {lb}
                    </button>
                  ))}
                </div>
                <SH color="#b45309" label="Symptômes observés"/>
                <div style={{display:"flex",gap:8,flexWrap:"wrap",marginBottom:20}}>
                  {["Fièvre","Frissons","Maux de tête","Vomissements","Diarrhée","Douleurs musculaires","Fatigue intense","Jaunisse","Convulsions","Éruption cutanée","Toux","Douleurs abdominales","Saignements"].map(sym=>(
                    <button key={sym} type="button" className="sym-tag" onClick={()=>toggleSymptome(sym)}
                      style={{padding:"7px 14px",borderRadius:20,border:`1.5px solid ${fMaladie.symptomes.includes(sym)?"#0a6640":"#cbd5e1"}`,background:fMaladie.symptomes.includes(sym)?"#d1fae5":"#f8fafc",color:fMaladie.symptomes.includes(sym)?"#063c25":"#64748b",fontSize:12,cursor:"pointer",fontWeight:fMaladie.symptomes.includes(sym)?700:400,transition:"all 0.15s",fontFamily:"'DM Sans',sans-serif"}}>
                      {fMaladie.symptomes.includes(sym)?"✓ ":""}{sym}
                    </button>
                  ))}
                </div>
                <SH color="#064e3b" label="Constantes et informations cliniques"/>
                <div style={grid2}>
                  <F label="Température"><Inp unit="°C" type="number" step="0.1" value={fMaladie.temperature} onChange={e=>setFMaladie({...fMaladie,temperature:e.target.value})} ph="38.5"/></F>
                  <F label="Pression artérielle"><input style={inp} value={fMaladie.tension_arterielle} onChange={e=>setFMaladie({...fMaladie,tension_arterielle:e.target.value})} placeholder="120/80"/></F>
                  <F label="Poids"><Inp unit="kg" type="number" step="0.1" value={fMaladie.poids} onChange={e=>setFMaladie({...fMaladie,poids:e.target.value})} ph="70"/></F>
                  <F label="Début des symptômes"><input style={inp} type="date" value={fMaladie.date_debut_symptomes} onChange={e=>setFMaladie({...fMaladie,date_debut_symptomes:e.target.value})}/></F>
                  <F label="Voyage récent zone endémique"><select style={inp} value={fMaladie.voyage_recent} onChange={e=>setFMaladie({...fMaladie,voyage_recent:e.target.value})}><option value="non">Non</option><option value="oui">Oui</option><option value="inconnu">Inconnu</option></select></F>
                  <F label="Zone de provenance"><input style={inp} value={fMaladie.zone_provenance} onChange={e=>setFMaladie({...fMaladie,zone_provenance:e.target.value})} placeholder="Village, région..."/></F>
                  <F label="Traitement en cours" full><input style={inp} value={fMaladie.traitement_en_cours} onChange={e=>setFMaladie({...fMaladie,traitement_en_cours:e.target.value})} placeholder="Médicaments déjà pris..."/></F>
                  <F label="Remarques" full><textarea style={ta} value={fMaladie.remarques_maladie} onChange={e=>setFMaladie({...fMaladie,remarques_maladie:e.target.value})} placeholder="Observations, antécédents, contacts malades..."/></F>
                </div>
              </div>
              <div style={{background:"#fef3c7",border:"2px solid #fcd34d",borderRadius:12,padding:"12px 18px",marginBottom:16,fontSize:13,color:"#92400e",fontWeight:600}}>
                ⚠️ Ce dossier sera transmis au médecin en priorité pour prise en charge immédiate.
              </div>
              <FA onCancel={()=>setPage("motif")} loading={loading} label="Enregistrer et alerter le médecin →" color="#b45309"/>
            </form>
          </div>
        )}
      </div>
    </div>
  );
}

function PatientBanner({ patient, age }) {
  return (
    <div style={{background:"linear-gradient(135deg,#063c25,#0a6640)",borderRadius:16,padding:"18px 24px",marginBottom:24,display:"flex",alignItems:"center",gap:16,boxShadow:"0 4px 16px rgba(6,60,37,0.25)"}}>
      {patient.photo_url
        ? <img src={`http://localhost:8000${patient.photo_url}`} alt="" style={{width:50,height:50,borderRadius:"50%",objectFit:"cover",border:"2px solid rgba(255,255,255,0.3)",flexShrink:0}}/>
        : <div style={{width:50,height:50,borderRadius:"50%",background:"rgba(255,255,255,0.15)",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:16,flexShrink:0,border:"2px solid rgba(255,255,255,0.25)"}}>{patient.prenom[0]}{patient.nom[0]}</div>
      }
      <div>
        <div style={{fontSize:17,fontWeight:700,color:"#fff",fontFamily:"'Playfair Display',serif"}}>{patient.prenom} {patient.nom}</div>
        <div style={{fontSize:12,color:"rgba(255,255,255,0.75)",marginTop:3,display:"flex",alignItems:"center",gap:8}}>
          {age(patient.date_naissance)}
          {patient.groupe_sanguin&&<span style={{background:"rgba(239,68,68,0.25)",color:"#fca5a5",fontSize:10,fontWeight:700,padding:"2px 8px",borderRadius:6}}>{patient.groupe_sanguin}</span>}
          {patient.telephone&&<span>📞 {patient.telephone}</span>}
        </div>
      </div>
      <div style={{marginLeft:"auto",background:"rgba(255,255,255,0.12)",color:"rgba(255,255,255,0.8)",padding:"6px 14px",borderRadius:8,fontSize:12,border:"1px solid rgba(255,255,255,0.18)"}}>🕐 {new Date().toLocaleString("fr-FR")}</div>
    </div>
  );
}

function VisitHeader({ icon, color, title, sub }) {
  return (
    <div style={{display:"flex",alignItems:"center",gap:14,marginBottom:24}}>
      <div style={{width:48,height:48,borderRadius:14,background:color,display:"flex",alignItems:"center",justifyContent:"center",fontSize:24,boxShadow:`0 4px 12px ${color}44`}}>{icon}</div>
      <div>
        <h2 style={{fontSize:20,fontWeight:700,color:"#063c25",margin:0,fontFamily:"'Playfair Display',serif"}}>{title}</h2>
        <p style={{fontSize:13,color:"#64748b",margin:0}}>{sub}</p>
      </div>
    </div>
  );
}

function SH({ color, label }) {
  return (
    <div style={{display:"flex",alignItems:"center",gap:8,fontSize:11,fontWeight:700,color:"#374151",textTransform:"uppercase",letterSpacing:"1.5px",marginBottom:16,paddingBottom:10,borderBottom:"2px solid #f0fdf4"}}>
      <div style={{width:10,height:10,borderRadius:3,background:color,flexShrink:0}}></div>{label}
    </div>
  );
}

function FA({ onCancel, loading, label, color="#063c25" }) {
  return (
    <div style={{display:"flex",justifyContent:"flex-end",gap:12}}>
      <button type="button" onClick={onCancel} style={btnCancel}>← Retour</button>
      <button type="submit" style={{...btnSubmit,background:`linear-gradient(135deg,${color},${color}cc)`,opacity:loading?0.7:1}} disabled={loading}>{loading?"Enregistrement...":label}</button>
    </div>
  );
}

function Inp({ unit, value, onChange, ph, type="text", step }) {
  return (
    <div style={{position:"relative"}}>
      <input style={{...inp,paddingRight:44}} type={type} step={step} value={value} onChange={onChange} placeholder={ph}/>
      <span style={{position:"absolute",right:10,top:"50%",transform:"translateY(-50%)",fontSize:10,color:"#94a3b8",fontWeight:700}}>{unit}</span>
    </div>
  );
}

function F({ label, children, full }) {
  return (
    <div style={{gridColumn:full?"1/-1":"auto",display:"flex",flexDirection:"column",gap:6}}>
      <label style={{fontSize:10,fontWeight:700,color:"#374151",textTransform:"uppercase",letterSpacing:"1.5px",fontFamily:"'DM Sans',sans-serif"}}>{label}</label>
      {children}
    </div>
  );
}

const inp = {padding:"11px 14px",border:"1.5px solid #d1fae5",borderRadius:10,fontSize:13,fontFamily:"'DM Sans',sans-serif",color:"#063c25",background:"#f8fafc",outline:"none",width:"100%",boxSizing:"border-box",transition:"all 0.15s"};
const ta = {padding:"11px 14px",border:"1.5px solid #d1fae5",borderRadius:10,fontSize:13,fontFamily:"'DM Sans',sans-serif",color:"#063c25",background:"#f8fafc",outline:"none",width:"100%",boxSizing:"border-box",height:80,resize:"vertical"};
const card = {background:"#fff",borderRadius:18,padding:"24px 28px",boxShadow:"0 2px 12px rgba(10,102,64,0.08)",marginBottom:16,border:"1px solid #d1fae5"};
const grid2 = {display:"grid",gridTemplateColumns:"1fr 1fr",gap:20};
const btnBack = {background:"transparent",border:"none",color:"#0a6640",fontSize:14,cursor:"pointer",marginBottom:20,padding:0,fontWeight:700,display:"flex",alignItems:"center",gap:4};
const btnCancel = {padding:"12px 24px",background:"#f1f5f9",color:"#475569",border:"1px solid #e2e8f0",borderRadius:10,fontSize:13,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",fontWeight:600};
const btnSubmit = {padding:"13px 28px",background:"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",border:"none",borderRadius:12,fontSize:14,fontWeight:700,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",boxShadow:"0 4px 16px rgba(10,102,64,0.3)"};
const pageTitle = {fontSize:26,fontWeight:700,color:"#063c25",margin:"0 0 4px",fontFamily:"'Playfair Display',serif"};
const pageSubtitle = {fontSize:14,color:"#64748b",margin:"0 0 24px"};
