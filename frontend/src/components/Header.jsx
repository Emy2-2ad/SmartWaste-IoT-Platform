import React from 'react';
import { Bell, Search, Menu } from "lucide-react";

export default function Header({ title, onMenu }) {
  return <header className="topbar">
    <button className="mobile-menu icon-button" onClick={onMenu} aria-label="Ouvrir le menu"><Menu size={20}/></button>
    <div><div className="breadcrumb">SmartWaste <span>/</span> {title}</div><h1>{title}</h1></div>
    <div className="top-actions">
      <div className="search-box"><Search size={17}/><span>Supervision urbaine</span></div>
      <button className="icon-button notification" aria-label="Notifications"><Bell size={19}/><i/></button>
      <div className="top-avatar">MW</div>
    </div>
  </header>;
}