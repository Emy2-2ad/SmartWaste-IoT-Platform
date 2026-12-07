const now = new Date();

export const mockBins = [
  { id: "BIN_001", location: "Place Al Amal", fill_level: 82, distance: 18, status: "ATTENTION", latitude: 30.4278, longitude: -9.5981, updated_at: now.toISOString() },
  { id: "BIN_002", location: "Avenue Hassan II", fill_level: 96, distance: 4, status: "PLEINE", latitude: 30.4202, longitude: -9.5987, updated_at: now.toISOString() },
  { id: "BIN_003", location: "Jardin Olhao", fill_level: 34, distance: 66, status: "NORMAL", latitude: 30.4214, longitude: -9.5928, updated_at: now.toISOString() },
  { id: "BIN_004", location: "Quartier Talborjt", fill_level: 68, distance: 32, status: "ATTENTION", latitude: 30.4219, longitude: -9.5836, updated_at: now.toISOString() },
  { id: "BIN_005", location: "Place des Nations Unies", fill_level: 21, distance: 79, status: "NORMAL", latitude: 30.4188, longitude: -9.5932, updated_at: now.toISOString() },
  { id: "BIN_006", location: "Boulevard Mohammed V", fill_level: 100, distance: 0, status: "PLEINE", latitude: 30.4148, longitude: -9.5972, updated_at: now.toISOString() },
  { id: "BIN_007", location: "Souk El Had", fill_level: 55, distance: 45, status: "NORMAL", latitude: 30.4104, longitude: -9.5796, updated_at: now.toISOString() },
  { id: "BIN_008", location: "Marina d'Agadir", fill_level: 73, distance: 27, status: "ATTENTION", latitude: 30.4254, longitude: -9.6244, updated_at: now.toISOString() }
];

export const mockHistory = [
  { time: "08:00", fill: 38 }, { time: "09:00", fill: 43 },
  { time: "10:00", fill: 49 }, { time: "11:00", fill: 46 },
  { time: "12:00", fill: 58 }, { time: "13:00", fill: 64 },
  { time: "14:00", fill: 69 }, { time: "15:00", fill: 76 },
  { time: "16:00", fill: 82 }
];