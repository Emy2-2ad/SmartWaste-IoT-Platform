import React from 'react';
import { X, MapPin, Radio, Clock3 } from "lucide-react";

export default function BinDetailsModal({ bin, onClose }) {
  if (!bin) return null;
  return <div className="modal-backdrop" onClick={onClose}>
    <section className="details-modal" onClick={e => e.stopPropagation()}>
      <div className="modal-head"><div><span className="eyebrow">DÉTAIL DU CAPTEUR</span><h2>{bin.id}</h2></div><button className="icon-button" onClick={onClose}><X size={19}/></button></div>
      <div className="modal-status"><span className={`status-badge ${String(bin.status).toLowerCase()}`}><i/>{bin.status}</span><span className="muted">Dernière mesure</span></div>
      <div className="modal-fill"><strong>{bin.fill_level}%</strong><span>Niveau de remplissage</span><div className="progress-track"><div className={`progress-fill ${String(bin.status).toLowerCase()}`} style={{width:`${bin.fill_level}%`}}/></div></div>
      <div className="detail-list">
        <div><MapPin/><span>Localisation</span><strong>{bin.location}</strong></div>
        <div><Radio/><span>Distance capteur</span><strong>{bin.distance} cm</strong></div>
        <div><Clock3/><span>Dernière mise à jour</span><strong>{bin.updated_at ? new Date(bin.updated_at).toLocaleString("fr-FR") : "Non disponible"}</strong></div>
      </div>
      <button className="primary-button full-button" onClick={onClose}>Fermer</button>
    </section>
  </div>;
}