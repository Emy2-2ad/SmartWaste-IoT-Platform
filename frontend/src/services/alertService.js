
import api from "./api";

export async function fetchAlerts() {
  const { data } = await api.get("/alerts");

  const alerts = Array.isArray(data)
    ? data
    : data.alerts ?? data.items ?? [];

  return alerts.map(alert => {
    // Récupérer le pourcentage réel entre parenthèses
    const match = alert.message?.match(/\((\d+(?:\.\d+)?)%\)/);
    const fill = match ? Number(match[1]) : null;

    return {
      id: alert.id,
      bin_id: alert.bin_id,
      fill,
      alert_type:
        alert.alert_type === "FULL"
          ? "PLEINE"
          : alert.alert_type,
      message: alert.message,
      created_at: alert.created_at,
      status: alert.status
    };
  });
}
