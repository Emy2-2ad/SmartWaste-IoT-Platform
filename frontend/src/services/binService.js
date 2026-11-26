import api from "./api";
import { mockBins } from "../data/mockData";

const USE_MOCK = (import.meta.env.VITE_USE_MOCK ?? "true") === "true";
console.log("MODE MOCK :", USE_MOCK);
console.log("URL API :", api.defaults.baseURL);
export function getStatusFromFill(fill) {
  if (Number(fill) >= 90) return "PLEINE";
  if (Number(fill) >= 70) return "ATTENTION";
  return "NORMAL";
}


function normalizeBin(bin) {
  const fill = Number(
    bin.remplissage ??
    bin.fill_level ??
    bin.fillLevel ??
    bin.fill_percentage ??
    bin.fill ??
    0
  );

  const status = String(
    bin.etat ??
    bin.status ??
    getStatusFromFill(fill)
  ).toUpperCase();

  return {
    ...bin,
    id: String(bin.id ?? bin.bin_id ?? bin.binId ?? "BIN_UNKNOWN"),
    location: bin.location ?? bin.address ?? "Localisation inconnue",
    fill_level: fill,
    distance: Number(bin.distance ?? bin.distance_cm ?? 0),
    status: status,
    latitude: Number(bin.latitude ?? bin.lat),
    longitude: Number(bin.longitude ?? bin.lng ?? bin.lon),
    updated_at: bin.updated_at ?? bin.timestamp ?? null
  };
}


export async function fetchBins() {
  if (USE_MOCK) return mockBins.map(normalizeBin);
  const { data } = await api.get("/bins");
  const list = Array.isArray(data) ? data : (data.bins ?? data.items ?? []);
  return list.map(normalizeBin);
}
export async function fetchMapBins() {
  if (USE_MOCK) return mockBins.map(normalizeBin);

  const { data } = await api.get("/map");
  console.log("DONNÉES BRUTES DE /map :", data);

  const list = Array.isArray(data) ? data : (data.bins ?? data.items ?? []);
  return list.map(normalizeBin);
}


export async function fetchStats() {
  if (USE_MOCK) {
    return {
      total_bins: mockBins.length,
      normal_bins: mockBins.filter(b => b.status === "NORMAL").length,
      attention_bins: mockBins.filter(b => b.status === "ATTENTION").length,
      full_bins: mockBins.filter(b => b.status === "PLEINE").length
    };
  }
  const { data } = await api.get("/stats");
  return data;
}

export async function fetchBinById(id) {
  if (USE_MOCK) return normalizeBin(mockBins.find(bin => bin.id === id) ?? mockBins[0]);
  const { data } = await api.get(`/bins/${encodeURIComponent(id)}`);
  return normalizeBin(data);
}

export const isMockMode = USE_MOCK;