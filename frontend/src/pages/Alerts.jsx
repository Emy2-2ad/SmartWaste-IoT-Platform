
import React, { useEffect, useState } from "react";
import { RefreshCw, Bell, AlertTriangle, CheckCircle, Clock } from "lucide-react";
import { fetchAlerts } from "../services/alertService";

export default function Alerts() {
  const [alerts, setAlerts] = useState([]);
  const [filter, setFilter] = useState("ALL");
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");

  async function loadAlerts() {
    try {
      setLoading(true);
      setError("");

      const data = await fetchAlerts();
      setAlerts(data);
    } catch (err) {
      console.error("Erreur chargement alertes :", err);
      setError("Impossible de récupérer les alertes depuis le backend.");
    } finally {
      setLoading(false);
    }
  }

  useEffect(() => {
    loadAlerts();
  }, []);

  const filteredAlerts = alerts.filter(alert =>
    filter === "ALL" || alert.status?.toLowerCase() === filter.toLowerCase()
  );

  function getStatusLabel(status) {
    const statuses = {
      nouvelle: "Nouvelle",
      en_cours: "En cours",
      resolue: "Résolue",
      résolue: "Résolue"
    };

    return statuses[status?.toLowerCase()] || status || "Inconnu";
  }

  function formatDate(date) {
    if (!date) return "Date inconnue";

    return new Date(date).toLocaleString("fr-FR", {
      day: "2-digit",
      month: "2-digit",
      year: "numeric",
      hour: "2-digit",
      minute: "2-digit"
    });
  }

  const newCount = alerts.filter(a => a.status?.toLowerCase() === "nouvelle").length;
  const progressCount = alerts.filter(a => a.status?.toLowerCase() === "en_cours").length;
  const resolvedCount = alerts.filter(a => ["resolue", "résolue"].includes(a.status?.toLowerCase())).length;

  return (
    <div className="single-page alerts-page">

      <div className="section-title">
        <div>
          <h3>Smart Alerts System</h3>
          <p>Surveillance et suivi des alertes des poubelles</p>
        </div>

        <button className="outline-button" onClick={loadAlerts}>
          <RefreshCw size={16} />
          Actualiser
        </button>
      </div>

      <div className="stats-grid">
        <div className="panel alert-stat">
          <Bell size={21} />
          <span>Total des alertes</span>
          <strong>{alerts.length}</strong>
        </div>

        <div className="panel alert-stat">
          <AlertTriangle size={21} />
          <span>Nouvelles</span>
          <strong>{newCount}</strong>
        </div>

        <div className="panel alert-stat">
          <Clock size={21} />
          <span>En cours</span>
          <strong>{progressCount}</strong>
        </div>

        <div className="panel alert-stat">
          <CheckCircle size={21} />
          <span>Résolues</span>
          <strong>{resolvedCount}</strong>
        </div>
      </div>

      <section className="panel alerts-panel">
        <div className="panel-heading">
          <div>
            <h2>Liste des alertes</h2>
            <p>Alertes reçues depuis les capteurs</p>
          </div>

          <select
            className="alert-filter"
            value={filter}
            onChange={e => setFilter(e.target.value)}
          >
            <option value="ALL">Toutes les alertes</option>
            <option value="nouvelle">Nouvelles</option>
            <option value="en_cours">En cours</option>
            <option value="resolue">Résolues</option>
          </select>
        </div>

        {loading && <p className="loading-line">Chargement des alertes...</p>}

        {error && <div className="error-banner">{error}</div>}

        {!loading && !error && (
          <div className="alerts-table-wrapper">
            <table className="alerts-table">
              <thead>
                <tr>
                  <th>ID</th>
                  <th>Poubelle</th>
                  <th>Remplissage</th>
                  <th>Type</th>
                  <th>Date et heure</th>
                  <th>Statut</th>
                </tr>
              </thead>

              <tbody>
                {filteredAlerts.map(alert => (
                  <tr key={alert.id}>
                    <td>#{alert.id}</td>

                    <td>
                      <strong>{alert.bin_id}</strong>
                    </td>

                    <td>
                      {alert.fill !== null ? `${alert.fill}%` : "—"}
                    </td>

                    <td>
                      <span className={`alert-type ${alert.alert_type === "PLEINE" ? "full" : "attention"}`}>
                        {alert.alert_type}
                      </span>
                    </td>

                    <td>{formatDate(alert.created_at)}</td>

                    <td>
                      <span className={`alert-status ${alert.status?.toLowerCase()}`}>
                        {getStatusLabel(alert.status)}
                      </span>
                    </td>
                  </tr>
                ))}

                {filteredAlerts.length === 0 && (
                  <tr>
                    <td colSpan="6" className="empty-alerts">
                      Aucune alerte trouvée.
                    </td>
                  </tr>
                )}
              </tbody>
            </table>
          </div>
        )}
      </section>

    </div>
  );
}
