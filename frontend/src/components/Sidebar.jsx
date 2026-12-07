
import React from 'react';
import {
  LayoutDashboard,
  Trash2,
  MapPinned,
  Activity,
  Recycle,
  Bell,
  History
} from "lucide-react";

const links = [
  { id: "overview", label: "Vue générale", icon: LayoutDashboard },
  { id: "bins", label: "Gestion des poubelles", icon: Trash2 },
  { id: "map", label: "Carte des capteurs", icon: MapPinned },
  { id: "alerts", label: "Smart Alerts", icon: Bell },
  { id: "history", label: "Historique & Rapports", icon: History }
];

export default function Sidebar({ active, onNavigate }) {
  return (
    <aside className="sidebar">
      <div className="brand">
        <div className="brand-icon">
          <Recycle size={24} />
        </div>
        <div>
          <strong>SmartWaste</strong>
          <span>SMART CITY PLATFORM</span>
        </div>
      </div>

      <div className="side-label">MENU PRINCIPAL</div>

      <nav className="nav-list">
        {links.map(item => {
          const Icon = item.icon;

          return (
            <button
              key={item.id}
              className={`nav-link ${active === item.id ? "active" : ""}`}
              onClick={() => onNavigate(item.id)}
            >
              <Icon size={19} />
              <span>{item.label}</span>
            </button>
          );
        })}
      </nav>

      <div className="sidebar-bottom">
        <div className="eco-card">
          <div className="eco-icon">
            <Recycle size={18} />
          </div>
          <strong>Une ville plus propre</strong>
          <p>
            Des données intelligentes pour une gestion durable des déchets.
          </p>
        </div>

        <div className="profile">
          <div className="avatar">SW</div>
          <div>
            <strong>Administrateur</strong>
            <span>Équipe SmartWaste</span>
          </div>
        </div>
      </div>
    </aside>
  );
}
