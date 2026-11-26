
import os
import time
import threading
import requests
import psycopg2

from dotenv import load_dotenv
from psycopg2.extras import RealDictCursor

from fastapi import FastAPI, HTTPException
from fastapi.middleware.cors import CORSMiddleware


# ==========================================
# 1. CHARGEMENT DES VARIABLES
# ==========================================

load_dotenv()

DB_CONFIG = {
    "host": os.getenv("DB_HOST"),
    "port": os.getenv("DB_PORT", "5432"),
    "dbname": os.getenv("DB_NAME"),
    "user": os.getenv("DB_USER"),
    "password": os.getenv("DB_PASSWORD")
}

NOMINATIM_URL = "https://nominatim.openstreetmap.org/reverse"

USER_AGENT = os.getenv(
    "NOMINATIM_USER_AGENT",
    "SmartWaste-Project/1.0 (contact: replace-with-your-email)"
)


# ==========================================
# 2. INITIALISATION FASTAPI
# ==========================================

app = FastAPI(
    title="SmartWaste API",
    description="API de supervision intelligente des poubelles connectées",
    version="2.0.0"
)


# ==========================================
# 3. CONFIGURATION CORS
# ==========================================

app.add_middleware(
    CORSMiddleware,
    allow_origins=[
        "http://localhost:3000",
        "http://localhost:5173",
        "http://localhost:5174",
        "http://localhost:5176",
        "http://localhost:5177",
        "http://localhost:5178"
    ],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"]
)


# ==========================================
# 4. CONNEXION POSTGRESQL
# ==========================================

def get_db_connection():

    try:
        return psycopg2.connect(**DB_CONFIG)

    except psycopg2.Error as error:
        print("Erreur PostgreSQL :", error)
        raise HTTPException(
            status_code=503,
            detail="Impossible de se connecter à PostgreSQL"
        )


# ==========================================
# 5. CLASSIFICATION DES POUBELLES
# ==========================================

def determiner_etat(remplissage):

    if remplissage is None:
        return None

    if remplissage < 80:
        return "NORMAL"

    elif remplissage < 90:
        return "ATTENTION"

    return "PLEINE"


# ==========================================
# 6. REVERSE GEOCODING NOMINATIM
# ==========================================

# Limitation des appels à Nominatim :
# maximum une requête par seconde.

nominatim_lock = threading.Lock()
last_nominatim_request = 0


def get_location(latitude, longitude):

    global last_nominatim_request

    if latitude is None or longitude is None:
        return None

    try:

        with nominatim_lock:

            elapsed = time.monotonic() - last_nominatim_request

            if elapsed < 1.1:
                time.sleep(1.1 - elapsed)

            params = {
                "lat": float(latitude),
                "lon": float(longitude),
                "format": "jsonv2",
                "addressdetails": 1
            }

            headers = {
                "User-Agent": USER_AGENT
            }

            response = requests.get(
                NOMINATIM_URL,
                params=params,
                headers=headers,
                timeout=15
            )

            last_nominatim_request = time.monotonic()

        response.raise_for_status()

        data = response.json()
        address = data.get("address", {})

        # Recherche du quartier en priorité

        location = (
            address.get("neighbourhood")
            or address.get("suburb")
            or address.get("city_district")
            or address.get("town")
            or address.get("city")
            or address.get("village")
            or address.get("county")
        )

        return location

    except requests.RequestException as error:

        print("Erreur Nominatim :", error)
        return None

    except (ValueError, TypeError, KeyError) as error:

        print("Erreur de traitement de la localisation :", error)
        return None


# ==========================================
# 7. ENREGISTRER LA LOCALISATION
# ==========================================

def save_location(bin_id, location):

    connection = get_db_connection()

    try:

        with connection.cursor() as cursor:

            cursor.execute(
                """
                UPDATE bins
                SET location = %s
                WHERE id = %s
                  AND (location IS NULL OR TRIM(location) = '')
                """,
                (location, bin_id)
            )

        connection.commit()

        print(
            f"Localisation enregistrée pour {bin_id} : {location}"
        )

    except psycopg2.Error as error:

        connection.rollback()
        print("Erreur sauvegarde localisation :", error)

    finally:
        connection.close()


# ==========================================
# 8. COMPLETER LES LOCALISATIONS MANQUANTES
# ==========================================

def complete_missing_locations():

    connection = get_db_connection()

    try:

        with connection.cursor(cursor_factory=RealDictCursor) as cursor:

            cursor.execute(
                """
                SELECT id, latitude, longitude
                FROM bins
                WHERE location IS NULL
                   OR TRIM(location) = ''
                ORDER BY id
                """
            )

            missing_bins = cursor.fetchall()

    finally:
        connection.close()

    for bin_data in missing_bins:

        bin_id = bin_data["id"]
        latitude = bin_data["latitude"]
        longitude = bin_data["longitude"]

        print(f"Recherche localisation de {bin_id}...")

        location = get_location(latitude, longitude)

        if location:

            save_location(bin_id, location)

        else:

            print(
                f"Localisation non trouvée pour {bin_id}"
            )


# ==========================================
# 9. RECUPERER LES POUBELLES ET LEURS MESURES
# ==========================================

def fetch_bins():

    # Cette fonction ne déclenche Nominatim que
    # pour les poubelles dont location est vide.

    complete_missing_locations()

    connection = get_db_connection()

    try:

        with connection.cursor(cursor_factory=RealDictCursor) as cursor:

            cursor.execute(
                """
                SELECT
                    b.id,
                    b.latitude,
                    b.longitude,
                    b.location,
                    m.distance,
                    m.remplissage,
                    m.etat,
                    m.created_at

                FROM bins b

                LEFT JOIN LATERAL (
                    SELECT
                        distance,
                        remplissage,
                        etat,
                        created_at

                    FROM measurements

                    WHERE bin_id = b.id

                    ORDER BY created_at DESC, id DESC

                    LIMIT 1

                ) m ON TRUE

                ORDER BY b.id
                """
            )

            rows = cursor.fetchall()

            result = []

            for row in rows:

                item = dict(row)

                # Convertir les valeurs Decimal en float
                for field in [
                    "latitude",
                    "longitude",
                    "distance",
                    "remplissage"
                ]:

                    if item[field] is not None:
                        item[field] = float(item[field])

                # Recalculer l'état si nécessaire
                if item["remplissage"] is not None:
                    item["etat"] = determiner_etat(
                        item["remplissage"]
                    )

                item["location"] = (
                    item["location"] or "Localisation inconnue"
                )

                result.append(item)

            return result

    finally:
        connection.close()


# ==========================================
# 10. ROUTE PRINCIPALE
# ==========================================

@app.get("/")
def accueil():

    return {
        "message": "Bienvenue dans SmartWaste API",
        "version": "2.0.0",
        "documentation": "/docs"
    }


# ==========================================
# 11. RECUPERER TOUTES LES POUBELLES
# ==========================================

@app.get("/bins")
def get_bins():

    return fetch_bins()


# ==========================================
# 12. RECUPERER UNE POUBELLE PAR ID
# ==========================================

@app.get("/bins/{bin_id}")
def get_bin(bin_id: str):

    bins = fetch_bins()

    for bin_data in bins:

        if bin_data["id"] == bin_id:
            return bin_data

    raise HTTPException(
        status_code=404,
        detail="Poubelle introuvable"
    )


# ==========================================
# 13. STATISTIQUES
# ==========================================

@app.get("/stats")
def get_stats():

    bins = fetch_bins()

    total = len(bins)

    normal = sum(
        1 for b in bins
        if b["etat"] == "NORMAL"
    )

    attention = sum(
        1 for b in bins
        if b["etat"] == "ATTENTION"
    )

    pleine = sum(
        1 for b in bins
        if b["etat"] == "PLEINE"
    )

    values = [
        b["remplissage"]
        for b in bins
        if b["remplissage"] is not None
    ]

    moyenne = (
        sum(values) / len(values)
        if values else 0
    )

    return {
        "total_poubelles": total,
        "normal": normal,
        "attention": attention,
        "pleine": pleine,
        "remplissage_moyen": round(moyenne, 2)
    }


# ==========================================
# 14. POSITIONS POUR LA CARTE LEAFLET
# ==========================================

@app.get("/map")
def get_map():

    bins = fetch_bins()

    return [
        {
            "id": b["id"],
            "latitude": b["latitude"],
            "longitude": b["longitude"],
            "location": b["location"],
            "etat": b["etat"],
            "remplissage": b["remplissage"]
        }

        for b in bins
    ]


# ==========================================
# 15. VERIFICATION DE LA CONNEXION
# ==========================================

@app.get("/health/db")
def check_database():

    connection = get_db_connection()

    try:

        with connection.cursor() as cursor:
            cursor.execute("SELECT current_database()")
            database = cursor.fetchone()[0]

        return {
            "status": "connected",
            "database": database
        }

    finally:
        connection.close()
