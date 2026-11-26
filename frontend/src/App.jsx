import React from "react";
import {
  fetchBins,
  fetchStats,
  fetchBinById,
  fetchMapBins,
  isMockMode
} from "./services/binService";
import {
  RefreshCw,
  WifiOff,
  CalendarDays,
  Download,
  ArrowUpRight,
  Activity
} from "lucide-react";
import { useCallback, useEffect, useMemo, useState } from "react";
import { Area, AreaChart, CartesianGrid, ResponsiveContainer, Tooltip, XAxis, YAxis } from "recharts";
import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import StatCard from "./components/StatCard";
import BinTable from "./components/BinTable";
import BinMap from "./components/BinMap";
import BinDetailsModal from "./components/BinDetailsModal";
import { mockHistory } from "./data/mockData";

const pageTitles = { overview: "Vue générale", bins: "Gestion des poubelles", map: "Carte des capteurs", analytics: "Analyses & historique" };

export default function App() {
  const [active, setActive] = useState("overview");
  const [bins, setBins] = useState([]);
  const [mapBins, setMapBins] = useState([]);
  const [stats, setStats] = useState({});
  const [history] = useState(mockHistory);
  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");
  const [selectedBin, setSelectedBin] = useState(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [mobileOpen, setMobileOpen] = useState(false);

  const loadData = useCallback(async () => {
  setLoading(true);
  setError("");

  try {
    const [binData, statsData] = await Promise.all([
      fetchBins(),
      fetchStats()
    ]);

    setBins(binData);
    setStats(statsData);
    setLastRefresh(new Date());

    // Récupération indépendante des données de la carte
    try {
      const mapData = await fetchMapBins();
      setMapBins(mapData);
    } catch (mapError) {
      console.error("Erreur chargement carte :", mapError);
      setMapBins([]);
    }

  } catch (err) {
    setError(
      err.response?.data?.detail ||
      "Impossible de contacter l'API. Vérifiez que FastAPI est démarré et que l'URL est correcte."
    );
  } finally {
    setLoading(false);
  }
}, []);
  useEffect(() => { loadData(); const timer = setInterval(loadData, 30000); return () => clearInterval(timer); }, [loadData]);

  const filteredBins = useMemo(() => bins.filter(bin => {
    const matchesText = `${bin.id} ${bin.location}`.toLowerCase().includes(search.toLowerCase());
    return matchesText && (filter === "ALL" || bin.status === filter);
  }), [bins, search, filter]);

  async function openDetails(bin) {
    if (!isMockMode) {
      try { setSelectedBin(await fetchBinById(bin.id)); return; }
      catch { setSelectedBin(bin); return; }
    }
    setSelectedBin(bin);
  }

  const statValues = {
    total: stats.total_bins ?? stats.total ?? bins.length,
    normal: stats.normal_bins ?? stats.normal ?? bins.filter(b => b.status === "NORMAL").length,
    attention: stats.attention_bins ?? stats.attention ?? bins.filter(b => b.status === "ATTENTION").length,
    full: stats.full_bins ?? stats.full ?? bins.filter(b => b.status === "PLEINE").length
  };

  function exportCsv() {
    const header = ["Identifiant","Localisation","Remplissage (%)","Distance (cm)","Etat"];
    const rows = bins.map(b => [b.id,b.location,b.fill_level,b.distance,b.status]);
    const csv = [header,...rows].map(row => row.map(value => `"${String(value ?? "").replaceAll('"','""')}"`).join(";")).join("\n");
    const url = URL.createObjectURL(new Blob(["\uFEFF"+csv], {type:"text/csv;charset=utf-8;"}));
    const link = document.createElement("a"); link.href = url; link.download = "smartwaste-poubelles.csv"; link.click(); URL.revokeObjectURL(url);
  }

  return <div className="app-shell">
    <div className={`sidebar-holder ${mobileOpen ? "open" : ""}`}><Sidebar active={active} onNavigate={id => {setActive(id);setMobileOpen(false);}}/></div>
    {mobileOpen && <button className="mobile-scrim" onClick={()=>setMobileOpen(false)} aria-label="Fermer le menu"/>}
    <main className="main-area">
      <Header title={pageTitles[active]} onMenu={()=>setMobileOpen(true)}/>
      <div className="page-content">
        <div className="welcome-row">
          <div><div className="welcome-kicker">SAMEDI 21 NOVEMBRE 2026 <span>•</span> SUPERVISION EN DIRECT</div><h2>Bonjour, équipe SmartWaste <span>👋</span></h2><p>Voici un aperçu de l'état de votre réseau de poubelles.</p></div>
          <div className="welcome-actions"><span className="connection-pill"><i/>{isMockMode ? "Mode démonstration" : error ? "API indisponible" : "API connectée"}</span><button className="outline-button" onClick={loadData}><RefreshCw size={16}/> Actualiser</button></div>
        </div>

        {error && <div className="error-banner"><WifiOff size={18}/><div><strong>Connexion au backend impossible</strong><span>{error} Les données affichées peuvent être vides tant que l'API n'est pas disponible.</span></div></div>}

        {(active === "overview" || active === "analytics") && <>
          <div className="section-title"><div><h3>Indicateurs clés</h3><p>État global de votre parc de poubelles</p></div><span className="updated-label"><CalendarDays size={15}/> Mis à jour à {lastRefresh.toLocaleTimeString("fr-FR",{hour:"2-digit",minute:"2-digit"})}</span></div>
          <div className="stats-grid">
            <StatCard type="total" value={loading ? "—" : statValues.total}/>
            <StatCard type="normal" value={loading ? "—" : statValues.normal}/>
            <StatCard type="attention" value={loading ? "—" : statValues.attention}/>
            <StatCard type="full" value={loading ? "—" : statValues.full}/>
          </div>
          <div className="content-grid">
            <section className="panel chart-panel">
              <div className="panel-heading"><div><h2>Évolution du remplissage</h2><p>Niveau moyen de remplissage au fil de la journée</p></div><span className="chart-period">Aujourd'hui <CalendarDays size={14}/></span></div>
              <div className="chart-summary"><strong>82%</strong><span><i/> Tendance de démonstration</span></div>
              <div className="chart-area"><ResponsiveContainer width="100%" height="100%"><AreaChart data={history} margin={{top:8,right:8,left:-22,bottom:0}}><defs><linearGradient id="fillGradient" x1="0" y1="0" x2="0" y2="1"><stop offset="0%" stopColor="#16a36a" stopOpacity={0.22}/><stop offset="95%" stopColor="#16a36a" stopOpacity={0.01}/></linearGradient></defs><CartesianGrid strokeDasharray="3 5" vertical={false} stroke="#edf0f4"/><XAxis dataKey="time" axisLine={false} tickLine={false} tick={{fill:"#98a2b3",fontSize:11}}/><YAxis domain={[0,100]} axisLine={false} tickLine={false} tick={{fill:"#98a2b3",fontSize:11}} tickFormatter={v=>`${v}%`}/><Tooltip formatter={v=>[`${v}%`,"Remplissage"]} contentStyle={{border:"1px solid #edf0f4",borderRadius:12,fontSize:12}}/><Area type="monotone" dataKey="fill" stroke="#16a36a" strokeWidth={2.5} fill="url(#fillGradient)" activeDot={{r:5,strokeWidth:0}}/></AreaChart></ResponsiveContainer></div>
              <div className="chart-note"><Activity size={15}/> Données de démonstration à remplacer par l'historique réel de l'API.</div>
            </section>
           <BinMap bins={mapBins}/>
          </div>
        </>}

        {(active === "overview" || active === "bins") && <div className="table-section">
          <div className="section-title"><div><h3>{active === "overview" ? "Surveillance des poubelles" : "Parc de poubelles"}</h3><p>{active === "overview" ? "Les dernières informations reçues des capteurs" : "Recherchez et filtrez les poubelles enregistrées"}</p></div>{active === "bins" && <button className="outline-button" onClick={exportCsv}><Download size={16}/> Exporter CSV</button>}</div>
          {loading && <div className="loading-line">Chargement des données…</div>}
          <BinTable bins={filteredBins} onSelect={openDetails} search={search} onSearch={setSearch} filter={filter} onFilter={setFilter} compact={active === "overview"}/>
          {active === "overview" && <button className="text-link" onClick={()=>setActive("bins")}>Voir toutes les poubelles <ArrowUpRight size={15}/></button>}
        </div>}

        {active === "map" && (
  <div className="single-page">
    <BinMap bins={mapBins}/>
    <div className="map-help">
      Les marqueurs sont colorés selon l'état de chaque poubelle.
      Cliquez sur un marqueur pour afficher ses informations.
    </div>
  </div>
)}
        {active === "analytics" && <div className="single-page"><section className="panel history-panel"><div className="panel-heading"><div><h2>Historique des mesures</h2><p>Exemple de relevés horaires — à connecter à l'endpoint historique du backend</p></div></div><div className="history-list">{history.map((item,i)=><div className="history-row" key={item.time}><span>{item.time}</span><div className="progress-track"><div className="progress-fill normal" style={{width:`${item.fill}%`}}/></div><strong>{item.fill}%</strong><span className="history-tag">{i===history.length-1?"Dernière mesure":"Mesure enregistrée"}</span></div>)}</div></section></div>}
        <footer className="footer"><span>© 2026 SmartWaste. Plateforme intelligente de supervision des déchets urbains.</span><span><i/> Système de supervision</span></footer>
      </div>
    </main>
    <BinDetailsModal bin={selectedBin} onClose={()=>setSelectedBin(null)}/>
  </div>;
}