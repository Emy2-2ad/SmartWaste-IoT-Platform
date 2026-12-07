
from dotenv import load_dotenv
import psycopg2
import os

load_dotenv()

try:
    # Connexion à PostgreSQL chez Ibtihal
    conn = psycopg2.connect(
        host=os.getenv("DB_HOST"),
        port=os.getenv("DB_PORT"),
        dbname=os.getenv("DB_NAME"),
        user=os.getenv("DB_USER"),
        password=os.getenv("DB_PASSWORD")
    )

    cursor = conn.cursor()

    print("\nCONNEXION POSTGRESQL : SUCCESS")

    # Vérifier le nombre de mesures enregistrées
    cursor.execute("""
        SELECT COUNT(*)
        FROM public.measurements;
    """)

    total = cursor.fetchone()[0]

    print("Nombre total de mesures :", total)

    # Afficher les 10 dernières mesures
    cursor.execute("""
        SELECT bin_id, distance, remplissage, etat, created_at
        FROM public.measurements
        ORDER BY created_at DESC
        LIMIT 10;
    """)

    rows = cursor.fetchall()

    print("\n--- DERNIERES MESURES ENREGISTREES ---")

    if rows:
        for row in rows:
            print(row)
    else:
        print("Aucune mesure enregistrée.")

    cursor.close()
    conn.close()

except Exception as error:
    print("\nERREUR :", error)
