"""
Tests unitaires du consumer SmartWaste.

consumer.py ne peut pas etre importe directement (il se connecte a RabbitMQ
des l'import). On extrait donc uniquement les fonctions pures
(classify_bin, detect_alert, validate_data) sans executer le reste du fichier
et sans le modifier.
"""
import ast
import math
from pathlib import Path

import pytest

CONSUMER_PATH = Path(__file__).resolve().parent.parent / "consumer.py"
FONCTIONS = {"classify_bin", "detect_alert", "validate_data"}


def charger_fonctions():
    source = CONSUMER_PATH.read_text(encoding="utf-8-sig")
    arbre = ast.parse(source)
    noeuds = [
        n for n in arbre.body
        if isinstance(n, ast.FunctionDef) and n.name in FONCTIONS
    ]
    module = ast.Module(body=noeuds, type_ignores=[])
    espace = {"math": math}
    exec(compile(module, str(CONSUMER_PATH), "exec"), espace)
    return espace


_f = charger_fonctions()
classify_bin = _f["classify_bin"]
detect_alert = _f["detect_alert"]
validate_data = _f["validate_data"]


# ---------- classify_bin : seuils NORMAL < 80 <= ATTENTION < 90 <= PLEINE ----------

@pytest.mark.parametrize("remplissage, attendu", [
    (0, "NORMAL"),
    (50, "NORMAL"),
    (79.99, "NORMAL"),
    (80, "ATTENTION"),
    (85, "ATTENTION"),
    (89.99, "ATTENTION"),
    (90, "PLEINE"),
    (98.01, "PLEINE"),
    (100, "PLEINE"),
])
def test_classify_bin(remplissage, attendu):
    assert classify_bin(remplissage) == attendu


# ---------- detect_alert ----------

def test_pas_alerte_si_normal():
    assert detect_alert(50) is None
    assert detect_alert(79.99) is None


def test_alerte_attention():
    type_alerte, message = detect_alert(85)
    assert type_alerte == "ATTENTION"
    assert "85.00" in message


def test_alerte_pleine():
    type_alerte, message = detect_alert(95)
    assert type_alerte == "FULL"
    assert "95.00" in message


# ---------- validate_data : message valide ----------

def test_validate_data_valide():
    data = {"id": "BIN_001", "distance": 1.99, "remplissage": 98.01, "etat": "PLEINE"}
    assert validate_data(data) == (1.99, 98.01)


def test_validate_data_accepte_nombres_en_texte():
    data = {"id": "BIN_001", "distance": "10", "remplissage": "90"}
    assert validate_data(data) == (10.0, 90.0)


def test_validate_data_etat_facultatif():
    data = {"id": "BIN_001", "distance": 10, "remplissage": 90}
    assert validate_data(data) == (10.0, 90.0)


# ---------- validate_data : messages invalides (doivent etre rejetes) ----------

@pytest.mark.parametrize("data", [
    "pas un dict",
    [1, 2, 3],
    None,
    {"distance": 10, "remplissage": 50},                      # id manquant
    {"id": "BIN_001", "remplissage": 50},                     # distance manquante
    {"id": "BIN_001", "distance": 10},                        # remplissage manquant
    {"id": "", "distance": 10, "remplissage": 50},            # id vide
    {"id": "   ", "distance": 10, "remplissage": 50},         # id blanc
    {"id": 123, "distance": 10, "remplissage": 50},           # id non texte
    {"id": "BIN_001", "distance": "abc", "remplissage": 50},  # non numerique
    {"id": "BIN_001", "distance": 10, "remplissage": None},   # None
    {"id": "BIN_001", "distance": -5, "remplissage": 50},     # distance negative
    {"id": "BIN_001", "distance": 10, "remplissage": 101},    # > 100
    {"id": "BIN_001", "distance": 10, "remplissage": -1},     # < 0
    {"id": "BIN_001", "distance": float("nan"), "remplissage": 50},
    {"id": "BIN_001", "distance": float("inf"), "remplissage": 50},
    {"id": "BIN_001", "distance": 10, "remplissage": float("nan")},
])
def test_validate_data_rejette_invalide(data):
    with pytest.raises(ValueError):
        validate_data(data)
