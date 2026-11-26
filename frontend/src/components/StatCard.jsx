import React from 'react';
import { Trash2, CheckCircle2, AlertTriangle, AlertCircle, ArrowUpRight } from "lucide-react";

const config = {
  total: { icon: Trash2, tone: "blue", label: "Total des poubelles", hint: "Capteurs enregistrés" },
  normal: { icon: CheckCircle2, tone: "green", label: "État normal", hint: "Fonctionnement normal" },
  attention: { icon: AlertTriangle, tone: "orange", label: "À surveiller", hint: "Collecte à planifier" },
  full: { icon: AlertCircle, tone: "red", label: "Poubelles pleines", hint: "Intervention requise" }
};

export default function StatCard({ type, value }) {
  const item = config[type]; const Icon = item.icon;
  return <article className="stat-card">
    <div className={`stat-icon ${item.tone}`}><Icon size={21}/></div>
    <div className="stat-label">{item.label}</div>
    <div className="stat-value">{value ?? 0}</div>
    <div className="stat-foot"><span className={`dot ${item.tone}`}/>{item.hint}<ArrowUpRight size={15} className="stat-arrow"/></div>
  </article>;
}