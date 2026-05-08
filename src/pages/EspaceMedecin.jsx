import { useState, useEffect, useRef } from "react";
import axios from "axios";
import Sidebar from "../components/Sidebar";

const api = () => axios.create({
  baseURL: "http://localhost:8000",
  headers: { Authorization: `Bearer ${localStorage.getItem("token")}` }
});

const navItems = [
  { icon:"🏠", label:"Accueil",    id:"accueil",   activeOn:[] },
  { icon:"👥", label:"Patients",   id:"patients",  activeOn:["fiche","consultation"] },
  { icon:"🔍", label:"Rechercher", id:"recherche", activeOn:[] },
  { icon:"🤖", label:"Assistant IA", id:"ia",      activeOn:[] },
];

// ── Génère le PDF compte-rendu patient (design moderne) ──
const genererPDF = async (patient, consultations, age, medecin) => {
  if (!window.jspdf) {
    await new Promise((resolve, reject) => {
      const s = document.createElement("script");
      s.src = "https://cdnjs.cloudflare.com/ajax/libs/jspdf/2.5.1/jspdf.umd.min.js";
      s.onload = resolve; s.onerror = reject;
      document.head.appendChild(s);
    });
  }
  const { jsPDF } = window.jspdf;
  const doc = new jsPDF({ unit:"mm", format:"a4" });
  const W = 210, M = 16;
  let y = 0;

  // Palette
  const VERT    = [6,60,37];
  const VERTC   = [225,245,234];
  const VERTM   = [29,158,117];
  const BLEU    = [3,105,161];
  const BLEUC   = [219,234,254];
  const ORANGE  = [180,83,9];
  const ORANGEC = [254,243,199];
  const ROUGE   = [163,45,45];
  const ROUGEC  = [254,226,226];
  const GRIS    = [100,116,139];
  const GRISC   = [248,250,252];
  const NOIR    = [30,41,59];
  const BLANC   = [255,255,255];

  const sectionLabel = (label, yPos) => {
    doc.setFontSize(8);
    doc.setFont("helvetica","bold");
    doc.setTextColor(...GRIS);
    doc.text(label.toUpperCase(), M, yPos);
    doc.setDrawColor(...GRIS);
    doc.setLineWidth(0.2);
    doc.line(M + doc.getTextWidth(label.toUpperCase()) + 3, yPos-0.5, W-M, yPos-0.5);
  };

  // ══ EN-TÊTE ══
  doc.setFillColor(...VERT);
  doc.rect(0, 0, W, 36, "F");
  // Croix médicale — collée au bord droit
  doc.setFillColor(...BLANC);
  doc.rect(W-11, 10, 3, 14, "F");
  doc.rect(W-15, 14, 11, 4.5, "F");
  // Tout le texte à gauche
  doc.setTextColor(255,255,255);
  doc.setFont("helvetica","bold");
  doc.setFontSize(20);
  doc.text("CLINITRACK", M, 14);
  doc.setFont("helvetica","normal");
  doc.setFontSize(9);
  doc.setTextColor(200,230,210);
  doc.text("Compte-rendu de visite", M, 22);
  doc.setFontSize(8);
  doc.setTextColor(160,210,185);
  doc.text(`Genere le ${new Date().toLocaleDateString("fr-FR")} a ${new Date().toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}`, M, 29);
  y = 44;

  // ══ IDENTITÉ PATIENT ══
  // Avatar cercle avec initiales
  doc.setFillColor(...VERTC);
  doc.circle(M+8, y+8, 8, "F");
  doc.setDrawColor(...VERTM);
  doc.setLineWidth(0.5);
  doc.circle(M+8, y+8, 8, "S");
  doc.setTextColor(...VERT);
  doc.setFont("helvetica","bold");
  doc.setFontSize(11);
  const initiales = `${(patient.prenom||"?")[0]}${(patient.nom||"?")[0]}`.toUpperCase();
  doc.text(initiales, M+8, y+11, {align:"center"});

  // Nom
  doc.setTextColor(...NOIR);
  doc.setFont("helvetica","bold");
  doc.setFontSize(15);
  doc.text(`${patient.prenom} ${patient.nom}`, M+20, y+7);

  // Infos ligne
  doc.setFont("helvetica","normal");
  doc.setFontSize(9);
  doc.setTextColor(...GRIS);
  const ligneInfos = [
    patient.date_naissance ? `Ne(e) le ${new Date(patient.date_naissance).toLocaleDateString("fr-FR")} (${age(patient.date_naissance)})` : null,
    patient.sexe ? (patient.sexe==="M"?"Masculin":"Feminin") : null,
    patient.telephone ? patient.telephone : null,
    patient.adresse ? patient.adresse : null,
  ].filter(Boolean).join("   |   ");
  doc.text(ligneInfos, M+20, y+13);

  // Badge groupe sanguin
  if (patient.groupe_sanguin) {
    doc.setFillColor(...ROUGEC);
    doc.roundedRect(W-M-20, y+2, 18, 8, 2, 2, "F");
    doc.setDrawColor(...ROUGE);
    doc.setLineWidth(0.3);
    doc.roundedRect(W-M-20, y+2, 18, 8, 2, 2, "S");
    doc.setTextColor(...ROUGE);
    doc.setFont("helvetica","bold");
    doc.setFontSize(9);
    doc.text(patient.groupe_sanguin, W-M-11, y+7.5, {align:"center"});
  }

  y += 22;
  doc.setDrawColor(220,230,220);
  doc.setLineWidth(0.3);
  doc.line(M, y, W-M, y);
  y += 8;

  // ══ ALERTE ALLERGIES ══
  if (patient.allergies) {
    doc.setFillColor(...ROUGEC);
    doc.roundedRect(M, y, W-M*2, 12, 2, 2, "F");
    doc.setDrawColor(...ROUGE);
    doc.setLineWidth(0.4);
    doc.roundedRect(M, y, W-M*2, 12, 2, 2, "S");
    doc.setFillColor(...ROUGE);
    doc.rect(M, y, 3, 12, "F");
    doc.setTextColor(...ROUGE);
    doc.setFont("helvetica","bold");
    doc.setFontSize(8.5);
    doc.text("! ALLERGIES :", M+7, y+8);
    doc.setFont("helvetica","normal");
    doc.setTextColor(...NOIR);
    doc.text(patient.allergies, M+38, y+8);
    y += 18;
  }

  // ══ DERNIÈRE CONSULTATION (la plus récente avec diagnostic) ══
  const derniere = consultations.find(c => c.diagnostic) || consultations[0];

  if (derniere) {
    // Motif
    sectionLabel("Motif de la visite", y);
    y += 6;
    doc.setFillColor(...GRISC);
    doc.roundedRect(M, y, W-M*2, 12, 2, 2, "F");
    doc.setFillColor(...VERTM);
    doc.circle(M+6, y+6, 2, "F");
    doc.setTextColor(...NOIR);
    doc.setFont("helvetica","normal");
    doc.setFontSize(10);
    const typeLabel = derniere.type_visite==="maladie_tropicale"
      ? `Maladie tropicale${derniere.maladie_suspectee?" - "+derniere.maladie_suspectee:""}`
      : derniere.type_visite==="vaccination" ? "Vaccination"
      : (derniere.motif||"Consultation generale");
    doc.text(typeLabel, M+12, y+7.5);
    doc.setTextColor(...GRIS);
    doc.setFontSize(8);
    doc.text(new Date(derniere.date_consultation).toLocaleString("fr-FR"), W-M, y+7.5, {align:"right"});
    y += 18;

    // Constantes vitales
    const constantes = [
      derniere.tension_arterielle ? {l:"Pression art.",v:derniere.tension_arterielle,u:"mmHg"} : null,
      derniere.temperature        ? {l:"Temperature",v:derniere.temperature,u:"°C"} : null,
      derniere.poids              ? {l:"Poids",v:derniere.poids,u:"kg"} : null,
      derniere.taille             ? {l:"Taille",v:derniere.taille,u:"cm"} : null,
      derniere.glycemie           ? {l:"Glycemie",v:derniere.glycemie,u:"g/L"} : null,
    ].filter(Boolean);

    if (constantes.length > 0) {
      sectionLabel("Constantes vitales", y);
      y += 6;
      const cw = (W - M*2 - (constantes.length-1)*4) / constantes.length;
      constantes.forEach((c, i) => {
        const cx = M + i*(cw+4);
        doc.setFillColor(...GRISC);
        doc.roundedRect(cx, y, cw, 16, 2, 2, "F");
        doc.setTextColor(...NOIR);
        doc.setFont("helvetica","bold");
        doc.setFontSize(12);
        doc.text(`${c.v}`, cx+cw/2, y+9, {align:"center"});
        doc.setFont("helvetica","normal");
        doc.setFontSize(7);
        doc.setTextColor(...GRIS);
        doc.text(`${c.l}`, cx+cw/2, y+13.5, {align:"center"});
      });
      y += 22;
    }

    // Diagnostic
    if (derniere.diagnostic) {
      sectionLabel("Diagnostic", y);
      y += 6;
      doc.setFillColor(...BLANC);
      const diagLines = doc.splitTextToSize(derniere.diagnostic, W-M*2-10);
      const diagH = diagLines.length * 6 + 8;
      doc.roundedRect(M, y, W-M*2, diagH, 2, 2, "F");
      doc.setDrawColor(220,230,220);
      doc.setLineWidth(0.3);
      doc.roundedRect(M, y, W-M*2, diagH, 2, 2, "S");
      doc.setFillColor(...VERTM);
      doc.rect(M, y, 3, diagH, "F");
      doc.setTextColor(...NOIR);
      doc.setFont("helvetica","normal");
      doc.setFontSize(10);
      diagLines.forEach((line, i) => doc.text(line, M+8, y+7+(i*6)));
      y += diagH + 6;
    }

    // Traitement prescrit
    if (derniere.traitement) {
      sectionLabel("Traitement prescrit", y);
      y += 6;
      const traitLines = derniere.traitement.split("\n").filter(Boolean);
      traitLines.forEach((line, i) => {
        if (y > 260) { doc.addPage(); y = 20; }
        doc.setFillColor(...GRISC);
        doc.roundedRect(M, y, W-M*2, 10, 2, 2, "F");
        doc.setFillColor(...BLEU);
        doc.circle(M+5, y+5, 2, "F");
        doc.setTextColor(...NOIR);
        doc.setFont("helvetica","normal");
        doc.setFontSize(9.5);
        const wrapped = doc.splitTextToSize(line, W-M*2-14);
        doc.text(wrapped[0], M+11, y+6.5);
        y += 13;
      });
      y += 2;
    }

    // Ordonnance
    if (derniere.ordonnance) {
      sectionLabel("Ordonnance", y);
      y += 6;
      doc.setFillColor(...BLEUC);
      const ordLines = doc.splitTextToSize(derniere.ordonnance, W-M*2-10);
      const ordH = ordLines.length * 5.5 + 10;
      doc.roundedRect(M, y, W-M*2, ordH, 2, 2, "F");
      doc.setDrawColor(...BLEU);
      doc.setLineWidth(0.3);
      doc.roundedRect(M, y, W-M*2, ordH, 2, 2, "S");
      doc.setFillColor(...BLEU);
      doc.rect(M, y, 3, ordH, "F");
      doc.setTextColor(8,68,124);
      doc.setFont("helvetica","normal");
      doc.setFontSize(9.5);
      ordLines.forEach((line, i) => doc.text(line, M+8, y+8+(i*5.5)));
      y += ordH + 6;
    }

    // Notes / consignes
    if (derniere.notes) {
      sectionLabel("Consignes importantes", y);
      y += 6;
      doc.setFillColor(...ORANGEC);
      const notesLines = doc.splitTextToSize(derniere.notes, W-M*2-10);
      const notesH = notesLines.length * 5.5 + 10;
      doc.roundedRect(M, y, W-M*2, notesH, 2, 2, "F");
      doc.setDrawColor(186,130,17);
      doc.setLineWidth(0.3);
      doc.roundedRect(M, y, W-M*2, notesH, 2, 2, "S");
      doc.setFillColor(...ORANGE);
      doc.rect(M, y, 3, notesH, "F");
      doc.setTextColor(...ORANGE);
      doc.setFont("helvetica","normal");
      doc.setFontSize(9.5);
      notesLines.forEach((line, i) => doc.text(line, M+8, y+8+(i*5.5)));
      y += notesH + 6;
    }
  }

  // ══ HISTORIQUE (consultations précédentes) ══
  const autres = consultations.filter(c => c.id !== derniere?.id);
  if (autres.length > 0) {
    if (y > 230) { doc.addPage(); y = 20; }
    sectionLabel(`Historique des consultations (${autres.length} visite${autres.length>1?"s":""} precedente${autres.length>1?"s":""})`, y);
    y += 6;
    autres.forEach((c, idx) => {
      if (y > 260) { doc.addPage(); y = 20; }
      const typeColors = { maladie_tropicale:ORANGE, vaccination:BLEU, consultation:VERT };
      const tc = typeColors[c.type_visite] || VERT;
      const motif = c.type_visite==="maladie_tropicale" ? `Maladie tropicale${c.maladie_suspectee?" - "+c.maladie_suspectee:""}` : c.type_visite==="vaccination" ? "Vaccination" : (c.motif||"Consultation");
      const cardH = 10 + (c.diagnostic?7:0);
      doc.setFillColor(idx%2===0?248:252, idx%2===0?250:253, idx%2===0?252:250);
      doc.roundedRect(M, y, W-M*2, cardH, 1.5, 1.5, "F");
      doc.setFillColor(...tc);
      doc.rect(M, y, 2.5, cardH, "F");
      doc.setTextColor(...NOIR);
      doc.setFont("helvetica","bold");
      doc.setFontSize(9);
      doc.text(motif, M+7, y+6);
      doc.setFont("helvetica","normal");
      doc.setFontSize(8);
      doc.setTextColor(...GRIS);
      doc.text(new Date(c.date_consultation).toLocaleDateString("fr-FR"), W-M, y+6, {align:"right"});
      if (c.diagnostic) {
        doc.setTextColor(...GRIS);
        doc.setFontSize(7.5);
        const dlines = doc.splitTextToSize(c.diagnostic, W-M*2-10);
        doc.text(dlines[0], M+7, y+12);
      }
      y += cardH + 3;
    });
  }

  // ══ PIED DE PAGE ══
  const pageCount = doc.getNumberOfPages();
  for (let i = 1; i <= pageCount; i++) {
    doc.setPage(i);
    // Ligne séparatrice
    doc.setDrawColor(220,230,220);
    doc.setLineWidth(0.3);
    doc.line(M, 276, W-M, 276);
    // Signature médecin à gauche
    doc.setTextColor(...NOIR);
    doc.setFont("helvetica","bold");
    doc.setFontSize(9);
    doc.text(medecin ? `Dr. ${medecin.prenom} ${medecin.nom}` : "Medecin traitant", M, 281);
    doc.setFont("helvetica","normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text("Medecin generaliste", M, 286);
    // CLINITRACK au centre
    doc.setFont("helvetica","bold");
    doc.setFontSize(8);
    doc.setTextColor(...VERT);
    doc.text("CLINITRACK", W/2, 281, {align:"center"});
    doc.setFont("helvetica","normal");
    doc.setFontSize(7);
    doc.setTextColor(...GRIS);
    doc.text("Document confidentiel - Usage medical uniquement", W/2, 286, {align:"center"});
    // Page à droite
    doc.setFont("helvetica","normal");
    doc.setFontSize(8);
    doc.setTextColor(...GRIS);
    doc.text(`Page ${i}/${pageCount}`, W-M, 281, {align:"right"});
  }

  return doc;
};

export default function EspaceMedecin({ user, onLogout }) {
  const [page, setPage]                       = useState("accueil");
  const [patients, setPatients]               = useState([]);
  const [selectedPatient, setSelectedPatient] = useState(null);
  const [consultations, setConsultations]     = useState([]);
  const [selectedConsult, setSelectedConsult] = useState(null);
  const [searchQuery, setSearchQuery]         = useState("");
  const [searchResults, setSearchResults]     = useState([]);
  const [searched, setSearched]               = useState(false);
  const [loading, setLoading]                 = useState(false);
  const [pdfLoading, setPdfLoading]           = useState(false);
  const [message, setMessage]                 = useState(null);
  const [showShareMenu, setShowShareMenu]     = useState(false);
  const [alertes, setAlertes]                 = useState([]);
  const [diag, setDiag]                       = useState({ diagnostic:"", traitement:"", ordonnance:"", notes:"" });
  const fileInputRef                          = useRef();

  const showMsg = (text, type="success") => { setMessage({text,type}); setTimeout(()=>setMessage(null),4000); };

  const loadAlertes = async () => {
    try { const r = await api().get("/consultations/alertes-medecin"); setAlertes(r.data); }
    catch { setAlertes([]); }
  };

  const acquitterAlerte = async (id) => {
    try {
      await api().patch(`/consultations/${id}/acquitter-alerte`);
      showMsg("Alerte acquittée ✅");
      loadAlertes();
    } catch { showMsg("Erreur","error"); }
  };

  useEffect(() => { loadAlertes(); }, []);
  useEffect(() => { const t = setInterval(loadAlertes, 30000); return () => clearInterval(t); }, []);

  const loadPatients = async () => {
    setLoading(true);
    try { const r = await api().get("/patients/"); setPatients(r.data); }
    catch { showMsg("Erreur chargement patients","error"); }
    finally { setLoading(false); }
  };

  const loadConsultations = async (pid) => {
    try { const r = await api().get(`/consultations/patient/${pid}`); setConsultations(r.data); }
    catch { setConsultations([]); }
  };

  const handleSearch = async () => {
    if (!searchQuery.trim()) return;
    setLoading(true);
    try { const r = await api().get(`/patients/recherche?nom=${searchQuery}`); setSearchResults(r.data); setSearched(true); }
    catch { showMsg("Erreur recherche","error"); }
    finally { setLoading(false); }
  };

  const openPatient = async (p) => {
    setSelectedPatient(p); await loadConsultations(p.id);
    setSelectedConsult(null); setDiag({diagnostic:"",traitement:"",ordonnance:"",notes:""});
    setPage("fiche");
  };

  const openConsult = (c) => {
    setSelectedConsult(c);
    setDiag({ diagnostic:c.diagnostic||"", traitement:c.traitement||"", ordonnance:c.ordonnance||"", notes:c.notes||"" });
    setPage("consultation");
  };

  const handleSaveDiag = async (e) => {
    e.preventDefault(); setLoading(true);
    try {
      await api().put(`/consultations/${selectedConsult.id}/diagnostic`, diag);
      showMsg("Consultation enregistrée !");
      await loadConsultations(selectedPatient.id);
      setPage("fiche");
    } catch(err) { showMsg(err.response?.data?.detail||"Erreur","error"); }
    finally { setLoading(false); }
  };

  const handlePhotoUpload = async (e, patientId) => {
    const file = e.target.files[0];
    if (!file) return;
    const fd = new FormData();
    fd.append("file", file);
    try {
      await api().post(`/patients/${patientId}/photo`, fd, { headers:{"Content-Type":"multipart/form-data"} });
      showMsg("Photo mise à jour !");
      await openPatient(selectedPatient);
    } catch { showMsg("Erreur upload photo","error"); }
  };

  // ── TÉLÉCHARGER PDF ──
  const handleDownloadPDF = async () => {
    setPdfLoading(true);
    try {
      const doc = await genererPDF(selectedPatient, consultations, age, user);
      doc.save(`dossier_${selectedPatient.nom}_${selectedPatient.prenom}.pdf`);
      showMsg("PDF téléchargé ✅");
    } catch(e) { showMsg("Erreur génération PDF","error"); console.error(e); }
    finally { setPdfLoading(false); setShowShareMenu(false); }
  };

  // ── PARTAGER WHATSAPP ──
  const handleWhatsApp = async () => {
    setPdfLoading(true);
    try {
      const doc = await genererPDF(selectedPatient, consultations, age, user);
      // Télécharge le PDF
      doc.save(`dossier_${selectedPatient.nom}_${selectedPatient.prenom}.pdf`);
      // Attendre un peu puis ouvrir WhatsApp
      setTimeout(() => {
        const msg = encodeURIComponent(
          `Bonjour,\n\nVeuillez trouver ci-joint le dossier médical de ${selectedPatient.prenom} ${selectedPatient.nom}.\n\nGenere par CLINITRACK le ${new Date().toLocaleDateString("fr-FR")}.\n\nDr. ${user.prenom} ${user.nom}`
        );
        window.open(`https://wa.me/?text=${msg}`, "_blank");
      }, 800);
      showMsg("PDF téléchargé — joignez-le dans WhatsApp ✅");
    } catch(e) { showMsg("Erreur","error"); }
    finally { setPdfLoading(false); setShowShareMenu(false); }
  };

  // ── PARTAGER EMAIL ──
  const handleEmail = async () => {
    setPdfLoading(true);
    try {
      const doc = await genererPDF(selectedPatient, consultations, age, user);
      doc.save(`dossier_${selectedPatient.nom}_${selectedPatient.prenom}.pdf`);
      const subject = encodeURIComponent(`Dossier médical — ${selectedPatient.prenom} ${selectedPatient.nom}`);
      const body    = encodeURIComponent(`Bonjour,\n\nVeuillez trouver en pièce jointe le dossier médical de ${selectedPatient.prenom} ${selectedPatient.nom}.\n\nCe document a été généré par CLINITRACK.\n\nCordialement,\nDr. ${user.prenom} ${user.nom}`);
      window.location.href = `mailto:?subject=${subject}&body=${body}`;
      showMsg("PDF téléchargé — joignez-le à l'email ✅");
    } catch(e) { showMsg("Erreur","error"); }
    finally { setPdfLoading(false); setShowShareMenu(false); }
  };

  useEffect(() => { if (page==="patients") loadPatients(); }, [page]);

  const age = (dob) => { if(!dob) return ""; return Math.floor((Date.now()-new Date(dob))/(1000*60*60*24*365.25))+" ans"; };

  const PatientAvatar = ({patient, size=48, editable=false}) => {
    const initials = `${patient.prenom[0]}${patient.nom[0]}`.toUpperCase();
    return (
      <div style={{position:"relative", width:size, height:size, flexShrink:0}}>
        {patient.photo_url ? (
          <img src={`http://localhost:8000${patient.photo_url}`} alt=""
            style={{width:size, height:size, borderRadius:"50%", objectFit:"cover", border:"2px solid rgba(255,255,255,0.4)"}}/>
        ) : (
          <div style={{width:size, height:size, borderRadius:"50%", background:"linear-gradient(135deg,#063c25,#0a6640)", color:"#fff", display:"flex", alignItems:"center", justifyContent:"center", fontSize:size*0.32, fontWeight:"700", border:"2px solid rgba(255,255,255,0.3)"}}>
            {initials}
          </div>
        )}
        {editable && (
          <div onClick={()=>fileInputRef.current?.click()} style={{position:"absolute", bottom:0, right:0, width:22, height:22, background:"#0a6640", borderRadius:"50%", display:"flex", alignItems:"center", justifyContent:"center", cursor:"pointer", border:"2px solid #fff", fontSize:11}}>
            📷
            <input ref={fileInputRef} type="file" accept="image/*" style={{display:"none"}} onChange={e=>handlePhotoUpload(e, patient.id)}/>
          </div>
        )}
      </div>
    );
  };

  // Bouton PDF + menu partage
  const PDFShareButton = () => (
    <div style={{position:"relative"}}>
      <div style={{display:"flex",gap:0,borderRadius:12,overflow:"hidden",boxShadow:"0 4px 16px rgba(10,102,64,0.25)"}}>
        <button onClick={handleDownloadPDF} disabled={pdfLoading}
          style={{padding:"11px 20px",background:"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",border:"none",fontSize:13,fontWeight:700,cursor:"pointer",display:"flex",alignItems:"center",gap:8,fontFamily:"'DM Sans',sans-serif",opacity:pdfLoading?0.7:1}}>
          {pdfLoading ? "⏳ Génération..." : "📄 Télécharger le dossier"}
        </button>
        <button onClick={()=>setShowShareMenu(!showShareMenu)}
          style={{padding:"11px 14px",background:"#065f46",color:"#fff",border:"none",borderLeft:"1px solid rgba(255,255,255,0.2)",fontSize:14,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}}>
          ▾
        </button>
      </div>

      {showShareMenu && (
        <div style={{position:"absolute",top:"100%",right:0,marginTop:6,background:"#fff",borderRadius:14,boxShadow:"0 8px 32px rgba(0,0,0,0.15)",border:"1px solid #d1fae5",zIndex:100,minWidth:220,overflow:"hidden"}}>
          <div style={{padding:"10px 16px",background:"#f0fdf4",fontSize:11,fontWeight:700,color:"#0a6640",textTransform:"uppercase",letterSpacing:"1px",borderBottom:"1px solid #d1fae5"}}>
            Partager le dossier
          </div>
          {[
            { icon:"📄", label:"Télécharger PDF",   sub:"Sauvegarder sur l'appareil",   action:handleDownloadPDF, color:"#063c25" },
            { icon:"💬", label:"Envoyer WhatsApp",  sub:"Partager via WhatsApp",        action:handleWhatsApp,    color:"#25D366" },
            { icon:"📧", label:"Envoyer par email", sub:"Ouvre votre client mail",      action:handleEmail,       color:"#0369a1" },
          ].map((item,i)=>(
            <button key={i} onClick={item.action} disabled={pdfLoading}
              style={{width:"100%",padding:"12px 16px",background:"transparent",border:"none",cursor:"pointer",display:"flex",alignItems:"center",gap:12,textAlign:"left",transition:"background 0.15s",fontFamily:"'DM Sans',sans-serif"}}
              onMouseEnter={e=>e.currentTarget.style.background="#f0fdf4"}
              onMouseLeave={e=>e.currentTarget.style.background="transparent"}>
              <span style={{fontSize:20,width:28,textAlign:"center"}}>{item.icon}</span>
              <div>
                <div style={{fontSize:13,fontWeight:700,color:item.color}}>{item.label}</div>
                <div style={{fontSize:11,color:"#94a3b8",marginTop:1}}>{item.sub}</div>
              </div>
            </button>
          ))}
        </div>
      )}
    </div>
  );

  return (
    <div style={{display:"flex", minHeight:"100vh", background:"#f0f4f0", fontFamily:"'DM Sans', sans-serif"}}
      onClick={()=>showShareMenu&&setShowShareMenu(false)}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=DM+Sans:wght@400;500;600;700&display=swap');
        .hover-row:hover{background:#f0fdf4!important;border-color:#0a6640!important}
        .consult-card:hover{border-color:#0a6640!important;box-shadow:0 4px 16px rgba(10,102,64,0.08)!important}
        input:focus,textarea:focus{border-color:#0a6640!important;outline:none!important;box-shadow:0 0 0 3px rgba(10,102,64,0.08)!important}
        .action-card:hover{transform:translateY(-3px);box-shadow:0 8px 30px rgba(10,102,64,0.15)!important}
      `}</style>

      <Sidebar user={user} page={page} setPage={(p)=>{setPage(p);setSelectedPatient(null);}} onLogout={onLogout} navItems={navItems}/>

      <div style={{flex:1, padding:"36px 40px", overflowY:"auto"}}>

        {message && (
          <div style={{position:"fixed",top:20,right:20,padding:"14px 20px",borderRadius:"12px",border:"1px solid",fontSize:"14px",zIndex:1000,boxShadow:"0 4px 20px rgba(0,0,0,0.1)",fontWeight:600, ...(message.type==="error"?{background:"#fef2f2",borderColor:"#fecaca",color:"#dc2626"}:{background:"#ecfdf5",borderColor:"#6ee7b7",color:"#065f46"})}}>
            {message.type==="error"?"❌":"✅"} {message.text}
          </div>
        )}

        {/* ══ ACCUEIL ══ */}
        {page==="accueil" && (
          <div style={{maxWidth:820}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:36}}>
              <div>
                <h1 style={{fontSize:30,fontWeight:700,color:"#063c25",margin:"0 0 6px",fontFamily:"'Playfair Display',serif"}}>Bonjour, Dr. {user.prenom} 👋</h1>
                <p style={{fontSize:14,color:"#64748b",margin:0}}>Bienvenue sur CLINITRACK</p>
              </div>
              <div style={{background:"#063c25",borderRadius:12,padding:"10px 18px",fontSize:13,color:"#a7f3d0",fontWeight:600}}>
                {new Date().toLocaleDateString("fr-FR",{weekday:"long",day:"numeric",month:"long"})}
              </div>
            </div>
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20}}>
              {[
                {id:"patients", icon:"👥", label:"Mes patients",  desc:"Voir et gérer tous les patients",      color:"#0a6640", bg:"linear-gradient(135deg,#063c25,#0a6640)"},
                {id:"recherche",icon:"🔍", label:"Rechercher",    desc:"Retrouver un patient par son nom",     color:"#059669", bg:"linear-gradient(135deg,#065f46,#059669)"},
              ].map(c=>(
                <div key={c.id} className="action-card" onClick={()=>setPage(c.id)}
                  style={{borderRadius:18,padding:"28px 24px",cursor:"pointer",background:c.bg,display:"flex",gap:20,alignItems:"center",transition:"all 0.2s",boxShadow:"0 4px 16px rgba(6,60,37,0.3)"}}>
                  <div style={{width:56,height:56,borderRadius:16,background:"rgba(255,255,255,0.15)",display:"flex",alignItems:"center",justifyContent:"center",flexShrink:0,fontSize:26,border:"1.5px solid rgba(255,255,255,0.2)"}}>
                    {c.icon}
                  </div>
                  <div>
                    <h3 style={{fontSize:17,fontWeight:700,color:"#fff",margin:"0 0 6px"}}>{c.label}</h3>
                    <p style={{fontSize:13,color:"rgba(255,255,255,0.75)",margin:0,lineHeight:1.5}}>{c.desc}</p>
                  </div>
                </div>
              ))}
            </div>

            {/* ── ALERTES PHARMACIEN ── */}
            {alertes.length > 0 && (
              <div style={{marginTop:28}}>
                <div style={{display:"flex",alignItems:"center",gap:10,marginBottom:14}}>
                  <div style={{width:10,height:10,borderRadius:"50%",background:"#dc2626",animation:"pulse 1.5s infinite"}}/>
                  <h2 style={{fontSize:16,fontWeight:700,color:"#dc2626",margin:0,fontFamily:"'Playfair Display',serif"}}>
                    ⚠️ {alertes.length} alerte{alertes.length>1?"s":""} pharmacien
                  </h2>
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:10}}>
                  {alertes.map(a=>(
                    <div key={a.id} style={{background:"#fef2f2",border:"1.5px solid #fca5a5",borderRadius:14,padding:"16px 20px",display:"flex",alignItems:"flex-start",gap:14}}>
                      <div style={{width:44,height:44,borderRadius:"50%",background:"#dc2626",color:"#fff",display:"flex",alignItems:"center",justifyContent:"center",fontWeight:700,fontSize:14,flexShrink:0}}>
                        {a.patient?.prenom?.[0]}{a.patient?.nom?.[0]}
                      </div>
                      <div style={{flex:1}}>
                        <div style={{fontSize:14,fontWeight:700,color:"#7f1d1d",marginBottom:4}}>
                          {a.patient?.prenom} {a.patient?.nom}
                        </div>
                        <div style={{fontSize:12,color:"#dc2626",marginBottom:6}}>
                          Médicament{a.medicaments_indisponibles?.length>1?"s":""} indisponible{a.medicaments_indisponibles?.length>1?"s":""} à la pharmacie :
                        </div>
                        <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                          {(a.medicaments_indisponibles||[]).map((med,i)=>(
                            <span key={i} style={{background:"#fff",border:"1px solid #fca5a5",borderRadius:6,padding:"3px 10px",fontSize:12,color:"#dc2626",fontWeight:600}}>
                              ✕ {med}
                            </span>
                          ))}
                        </div>
                        <div style={{fontSize:11,color:"#94a3b8",marginTop:6}}>
                          {new Date(a.date_consultation).toLocaleString("fr-FR")}
                        </div>
                      </div>
                      <button onClick={()=>acquitterAlerte(a.id)}
                        style={{padding:"8px 14px",background:"#fff",border:"1.5px solid #fca5a5",borderRadius:10,fontSize:12,fontWeight:700,color:"#dc2626",cursor:"pointer",flexShrink:0,fontFamily:"'DM Sans',sans-serif"}}>
                        Acquitter ✓
                      </button>
                    </div>
                  ))}
                </div>
              </div>
            )}
          </div>
        )}

        {/* ══ PATIENTS ══ */}
        {page==="patients" && (
          <div style={{maxWidth:960}}>
            <h1 style={{fontSize:28,fontWeight:700,color:"#063c25",margin:"0 0 6px",fontFamily:"'Playfair Display',serif"}}>Patients</h1>
            <p style={{fontSize:14,color:"#64748b",margin:"0 0 24px"}}>{patients.length} patient(s) enregistré(s)</p>
            <div style={{background:"#fff",borderRadius:16,overflow:"hidden",boxShadow:"0 2px 12px rgba(10,102,64,0.08)",border:"1px solid #d1fae5"}}>
              <div style={{display:"flex",padding:"14px 20px",background:"#f0fdf4",borderBottom:"1px solid #d1fae5",fontSize:11,fontWeight:700,color:"#0a6640",textTransform:"uppercase",letterSpacing:"1px"}}>
                <span style={{flex:2}}>Patient</span><span style={{flex:1}}>Âge</span><span style={{flex:1}}>Groupe</span><span style={{flex:1}}>Téléphone</span><span style={{flex:1}}>Enregistré</span><span style={{flex:1}}></span>
              </div>
              {patients.map(p=>(
                <div key={p.id} className="hover-row" style={{display:"flex",alignItems:"center",padding:"14px 20px",borderBottom:"1px solid #f0fdf4",transition:"all 0.15s",cursor:"pointer"}}>
                  <div style={{flex:2,display:"flex",alignItems:"center",gap:12}}>
                    <PatientAvatar patient={p} size={40}/>
                    <div>
                      <div style={{fontSize:15,fontWeight:700,color:"#063c25"}}>{p.prenom} {p.nom}</div>
                      <div style={{fontSize:12,color:"#94a3b8",marginTop:2}}>{p.sexe==="M"?"Homme":p.sexe==="F"?"Femme":p.sexe}</div>
                    </div>
                  </div>
                  <span style={{flex:1,fontSize:14,color:"#64748b"}}>{age(p.date_naissance)}</span>
                  <span style={{flex:1}}>{p.groupe_sanguin&&<span style={{background:"#fef2f2",color:"#dc2626",fontSize:11,fontWeight:700,padding:"3px 8px",borderRadius:8}}>{p.groupe_sanguin}</span>}</span>
                  <span style={{flex:1,fontSize:14,color:"#64748b"}}>{p.telephone||"—"}</span>
                  <span style={{flex:1,fontSize:12,color:"#94a3b8"}}>{new Date(p.created_at).toLocaleDateString("fr-FR")}</span>
                  <span style={{flex:1,textAlign:"right"}}><button onClick={()=>openPatient(p)} style={{padding:"8px 16px",background:"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",border:"none",borderRadius:8,fontSize:12,fontWeight:700,cursor:"pointer"}}>Voir →</button></span>
                </div>
              ))}
            </div>
          </div>
        )}

        {/* ══ RECHERCHE ══ */}
        {page==="recherche" && (
          <div style={{maxWidth:820}}>
            <h1 style={{fontSize:28,fontWeight:700,color:"#063c25",margin:"0 0 6px",fontFamily:"'Playfair Display',serif"}}>Rechercher un patient</h1>
            <p style={{fontSize:14,color:"#64748b",margin:"0 0 24px"}}>Tapez le nom ou prénom du patient</p>
            <div style={{display:"flex",gap:12,marginBottom:24}}>
              <input style={{flex:1,padding:"13px 18px",border:"2px solid #0a6640",borderRadius:12,fontSize:14,color:"#063c25",background:"#fff",outline:"none"}}
                value={searchQuery} onChange={e=>setSearchQuery(e.target.value)} onKeyDown={e=>e.key==="Enter"&&handleSearch()} placeholder="🔍  Nom ou prénom..."/>
              <button onClick={handleSearch} style={{padding:"13px 24px",background:"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",border:"none",borderRadius:12,fontSize:14,fontWeight:700,cursor:"pointer"}}>Rechercher</button>
            </div>
            {searchResults.map(p=>(
              <div key={p.id} className="hover-row" style={{background:"#fff",borderRadius:14,padding:"16px 20px",display:"flex",alignItems:"center",gap:16,marginBottom:10,boxShadow:"0 1px 6px rgba(10,102,64,0.06)",border:"1.5px solid #d1fae5",transition:"all 0.15s"}}>
                <PatientAvatar patient={p} size={44}/>
                <div style={{flex:1}}>
                  <div style={{fontSize:15,fontWeight:700,color:"#063c25"}}>{p.prenom} {p.nom}</div>
                  <div style={{fontSize:13,color:"#64748b",marginTop:4}}>{age(p.date_naissance)}{p.groupe_sanguin&&<span style={{background:"#fef2f2",color:"#dc2626",fontSize:11,fontWeight:700,padding:"2px 8px",borderRadius:8,marginLeft:8}}>{p.groupe_sanguin}</span>}</div>
                </div>
                <button onClick={()=>openPatient(p)} style={{padding:"10px 18px",background:"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",border:"none",borderRadius:10,fontSize:13,fontWeight:700,cursor:"pointer"}}>Voir →</button>
              </div>
            ))}
            {searched&&searchResults.length===0&&<div style={{textAlign:"center",padding:"40px",color:"#64748b",fontSize:14}}>Aucun patient trouvé pour "<strong>{searchQuery}</strong>"</div>}
          </div>
        )}

        {/* ══ FICHE PATIENT ══ */}
        {page==="fiche" && selectedPatient && (
          <div style={{maxWidth:900}}>
            <div style={{display:"flex",justifyContent:"space-between",alignItems:"center",marginBottom:20}}>
              <button onClick={()=>setPage("patients")} style={{background:"transparent",border:"none",color:"#0a6640",fontSize:14,cursor:"pointer",padding:0,fontWeight:700}}>← Retour à la liste</button>
              {/* ── BOUTON PDF ── */}
              <div onClick={e=>e.stopPropagation()}>
                <PDFShareButton/>
              </div>
            </div>

            {/* Header patient */}
            <div style={{background:"linear-gradient(135deg,#063c25,#0a6640)",borderRadius:20,padding:"28px 32px",marginBottom:24,display:"flex",alignItems:"center",gap:24,boxShadow:"0 4px 20px rgba(6,60,37,0.3)"}}>
              <PatientAvatar patient={selectedPatient} size={72} editable={true}/>
              <div style={{flex:1}}>
                <h1 style={{fontSize:26,fontWeight:700,color:"#fff",margin:"0 0 10px",fontFamily:"'Playfair Display',serif"}}>{selectedPatient.prenom} {selectedPatient.nom}</h1>
                <div style={{display:"flex",gap:8,flexWrap:"wrap"}}>
                  {selectedPatient.groupe_sanguin&&<span style={{background:"rgba(239,68,68,0.2)",color:"#fca5a5",fontSize:12,padding:"4px 10px",borderRadius:8,fontWeight:700}}>{selectedPatient.groupe_sanguin}</span>}
                  <span style={{background:"rgba(255,255,255,0.15)",color:"rgba(255,255,255,0.9)",fontSize:12,padding:"4px 10px",borderRadius:8}}>{selectedPatient.sexe==="M"?"Homme":"Femme"}</span>
                  <span style={{background:"rgba(255,255,255,0.15)",color:"rgba(255,255,255,0.9)",fontSize:12,padding:"4px 10px",borderRadius:8}}>{age(selectedPatient.date_naissance)}</span>
                  {selectedPatient.telephone&&<span style={{background:"rgba(255,255,255,0.15)",color:"rgba(255,255,255,0.9)",fontSize:12,padding:"4px 10px",borderRadius:8}}>📞 {selectedPatient.telephone}</span>}
                </div>
              </div>
            </div>

            {/* Infos */}
            <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12,marginBottom:32}}>
              {[["Adresse",selectedPatient.adresse],["Allergies",selectedPatient.allergies],["Personne à prévenir",selectedPatient.personne_urgence_nom],["Tél. urgence",selectedPatient.personne_urgence_telephone]].filter(([,v])=>v).map(([label,value])=>(
                <div key={label} style={{background:"#fff",borderRadius:12,padding:"16px 20px",border:"1px solid #d1fae5"}}>
                  <div style={{fontSize:11,fontWeight:700,color:"#0a6640",textTransform:"uppercase",letterSpacing:"1px",marginBottom:6}}>{label}</div>
                  <div style={{fontSize:14,color:"#063c25"}}>{value}</div>
                </div>
              ))}
            </div>

            {/* Consultations */}
            <h2 style={{fontSize:18,fontWeight:700,color:"#063c25",margin:"0 0 16px",fontFamily:"'Playfair Display',serif"}}>📋 Historique des consultations</h2>
            {consultations.length===0 ? (
              <div style={{textAlign:"center",padding:40,color:"#94a3b8",fontSize:14,background:"#fff",borderRadius:16,border:"1px solid #d1fae5"}}>
                Aucune consultation enregistrée
              </div>
            ) : (
              <div style={{display:"flex",flexDirection:"column",gap:12}}>
                {consultations.map(c=>(
                  <div key={c.id} className="consult-card" style={{background:"#fff",borderRadius:14,padding:"20px 24px",border:"1.5px solid #d1fae5",transition:"all 0.2s"}}>
                    <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:14}}>
                      <div>
                        <div style={{fontSize:13,color:"#64748b",marginBottom:4}}>📅 {new Date(c.date_consultation).toLocaleString("fr-FR")}</div>
                        <div style={{fontSize:15,fontWeight:600,color:"#063c25"}}>{c.motif}</div>
                      </div>
                      <div style={{display:"flex",gap:8,alignItems:"center"}}>
                        {c.type_visite==="maladie_tropicale"&&<span style={{background:"#fef3c7",color:"#b45309",fontSize:11,padding:"3px 10px",borderRadius:8,fontWeight:700}}>🦟 Maladie tropicale</span>}
                        {c.type_visite==="vaccination"&&<span style={{background:"#dbeafe",color:"#0369a1",fontSize:11,padding:"3px 10px",borderRadius:8,fontWeight:700}}>💉 Vaccination</span>}
                        {c.diagnostic?<span style={{background:"#d1fae5",color:"#065f46",fontSize:11,padding:"4px 12px",borderRadius:8,fontWeight:700}}>✓ Complétée</span>:<span style={{background:"#fef9c3",color:"#b45309",fontSize:11,padding:"4px 12px",borderRadius:8,fontWeight:700,animation:"pulse 2s infinite"}}>⏳ En attente</span>}
                      </div>
                    </div>
                    <div style={{display:"flex",gap:10,flexWrap:"wrap",marginBottom:14}}>
                      {[["Pression",c.tension_arterielle,"mmHg"],["Temp.",c.temperature,"°C"],["Poids",c.poids,"kg"],["Taille",c.taille,"cm"],["Glycémie",c.glycemie,"g/L"]].filter(([,v])=>v).map(([l,v,u])=>(
                        <div key={l} style={{background:"#f0fdf4",borderRadius:10,padding:"8px 14px",border:"1px solid #a7f3d0"}}>
                          <div style={{fontSize:10,fontWeight:700,color:"#0a6640",textTransform:"uppercase",letterSpacing:"0.5px",marginBottom:3}}>{l}</div>
                          <div style={{fontSize:15,fontWeight:700,color:"#063c25"}}>{v} <span style={{fontSize:11,color:"#94a3b8",fontWeight:400}}>{u}</span></div>
                        </div>
                      ))}
                    </div>
                    {c.diagnostic&&<div style={{fontSize:14,color:"#374151",background:"#f8fafc",borderRadius:8,padding:12,marginBottom:12,border:"1px solid #e2e8f0"}}><strong>Diagnostic :</strong> {c.diagnostic}</div>}
                    {c.ordonnance&&<div style={{fontSize:13,color:"#0369a1",background:"#eff6ff",borderRadius:8,padding:12,marginBottom:12,border:"1px solid #bfdbfe"}}><strong>Ordonnance :</strong> {c.ordonnance}</div>}
                    <button onClick={()=>openConsult(c)} style={{padding:"10px 20px",background:c.diagnostic?"#f0fdf4":"linear-gradient(135deg,#063c25,#0a6640)",color:c.diagnostic?"#0a6640":"#fff",border:c.diagnostic?"1.5px solid #a7f3d0":"none",borderRadius:10,fontSize:13,fontWeight:700,cursor:"pointer"}}>
                      {c.diagnostic?"Modifier →":"Compléter la consultation →"}
                    </button>
                  </div>
                ))}
              </div>
            )}
          </div>
        )}

        {/* ══ CONSULTATION ══ */}
        {page==="consultation" && selectedConsult && selectedPatient && (
          <div style={{maxWidth:820}}>
            <button onClick={()=>setPage("fiche")} style={{background:"transparent",border:"none",color:"#0a6640",fontSize:14,cursor:"pointer",marginBottom:20,padding:0,fontWeight:700}}>← Retour à la fiche</button>
            <h1 style={{fontSize:28,fontWeight:700,color:"#063c25",margin:"0 0 20px",fontFamily:"'Playfair Display',serif"}}>Compléter la consultation</h1>

            <div style={{background:"linear-gradient(135deg,#063c25,#0a6640)",borderRadius:14,padding:"16px 24px",marginBottom:24,display:"flex",alignItems:"center",gap:16}}>
              <PatientAvatar patient={selectedPatient} size={44}/>
              <div>
                <div style={{fontSize:15,fontWeight:700,color:"#fff"}}>{selectedPatient.prenom} {selectedPatient.nom}</div>
                <div style={{fontSize:13,color:"rgba(255,255,255,0.75)",marginTop:2}}>📅 {new Date(selectedConsult.date_consultation).toLocaleString("fr-FR")} • {selectedConsult.motif}</div>
              </div>
            </div>

            {/* Constantes lecture seule */}
            <div style={{background:"#fff",borderRadius:16,padding:"24px 28px",marginBottom:20,border:"1px solid #d1fae5"}}>
              <div style={{display:"flex",alignItems:"center",gap:10,fontSize:12,fontWeight:700,color:"#0a6640",marginBottom:16,paddingBottom:12,borderBottom:"2px solid #f0fdf4",textTransform:"uppercase",letterSpacing:"1px"}}>
                <div style={{width:8,height:8,borderRadius:2,background:"#0a6640"}}></div>
                Constantes saisies par l'infirmier(e)
              </div>
              <div style={{display:"flex",gap:10,flexWrap:"wrap"}}>
                {[["Pression",selectedConsult.tension_arterielle,"mmHg"],["Température",selectedConsult.temperature,"°C"],["Poids",selectedConsult.poids,"kg"],["Taille",selectedConsult.taille,"cm"],["Glycémie",selectedConsult.glycemie,"g/L"]].filter(([,v])=>v).map(([l,v,u])=>(
                  <div key={l} style={{background:"#f0fdf4",borderRadius:10,padding:"10px 14px",border:"1px solid #a7f3d0"}}>
                    <div style={{fontSize:10,fontWeight:700,color:"#0a6640",textTransform:"uppercase",marginBottom:4}}>{l}</div>
                    <div style={{fontSize:16,fontWeight:700,color:"#063c25"}}>{v} <span style={{fontSize:11,color:"#94a3b8",fontWeight:400}}>{u}</span></div>
                  </div>
                ))}
              </div>
            </div>

            <form onSubmit={handleSaveDiag}>
              <div style={{background:"#fff",borderRadius:16,padding:"24px 28px",marginBottom:20,border:"1px solid #d1fae5"}}>
                <div style={{fontSize:12,fontWeight:700,color:"#063c25",marginBottom:20,paddingBottom:12,borderBottom:"2px solid #f0fdf4",textTransform:"uppercase",letterSpacing:"1px"}}>
                  Diagnostic et traitement
                </div>
                <div style={{display:"flex",flexDirection:"column",gap:20}}>
                  {[["Diagnostic *","diagnostic",true,100],["Traitement","traitement",false,100]].map(([label,key,req,h])=>(
                    <div key={key} style={{display:"flex",flexDirection:"column",gap:8}}>
                      <label style={{fontSize:10,fontWeight:700,color:"#374151",textTransform:"uppercase",letterSpacing:"1.5px"}}>{label}</label>
                      <textarea required={req} style={{padding:"11px 14px",border:"1.5px solid #d1fae5",borderRadius:10,fontSize:14,color:"#063c25",background:"#f8fafc",outline:"none",width:"100%",boxSizing:"border-box",height:h,resize:"vertical",fontFamily:"'DM Sans',sans-serif"}}
                        value={diag[key]} onChange={e=>setDiag({...diag,[key]:e.target.value})} placeholder={`${label.replace(" *","")}...`}/>
                    </div>
                  ))}

                  {/* ── ORDONNANCE avec suggestions ── */}
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    <label style={{fontSize:10,fontWeight:700,color:"#374151",textTransform:"uppercase",letterSpacing:"1.5px"}}>Ordonnance</label>

                    {/* Médicaments fréquents */}
                    <div style={{background:"#f0fdf4",borderRadius:10,padding:"12px 14px",border:"1px solid #a7f3d0",marginBottom:4}}>
                      <div style={{fontSize:10,fontWeight:700,color:"#0a6640",textTransform:"uppercase",letterSpacing:"1px",marginBottom:8}}>💊 Médicaments fréquemment prescrits — cliquer pour ajouter</div>
                      <div style={{display:"flex",flexWrap:"wrap",gap:6}}>
                        {[
                          "Paracétamol 500mg — 1cp x3/jour",
                          "Amoxicilline 500mg — 1cp x3/jour 7j",
                          "Ibuprofène 400mg — 1cp x3/jour après repas",
                          "Metronidazole 500mg — 1cp x3/jour 7j",
                          "Artémether 80mg — selon protocole",
                          "Quinine 500mg — 1cp x3/jour 7j",
                          "Coartem 80/480mg — selon poids",
                          "Cotrimoxazole 480mg — 2cp x2/jour",
                          "Ciprofloxacine 500mg — 1cp x2/jour 5j",
                          "Doxycycline 100mg — 1cp x2/jour",
                          "Oméprazole 20mg — 1cp/jour à jeun",
                          "Amlodipine 5mg — 1cp/jour le matin",
                          "Metformine 500mg — 1cp x2/jour",
                          "Fer + Acide folique — 1cp/jour",
                          "Vitamine C 500mg — 1cp/jour",
                          "Salbutamol spray — 2 bouffées si crise",
                        ].map((med) => (
                          <button key={med} type="button"
                            onClick={() => {
                              const current = diag.ordonnance || "";
                              const lines = current.split("\n").filter(Boolean);
                              if (!lines.includes(med)) {
                                setDiag({...diag, ordonnance: [...lines, med].join("\n")});
                              }
                            }}
                            style={{padding:"5px 10px",background:"#fff",border:"1px solid #6ee7b7",borderRadius:20,fontSize:11,color:"#065f46",cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.15s",whiteSpace:"nowrap"}}
                            onMouseEnter={e=>{e.target.style.background="#d1fae5";e.target.style.borderColor="#0a6640";}}
                            onMouseLeave={e=>{e.target.style.background="#fff";e.target.style.borderColor="#6ee7b7";}}>
                            + {med.split(" — ")[0]}
                          </button>
                        ))}
                      </div>
                    </div>

                    {/* Textarea ordonnance */}
                    <textarea style={{padding:"11px 14px",border:"1.5px solid #d1fae5",borderRadius:10,fontSize:13,color:"#063c25",background:"#f8fafc",outline:"none",width:"100%",boxSizing:"border-box",height:120,resize:"vertical",fontFamily:"'DM Sans',sans-serif",lineHeight:1.7}}
                      value={diag.ordonnance} onChange={e=>setDiag({...diag,ordonnance:e.target.value})}
                      placeholder={"Un médicament par ligne...\nEx: Paracétamol 500mg — 1cp x3/jour\nEx: Amoxicilline 500mg — 1cp x3/jour 7j"}/>

                    {/* Aperçu médicaments */}
                    {diag.ordonnance && diag.ordonnance.split("\n").filter(Boolean).length > 0 && (
                      <div style={{background:"#eff6ff",borderRadius:10,padding:"10px 14px",border:"1px solid #bfdbfe"}}>
                        <div style={{fontSize:10,fontWeight:700,color:"#0369a1",textTransform:"uppercase",letterSpacing:"1px",marginBottom:6}}>
                          {diag.ordonnance.split("\n").filter(Boolean).length} médicament(s) prescrit(s)
                        </div>
                        {diag.ordonnance.split("\n").filter(Boolean).map((line,i)=>(
                          <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:4}}>
                            <div style={{width:6,height:6,borderRadius:"50%",background:"#0369a1",flexShrink:0}}/>
                            <span style={{fontSize:12,color:"#1e40af"}}>{line}</span>
                            <button type="button" onClick={()=>{
                              const lines = diag.ordonnance.split("\n").filter(Boolean);
                              lines.splice(i,1);
                              setDiag({...diag,ordonnance:lines.join("\n")});
                            }} style={{marginLeft:"auto",background:"none",border:"none",color:"#94a3b8",cursor:"pointer",fontSize:14,padding:"0 4px",fontFamily:"'DM Sans',sans-serif"}}>✕</button>
                          </div>
                        ))}
                      </div>
                    )}
                  </div>

                  {/* Notes */}
                  <div style={{display:"flex",flexDirection:"column",gap:8}}>
                    <label style={{fontSize:10,fontWeight:700,color:"#374151",textTransform:"uppercase",letterSpacing:"1.5px"}}>Notes / Consignes</label>
                    <textarea style={{padding:"11px 14px",border:"1.5px solid #d1fae5",borderRadius:10,fontSize:14,color:"#063c25",background:"#f8fafc",outline:"none",width:"100%",boxSizing:"border-box",height:80,resize:"vertical",fontFamily:"'DM Sans',sans-serif"}}
                      value={diag.notes} onChange={e=>setDiag({...diag,notes:e.target.value})} placeholder="Consignes au patient, prochain RDV..."/>
                  </div>
                </div>
              </div>
              <div style={{display:"flex",justifyContent:"flex-end",gap:12}}>
                <button type="button" onClick={()=>setPage("fiche")} style={{padding:"12px 24px",background:"#f1f5f9",color:"#64748b",border:"1px solid #e2e8f0",borderRadius:10,fontSize:14,cursor:"pointer",fontFamily:"'DM Sans',sans-serif"}}>Annuler</button>
                <button type="submit" style={{padding:"13px 28px",background:"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",border:"none",borderRadius:12,fontSize:14,fontWeight:700,cursor:"pointer",boxShadow:"0 4px 16px rgba(10,102,64,0.25)",opacity:loading?0.7:1,fontFamily:"'DM Sans',sans-serif"}}>
                  {loading?"Enregistrement...":"Enregistrer →"}
                </button>
              </div>
            </form>
          </div>
        )}
        {/* ══ ASSISTANT IA ══ */}
        {page==="ia" && (
          <AssistantIA user={user} patients={patients} loadPatients={loadPatients}/>
        )}

      </div>
    </div>
  );
}

// ══════════════════════════════════════════════
//  ASSISTANT IA — Chatbot + Aide au diagnostic
// ══════════════════════════════════════════════
function AssistantIA({ user, patients, loadPatients }) {
  const [mode, setMode]           = useState("chat"); // "chat" | "diagnostic"
  const [messages, setMessages]   = useState([
    { role:"assistant", content:`Bonjour Dr. ${user.prenom} ! Je suis votre assistant médical IA. Je peux vous aider à :\n\n• **Analyser des symptômes** et suggérer des diagnostics\n• **Interpréter des constantes** vitales\n• **Répondre à vos questions** médicales\n• **Générer une ordonnance** basée sur un diagnostic\n\nComment puis-je vous aider ?` }
  ]);
  const [input, setInput]         = useState("");
  const [loading, setLoading]     = useState(false);
  const [diagForm, setDiagForm]   = useState({
    symptomes:"", temperature:"", tension:"", poids:"", glycemie:"", age:"", sexe:"M", contexte:""
  });
  const [diagResult, setDiagResult] = useState(null);
  const [diagLoading, setDiagLoading] = useState(false);
  const messagesEndRef            = useRef();

  useEffect(() => {
    messagesEndRef.current?.scrollIntoView({ behavior:"smooth" });
  }, [messages]);

  useEffect(() => { loadPatients(); }, []);

  // ── Appel API Claude via backend ──
  const callClaude = async (msgs, systemPrompt) => {
    const response = await fetch("http://localhost:8000/ia/chat", {
      method: "POST",
      headers: {
        "Content-Type": "application/json",
        "Authorization": `Bearer ${localStorage.getItem("token")}`
      },
      body: JSON.stringify({
        messages: msgs,
        system: systemPrompt,
      })
    });
    if (!response.ok) {
      const err = await response.json();
      throw new Error(err.detail || "Erreur serveur");
    }
    const data = await response.json();
    return data.content || "Désolé, une erreur s'est produite.";
  };

  // ── Envoyer message chat ──
  const sendMessage = async () => {
    if (!input.trim() || loading) return;
    const userMsg = { role:"user", content: input.trim() };
    const newMessages = [...messages, userMsg];
    setMessages(newMessages);
    setInput("");
    setLoading(true);
    try {
      const systemPrompt = `Tu es un assistant médical expert intégré dans CLINITRACK, un système de gestion médicale utilisé en Afrique de l'Ouest (Togo). 
Tu aides le Dr. ${user.prenom} ${user.nom}, médecin généraliste.

Contexte :
- Maladies fréquentes : paludisme, typhoïde, fièvre jaune, dengue, infections respiratoires, hypertension, diabète
- Médicaments disponibles localement : Artémether, Quinine, Coartem, Paracétamol, Amoxicilline, Metronidazole, Ciprofloxacine, Amlodipine, Metformine
- Réponds toujours en français
- Sois concis, précis et cliniquement pertinent
- Si tu suggères un diagnostic, donne toujours une liste de diagnostics différentiels
- Si tu proposes une ordonnance, formate chaque médicament sur une ligne séparée
- Rappelle toujours que tu es un outil d'aide à la décision, pas un substitut au jugement médical`;

      const apiMessages = newMessages.map(m => ({ role: m.role, content: m.content }));
      const reply = await callClaude(apiMessages, systemPrompt);
      setMessages(prev => [...prev, { role:"assistant", content: reply }]);
    } catch(e) {
      setMessages(prev => [...prev, { role:"assistant", content:"❌ Erreur de connexion à l'IA. Vérifiez votre connexion internet." }]);
    }
    finally { setLoading(false); }
  };

  // ── Aide au diagnostic ──
  const analyserDiagnostic = async () => {
    if (!diagForm.symptomes.trim()) return;
    setDiagLoading(true);
    setDiagResult(null);
    try {
      const prompt = `Analyse ces données cliniques et propose un diagnostic :

Patient : ${diagForm.sexe === "M" ? "Homme" : "Femme"}, ${diagForm.age} ans
Symptômes : ${diagForm.symptomes}
${diagForm.temperature ? `Température : ${diagForm.temperature}°C` : ""}
${diagForm.tension ? `Tension artérielle : ${diagForm.tension} mmHg` : ""}
${diagForm.poids ? `Poids : ${diagForm.poids} kg` : ""}
${diagForm.glycemie ? `Glycémie : ${diagForm.glycemie} g/L` : ""}
${diagForm.contexte ? `Contexte : ${diagForm.contexte}` : ""}

Réponds UNIQUEMENT en JSON valide avec cette structure exacte :
{
  "diagnostic_principal": "...",
  "probabilite": "élevée|moyenne|faible",
  "diagnostics_differentiels": ["...", "...", "..."],
  "examens_recommandes": ["...", "..."],
  "traitement_suggere": ["medicament 1 — posologie", "medicament 2 — posologie"],
  "urgence": "urgente|normale|surveillance",
  "notes": "..."
}`;

      const reply = await callClaude(
        [{ role:"user", content: prompt }],
        `Tu es un assistant médical expert en médecine tropicale et générale en Afrique de l'Ouest. Réponds uniquement en JSON valide, sans texte avant ou après.`
      );

      let result;
      try {
        const clean = reply.replace(/```json|```/g, "").trim();
        result = JSON.parse(clean);
      } catch {
        result = { diagnostic_principal: reply, probabilite:"moyenne", diagnostics_differentiels:[], examens_recommandes:[], traitement_suggere:[], urgence:"normale", notes:"" };
      }
      setDiagResult(result);
    } catch(e) {
      setDiagResult({ error: "Erreur de connexion à l'IA." });
    }
    finally { setDiagLoading(false); }
  };

  const urgenceColor = { urgente:"#dc2626", normale:"#0a6640", surveillance:"#b45309" };
  const urgenceBg    = { urgente:"#fef2f2", normale:"#f0fdf4", surveillance:"#fef3c7" };

  const formatMessage = (text) => {
    return text.split("\n").map((line, i) => (
      <span key={i}>
        {line.split(/\*\*(.*?)\*\*/g).map((part, j) =>
          j % 2 === 1 ? <strong key={j}>{part}</strong> : part
        )}
        {i < text.split("\n").length - 1 && <br/>}
      </span>
    ));
  };

  return (
    <div style={{maxWidth:960,fontFamily:"'DM Sans',sans-serif"}}>
      {/* Header */}
      <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:24}}>
        <div>
          <h1 style={{fontSize:28,fontWeight:700,color:"#063c25",margin:"0 0 6px",fontFamily:"'Playfair Display',serif"}}>🤖 Assistant IA</h1>
          <p style={{fontSize:14,color:"#64748b",margin:0}}>Aide au diagnostic et assistant médical intelligent</p>
        </div>
        {/* Toggle mode */}
        <div style={{display:"flex",background:"#f0fdf4",borderRadius:12,padding:4,border:"1px solid #a7f3d0",gap:4}}>
          {[{id:"chat",label:"💬 Chatbot"},{id:"diagnostic",label:"🔬 Diagnostic IA"}].map(m=>(
            <button key={m.id} onClick={()=>setMode(m.id)}
              style={{padding:"8px 18px",borderRadius:10,border:"none",fontSize:13,fontWeight:700,cursor:"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",
                background:mode===m.id?"#063c25":"transparent",
                color:mode===m.id?"#fff":"#0a6640"}}>
              {m.label}
            </button>
          ))}
        </div>
      </div>

      {/* ── MODE CHATBOT ── */}
      {mode==="chat" && (
        <div style={{display:"flex",flexDirection:"column",height:"72vh",background:"#fff",borderRadius:20,border:"1px solid #d1fae5",overflow:"hidden",boxShadow:"0 4px 20px rgba(10,102,64,0.08)"}}>
          {/* Messages */}
          <div style={{flex:1,overflowY:"auto",padding:"24px 28px",display:"flex",flexDirection:"column",gap:16}}>
            {messages.map((msg, i) => (
              <div key={i} style={{display:"flex",gap:12,alignItems:"flex-start",flexDirection:msg.role==="user"?"row-reverse":"row"}}>
                {/* Avatar */}
                <div style={{width:36,height:36,borderRadius:"50%",flexShrink:0,display:"flex",alignItems:"center",justifyContent:"center",fontSize:16,
                  background:msg.role==="user"?"linear-gradient(135deg,#063c25,#0a6640)":"linear-gradient(135deg,#1e40af,#0369a1)"}}>
                  {msg.role==="user"?"👨‍⚕️":"🤖"}
                </div>
                {/* Bulle */}
                <div style={{maxWidth:"75%",padding:"12px 16px",borderRadius:msg.role==="user"?"16px 4px 16px 16px":"4px 16px 16px 16px",fontSize:14,lineHeight:1.6,
                  background:msg.role==="user"?"linear-gradient(135deg,#063c25,#0a6640)":"#f8fafc",
                  color:msg.role==="user"?"#fff":"#1e293b",
                  border:msg.role==="user"?"none":"1px solid #e2e8f0"}}>
                  {formatMessage(msg.content)}
                </div>
              </div>
            ))}
            {loading && (
              <div style={{display:"flex",gap:12,alignItems:"center"}}>
                <div style={{width:36,height:36,borderRadius:"50%",background:"linear-gradient(135deg,#1e40af,#0369a1)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:16}}>🤖</div>
                <div style={{padding:"12px 18px",background:"#f8fafc",borderRadius:"4px 16px 16px 16px",border:"1px solid #e2e8f0",display:"flex",gap:6,alignItems:"center"}}>
                  {[0,1,2].map(i=><div key={i} style={{width:8,height:8,borderRadius:"50%",background:"#94a3b8",animation:`pulse 1.2s ${i*0.2}s infinite`}}/>)}
                </div>
              </div>
            )}
            <div ref={messagesEndRef}/>
          </div>

          {/* Suggestions rapides */}
          <div style={{padding:"8px 20px",borderTop:"1px solid #f0fdf4",display:"flex",gap:8,overflowX:"auto",flexWrap:"nowrap"}}>
            {["Symptômes du paludisme ?","Interpréter glycémie 2.1 g/L","Posologie Coartem adulte","Signes d'urgence HTA"].map(s=>(
              <button key={s} onClick={()=>setInput(s)}
                style={{padding:"6px 14px",background:"#f0fdf4",border:"1px solid #a7f3d0",borderRadius:20,fontSize:12,color:"#0a6640",cursor:"pointer",whiteSpace:"nowrap",fontFamily:"'DM Sans',sans-serif",flexShrink:0}}>
                {s}
              </button>
            ))}
          </div>

          {/* Input */}
          <div style={{padding:"16px 20px",borderTop:"1px solid #d1fae5",display:"flex",gap:10}}>
            <input
              value={input} onChange={e=>setInput(e.target.value)}
              onKeyDown={e=>e.key==="Enter"&&!e.shiftKey&&sendMessage()}
              placeholder="Posez votre question médicale..."
              style={{flex:1,padding:"12px 16px",border:"1.5px solid #d1fae5",borderRadius:12,fontSize:14,fontFamily:"'DM Sans',sans-serif",color:"#063c25",background:"#f8fafc",outline:"none"}}/>
            <button onClick={sendMessage} disabled={loading||!input.trim()}
              style={{padding:"12px 22px",background:loading||!input.trim()?"#94a3b8":"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",border:"none",borderRadius:12,fontSize:14,fontWeight:700,cursor:loading||!input.trim()?"not-allowed":"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s"}}>
              Envoyer →
            </button>
          </div>
        </div>
      )}

      {/* ── MODE DIAGNOSTIC ── */}
      {mode==="diagnostic" && (
        <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:20}}>
          {/* Formulaire */}
          <div style={{background:"#fff",borderRadius:18,padding:"24px",border:"1px solid #d1fae5",boxShadow:"0 2px 12px rgba(10,102,64,0.06)"}}>
            <h2 style={{fontSize:17,fontWeight:700,color:"#063c25",margin:"0 0 20px",fontFamily:"'Playfair Display',serif"}}>🔬 Données cliniques</h2>

            <div style={{display:"flex",flexDirection:"column",gap:14}}>
              {/* Sexe + Age */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                <div>
                  <label style={lbl}>Sexe</label>
                  <select style={sel} value={diagForm.sexe} onChange={e=>setDiagForm({...diagForm,sexe:e.target.value})}>
                    <option value="M">Masculin</option>
                    <option value="F">Féminin</option>
                  </select>
                </div>
                <div>
                  <label style={lbl}>Âge</label>
                  <input style={inp2} type="number" placeholder="Ex: 35" value={diagForm.age} onChange={e=>setDiagForm({...diagForm,age:e.target.value})}/>
                </div>
              </div>

              {/* Symptômes */}
              <div>
                <label style={lbl}>Symptômes principaux *</label>
                <textarea style={{...inp2,height:90,resize:"vertical"}} placeholder="Ex: fièvre depuis 3 jours, frissons, maux de tête, vomissements..."
                  value={diagForm.symptomes} onChange={e=>setDiagForm({...diagForm,symptomes:e.target.value})}/>
              </div>

              {/* Constantes */}
              <div style={{display:"grid",gridTemplateColumns:"1fr 1fr",gap:12}}>
                {[
                  ["Température (°C)","temperature","37.5"],
                  ["Tension (mmHg)","tension","120/80"],
                  ["Poids (kg)","poids","70"],
                  ["Glycémie (g/L)","glycemie","0.90"],
                ].map(([label,key,ph])=>(
                  <div key={key}>
                    <label style={lbl}>{label}</label>
                    <input style={inp2} placeholder={ph} value={diagForm[key]} onChange={e=>setDiagForm({...diagForm,[key]:e.target.value})}/>
                  </div>
                ))}
              </div>

              {/* Contexte */}
              <div>
                <label style={lbl}>Contexte / Antécédents</label>
                <textarea style={{...inp2,height:70,resize:"vertical"}} placeholder="Ex: voyage récent en zone forestière, diabétique connu..."
                  value={diagForm.contexte} onChange={e=>setDiagForm({...diagForm,contexte:e.target.value})}/>
              </div>

              <button onClick={analyserDiagnostic} disabled={diagLoading||!diagForm.symptomes.trim()}
                style={{padding:"14px",background:diagLoading||!diagForm.symptomes.trim()?"#94a3b8":"linear-gradient(135deg,#063c25,#0a6640)",color:"#fff",border:"none",borderRadius:12,fontSize:14,fontWeight:700,cursor:diagLoading||!diagForm.symptomes.trim()?"not-allowed":"pointer",fontFamily:"'DM Sans',sans-serif",transition:"all 0.2s",boxShadow:"0 4px 16px rgba(10,102,64,0.25)"}}>
                {diagLoading ? "🤖 Analyse en cours..." : "🔬 Analyser avec l'IA →"}
              </button>
            </div>
          </div>

          {/* Résultats */}
          <div style={{display:"flex",flexDirection:"column",gap:14}}>
            {!diagResult && !diagLoading && (
              <div style={{background:"#f8fafc",borderRadius:18,padding:"40px 24px",border:"1px dashed #cbd5e1",textAlign:"center",height:"100%",display:"flex",flexDirection:"column",alignItems:"center",justifyContent:"center",gap:12}}>
                <div style={{fontSize:48}}>🔬</div>
                <p style={{fontSize:14,color:"#64748b",margin:0}}>Remplissez le formulaire et cliquez sur <strong>Analyser</strong> pour obtenir une aide au diagnostic</p>
                <p style={{fontSize:12,color:"#94a3b8",margin:0}}>L'IA analysera les symptômes et constantes pour suggérer des diagnostics</p>
              </div>
            )}

            {diagLoading && (
              <div style={{background:"#fff",borderRadius:18,padding:"40px 24px",border:"1px solid #d1fae5",textAlign:"center",display:"flex",flexDirection:"column",alignItems:"center",gap:16}}>
                <div style={{width:48,height:48,borderRadius:"50%",background:"linear-gradient(135deg,#1e40af,#0369a1)",display:"flex",alignItems:"center",justifyContent:"center",fontSize:24}}>🤖</div>
                <div>
                  <p style={{fontSize:14,fontWeight:700,color:"#063c25",margin:"0 0 4px"}}>Analyse en cours...</p>
                  <p style={{fontSize:13,color:"#64748b",margin:0}}>L'IA analyse les données cliniques</p>
                </div>
                <div style={{display:"flex",gap:8}}>
                  {[0,1,2].map(i=><div key={i} style={{width:10,height:10,borderRadius:"50%",background:"#0a6640",animation:`pulse 1.2s ${i*0.2}s infinite`}}/>)}
                </div>
              </div>
            )}

            {diagResult && !diagResult.error && (
              <>
                {/* Diagnostic principal */}
                <div style={{background:urgenceBg[diagResult.urgence]||"#f0fdf4",borderRadius:16,padding:"18px 20px",border:`1.5px solid ${urgenceColor[diagResult.urgence]||"#0a6640"}30`}}>
                  <div style={{display:"flex",justifyContent:"space-between",alignItems:"flex-start",marginBottom:8}}>
                    <div style={{fontSize:11,fontWeight:700,color:urgenceColor[diagResult.urgence],textTransform:"uppercase",letterSpacing:"1px"}}>
                      Diagnostic principal
                    </div>
                    <span style={{background:urgenceColor[diagResult.urgence],color:"#fff",fontSize:10,fontWeight:700,padding:"3px 10px",borderRadius:20}}>
                      {diagResult.urgence?.toUpperCase()}
                    </span>
                  </div>
                  <div style={{fontSize:17,fontWeight:700,color:"#063c25",marginBottom:4}}>{diagResult.diagnostic_principal}</div>
                  <div style={{fontSize:12,color:"#64748b"}}>Probabilité : <strong>{diagResult.probabilite}</strong></div>
                </div>

                {/* Diagnostics différentiels */}
                {diagResult.diagnostics_differentiels?.length > 0 && (
                  <div style={{background:"#fff",borderRadius:14,padding:"16px 18px",border:"1px solid #d1fae5"}}>
                    <div style={{fontSize:11,fontWeight:700,color:"#374151",textTransform:"uppercase",letterSpacing:"1px",marginBottom:10}}>Diagnostics différentiels</div>
                    {diagResult.diagnostics_differentiels.map((d,i)=>(
                      <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                        <div style={{width:6,height:6,borderRadius:"50%",background:"#94a3b8",flexShrink:0}}/>
                        <span style={{fontSize:13,color:"#475569"}}>{d}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Examens */}
                {diagResult.examens_recommandes?.length > 0 && (
                  <div style={{background:"#eff6ff",borderRadius:14,padding:"16px 18px",border:"1px solid #bfdbfe"}}>
                    <div style={{fontSize:11,fontWeight:700,color:"#0369a1",textTransform:"uppercase",letterSpacing:"1px",marginBottom:10}}>Examens recommandés</div>
                    {diagResult.examens_recommandes.map((e,i)=>(
                      <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                        <div style={{width:6,height:6,borderRadius:"50%",background:"#0369a1",flexShrink:0}}/>
                        <span style={{fontSize:13,color:"#1e40af"}}>{e}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Traitement suggéré */}
                {diagResult.traitement_suggere?.length > 0 && (
                  <div style={{background:"#f0fdf4",borderRadius:14,padding:"16px 18px",border:"1px solid #a7f3d0"}}>
                    <div style={{fontSize:11,fontWeight:700,color:"#0a6640",textTransform:"uppercase",letterSpacing:"1px",marginBottom:10}}>Traitement suggéré</div>
                    {diagResult.traitement_suggere.map((t,i)=>(
                      <div key={i} style={{display:"flex",alignItems:"center",gap:8,marginBottom:6}}>
                        <div style={{width:6,height:6,borderRadius:"50%",background:"#0a6640",flexShrink:0}}/>
                        <span style={{fontSize:13,color:"#065f46"}}>{t}</span>
                      </div>
                    ))}
                  </div>
                )}

                {/* Notes */}
                {diagResult.notes && (
                  <div style={{background:"#fef3c7",borderRadius:14,padding:"14px 18px",border:"1px solid #fcd34d",fontSize:13,color:"#92400e"}}>
                    ⚠️ {diagResult.notes}
                  </div>
                )}

                <div style={{fontSize:11,color:"#94a3b8",textAlign:"center",padding:"8px"}}>
                  Cet outil est une aide à la décision — le jugement clinique du médecin reste primordial.
                </div>
              </>
            )}

            {diagResult?.error && (
              <div style={{background:"#fef2f2",borderRadius:14,padding:"20px",border:"1px solid #fecaca",color:"#dc2626",fontSize:14}}>
                ❌ {diagResult.error}
              </div>
            )}
          </div>
        </div>
      )}
    </div>
  );
}

const lbl = {fontSize:11,fontWeight:700,color:"#374151",textTransform:"uppercase",letterSpacing:"1px",display:"block",marginBottom:6,fontFamily:"'DM Sans',sans-serif"};
const inp2 = {padding:"10px 14px",border:"1.5px solid #d1fae5",borderRadius:10,fontSize:13,fontFamily:"'DM Sans',sans-serif",color:"#063c25",background:"#f8fafc",outline:"none",width:"100%",boxSizing:"border-box"};
const sel  = {padding:"10px 14px",border:"1.5px solid #d1fae5",borderRadius:10,fontSize:13,fontFamily:"'DM Sans',sans-serif",color:"#063c25",background:"#f8fafc",outline:"none",width:"100%",boxSizing:"border-box"};
