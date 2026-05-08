export default function Sidebar({ user, page, setPage, onLogout, navItems }) {
  const role = user.role === "medecin" ? "Médecin" : user.role === "infirmier" ? "Infirmier(e)" : user.role;
  const avatar = user.role === "medecin" ? "👨‍⚕️" : "👩‍⚕️";

  return (
    <div style={s.sidebar}>
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=Playfair+Display:wght@700&family=DM+Sans:wght@400;600&display=swap');
        .nav-btn:hover { background: rgba(255,255,255,0.15) !important; color: #fff !important; }
        .logout-btn:hover { background: rgba(255,255,255,0.08) !important; color: rgba(255,255,255,0.8) !important; }
      `}</style>

      <div>
        <div style={s.logo}>
          <div style={s.logoIcon}>
            <svg width="22" height="22" viewBox="0 0 52 52" fill="none">
              <path d="M26 38 L10 24 C10 24 8 14 18 14 C22 14 26 18 26 18 C26 18 30 14 34 14 C44 14 42 24 42 24 Z"
                fill="rgba(255,255,255,0.3)" stroke="white" strokeWidth="2.5" strokeLinejoin="round"/>
              <polyline points="14,26 18,26 20,21 23,31 26,24 29,28 31,26 38,26"
                stroke="white" strokeWidth="2.2" strokeLinecap="round" strokeLinejoin="round" fill="none"/>
            </svg>
          </div>
          <span style={s.logoText}>CLINITRACK</span>
        </div>

        <div style={s.userCard}>
          <div style={s.avatarCircle}>{avatar}</div>
          <div style={{overflow:"hidden"}}>
            <div style={s.userName}>{user.role === "medecin" ? "Dr." : ""} {user.prenom} {user.nom}</div>
            <div style={s.userBadge}>{role}</div>
          </div>
        </div>

        <nav style={s.nav}>
          {navItems.map(item => (
            <button key={item.id} className="nav-btn"
              style={{...s.navBtn, ...(page === item.id || item.activeOn?.includes(page) ? s.navActive : {})}}
              onClick={() => setPage(item.id)}>
              <span style={s.navIcon}>{item.icon}</span>
              <span>{item.label}</span>
            </button>
          ))}
        </nav>
      </div>

      <button className="logout-btn" style={s.logoutBtn} onClick={onLogout}>⬅ Déconnexion</button>
    </div>
  );
}

const s = {
  sidebar: {
    width:"260px", flexShrink:0, position:"sticky", top:0, height:"100vh",
    background:"linear-gradient(180deg, #063c25 0%, #0a6640 60%, #0d8a55 100%)",
    display:"flex", flexDirection:"column", justifyContent:"space-between",
    padding:"28px 16px 24px", fontFamily:"'DM Sans', sans-serif",
    boxShadow:"4px 0 20px rgba(6,60,37,0.3)",
  },
  logo: { display:"flex", alignItems:"center", gap:"12px", marginBottom:"28px", padding:"0 8px" },
  logoIcon: {
    width:"40px", height:"40px", borderRadius:"12px",
    background:"rgba(255,255,255,0.15)", border:"1px solid rgba(255,255,255,0.2)",
    display:"flex", alignItems:"center", justifyContent:"center", flexShrink:0,
  },
  logoText: { fontSize:"16px", fontWeight:"700", color:"#fff", fontFamily:"'Playfair Display', serif", letterSpacing:"2px" },
  userCard: {
    display:"flex", alignItems:"center", gap:"12px",
    background:"rgba(255,255,255,0.1)", borderRadius:"14px", padding:"14px",
    marginBottom:"24px", border:"1px solid rgba(255,255,255,0.1)",
  },
  avatarCircle: {
    fontSize:"24px", width:"42px", height:"42px", borderRadius:"50%",
    background:"rgba(255,255,255,0.15)", display:"flex", alignItems:"center",
    justifyContent:"center", flexShrink:0, border:"2px solid rgba(255,255,255,0.2)",
  },
  userName: { fontSize:"13px", fontWeight:"600", color:"#fff", marginBottom:"4px", whiteSpace:"nowrap", overflow:"hidden", textOverflow:"ellipsis" },
  userBadge: {
    fontSize:"10px", color:"#a7f3d0", fontWeight:"600",
    background:"rgba(167,243,208,0.15)", padding:"2px 8px",
    borderRadius:"10px", display:"inline-block",
  },
  nav: { display:"flex", flexDirection:"column", gap:"4px" },
  navBtn: {
    display:"flex", alignItems:"center", gap:"12px", padding:"11px 16px",
    background:"transparent", border:"none", borderRadius:"10px",
    color:"rgba(255,255,255,0.65)", fontSize:"14px", cursor:"pointer",
    textAlign:"left", fontFamily:"'DM Sans', sans-serif", transition:"all 0.15s", width:"100%",
  },
  navActive: { background:"rgba(255,255,255,0.18)", color:"#fff", fontWeight:"600" },
  navIcon: { fontSize:"17px", width:"20px", textAlign:"center", flexShrink:0 },
  logoutBtn: {
    background:"transparent", border:"1px solid rgba(255,255,255,0.15)",
    color:"rgba(255,255,255,0.5)", padding:"10px 16px", borderRadius:"10px",
    cursor:"pointer", fontSize:"12px", fontFamily:"'DM Sans', sans-serif",
    transition:"all 0.15s", width:"100%",
  },
};
