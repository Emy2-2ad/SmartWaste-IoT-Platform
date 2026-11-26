
import React from "react";
import {
  MapContainer,
  TileLayer,
  Marker,
  Popup,
  ZoomControl
} from "react-leaflet";
import L from "leaflet";
import "leaflet/dist/leaflet.css";

const icons = {
  NORMAL: new L.DivIcon({
    className: "map-pin normal-pin",
    html: "<span></span>",
    iconSize: [18, 18],
    iconAnchor: [9, 9]
  }),
  ATTENTION: new L.DivIcon({
    className: "map-pin attention-pin",
    html: "<span></span>",
    iconSize: [18, 18],
    iconAnchor: [9, 9]
  }),
  PLEINE: new L.DivIcon({
    className: "map-pin pleine-pin",
    html: "<span></span>",
    iconSize: [18, 18],
    iconAnchor: [9, 9]
  })
};

export default function BinMap({ bins = [] }) {
  const located = bins.filter(
    (b) =>
      Number.isFinite(Number(b.latitude)) &&
      Number.isFinite(Number(b.longitude)) &&
      Number(b.latitude) !== 0 &&
      Number(b.longitude) !== 0
  );

  return (
    <section className="panel map-panel">
      <div className="panel-heading">
        <div>
          <h2>Carte des capteurs</h2>
          <p>Localisation géographique des poubelles</p>
        </div>
        <span className="map-live">
          <i /> Positions GPS
        </span>
      </div>

      <div className="map-wrap">
        <MapContainer
          center={[30.421, -9.598]}
          zoom={13}
          scrollWheelZoom={true}
          zoomControl={false}
          style={{ height: "100%", width: "100%" }}
        >
          <ZoomControl position="topright" />

          <TileLayer
            attribution='&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            url="https://{s}.tile.openstreetmap.org/{z}/{x}/{y}.png"
          />

          {located.map((bin) => (
            <Marker
              key={bin.id}
              position={[
                Number(bin.latitude),
                Number(bin.longitude)
              ]}
              icon={icons[bin.status] || icons.NORMAL}
            >
              <Popup>
                <strong>{bin.id}</strong>
                <br />
                {bin.location}
                <br />
               Remplissage : {bin.fill_level ?? bin.remplissage ?? 0}%
               <br />
                 État : {bin.status ?? bin.etat ?? "Inconnu"}
              </Popup>
            </Marker>
          ))}
        </MapContainer>

        {!located.length && (
          <div className="map-empty">
            Aucune coordonnée GPS disponible.
          </div>
        )}
      </div>

      <div className="map-legend">
        <span><i className="legend-dot normal" />Normal</span>
        <span><i className="legend-dot attention" />Attention</span>
        <span><i className="legend-dot pleine" />Pleine</span>
      </div>
    </section>
  );
}
