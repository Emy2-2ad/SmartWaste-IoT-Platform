
import api from "./api";

export async function fetchMeasurementHistory() {
  const { data } = await api.get("/history/measurements");

  return Array.isArray(data)
    ? data
    : data.items ?? [];
}

export async function fetchAlertHistory() {
  const { data } = await api.get("/history/alerts");

  return Array.isArray(data)
    ? data
    : data.items ?? [];
}
