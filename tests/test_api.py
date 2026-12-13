"""
Tests de l'API SmartWaste (lecture seule : uniquement des requetes GET).

Prerequis : les conteneurs Docker tournent (API sur http://localhost:8000).
Adresse modifiable avec la variable d'environnement API_URL.
"""
import os

import pytest
import requests

API_URL = os.getenv("API_URL", "http://localhost:8000").rstrip("/")
ETATS_VALIDES = {"NORMAL", "ATTENTION", "PLEINE"}
TIMEOUT = 10


def get(chemin, **params):
    return requests.get(API_URL + chemin, params=params, timeout=TIMEOUT)


@pytest.fixture(scope="session", autouse=True)
def api_disponible():
    try:
        requests.get(API_URL + "/", timeout=5)
    except requests.exceptions.RequestException:
        pytest.skip("API injoignable sur " + API_URL + " (conteneurs lances ?)")


@pytest.fixture(scope="module")
def bins():
    r = get("/bins")
    assert r.status_code == 200
    return r.json()


# ---------- Accueil et base de donnees ----------

def test_accueil():
    r = get("/")
    assert r.status_code == 200
    data = r.json()
    assert "SmartWaste" in data["message"]
    assert data["documentation"] == "/docs"


def test_sante_base_de_donnees():
    r = get("/health/db")
    assert r.status_code == 200
    data = r.json()
    assert data["status"] == "connected"
    assert data["database"]


# ---------- /bins ----------

def test_bins_est_une_liste_non_vide(bins):
    assert isinstance(bins, list)
    assert len(bins) > 0


def test_bins_champs_obligatoires(bins):
    champs = {"id", "latitude", "longitude", "location",
              "distance", "remplissage", "etat", "created_at"}
    for b in bins:
        assert champs <= set(b.keys()), "champs manquants pour " + str(b.get("id"))


def test_bins_valeurs_coherentes(bins):
    for b in bins:
        if b["remplissage"] is not None:
            assert 0 <= b["remplissage"] <= 100, b["id"]
        if b["distance"] is not None:
            assert b["distance"] >= 0, b["id"]
        if b["etat"] is not None:
            assert b["etat"] in ETATS_VALIDES, b["id"]


def test_bins_identifiants_uniques(bins):
    ids = [b["id"] for b in bins]
    assert len(ids) == len(set(ids))


def test_bin_001_existe(bins):
    assert "BIN_001" in {b["id"] for b in bins}


# ---------- /bins/{id} ----------

def test_bin_par_id_correspond_a_la_liste(bins):
    r = get("/bins/BIN_001")
    assert r.status_code == 200
    assert r.json()["id"] == "BIN_001"


def test_bin_inexistant_renvoie_404():
    r = get("/bins/BIN_QUI_N_EXISTE_PAS")
    assert r.status_code == 404


# ---------- /stats ----------

def test_stats_coherentes_avec_bins(bins):
    s = get("/stats").json()
    assert s["total_poubelles"] == len(bins)
    assert s["normal"] == sum(1 for b in bins if b["etat"] == "NORMAL")
    assert s["attention"] == sum(1 for b in bins if b["etat"] == "ATTENTION")
    assert s["pleine"] == sum(1 for b in bins if b["etat"] == "PLEINE")
    assert s["normal"] + s["attention"] + s["pleine"] <= s["total_poubelles"]
    assert 0 <= s["remplissage_moyen"] <= 100


# ---------- /map ----------

def test_map_contient_les_memes_poubelles(bins):
    r = get("/map")
    assert r.status_code == 200
    assert {m["id"] for m in r.json()} == {b["id"] for b in bins}


# ---------- /alerts ----------

def test_alertes_liste_et_champs():
    r = get("/alerts")
    assert r.status_code == 200
    alertes = r.json()
    assert isinstance(alertes, list)
    for a in alertes:
        assert {"id", "bin_id", "alert_type", "message",
                "created_at", "status"} <= set(a.keys())
        assert a["status"] in {"nouvelle", "en_cours", "resolue"}


def test_alertes_filtre_statut_invalide_refuse():
    assert get("/alerts", status="n_importe_quoi").status_code == 422


def test_alertes_filtre_par_poubelle():
    for a in get("/alerts", bin_id="BIN_001").json():
        assert a["bin_id"] == "BIN_001"


# ---------- /history/measurements ----------

def test_historique_respecte_la_limite():
    r = get("/history/measurements", limit=5)
    assert r.status_code == 200
    assert len(r.json()) <= 5


def test_historique_limite_invalide_refusee():
    assert get("/history/measurements", limit=0).status_code == 422
    assert get("/history/measurements", limit=999999).status_code == 422


def test_historique_filtre_par_poubelle():
    for m in get("/history/measurements", bin_id="BIN_001", limit=20).json():
        assert m["bin_id"] == "BIN_001"
