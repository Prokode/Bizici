import React, { useMemo, useState } from "react";
import {
  Camera,
  Check,
  ChevronDown,
  Compass,
  LocateFixed,
  List,
  Map,
  MapPin,
  MessageCircle,
  Minus,
  Navigation,
  Package,
  Plus,
  Search,
  Scissors,
  Store,
  UserRound,
  X,
} from "lucide-react";

type Shop = {
  name: string;
  place: string;
  distance: string;
  products: number;
  kind: "products" | "services";
  initials: string;
};

const shops: Shop[] = [
  { name: "Marie Fashion", place: "Marie Market", distance: "32 m", products: 2, kind: "products", initials: "M" },
  { name: "Ets Antou & fils", place: "Tokoin · Lomé", distance: "505 m", products: 4, kind: "products", initials: "A" },
];

const navItems = [
  { label: "Carte", icon: Map },
  { label: "Recherche", icon: Search },
  { label: "Photo", icon: Camera },
  { label: "Messages", icon: MessageCircle },
  { label: "Profil", icon: UserRound },
];

export function QuartierConsumer() {
  const [query, setQuery] = useState("");
  const [filter, setFilter] = useState<"Tous" | "Produits" | "Services">("Tous");
  const [radius, setRadius] = useState(5);
  const [radiusOpen, setRadiusOpen] = useState(false);
  const [photoMode, setPhotoMode] = useState(false);
  const [listMode, setListMode] = useState(false);
  const [activeNav, setActiveNav] = useState("Carte");
  const [selectedShop, setSelectedShop] = useState<string | null>(null);
  const [notice, setNotice] = useState("");
  const visibleShops = useMemo(() => shops.filter((shop) => {
    const matchesFilter = filter === "Tous" || (filter === "Produits" ? shop.kind === "products" : shop.kind === "services");
    const matchesQuery = `${shop.name} ${shop.place}`.toLowerCase().includes(query.trim().toLowerCase());
    return matchesFilter && matchesQuery;
  }), [filter, query]);

  const selectNav = (label: string) => {
    setActiveNav(label);
    if (label !== "Carte") setNotice(`${label} · aperçu local`);
    else setNotice("");
  };

  return (
    <main className="qc-root" aria-label="BizIci, commerces autour de vous">
      <style>{`
        @import url('https://fonts.googleapis.com/css2?family=DM+Sans:wght@400;500;600;700&family=Fraunces:opsz,wght@9..144,500;9..144,600&display=swap');
        .qc-root{--ink:#26392f;--muted:#766b5d;--rust:#b94f35;--green:#2f6246;--paper:#f6f2e9;--line:#e7dfd1;--pale:#fbf9f4;position:relative;width:100%;max-width:390px;height:100dvh;min-height:680px;margin:0 auto;overflow:hidden;background:var(--paper);color:var(--ink);font-family:'DM Sans',sans-serif;display:flex;flex-direction:column}
        .qc-root *{box-sizing:border-box}.qc-root button{font:inherit;color:inherit;cursor:pointer}.qc-head{position:relative;z-index:4;padding:18px 18px 12px;background:var(--pale);border-bottom:1px solid rgba(38,57,47,.08)}
        .qc-brandrow{display:flex;align-items:center;gap:10px;height:29px}.qc-mark{width:29px;height:29px;border-radius:10px;background:var(--rust);color:#fff;display:grid;place-items:center}.qc-wordmark{font-size:18px;font-weight:700;letter-spacing:-.8px}.qc-wordmark span{color:var(--green)}.qc-place{margin-left:5px;padding-left:11px;border-left:1px solid var(--line);font-size:12px;color:var(--muted);line-height:1.2}.qc-place b{display:block;color:var(--ink);font-family:Fraunces,serif;font-size:15px;font-weight:500}
        .qc-headright{margin-left:auto;display:flex;gap:8px}.qc-iconbtn{width:40px;height:40px;border:1px solid var(--line);background:#fffaf2;border-radius:14px;display:grid;place-items:center;color:var(--rust);transition:transform .18s,background .18s}.qc-iconbtn:active{transform:scale(.94)}.qc-searchrow{display:flex;gap:8px;margin-top:13px}.qc-search{height:46px;flex:1;min-width:0;border:1px solid var(--line);border-radius:15px;background:white;display:flex;align-items:center;gap:9px;padding:0 12px;box-shadow:0 4px 12px rgba(66,53,34,.04)}.qc-search input{width:100%;outline:none;border:0;background:transparent;color:var(--ink);font-size:13px}.qc-search input::placeholder{color:#9b9183}.qc-clear{border:0;background:transparent;padding:3px;color:var(--muted);display:grid;place-items:center}.qc-photo{width:46px;height:46px;border:0;border-radius:15px;background:var(--rust);color:white;display:grid;place-items:center;box-shadow:0 5px 12px rgba(185,79,53,.2)}.qc-photo.on{background:var(--green)}.qc-controls{display:flex;align-items:center;gap:6px;margin-top:10px;min-width:0}.qc-count{font-size:10px;font-weight:700;white-space:nowrap;color:var(--green);display:flex;gap:4px;align-items:center;flex-shrink:0}.qc-filterbar{display:flex;gap:2px;padding:3px;border:1px solid var(--line);border-radius:999px;background:#fff;overflow:auto;scrollbar-width:none;flex-shrink:1;min-width:0}.qc-filterbar::-webkit-scrollbar{display:none}.qc-filter{border:0;background:transparent;padding:7px 5px;border-radius:999px;display:flex;align-items:center;gap:3px;font-size:9px;color:var(--muted);white-space:nowrap}.qc-filter.active{background:var(--green);color:#fff}.qc-radius{margin-left:auto;flex-shrink:0;position:relative}.qc-radius>button{height:32px;border:1px solid #ead6c8;background:#f9eee5;border-radius:999px;padding:0 7px;display:flex;align-items:center;gap:3px;font-size:9px;font-weight:700;color:var(--rust)}.qc-radiusmenu{position:absolute;right:0;top:38px;z-index:20;width:112px;padding:5px;background:white;border:1px solid var(--line);border-radius:14px;box-shadow:0 12px 24px #47332020}.qc-radiusmenu button{width:100%;border:0;background:transparent;text-align:left;padding:9px;border-radius:9px;font-size:12px}.qc-radiusmenu button:hover,.qc-radiusmenu button.chosen{background:#f8eee6;color:var(--rust);font-weight:700}
        .qc-map{position:relative;isolation:isolate;flex:1;min-height:250px;overflow:hidden;background:#e8e1cf}.qc-map:after{content:'ILLUSTRATION';position:absolute;top:12px;left:13px;font-size:8px;letter-spacing:1.25px;color:#6f705e;background:#f8f5ebc9;padding:5px 7px;border-radius:5px}.qc-map svg{width:100%;height:100%;position:absolute;inset:0}.qc-maptools{position:absolute;z-index:2;top:13px;right:13px;display:grid;background:white;border:1px solid #ded6c7;border-radius:14px;overflow:hidden;box-shadow:0 6px 15px #47332018}.qc-maptools button{width:39px;height:40px;background:transparent;border:0;display:grid;place-items:center}.qc-maptools button+button{border-top:1px solid var(--line)}.qc-maplegend{position:absolute;z-index:2;bottom:18px;left:14px;border-radius:12px;background:#f9f7efdc;padding:8px 10px;font-size:10px;color:#5e685b;display:flex;align-items:center;gap:6px}.qc-current{position:absolute;left:52%;top:55%;width:12px;height:12px;border-radius:99px;background:var(--green);border:3px solid white;box-shadow:0 1px 4px #26392f66}.qc-pin{position:absolute;z-index:2;width:41px;height:49px;background:var(--rust);clip-path:path('M20.5 0 C9.2 0 0 9.2 0 20.5 C0 34 20.5 49 20.5 49 C20.5 49 41 34 41 20.5 C41 9.2 31.8 0 20.5 0Z');display:grid;place-items:start center;padding-top:8px;color:#fff;filter:drop-shadow(0 5px 3px #46372555);transform:translate(-50%,-50%)}.qc-pin span{font-family:Fraunces,serif;font-size:18px}.qc-pin.p1{left:38%;top:43%}.qc-pin.p2{left:76%;top:64%;background:var(--green)}.qc-maplabel{position:absolute;z-index:1;color:#596553;font-family:Fraunces,serif;font-size:12px;background:#eee9d9c9;padding:3px 6px;border-radius:5px}.qc-maplabel.lome{left:45%;top:70%;font-size:19px;color:#45584a}.qc-maplabel.tokoin{left:16%;top:30%}.qc-maplabel.hedzranawoe{right:15%;top:40%}.qc-maplabel.ago{left:21%;bottom:24%}
        .qc-listview{position:absolute;inset:0;background:#f3eee4;padding:55px 16px 15px;overflow:auto}.qc-listtitle{font-family:Fraunces,serif;font-size:23px;margin:0 0 12px}.qc-listitem{width:100%;border:1px solid var(--line);background:#fff;border-radius:15px;padding:13px;margin-bottom:9px;text-align:left}.qc-listitem strong{display:block;font-size:14px}.qc-listitem small{display:block;margin-top:5px;color:var(--muted)}
        .qc-rail{position:relative;z-index:3;margin:-14px 12px 0;border:1px solid #e4dbcc;border-radius:21px 21px 0 0;background:#fffdf8;box-shadow:0 -8px 26px #45382412;overflow:hidden;padding:13px 0 12px}.qc-railhead{display:flex;align-items:center;padding:0 14px 10px;gap:8px}.qc-railtitle{font-family:Fraunces,serif;font-size:17px;letter-spacing:-.2px}.qc-railsub{font-size:10px;color:var(--muted);margin-top:2px}.qc-listtoggle{margin-left:auto;border:0;background:var(--rust);color:white;width:34px;height:34px;border-radius:11px;display:grid;place-items:center}.qc-scroll{display:flex;gap:9px;padding:0 13px 1px;overflow-x:auto;scrollbar-width:none;overscroll-behavior-x:contain}.qc-scroll::-webkit-scrollbar{display:none}.qc-shop{width:222px;min-width:222px;height:91px;border:1px solid var(--line);border-radius:15px;background:#fff;padding:10px;text-align:left;transition:border .2s,transform .2s;overflow:hidden}.qc-shop.selected{border-color:var(--rust);box-shadow:inset 0 0 0 1px var(--rust)}.qc-shop:active{transform:scale(.985)}.qc-shoprow{display:flex;align-items:flex-start;gap:8px}.qc-avatar{flex:0 0 30px;height:30px;border-radius:10px;background:#f6e8dc;color:var(--rust);display:grid;place-items:center;font-family:Fraunces,serif;font-size:16px}.qc-shopname{font-size:12px;font-weight:700;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.qc-shopplace{font-size:10px;color:var(--muted);margin-top:2px;white-space:nowrap;overflow:hidden;text-overflow:ellipsis}.qc-open{margin-left:auto;width:8px;height:8px;background:#398064;border:2px solid #e6f0e7;border-radius:50%;margin-top:4px;flex-shrink:0}.qc-shopfacts{margin-top:9px;display:flex;align-items:center;gap:5px;color:var(--muted);font-size:10px;white-space:nowrap}.qc-shopfacts b{color:var(--green);font-weight:700}.qc-empty{margin:0 14px;padding:18px 12px;border-radius:12px;background:#f7f3eb;color:var(--muted);font-size:12px;text-align:center}
        .qc-bottom{z-index:4;display:flex;justify-content:space-around;align-items:center;height:73px;flex-shrink:0;padding:6px 7px max(7px,env(safe-area-inset-bottom));background:#fffdf8;border-top:1px solid var(--line)}.qc-nav{border:0;background:transparent;min-width:57px;height:54px;display:flex;flex-direction:column;align-items:center;justify-content:center;gap:4px;color:#756d60;border-radius:13px;font-size:9px;font-weight:600}.qc-nav.active{color:var(--rust)}.qc-nav.active svg{stroke-width:2.5}.qc-toast{position:absolute;z-index:10;bottom:82px;left:50%;transform:translateX(-50%);background:#26392f;color:#fff;padding:9px 14px;border-radius:99px;font-size:11px;white-space:nowrap;box-shadow:0 6px 20px #1c241e35}.qc-snap{animation:qc-in .38s ease both}@keyframes qc-in{from{opacity:0;transform:translateY(8px)}to{opacity:1;transform:translateY(0)}}@media(max-height:730px){.qc-head{padding-top:10px;padding-bottom:8px}.qc-map{min-height:180px}.qc-rail{padding-top:9px}.qc-shop{height:82px}.qc-bottom{height:65px}}
      `}</style>
      <style>{`.qc-shop{width:min(286px,calc(100vw - 88px));min-width:min(286px,calc(100vw - 88px))}`}</style>

      <header className="qc-head">
        <div className="qc-brandrow">
          <div className="qc-mark" aria-hidden="true"><Store size={17} strokeWidth={2.5} /></div>
          <div className="qc-wordmark">Biz<span>Ici</span></div>
          <div className="qc-place">AUTOUR DE VOUS<b>Lomé, Togo</b></div>
        </div>
        <div className="qc-searchrow">
          <label className="qc-search">
            <Search size={18} color="#b94f35" />
            <input aria-label="Chercher un produit ou un commerce" value={query} onChange={(event) => setQuery(event.target.value)} placeholder="Cherchez un produit (ex. : jeans bleus)" />
            {query && <button className="qc-clear" onClick={() => setQuery("")} aria-label="Effacer la recherche"><X size={16} /></button>}
          </label>
          <button className={`qc-photo ${photoMode ? "on" : ""}`} onClick={() => { setPhotoMode(!photoMode); setNotice(photoMode ? "" : "Recherche par photo activée"); }} aria-label="Activer la recherche par photo"><Camera size={19} /></button>
        </div>
        <div className="qc-controls">
          <span className="qc-count" aria-label={`${visibleShops.length} commerces affichés`}><Navigation size={12} />{visibleShops.length}</span>
          <div className="qc-filterbar" role="group" aria-label="Filtrer les commerces">
            {(["Tous", "Produits", "Services"] as const).map((item) => (
              <button key={item} className={`qc-filter ${filter === item ? "active" : ""}`} onClick={() => setFilter(item)} aria-pressed={filter === item}>
                {item === "Tous" ? <Compass size={12} /> : item === "Produits" ? <Package size={12} /> : <Scissors size={12} />}{item}
              </button>
            ))}
          </div>
          <div className="qc-radius">
            <button aria-expanded={radiusOpen} onClick={() => setRadiusOpen(!radiusOpen)} aria-label={`Rayon ${radius} kilomètres, modifier`}>{radius} km <ChevronDown size={13} /></button>
            {radiusOpen && <div className="qc-radiusmenu" role="menu" aria-label="Choisir un rayon">{[1, 2, 5, 10].map((km) => <button role="menuitemradio" aria-checked={km === radius} className={km === radius ? "chosen" : ""} key={km} onClick={() => { setRadius(km); setRadiusOpen(false); }}>{km} km {km === radius && <Check size={12} style={{ float: "right" }} />}</button>)}</div>}
          </div>
        </div>
      </header>

      <section className="qc-map qc-snap" aria-label={listMode ? "Liste des commerces à proximité" : "Carte schématique de Lomé"}>
        {!listMode ? (
          <>
            <svg viewBox="0 0 390 500" preserveAspectRatio="xMidYMid slice" role="img" aria-label="Carte schématique illustrée de quartiers de Lomé">
              <rect width="390" height="500" fill="#e9e3d2" />
              <path d="M0 367 C54 341 80 382 137 356 C192 330 214 357 262 336 C310 315 340 348 390 321 L390 500 L0 500Z" fill="#c4d2c5" />
              <path d="M-24 120 C37 145 63 89 122 124 S205 166 255 126 330 110 418 76" fill="none" stroke="#fdfbf5" strokeWidth="16" />
              <path d="M-24 120 C37 145 63 89 122 124 S205 166 255 126 330 110 418 76" fill="none" stroke="#d3c8b1" strokeWidth="1.3" />
              <path d="M22 510 C32 423 83 372 98 310 S105 229 160 194 205 132 197 0" fill="none" stroke="#fdfbf5" strokeWidth="13" />
              <path d="M22 510 C32 423 83 372 98 310 S105 229 160 194 205 132 197 0" fill="none" stroke="#d3c8b1" strokeWidth="1.2" />
              <path d="M387 453 C316 415 289 387 277 330 S292 250 261 206 255 122 285 0" fill="none" stroke="#fdfbf5" strokeWidth="17" />
              <path d="M387 453 C316 415 289 387 277 330 S292 250 261 206 255 122 285 0" fill="none" stroke="#d3c8b1" strokeWidth="1.2" />
              <path d="M7 270 C94 251 144 279 193 256 S291 226 383 253" fill="none" stroke="#fdfbf5" strokeWidth="10" />
              <path d="M7 270 C94 251 144 279 193 256 S291 226 383 253" fill="none" stroke="#d3c8b1" strokeWidth="1" />
              <path d="M71 20 L110 78 91 166 129 235 104 317 M332 20 L302 81 326 168 295 223 334 296 M4 191 L74 203 136 179 196 202 248 180 360 203 M36 413 L101 384 151 403 206 369 272 392 350 357" fill="none" stroke="#d6ceb9" strokeWidth="1.2" />
              <path d="M-8 443 C55 422 70 447 126 425 S205 438 242 412 315 425 398 386" fill="none" stroke="#f4f0e6" strokeWidth="5" />
              <g fill="#d4decf" opacity=".8"><rect x="22" y="157" width="28" height="19" rx="5" /><rect x="224" y="64" width="32" height="18" rx="5" /><rect x="313" y="279" width="28" height="19" rx="5" /><rect x="131" y="316" width="22" height="17" rx="5" /></g>
              <path d="M198 213 C242 244 266 276 276 318" fill="none" stroke="#b94f35" strokeWidth="1.5" strokeDasharray="3 5" opacity=".45" />
            </svg>
            <span className="qc-maplabel tokoin">Tokoin</span><span className="qc-maplabel hedzranawoe">Hédzranawoé</span><span className="qc-maplabel ago">Agoè</span><span className="qc-maplabel lome">Lomé</span>
            <button className="qc-pin p1" aria-label="Marie Fashion, à 32 mètres" onClick={() => setSelectedShop("Marie Fashion")}><span>M</span></button>
            <button className="qc-pin p2" aria-label="Ets Antou & fils, à 505 mètres" onClick={() => setSelectedShop("Ets Antou & fils")}><span>A</span></button>
            <span className="qc-current" title="Vous êtes ici" />
            <div className="qc-maptools"><button aria-label="Zoom avant"><Plus size={18} /></button><button aria-label="Zoom arrière"><Minus size={18} /></button><button aria-label="Centrer sur moi"><LocateFixed size={17} /></button></div>
            <div className="qc-maplegend"><MapPin size={13} color="#b94f35" /> Repères de quartier · non géolocalisés</div>
          </>
        ) : (
          <div className="qc-listview">
            <h2 className="qc-listtitle">À deux pas d’ici</h2>
            {visibleShops.length ? visibleShops.map((shop) => <button className="qc-listitem" key={shop.name} onClick={() => setSelectedShop(shop.name)}><strong>{shop.name}</strong><small>{shop.place} · {shop.distance} · {shop.products} produits</small></button>) : <p className="qc-empty">Aucun commerce dans ce filtre.</p>}
          </div>
        )}
      </section>

      <section className="qc-rail" aria-label="Commerces proches">
        <div className="qc-railhead">
          <div><div className="qc-railtitle">{listMode ? "Liste des commerces" : `${visibleShops.length} commerce${visibleShops.length === 1 ? "" : "s"} · ${radius} km`}</div><div className="qc-railsub">{query ? `Résultats pour « ${query} »` : "Le quartier à portée de pas"}</div></div>
          <button className="qc-listtoggle" aria-label={listMode ? "Afficher la carte" : "Afficher la liste"} aria-pressed={listMode} onClick={() => setListMode(!listMode)}>{listMode ? <Map size={17} /> : <List size={17} />}</button>
        </div>
        {visibleShops.length ? <div className="qc-scroll" role="list">
          {visibleShops.map((shop) => <button className={`qc-shop ${selectedShop === shop.name ? "selected" : ""}`} role="listitem" key={shop.name} onClick={() => setSelectedShop(selectedShop === shop.name ? null : shop.name)} aria-pressed={selectedShop === shop.name}>
            <div className="qc-shoprow"><div className="qc-avatar">{shop.initials}</div><div style={{ minWidth: 0, flex: 1 }}><div className="qc-shopname">{shop.name}</div><div className="qc-shopplace">{shop.place}</div></div><span className="qc-open" title="Ouvert" /></div>
            <div className="qc-shopfacts"><Navigation size={12} color="#b94f35" /><b>{shop.distance}</b><span>·</span><Package size={12} /><span>{shop.products} produits</span></div>
          </button>)}
        </div> : <p className="qc-empty">Rien trouvé ici. Essayez un autre mot ou filtre.</p>}
      </section>

      {notice && <div className="qc-toast" role="status">{notice}</div>}
      <nav className="qc-bottom" aria-label="Navigation principale">
        {navItems.map(({ label, icon: Icon }) => <button key={label} className={`qc-nav ${activeNav === label ? "active" : ""}`} onClick={() => selectNav(label)} aria-current={activeNav === label ? "page" : undefined}><Icon size={20} /><span>{label}</span></button>)}
      </nav>
    </main>
  );
}
