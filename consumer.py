
import pika
import json
import os
import math
import psycopg2

from dotenv import load_dotenv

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

QUEUE_NAME = os.getenv(
    "RABBITMQ_QUEUE",
    "bin_measurements"
)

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
# 5. DETECTION DES ALERTES INTELLIGENTES
# ==========================================

def detect_alert(fill_level):

    if fill_level >= 90:
        return (
            "FULL",
            f"La poubelle est presque pleine ({fill_level}%)."
        )

    elif fill_level >= 80:
        return (
            "ATTENTION",
            f"La poubelle dépasse le seuil de 80% ({fill_level}%)."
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

    distance = float(data["distance"])
    fill_level = float(data["remplissage"])

    if not math.isfinite(distance) or distance < 0:
        raise ValueError("Distance invalide")

    if not math.isfinite(fill_level) or not 0 <= fill_level <= 100:
        raise ValueError("Taux de remplissage invalide")

    return distance, fill_level


# ==========================================
# 7. ENREGISTREMENT DES MESURES ET ALERTES
# ==========================================

def save_measurement(bin_id, distance, fill_level, status):

    conn = None

    try:

        conn = psycopg2.connect(**DB_CONFIG)
        cursor = conn.cursor()

        # Enregistrement de la mesure
        query_measurement = """
            INSERT INTO public.measurements
            (bin_id, distance, remplissage, etat, created_at)
            VALUES (%s, %s, %s, %s, NOW())
        """

        cursor.execute(
            query_measurement,
            (bin_id, distance, fill_level, status)
        )

        print("Mesure enregistrée avec succès.")

        # Détection d'une alerte
        alert = detect_alert(fill_level)

        if alert is not None:

            alert_type, message = alert

            query_alert = """
                INSERT INTO public.alerts
                (bin_id, alert_type, message)
                VALUES (%s, %s, %s)
            """

            cursor.execute(
                query_alert,
                (bin_id, alert_type, message)
            )

            print("\nALERTE DETECTEE !")
            print("Type :", alert_type)
            print("Message :", message)

        else:

            print("Aucune alerte : niveau normal.")

        # Validation des deux opérations
        conn.commit()

        print("Enregistrement PostgreSQL : SUCCESS")

        cursor.close()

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

        # Affichage
        print("\nIDENTIFIANT :", bin_id)
        print("DISTANCE :", distance, "cm")
        print("REMPLISSAGE :", round(fill_level, 2), "%")
        print("ANCIEN ETAT ESP32 :", data.get("etat", "Non fourni"))
        print("NOUVEL ETAT BACKEND :", status)

        # Enregistrement mesure + alerte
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

        ch.basic_reject(
            delivery_tag=method.delivery_tag,
            requeue=False
        )

    except Exception as error:

        print("\nERREUR DE TRAITEMENT :", error)

        # Réessayer si PostgreSQL est indisponible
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

    print("\nSysteme d'alertes intelligentes active !")
    print("ATTENTION : >= 80 %")
    print("FULL      : >= 90 %")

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
