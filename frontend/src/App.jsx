
import React from "react";
import Alerts from "./pages/Alerts";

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

import {
  Area,
  AreaChart,
  CartesianGrid,
  ResponsiveContainer,
  Tooltip,
  XAxis,
  YAxis
} from "recharts";

import Sidebar from "./components/Sidebar";
import Header from "./components/Header";
import StatCard from "./components/StatCard";
import BinTable from "./components/BinTable";
import BinMap from "./components/BinMap";
import BinDetailsModal from "./components/BinDetailsModal";

import {
  fetchMeasurementHistory,
  fetchAlertHistory
} from "./services/historyService";


const pageTitles = {
  overview: "Vue générale",
  bins: "Gestion des poubelles",
  map: "Carte des capteurs",
  alerts: "Smart Alerts",
  history: "Historique & Rapports"
};


export default function App() {
  const [active, setActive] = useState("overview");

  const [bins, setBins] = useState([]);
  const [mapBins, setMapBins] = useState([]);
  const [stats, setStats] = useState({});

  const [history, setHistory] = useState([]);
  const [alertHistory, setAlertHistory] = useState([]);

  const [historyLoading, setHistoryLoading] = useState(false);
  const [historyError, setHistoryError] = useState("");

  const [search, setSearch] = useState("");
  const [filter, setFilter] = useState("ALL");

  const [selectedBin, setSelectedBin] = useState(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  const [lastRefresh, setLastRefresh] = useState(new Date());
  const [mobileOpen, setMobileOpen] = useState(false);


  // Chargement des poubelles, statistiques et carte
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

      // Chargement indépendant des données de la carte
      try {
        const mapData = await fetchMapBins();
        setMapBins(mapData);
      } catch (mapError) {
        console.error("Erreur chargement carte :", mapError);
        setMapBins([]);
      }

    } catch (err) {
      console.error("Erreur chargement données :", err);

      setError(
        err.response?.data?.detail ||
        "Impossible de contacter l'API. Vérifiez que FastAPI est démarré et que l'URL est correcte."
      );

    } finally {
      setLoading(false);
    }
  }, []);


  // Chargement de l'historique des mesures et des alertes
  const loadHistory = useCallback(async () => {
    setHistoryLoading(true);
    setHistoryError("");

    try {
      const [measurementData, alertData] = await Promise.all([
        fetchMeasurementHistory(),
        fetchAlertHistory()
      ]);

      setHistory(measurementData);
      setAlertHistory(alertData);

    } catch (err) {
      console.error("Erreur chargement historique :", err);

      setHistoryError(
        "Impossible de récupérer l'historique depuis le backend."
      );

    } finally {
      setHistoryLoading(false);
    }
  }, []);


  // Préparation des mesures pour le graphique
  const chartHistory = useMemo(() => {
    return [...history]
      .filter(item => item.created_at != null)
      .sort(
        (a, b) =>
          new Date(a.created_at).getTime() -
          new Date(b.created_at).getTime()
      )
      .slice(-30)
      .map(item => ({
        time: new Date(item.created_at).toLocaleTimeString("fr-FR", {
          hour: "2-digit",
          minute: "2-digit"
        }),
        fill: Number(item.remplissage ?? 0)
      }));
  }, [history]);


  // Moyenne des mesures reçues
  const averageFill = useMemo(() => {
    if (history.length === 0) return 0;

    const total = history.reduce(
      (sum, item) => sum + Number(item.remplissage ?? 0),
      0
    );

    return Math.round(total / history.length);
  }, [history]);


  // Chargement initial et actualisation des données
  useEffect(() => {
    loadData();

    const timer = setInterval(loadData, 30000);

    return () => clearInterval(timer);
  }, [loadData]);


  // Chargement de l'historique sur la page d'accueil
  // et lorsque l'utilisateur ouvre la page Historique
  useEffect(() => {
    if (active === "overview" || active === "history") {
      loadHistory();
    }
  }, [active, loadHistory]);


  // Recherche et filtrage des poubelles
  const filteredBins = useMemo(() => {
    return bins.filter(bin => {
      const matchesText = `${bin.id} ${bin.location}`
        .toLowerCase()
        .includes(search.toLowerCase());

      return matchesText &&
        (filter === "ALL" || bin.status === filter);
    });
  }, [bins, search, filter]);


  // Afficher les détails d'une poubelle
  async function openDetails(bin) {
    if (!isMockMode) {
      try {
        setSelectedBin(await fetchBinById(bin.id));
        return;
      } catch {
        setSelectedBin(bin);
        return;
      }
    }

    setSelectedBin(bin);
  }


  // Calcul des statistiques
  const statValues = {
    total: stats.total_bins ?? stats.total ?? bins.length,

    normal:
      stats.normal_bins ??
      stats.normal ??
      bins.filter(b => b.status === "NORMAL").length,

    attention:
      stats.attention_bins ??
      stats.attention ??
      bins.filter(b => b.status === "ATTENTION").length,

    full:
      stats.full_bins ??
      stats.full ??
      bins.filter(b => b.status === "PLEINE").length
  };


  // Exportation CSV
  function exportCsv() {
    const header = [
      "Identifiant",
      "Localisation",
      "Remplissage (%)",
      "Distance (cm)",
      "Etat"
    ];

    const rows = bins.map(b => [
      b.id,
      b.location,
      b.fill_level,
      b.distance,
      b.status
    ]);

    const csv = [header, ...rows]
      .map(row =>
        row
          .map(value =>
            `"${String(value ?? "").replaceAll('"', '""')}"`
          )
          .join(";")
      )
      .join("\n");

    const url = URL.createObjectURL(
      new Blob(["\uFEFF" + csv], {
        type: "text/csv;charset=utf-8;"
      })
    );

    const link = document.createElement("a");
    link.href = url;
    link.download = "smartwaste-poubelles.csv";
    link.click();

    URL.revokeObjectURL(url);
  }


  return (
    <div className="app-shell">

      <div className={`sidebar-holder ${mobileOpen ? "open" : ""}`}>
        <Sidebar
          active={active}
          onNavigate={id => {
            setActive(id);
            setMobileOpen(false);
          }}
        />
      </div>

      {mobileOpen && (
        <button
          className="mobile-scrim"
          onClick={() => setMobileOpen(false)}
          aria-label="Fermer le menu"
        />
      )}

      <main className="main-area">

        <Header
          title={pageTitles[active]}
          onMenu={() => setMobileOpen(true)}
        />

        <div className="page-content">

          {/* Présentation générale */}
          <div className="welcome-row">

            <div>
              <div className="welcome-kicker">
                SUPERVISION EN DIRECT
              </div>

              <h2>
                Bonjour, équipe SmartWaste <span>👋</span>
              </h2>

              <p>
                Voici un aperçu de l'état de votre réseau de poubelles.
              </p>
            </div>

            <div className="welcome-actions">

              <span className="connection-pill">
                <i />
                {isMockMode
                  ? "Mode démonstration"
                  : error
                    ? "API indisponible"
                    : "API connectée"}
              </span>

              <button
                className="outline-button"
                onClick={loadData}
              >
                <RefreshCw size={16} />
                Actualiser
              </button>

            </div>
          </div>


          {/* Erreur de connexion */}
          {error && (
            <div className="error-banner">
              <WifiOff size={18} />

              <div>
                <strong>Connexion au backend impossible</strong>
                <span>
                  {error} Les données affichées peuvent être vides
                  tant que l'API n'est pas disponible.
                </span>
              </div>
            </div>
          )}


          {/* Page Vue générale */}
          {active === "overview" && (
            <>

              <div className="section-title">

                <div>
                  <h3>Indicateurs clés</h3>
                  <p>État global de votre parc de poubelles</p>
                </div>

                <span className="updated-label">
                  <CalendarDays size={15} />
                  Mis à jour à{" "}
                  {lastRefresh.toLocaleTimeString("fr-FR", {
                    hour: "2-digit",
                    minute: "2-digit"
                  })}
                </span>

              </div>


              {/* Cartes statistiques */}
              <div className="stats-grid">

                <StatCard
                  type="total"
                  value={loading ? "—" : statValues.total}
                />

                <StatCard
                  type="normal"
                  value={loading ? "—" : statValues.normal}
                />

                <StatCard
                  type="attention"
                  value={loading ? "—" : statValues.attention}
                />

                <StatCard
                  type="full"
                  value={loading ? "—" : statValues.full}
                />

              </div>


              <div className="content-grid">

                {/* Graphique des mesures réelles */}
                <section className="panel chart-panel">

                  <div className="panel-heading">

                    <div>
                      <h2>Évolution du remplissage</h2>
                      <p>
                        Mesures récentes reçues depuis les capteurs
                      </p>
                    </div>

                    <span className="chart-period">
                      Aujourd'hui
                      <CalendarDays size={14} />
                    </span>

                  </div>


                  <div className="chart-summary">
                    <strong>
                      {historyLoading ? "—" : `${averageFill}%`}
                    </strong>

                    <span>
                      <i />
                      Moyenne des mesures reçues
                    </span>
                  </div>


                  <div className="chart-area">

                    <ResponsiveContainer width="100%" height="100%">

                      <AreaChart
                        data={chartHistory}
                        margin={{
                          top: 8,
                          right: 8,
                          left: -22,
                          bottom: 0
                        }}
                      >

                        <defs>
                          <linearGradient
                            id="fillGradient"
                            x1="0"
                            y1="0"
                            x2="0"
                            y2="1"
                          >
                            <stop
                              offset="0%"
                              stopColor="#16a36a"
                              stopOpacity={0.22}
                            />

                            <stop
                              offset="95%"
                              stopColor="#16a36a"
                              stopOpacity={0.01}
                            />
                          </linearGradient>
                        </defs>


                        <CartesianGrid
                          strokeDasharray="3 5"
                          vertical={false}
                          stroke="#edf0f4"
                        />

                        <XAxis
                          dataKey="time"
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "#98a2b3",
                            fontSize: 11
                          }}
                        />

                        <YAxis
                          domain={[0, 100]}
                          axisLine={false}
                          tickLine={false}
                          tick={{
                            fill: "#98a2b3",
                            fontSize: 11
                          }}
                          tickFormatter={v => `${v}%`}
                        />

                        <Tooltip
                          formatter={v => [
                            `${Number(v).toFixed(1)}%`,
                            "Remplissage"
                          ]}
                          contentStyle={{
                            border: "1px solid #edf0f4",
                            borderRadius: 12,
                            fontSize: 12
                          }}
                        />

                        <Area
                          type="monotone"
                          dataKey="fill"
                          stroke="#16a36a"
                          strokeWidth={2.5}
                          fill="url(#fillGradient)"
                          activeDot={{
                            r: 5,
                            strokeWidth: 0
                          }}
                        />

                      </AreaChart>

                    </ResponsiveContainer>

                  </div>


                  <div className="chart-note">
                    <Activity size={15} />
                    Données provenant de l'historique réel de l'API.
                  </div>

                </section>


                <BinMap bins={mapBins} />

              </div>

            </>
          )}


          {/* Gestion des poubelles */}
          {(active === "overview" || active === "bins") && (

            <div className="table-section">

              <div className="section-title">

                <div>
                  <h3>
                    {active === "overview"
                      ? "Surveillance des poubelles"
                      : "Parc de poubelles"}
                  </h3>

                  <p>
                    {active === "overview"
                      ? "Les dernières informations reçues des capteurs"
                      : "Recherchez et filtrez les poubelles enregistrées"}
                  </p>
                </div>


                {active === "bins" && (
                  <button
                    className="outline-button"
                    onClick={exportCsv}
                  >
                    <Download size={16} />
                    Exporter CSV
                  </button>
                )}

              </div>


              {loading && (
                <div className="loading-line">
                  Chargement des données…
                </div>
              )}


              <BinTable
                bins={filteredBins}
                onSelect={openDetails}
                search={search}
                onSearch={setSearch}
                filter={filter}
                onFilter={setFilter}
                compact={active === "overview"}
              />


              {active === "overview" && (
                <button
                  className="text-link"
                  onClick={() => setActive("bins")}
                >
                  Voir toutes les poubelles
                  <ArrowUpRight size={15} />
                </button>
              )}

            </div>

          )}


          {/* Page Carte */}
          {active === "map" && (

            <div className="single-page">

              <BinMap bins={mapBins} />

              <div className="map-help">
                Les marqueurs sont colorés selon l'état de chaque poubelle.
                Cliquez sur un marqueur pour afficher ses informations.
              </div>

            </div>

          )}


          {/* Page Smart Alerts */}
          {active === "alerts" && <Alerts />}


          {/* Page Historique et Rapports */}
          {active === "history" && (

            <div className="single-page">


              {/* Historique des mesures */}
              <section className="panel history-panel">

                <div className="panel-heading">

                  <div>
                    <h2>Historique des mesures</h2>
                    <p>
                      Mesures réelles reçues depuis les capteurs
                    </p>
                  </div>

                  <button
                    className="outline-button"
                    onClick={loadHistory}
                    disabled={historyLoading}
                  >
                    <RefreshCw size={16} />
                    Actualiser
                  </button>

                </div>


                {historyLoading && (
                  <p className="loading-line">
                    Chargement de l'historique...
                  </p>
                )}


                {historyError && (
                  <div className="error-banner">
                    {historyError}
                  </div>
                )}


                {!historyLoading && !historyError && (

                  <div className="history-list">

                    {history.map(item => {

                      const date = new Date(item.created_at);
                      const fill = Number(item.remplissage ?? 0);

                      return (

                        <div
                          className="history-row"
                          key={item.id}
                        >

                          <span>
                            {date.toLocaleString("fr-FR", {
                              day: "2-digit",
                              month: "2-digit",
                              hour: "2-digit",
                              minute: "2-digit"
                            })}
                          </span>

                          <strong>{item.bin_id}</strong>

                          <div className="progress-track">

                            <div
                              className="progress-fill normal"
                              style={{
                                width: `${Math.min(
                                  100,
                                  Math.max(0, fill)
                                )}%`
                              }}
                            />

                          </div>

                          <strong>
                            {fill.toFixed(1)}%
                          </strong>

                          <span className="history-tag">
                            {item.etat}
                          </span>

                        </div>

                      );

                    })}


                    {history.length === 0 && (
                      <p className="empty-alerts">
                        Aucune mesure enregistrée.
                      </p>
                    )}

                  </div>

                )}

              </section>


              {/* Historique des alertes */}
              <section className="panel history-panel">

                <div className="panel-heading">

                  <div>
                    <h2>Historique des alertes</h2>
                    <p>
                      Alertes enregistrées par le système
                    </p>
                  </div>

                </div>


                {historyLoading && (
                  <p className="loading-line">
                    Chargement des alertes...
                  </p>
                )}


                {!historyLoading && !historyError && (

                  <div className="alerts-table-wrapper">

                    <table className="alerts-table">

                      <thead>
                        <tr>
                          <th>ID</th>
                          <th>Poubelle</th>
                          <th>Type</th>
                          <th>Message</th>
                          <th>Date</th>
                          <th>Statut</th>
                        </tr>
                      </thead>


                      <tbody>

                        {alertHistory.map(alert => (

                          <tr key={alert.id}>

                            <td>#{alert.id}</td>

                            <td>{alert.bin_id}</td>

                            <td>{alert.alert_type}</td>

                            <td>{alert.message}</td>

                            <td>
                              {new Date(
                                alert.created_at
                              ).toLocaleString("fr-FR")}
                            </td>

                            <td>{alert.status}</td>

                          </tr>

                        ))}


                        {alertHistory.length === 0 && (
                          <tr>
                            <td colSpan="6">
                              Aucune alerte enregistrée.
                            </td>
                          </tr>
                        )}

                      </tbody>

                    </table>

                  </div>

                )}

              </section>

            </div>

          )}


          {/* Pied de page */}
          <footer className="footer">

            <span>
              © 2026 SmartWaste. Plateforme intelligente de supervision
              des déchets urbains.
            </span>

            <span>
              <i />
              Système de supervision
            </span>

          </footer>

        </div>

      </main>


      <BinDetailsModal
        bin={selectedBin}
        onClose={() => setSelectedBin(null)}
      />

    </div>
  );
}
