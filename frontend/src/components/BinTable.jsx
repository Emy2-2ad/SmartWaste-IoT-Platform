
import React from 'react';
import { Search, SlidersHorizontal, ChevronRight, MapPin } from "lucide-react";
function StatusBadge({ status }) {
  const normalized = String(status || "INCONNU").toUpperCase();

  return (
    <span className={`status-badge ${normalized.toLowerCase()}`}>
      <i />
      {normalized}
    </span>
  );
}

export default function BinTable({
  bins = [],
  onSelect,
  search,
  onSearch,
  filter,
  onFilter,
  compact = false
}) {

  return (
    <section className="panel table-panel">
      <div className="panel-heading">
        <div>
          <h2>{compact ? "État des poubelles" : "Toutes les poubelles"}</h2>
          <p>Suivez le niveau de remplissage de chaque capteur</p>
        </div>

        <div className="table-tools">
          <label className="table-search">
            <Search size={16} />
            <input
              value={search}
              onChange={e => onSearch(e.target.value)}
              placeholder="Rechercher..."
            />
          </label>

          <label className="filter-select">
            <SlidersHorizontal size={15} />
            <select
              value={filter}
              onChange={e => onFilter(e.target.value)}
            >
              <option value="ALL">Tous les états</option>
              <option value="NORMAL">Normal</option>
              <option value="ATTENTION">Attention</option>
              <option value="PLEINE">Pleine</option>
            </select>
          </label>
        </div>
      </div>

      <div className="table-scroll">
        <table>
          <thead>
            <tr>
              <th>IDENTIFIANT</th>
              <th>LOCALISATION</th>
              <th>REMPLISSAGE</th>
              <th>DISTANCE CAPTEUR</th>
              <th>ÉTAT</th>
              <th></th>
            </tr>
          </thead>

          <tbody>
            {bins.length ? (
              bins.slice(0, compact ? 5 : undefined).map(bin => {
                const fill = Number(
                  bin.fill_level ?? bin.remplissage ?? 0
                );

                const status = String(
                  bin.status ?? bin.etat ?? "INCONNU"
                ).toUpperCase();

                return (
                  <tr
                    key={bin.id}
                    onClick={() => onSelect?.(bin)}
                    className="clickable-row"
                  >
                    <td>
                      <strong className="bin-id">{bin.id}</strong>
                    </td>

                    <td>
                      <span className="location-cell">
                        <MapPin size={14} />
                        {bin.location ?? "Localisation inconnue"}
                      </span>
                    </td>

                    <td>
                      <div className="fill-cell">
                        <div className="progress-track">
                          <div
                            className={`progress-fill ${status.toLowerCase()}`}
                            style={{
                              width: `${Math.min(100, Math.max(0, fill))}%`
                            }}
                          />
                        </div>
                        <strong>{fill}%</strong>
                      </div>
                    </td>

                    <td>{bin.distance ?? 0} cm</td>

                    <td>
                      <StatusBadge status={status} />
                    </td>

                    <td>
                      <ChevronRight size={17} className="row-chevron" />
                    </td>
                  </tr>
                );
              })
            ) : (
              <tr>
                <td colSpan="6" className="empty-state">
                  Aucune poubelle ne correspond à votre recherche.
                </td>
              </tr>
            )}
          </tbody>
        </table>
      </div>

      {!compact && (
        <div className="table-footer">
          Affichage de {bins.length} poubelle(s)
          <span>Cliquer sur une ligne pour voir les détails</span>
        </div>
      )}
    </section>
  );
}
