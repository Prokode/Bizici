import React, { useState } from "react";
import {
  ArrowRight,
  BriefcaseBusiness,
  Check,
  ChevronRight,
  Plus,
  ShieldCheck,
  Store,
  UserRound,
  UsersRound,
  X,
} from "lucide-react";

type ShopCard = { name: string; place: string; role: string; mark: string; color: string; open: boolean };

const initialShops: ShopCard[] = [
  { name: "Atelier Kossi", place: "Marché de Tokoin · Lomé", role: "Propriétaire", mark: "K", color: "#e8d5c5", open: true },
  { name: "Chez Afi", place: "Hédzranawoé · Lomé", role: "Gestionnaire", mark: "A", color: "#d9e4d5", open: false },
];

export function QuartierBusiness() {
  const [shops, setShops] = useState(initialShops);
  const [selected, setSelected] = useState<string | null>(null);
  const [profileOpen, setProfileOpen] = useState(false);
  const [inviteOpen, setInviteOpen] = useState(false);
  const [addOpen, setAddOpen] = useState(false);
  const [newShop, setNewShop] = useState("");
  const [message, setMessage] = useState("");

  const addShop = (event: React.FormEvent<HTMLFormElement>) => {
    event.preventDefault();
    const name = newShop.trim();
    if (!name) return;
    setShops([...shops, { name, place: "Votre espace à Lomé", role: "Propriétaire", mark: name.charAt(0).toUpperCase(), color: "#eee0c9", open: true }]);
    setNewShop("");
    setAddOpen(false);
    setMessage("Votre boutique a été ajoutée à cet aperçu.");
  };

  return (
    <main className="qb-root" aria-label="BizIci Pro, sélection de boutique">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,600&display=swap');
        .qb-root{--ink:#26392f;--muted:#766b5d;--rust:#b94f35;--green:#2f6246;--paper:#f4f1e8;--line:#e5dfd2;--white:#fffdf8;position:relative;width:100%;max-width:390px;height:100dvh;min-height:680px;margin:0 auto;overflow:hidden;background:var(--paper);color:var(--ink);font-family:'DM Sans',sans-serif;display:flex;flex-direction:column}
        .qb-root *{box-sizing:border-box}.qb-root button{font:inherit;color:inherit;cursor:pointer}.qb-scrollarea{flex:1;overflow-y:auto;overscroll-behavior:contain;padding:22px 19px 20px;scrollbar-width:none}.qb-scrollarea::-webkit-scrollbar{display:none}.qb-topline{display:flex;align-items:center;gap:10px}.qb-logo{display:flex;align-items:center;gap:8px;font-size:17px;font-weight:700;letter-spacing:-.7px}.qb-logoicon{width:29px;height:29px;border-radius:10px;background:var(--green);color:white;display:grid;place-items:center}.qb-logo span{color:var(--green)}.qb-divider{height:22px;width:1px;background:#d8d0c2}.qb-prolabel{font-size:10px;text-transform:uppercase;letter-spacing:1.5px;color:#817566;font-weight:700}.qb-profile{margin-left:auto;width:41px;height:41px;border:1px solid #ddd5c7;border-radius:14px;background:#fffaf1;display:grid;place-items:center;color:var(--green)}.qb-profile:active{transform:scale(.95)}
        .qb-hello{margin-top:26px}.qb-kicker{font-size:10px;letter-spacing:1.7px;text-transform:uppercase;color:var(--rust);font-weight:700}.qb-title{margin:7px 0 5px;font-family:Fraunces,serif;font-size:34px;line-height:1.04;font-weight:500;letter-spacing:-1.1px}.qb-subtitle{font-size:13px;line-height:1.55;color:var(--muted);max-width:280px;margin:0}.qb-profilecard{margin-top:14px;border:1px solid var(--line);background:#fffaf1;border-radius:15px;padding:12px;display:flex;align-items:center;gap:10px;animation:qb-rise .28s ease both}.qb-profileinitial{width:35px;height:35px;border-radius:12px;background:#e1eadf;display:grid;place-items:center;color:var(--green);font-weight:700}.qb-profilecopy{flex:1;font-size:12px;font-weight:700}.qb-profilecopy small{display:block;margin-top:3px;font-size:10px;color:var(--muted);font-weight:400}
        .qb-invite{margin-top:24px;border:1px solid #d7dfd2;border-radius:19px;background:#e9eee5;padding:14px;display:flex;align-items:center;gap:11px;text-align:left;width:100%;transition:transform .18s}.qb-invite:active{transform:scale(.99)}.qb-inviteicon{width:39px;height:39px;border-radius:13px;background:var(--green);color:white;display:grid;place-items:center;flex-shrink:0}.qb-invitecopy{flex:1;min-width:0}.qb-invitetitle{display:block;font-weight:700;font-size:13px}.qb-invitedetail{display:block;font-size:10px;color:#617364;margin-top:3px}.qb-invitearrow{color:var(--green)}.qb-invitedetailbox{margin-top:8px;border:1px solid #d8dfd4;border-radius:12px;padding:11px 12px;background:#f5f6f0;color:#59685b;font-size:11px;line-height:1.5}.qb-invitedetailbox strong{display:block;color:var(--ink);font-size:12px;margin-bottom:2px}
        .qb-sectionhead{display:flex;align-items:flex-end;margin:27px 0 12px}.qb-sectionhead h2{font-family:Fraunces,serif;font-weight:500;font-size:22px;margin:0;letter-spacing:-.3px}.qb-shopcount{margin-left:8px;font-size:10px;color:var(--muted);padding-bottom:3px}.qb-addlink{margin-left:auto;border:0;background:transparent;color:var(--rust);display:flex;align-items:center;gap:5px;font-size:12px;font-weight:700;padding:5px 0}.qb-cards{display:grid;gap:11px}.qb-shopcard{width:100%;text-align:left;position:relative;overflow:hidden;background:var(--white);border:1px solid var(--line);border-radius:20px;padding:15px 14px 13px;display:flex;gap:12px;align-items:flex-start;box-shadow:0 3px 9px #44392308;transition:border .2s,transform .2s,box-shadow .2s}.qb-shopcard:active{transform:scale(.99)}.qb-shopcard.selected{border-color:#75927a;box-shadow:0 0 0 1px #75927a,0 5px 15px #304d3210}.qb-shopmark{width:52px;height:55px;border-radius:16px;display:grid;place-items:center;font-family:Fraunces,serif;font-size:25px;color:#4c493b;flex-shrink:0;position:relative}.qb-shopmark:after{content:'';position:absolute;inset:6px;border:1px solid #ffffff80;border-radius:12px}.qb-shopmain{min-width:0;flex:1;padding-top:1px}.qb-shopname{font-size:14px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.qb-shopplace{display:flex;align-items:center;gap:4px;color:var(--muted);font-size:10px;margin-top:5px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.qb-shopmeta{display:flex;align-items:center;gap:7px;margin-top:10px}.qb-role{display:inline-flex;align-items:center;gap:4px;background:#f2eee5;border-radius:999px;padding:5px 8px;color:#6f6251;font-size:9px;font-weight:600}.qb-status{display:flex;align-items:center;gap:5px;color:#627365;font-size:9px}.qb-dot{width:6px;height:6px;border-radius:99px;background:#3e8563}.qb-dot.closed{background:#aaa092}.qb-cardarrow{position:absolute;right:13px;top:17px;color:#918879}.qb-selectedline{margin-top:11px;border-top:1px solid #ebe6da;padding-top:9px;display:flex;align-items:center;gap:5px;color:var(--green);font-size:10px;font-weight:600}
        .qb-create{width:100%;min-height:60px;border:1px dashed #bcb39f;border-radius:17px;background:transparent;margin-top:13px;padding:12px;display:flex;align-items:center;gap:11px;text-align:left;transition:background .18s,border .18s}.qb-create:hover{background:#f8f5ec;border-color:#83947d}.qb-createicon{width:34px;height:34px;border-radius:11px;background:#f1e4d9;color:var(--rust);display:grid;place-items:center}.qb-createtext{font-size:12px;font-weight:700}.qb-createtext small{display:block;font-size:10px;color:var(--muted);font-weight:400;margin-top:3px}.qb-create>svg{margin-left:auto;color:var(--rust)}
        .qb-note{margin-top:18px;background:#eee9dc;border-radius:14px;padding:12px;display:flex;align-items:flex-start;gap:8px;color:#716958;font-size:10px;line-height:1.5}.qb-note svg{flex-shrink:0;color:#8d806c;margin-top:1px}.qb-bottom{height:70px;flex-shrink:0;display:flex;align-items:center;justify-content:space-around;padding:5px 7px max(6px,env(safe-area-inset-bottom));background:#fffdf8;border-top:1px solid var(--line)}.qb-tab{border:0;background:transparent;min-width:61px;height:52px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#81796d;border-radius:13px;font-size:9px;font-weight:600}.qb-tab.active{color:var(--green)}.qb-tab.active svg{stroke-width:2.4}.qb-toast{position:absolute;z-index:10;bottom:78px;left:50%;transform:translateX(-50%);background:#26392f;color:#fff;padding:9px 14px;border-radius:99px;font-size:10px;white-space:nowrap;box-shadow:0 6px 20px #1c241e35}
        .qb-modalback{position:absolute;z-index:20;inset:0;background:#1f2d2580;display:flex;align-items:flex-end;padding:12px}.qb-modal{background:#fffdf8;width:100%;border-radius:23px;padding:20px 18px 22px;box-shadow:0 20px 55px #171f1950;animation:qb-rise .22s ease both}.qb-modalhead{display:flex;align-items:center}.qb-modalhead h2{margin:0;font-family:Fraunces,serif;font-size:24px;font-weight:500}.qb-close{margin-left:auto;border:0;background:#f0ece3;width:34px;height:34px;border-radius:11px;display:grid;place-items:center}.qb-modalcopy{font-size:12px;color:var(--muted);line-height:1.5;margin:8px 0 16px}.qb-field{display:block;font-size:11px;font-weight:700}.qb-field input{display:block;width:100%;height:45px;border:1px solid #d9d1c4;border-radius:12px;margin-top:7px;padding:0 12px;font:inherit;font-weight:400;outline-color:#75927a;background:#fff}.qb-submit{height:46px;width:100%;border:0;background:var(--green);color:white!important;border-radius:13px;margin-top:13px;font-weight:700;display:flex;align-items:center;justify-content:center;gap:8px}.qb-submit:disabled{opacity:.45;cursor:not-allowed}@keyframes qb-rise{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}@media(max-height:740px){.qb-scrollarea{padding-top:14px}.qb-hello{margin-top:18px}.qb-invite{margin-top:16px}.qb-sectionhead{margin-top:19px}.qb-shopcard{padding:12px}.qb-shopmark{width:47px;height:49px}.qb-note{margin-top:12px}}
      `}</style>

      <div className="qb-scrollarea">
        <header className="qb-topline">
          <div className="qb-logo"><span className="qb-logoicon"><Store size={16} /></span><span>Biz<span>Ici</span></span></div>
          <span className="qb-divider" />
          <span className="qb-prolabel">Espace Pro</span>
          <button className="qb-profile" aria-label="Ouvrir le profil" aria-expanded={profileOpen} onClick={() => setProfileOpen(!profileOpen)}><UserRound size={19} /></button>
        </header>

        {profileOpen && <div className="qb-profilecard" role="region" aria-label="Profil vendeur"><span className="qb-profileinitial">K</span><div className="qb-profilecopy">Votre profil<small>Gérez vos informations personnelles</small></div><ChevronRight size={17} color="#766b5d" /></div>}

        <section className="qb-hello">
          <div className="qb-kicker">Le bon endroit pour commencer</div>
          <h1 className="qb-title">Vos boutiques,<br />à portée de main.</h1>
          <p className="qb-subtitle">Choisissez un espace pour retrouver votre activité de quartier.</p>
        </section>

        <button className="qb-invite" onClick={() => setInviteOpen(!inviteOpen)} aria-expanded={inviteOpen}>
          <span className="qb-inviteicon"><UsersRound size={19} /></span>
          <span className="qb-invitecopy"><span className="qb-invitetitle">Invitations reçues</span><span className="qb-invitedetail">Consulter vos accès aux boutiques</span></span>
          <ChevronRight className="qb-invitearrow" size={18} />
        </button>
        {inviteOpen && <div className="qb-invitedetailbox" role="region"><strong>Vos invitations</strong>Les invitations qui vous sont adressées apparaîtront ici. Vous pourrez choisir de les accepter ou de les refuser.</div>}

        <div className="qb-sectionhead"><h2>Mes boutiques</h2><span className="qb-shopcount">{shops.length}</span><button className="qb-addlink" onClick={() => setAddOpen(true)}><Plus size={15} /> Ajouter</button></div>

        <div className="qb-cards" role="list" aria-label="Vos boutiques">
          {shops.map((shop) => <button className={`qb-shopcard ${selected === shop.name ? "selected" : ""}`} key={shop.name} role="listitem" onClick={() => { setSelected(selected === shop.name ? null : shop.name); setMessage(selected === shop.name ? "" : `${shop.name} sélectionnée`); }} aria-pressed={selected === shop.name}>
            <span className="qb-shopmark" style={{ background: shop.color }}>{shop.mark}</span>
            <span className="qb-shopmain"><span className="qb-shopname">{shop.name}</span><span className="qb-shopplace"><Store size={11} />{shop.place}</span><span className="qb-shopmeta"><span className="qb-role"><BriefcaseBusiness size={10} />{shop.role}</span><span className="qb-status"><span className={`qb-dot ${shop.open ? "" : "closed"}`} />{shop.open ? "Ouverte" : "Fermée"}</span></span>{selected === shop.name && <span className="qb-selectedline"><Check size={12} /> Espace sélectionné</span>}</span>
            <ChevronRight className="qb-cardarrow" size={17} />
          </button>)}
        </div>

        <button className="qb-create" onClick={() => setAddOpen(true)}><span className="qb-createicon"><Plus size={18} /></span><span className="qb-createtext">Créer une boutique<small>Ajoutez un nouvel espace professionnel</small></span><ArrowRight size={16} /></button>
        <div className="qb-note"><ShieldCheck size={15} /><span>Chaque boutique a son propre espace. Choisissez celle que vous souhaitez gérer.</span></div>
      </div>

      {message && !addOpen && <div className="qb-toast" role="status">{message}</div>}
      {addOpen && <div className="qb-modalback" role="presentation" onMouseDown={(event) => { if (event.target === event.currentTarget) setAddOpen(false); }}>
        <form className="qb-modal" onSubmit={addShop} aria-label="Créer une boutique">
          <div className="qb-modalhead"><h2>Créer une boutique</h2><button type="button" className="qb-close" aria-label="Fermer" onClick={() => setAddOpen(false)}><X size={17} /></button></div>
          <p className="qb-modalcopy">Donnez un nom à votre nouvel espace professionnel. Cette action est enregistrée dans cet aperçu uniquement.</p>
          <label className="qb-field">Nom de la boutique<input autoFocus value={newShop} onChange={(event) => setNewShop(event.target.value)} placeholder="Ex. : Mon atelier" /></label>
          <button className="qb-submit" disabled={!newShop.trim()} type="submit"><Plus size={17} />Créer l’espace</button>
        </form>
      </div>}
    </main>
  );
}
