import { useState, useEffect } from "react";
import axios from "axios";

const slides = [
  { url: "https://images.unsplash.com/photo-1576091160399-112ba8d25d1d?w=800&q=80", caption: "Des soins de qualité pour chaque patient" },
  { url: "https://images.unsplash.com/photo-1559757148-5c350d0d3c56?w=800&q=80", caption: "Une équipe médicale à votre service" },
  { url: "https://images.unsplash.com/photo-1631815589968-fdb09a223b1e?w=800&q=80", caption: "Suivi médical complet et personnalisé" },
  { url: "https://images.unsplash.com/photo-1666214280557-f1b5022eb634?w=800&q=80", caption: "La santé, notre priorité absolue" },
];

const ROLES = [
  { val:"medecin",    label:"Médecin",     icon:"👨‍⚕️" },
  { val:"infirmier",  label:"Infirmier(e)", icon:"👩‍⚕️" },
  { val:"pharmacien", label:"Pharmacien",  icon:"💊" },
];

export default function Login({ onLogin }) {
  const [email, setEmail]       = useState("");
  const [password, setPassword] = useState("");
  const [role, setRole]         = useState("medecin");
  const [error, setError]       = useState("");
  const [loading, setLoading]   = useState(false);
  const [slide, setSlide]       = useState(0);

  useEffect(() => {
    const t = setInterval(() => setSlide(s => (s + 1) % slides.length), 4000);
    return () => clearInterval(t);
  }, []);

  const handleSubmit = async (e) => {
    e.preventDefault();
    setError("");
    setLoading(true);
    try {
      const params = new URLSearchParams();
      params.append("username", email);
      params.append("password", password);

      const res = await axios.post("http://localhost:8000/auth/login", params, {
        headers: { "Content-Type": "application/x-www-form-urlencoded" }
      });

      const token    = res.data.access_token;
      const userData = res.data.utilisateur;

      // ── Vérification rôle : le rôle sélectionné doit correspondre au compte
      if (userData.role !== role) {
        setError(`Ce compte est un compte ${userData.role}. Veuillez sélectionner le bon rôle.`);
        setLoading(false);
        return;
      }

      localStorage.setItem("token", token);
      localStorage.setItem("user", JSON.stringify(userData));
      onLogin(userData);

    } catch (err) {
      setError("Email ou mot de passe incorrect");
    } finally {
      setLoading(false);
    }
  };

  return (
    <div style={s.page}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@400;600;700&family=DM+Sans:wght@300;400;500;600&display=swap');
        * { box-sizing: border-box; margin: 0; padding: 0; }
        .role-btn:hover { transform: translateY(-2px); box-shadow: 0 4px 12px rgba(10,102,64,0.15); }
        .submit-btn:hover { transform: translateY(-2px); box-shadow: 0 8px 30px rgba(10,102,64,0.4) !important; }
        input:focus { border-color: #0a6640 !important; box-shadow: 0 0 0 3px rgba(10,102,64,0.12) !important; outline: none; }
        .dot { transition: all 0.3s; cursor: pointer; }
      `}</style>

      {/* GAUCHE — Slider */}
      <div style={s.leftPanel}>
        {slides.map((sl, i) => (
          <div key={i} style={{...s.slideImg, backgroundImage:`url(${sl.url})`, opacity:i===slide?1:0, zIndex:i===slide?1:0}}/>
        ))}
        <div style={s.slideOverlay}/>
        <div style={s.slideContent}>
          <div style={s.brand}>
            <div style={s.brandIcon}>✚</div>
            <span style={s.brandName}>CLINITRACK</span>
          </div>
          <div style={s.slideCaption}>
            {slides.map((sl, i) => (
              <p key={i} style={{...s.captionText, opacity:i===slide?1:0, transform:i===slide?"translateY(0)":"translateY(20px)", transition:"all 0.8s ease", position:"absolute"}}>{sl.caption}</p>
            ))}
          </div>
          <div style={s.tagline}>Système de gestion médicale intégré</div>
          <div style={s.dots}>
            {slides.map((_, i) => (
              <div key={i} className="dot" onClick={()=>setSlide(i)} style={{...s.dot, background:i===slide?"#fff":"rgba(255,255,255,0.4)", width:i===slide?"28px":"8px"}}/>
            ))}
          </div>
        </div>
      </div>

      {/* DROITE — Login */}
      <div style={s.rightPanel}>
        <div style={s.card}>
          <div style={s.cardHeader}>
            <div style={s.cardLogo}><span style={{fontSize:"22px"}}>✚</span></div>
            <h1 style={s.cardTitle}>Connexion</h1>
            <p style={s.cardSubtitle}>Accédez à votre espace professionnel</p>
          </div>

          {/* Sélection rôle — 3 rôles */}
          <div style={{...s.roleGrid, gridTemplateColumns:"1fr 1fr 1fr"}}>
            {ROLES.map(r => (
              <button key={r.val} className="role-btn"
                style={{...s.roleBtn, ...(role===r.val ? s.roleBtnActive : {})}}
                onClick={()=>setRole(r.val)} type="button">
                <span style={{fontSize:"20px"}}>{r.icon}</span>
                <span style={{fontSize:"12px", fontWeight:"600"}}>{r.label}</span>
              </button>
            ))}
          </div>

          {/* Indicateur rôle sélectionné */}
          <div style={{background:"#f0fdf4",border:"1px solid #a7f3d0",borderRadius:10,padding:"8px 14px",marginBottom:20,fontSize:13,color:"#065f46",display:"flex",alignItems:"center",gap:8}}>
            <span style={{fontSize:16}}>{ROLES.find(r=>r.val===role)?.icon}</span>
            Connexion en tant que <strong>{ROLES.find(r=>r.val===role)?.label}</strong>
          </div>

          <form onSubmit={handleSubmit} style={{display:"flex", flexDirection:"column", gap:"16px"}}>
            <div style={s.fieldGroup}>
              <label style={s.label}>Adresse email</label>
              <input style={s.input} type="email" value={email} required onChange={e=>setEmail(e.target.value)} placeholder="vous@clinique.com"/>
            </div>
            <div style={s.fieldGroup}>
              <label style={s.label}>Mot de passe</label>
              <input style={s.input} type="password" value={password} required onChange={e=>setPassword(e.target.value)} placeholder="••••••••"/>
            </div>

            {error && (
              <div style={{background:"#fef2f2",border:"1px solid #fecaca",color:"#dc2626",padding:"10px 14px",borderRadius:10,fontSize:13,lineHeight:1.5}}>
                ❌ {error}
              </div>
            )}

            <button type="submit" className="submit-btn"
              style={loading?{...s.submitBtn,opacity:0.75}:s.submitBtn} disabled={loading}>
              {loading?"Connexion en cours...":"Se connecter →"}
            </button>
          </form>

          <div style={s.footer}>CLINITRACK • Système médical sécurisé</div>
        </div>
      </div>
    </div>
  );
}

const s = {
  page:        { display:"flex", height:"100vh", width:"100vw", overflow:"hidden", fontFamily:"'DM Sans', sans-serif" },
  leftPanel:   { flex:"0 0 52%", position:"relative", overflow:"hidden" },
  slideImg:    { position:"absolute", inset:0, backgroundSize:"cover", backgroundPosition:"center", transition:"opacity 0.8s ease" },
  slideOverlay:{ position:"absolute", inset:0, background:"linear-gradient(135deg, rgba(6,60,37,0.88) 0%, rgba(10,102,64,0.75) 50%, rgba(15,130,80,0.6) 100%)", zIndex:2 },
  slideContent:{ position:"absolute", inset:0, zIndex:3, display:"flex", flexDirection:"column", justifyContent:"space-between", padding:"40px 48px" },
  brand:       { display:"flex", alignItems:"center", gap:"14px" },
  brandIcon:   { width:"44px", height:"44px", background:"rgba(255,255,255,0.15)", borderRadius:"12px", display:"flex", alignItems:"center", justifyContent:"center", fontSize:"20px", color:"#fff", border:"1px solid rgba(255,255,255,0.2)" },
  brandName:   { fontSize:"26px", fontWeight:"700", color:"#fff", fontFamily:"'Playfair Display', serif", letterSpacing:"2px" },
  slideCaption:{ flex:1, display:"flex", alignItems:"center", position:"relative", paddingTop:"40px" },
  captionText: { fontSize:"34px", fontWeight:"700", color:"#fff", fontFamily:"'Playfair Display', serif", lineHeight:"1.3", maxWidth:"420px" },
  tagline:     { fontSize:"13px", color:"rgba(255,255,255,0.6)", fontWeight:"400", letterSpacing:"1px", textTransform:"uppercase" },
  dots:        { display:"flex", gap:"8px", alignItems:"center", paddingTop:"16px" },
  dot:         { height:"8px", borderRadius:"4px", transition:"all 0.3s" },
  rightPanel:  { flex:1, background:"linear-gradient(160deg, #f0faf4 0%, #e8f5ee 50%, #f5fdf8 100%)", display:"flex", alignItems:"center", justifyContent:"center", position:"relative", overflow:"hidden" },
  card:        { background:"rgba(255,255,255,0.95)", backdropFilter:"blur(20px)", borderRadius:"28px", padding:"36px 40px", width:"100%", maxWidth:"440px", boxShadow:"0 20px 60px rgba(10,102,64,0.12)", border:"1px solid rgba(255,255,255,0.8)", position:"relative", zIndex:2 },
  cardHeader:  { textAlign:"center", marginBottom:"24px" },
  cardLogo:    { width:"56px", height:"56px", background:"linear-gradient(135deg, #0a6640, #0d8a55)", borderRadius:"16px", display:"flex", alignItems:"center", justifyContent:"center", color:"#fff", fontSize:"24px", margin:"0 auto 16px", boxShadow:"0 4px 20px rgba(10,102,64,0.3)" },
  cardTitle:   { fontSize:"26px", fontWeight:"700", color:"#0a2540", fontFamily:"'Playfair Display', serif", marginBottom:"6px" },
  cardSubtitle:{ fontSize:"13px", color:"#64748b" },
  roleGrid:    { display:"grid", gap:"10px", marginBottom:"16px" },
  roleBtn:     { display:"flex", flexDirection:"column", alignItems:"center", gap:"6px", padding:"12px 8px", background:"#f8fafc", border:"2px solid #e2e8f0", borderRadius:"14px", cursor:"pointer", transition:"all 0.2s", fontFamily:"'DM Sans', sans-serif", color:"#475569" },
  roleBtnActive:{ background:"#f0fdf6", border:"2px solid #0a6640", color:"#0a6640", boxShadow:"0 0 0 3px rgba(10,102,64,0.1)" },
  fieldGroup:  { display:"flex", flexDirection:"column", gap:"8px" },
  label:       { fontSize:"12px", fontWeight:"600", color:"#374151", textTransform:"uppercase", letterSpacing:"0.8px" },
  input:       { padding:"13px 16px", border:"1.5px solid #e2e8f0", borderRadius:"12px", fontSize:"14px", fontFamily:"'DM Sans', sans-serif", color:"#0a2540", background:"#f8fafc", transition:"all 0.2s", width:"100%" },
  submitBtn:   { padding:"15px", background:"linear-gradient(135deg, #0a6640, #0d8a55)", color:"#fff", border:"none", borderRadius:"14px", fontSize:"15px", fontWeight:"600", cursor:"pointer", fontFamily:"'DM Sans', sans-serif", boxShadow:"0 4px 20px rgba(10,102,64,0.25)", transition:"all 0.2s", marginTop:"4px" },
  footer:      { textAlign:"center", marginTop:"20px", fontSize:"11px", color:"#94a3b8", letterSpacing:"1px", textTransform:"uppercase" },
};
