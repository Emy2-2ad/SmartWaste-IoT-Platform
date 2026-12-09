
import pika
import json
import os
import math
import psycopg2

from dotenv import load_dotenv
from psycopg2 import errorcodes

# ==========================================
# 1. CHARGEMENT DU FICHIER .ENV
# ==========================================

load_dotenv()

# ==========================================
# 2. CONFIGURATION RABBITMQ
# ==========================================

RABBITMQ_HOST = os.getenv("RABBITMQ_HOST", "localhost")
RABBITMQ_PORT = int(os.getenv("RABBITMQ_PORT", "5672"))
RABBITMQ_USER = os.getenv("RABBITMQ_USER")
RABBITMQ_PASSWORD = os.getenv("RABBITMQ_PASSWORD")
RABBITMQ_VHOST = os.getenv("RABBITMQ_VHOST", "/")

QUEUE_NAME = os.getenv("RABBITMQ_QUEUE", "bin_measurements")

# ==========================================
# 3. CONFIGURATION POSTGRESQL
# ==========================================

DB_CONFIG = {
    "host": os.getenv("DB_HOST"),
    "port": int(os.getenv("DB_PORT", "5432")),
    "dbname": os.getenv("DB_NAME"),
    "user": os.getenv("DB_USER"),
    "password": os.getenv("DB_PASSWORD"),
    "connect_timeout": 5
}

# ==========================================
# 4. CLASSIFICATION DES POUBELLES
# ==========================================

def classify_bin(fill_level):

    if fill_level < 80:
        return "NORMAL"

    elif fill_level < 90:
        return "ATTENTION"

    else:
        return "PLEINE"


# ==========================================
# 5. DETECTION DES ALERTES
# ==========================================

def detect_alert(fill_level):

    if fill_level >= 90:
        return (
            "FULL",
            f"La poubelle est pleine ({fill_level:.2f}%)."
        )

    elif fill_level >= 80:
        return (
            "ATTENTION",
            f"La poubelle dépasse le seuil de 80% ({fill_level:.2f}%)."
        )

    return None


# ==========================================
# 6. VALIDATION DES DONNEES
# ==========================================

def validate_data(data):

    if not isinstance(data, dict):
        raise ValueError("Le message JSON doit être un objet")

    required_fields = ["id", "distance", "remplissage"]

    for field in required_fields:
        if field not in data:
            raise ValueError(f"Champ manquant : {field}")

    if not isinstance(data["id"], str) or not data["id"].strip():
        raise ValueError("Identifiant de poubelle invalide")

    try:
        distance = float(data["distance"])
        fill_level = float(data["remplissage"])
    except (TypeError, ValueError):
        raise ValueError(
            "Distance et remplissage doivent être numériques"
        )

    if not math.isfinite(distance) or distance < 0:
        raise ValueError("Distance invalide")

    if not math.isfinite(fill_level) or not 0 <= fill_level <= 100:
        raise ValueError("Taux de remplissage invalide")

    return distance, fill_level


# ==========================================
# 7. ENREGISTREMENT MESURES ET ALERTES
# ==========================================

def save_measurement(bin_id, distance, fill_level, status):

    conn = None

    try:

        conn = psycopg2.connect(**DB_CONFIG)

        with conn.cursor() as cursor:

            # Vérifier que la poubelle existe
            cursor.execute(
                """
                SELECT 1
                FROM public.bins
                WHERE id = %s
                """,
                (bin_id,)
            )

            if cursor.fetchone() is None:
                raise ValueError(
                    f"Poubelle inexistante dans la base : {bin_id}"
                )

            # Enregistrement de la mesure
            cursor.execute(
                """
                INSERT INTO public.measurements
                (bin_id, distance, remplissage, etat, created_at)
                VALUES (%s, %s, %s, %s, NOW())
                """,
                (bin_id, distance, fill_level, status)
            )

            print("Mesure enregistrée avec succès.")

            # Détection d'une alerte
            alert = detect_alert(fill_level)

            if alert is None:

                print("Aucune alerte : niveau normal.")

            else:

                alert_type, message = alert

                # Recherche d'une alerte non résolue
                cursor.execute(
                    """
                    SELECT id, alert_type
                    FROM public.alerts
                    WHERE bin_id = %s
                    AND status IN ('nouvelle', 'en_cours')
                    ORDER BY created_at DESC, id DESC
                    LIMIT 1
                    FOR UPDATE
                    """,
                    (bin_id,)
                )

                existing_alert = cursor.fetchone()

                if existing_alert:

                    alert_id, old_type = existing_alert

                    if old_type != alert_type:

                        cursor.execute(
                            """
                            UPDATE public.alerts
                            SET alert_type = %s,
                                message = %s
                            WHERE id = %s
                            """,
                            (alert_type, message, alert_id)
                        )

                        print("Alerte mise à jour :", alert_id)

                    else:

                        print("Alerte déjà existante :", alert_id)

                else:

                    # Création d'une nouvelle alerte
                    cursor.execute(
                        """
                        INSERT INTO public.alerts
                        (bin_id, alert_type, message, status)
                        VALUES (%s, %s, %s, 'nouvelle')
                        RETURNING id
                        """,
                        (bin_id, alert_type, message)
                    )

                    alert_id = cursor.fetchone()[0]

                    print("\nNOUVELLE ALERTE CREEE !")
                    print("ID :", alert_id)
                    print("Type :", alert_type)
                    print("Statut : nouvelle")
                    print("Message :", message)

        conn.commit()

        print("Enregistrement PostgreSQL : SUCCESS")

    except Exception:

        if conn is not None:
            conn.rollback()

        raise

    finally:

        if conn is not None:
            conn.close()


# ==========================================
# 8. TRAITEMENT DES MESSAGES RABBITMQ
# ==========================================

def process_message(ch, method, properties, body):

    print("\n" + "=" * 50)
    print("       NOUVELLE MESURE SMARTWASTE")
    print("=" * 50)

    try:

        # Décodage JSON
        message = body.decode("utf-8")
        data = json.loads(message)

        # Validation
        distance, fill_level = validate_data(data)

        # Identifiant
        bin_id = data["id"]

        # Classification
        status = classify_bin(fill_level)

        print("\nIDENTIFIANT :", bin_id)
        print("DISTANCE :", distance, "cm")
        print("REMPLISSAGE :", round(fill_level, 2), "%")
        print("ANCIEN ETAT ESP32 :", data.get("etat", "Non fourni"))
        print("NOUVEL ETAT BACKEND :", status)

        # Enregistrement mesure + gestion alerte
        save_measurement(
            bin_id,
            distance,
            fill_level,
            status
        )

        print("\nMessage traité avec succès !")
        print("=" * 50)

        # ACK après enregistrement réussi
        ch.basic_ack(
            delivery_tag=method.delivery_tag
        )

    except (
        UnicodeDecodeError,
        json.JSONDecodeError,
        ValueError,
        TypeError,
        OverflowError
    ) as error:

        print("\nMESURE REJETEE")
        print("Raison :", error)

        # Rejeter définitivement les données invalides
        ch.basic_reject(
            delivery_tag=method.delivery_tag,
            requeue=False
        )

    except psycopg2.Error as error:

        print("\nERREUR POSTGRESQL :", error)

        # Réessayer en cas d'erreur PostgreSQL
        ch.basic_nack(
            delivery_tag=method.delivery_tag,
            requeue=True
        )

    except Exception as error:

        print("\nERREUR DE TRAITEMENT :", error)

        # Réessayer pour les autres erreurs
        ch.basic_nack(
            delivery_tag=method.delivery_tag,
            requeue=True
        )


# ==========================================
# 9. CONNEXION ET LANCEMENT DU CONSUMER
# ==========================================

connection = None

try:

    print("Connexion à RabbitMQ...")

    credentials = pika.PlainCredentials(
        RABBITMQ_USER,
        RABBITMQ_PASSWORD
    )

    parameters = pika.ConnectionParameters(
        host=RABBITMQ_HOST,
        port=RABBITMQ_PORT,
        virtual_host=RABBITMQ_VHOST,
        credentials=credentials,
        heartbeat=60
    )

    connection = pika.BlockingConnection(parameters)

    channel = connection.channel()

    channel.basic_qos(prefetch_count=10)

    channel.basic_consume(
        queue=QUEUE_NAME,
        on_message_callback=process_message,
        auto_ack=False
    )

    print("\nCONSUMER CONNECTE AVEC SUCCES !")
    print("Queue :", QUEUE_NAME)
    print("Base PostgreSQL :", DB_CONFIG["dbname"])

    print("\nSeuils de classification :")
    print("NORMAL    : < 80 %")
    print("ATTENTION : 80 % à < 90 %")
    print("PLEINE    : >= 90 %")

    print("\nGestion des alertes :")
    print("Nouvelle / En cours / Résolue")

    print("\nEn attente des mesures SmartWaste...\n")

    channel.start_consuming()


except KeyboardInterrupt:

    print("\nArrêt du Consumer demandé.")

except pika.exceptions.AMQPConnectionError as error:

    print("\nErreur de connexion RabbitMQ :", error)

finally:

    if connection is not None and connection.is_open:
        connection.close()

    print("Consumer arrêté.")
