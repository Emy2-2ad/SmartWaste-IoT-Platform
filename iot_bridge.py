
import os
import json
import time
import logging

import pika
import paho.mqtt.client as mqtt
from dotenv import load_dotenv

load_dotenv(".env.docker")

# ==============================
# CONFIGURATION MQTT
# ==============================

MQTT_BROKER = os.getenv("MQTT_BROKER", "test.mosquitto.org")
MQTT_PORT = int(os.getenv("MQTT_PORT", "1883"))

MQTT_TOPIC = os.getenv(
    "MQTT_TOPIC",
    "smartwaste_demo/bin001/mesures"
)

MQTT_CLIENT_ID = os.getenv(
    "MQTT_CLIENT_ID",
    "SW_Docker_Bridge_01"
)

# ==============================
# CONFIGURATION RABBITMQ
# ==============================

RABBITMQ_HOST = os.getenv("RABBITMQ_HOST", "localhost")
RABBITMQ_PORT = int(os.getenv("RABBITMQ_PORT", "5672"))

RABBITMQ_USER = (
    os.getenv("RABBITMQ_USER")
    or os.getenv("RABBITMQ_DEFAULT_USER")
)

RABBITMQ_PASSWORD = (
    os.getenv("RABBITMQ_PASSWORD")
    or os.getenv("RABBITMQ_DEFAULT_PASS")
)

RABBITMQ_VHOST = os.getenv("RABBITMQ_VHOST", "/")
RABBITMQ_QUEUE = os.getenv("RABBITMQ_QUEUE", "bin_measurements")

# ==============================
# CONFIGURATION LOGS
# ==============================

logging.basicConfig(
    level=logging.INFO,
    format="%(asctime)s [IOT-BRIDGE] %(levelname)s: %(message)s"
)


# ==============================
# TRANSFERT VERS RABBITMQ
# ==============================

def transferer_vers_rabbitmq(donnees):

    if not isinstance(donnees, dict):
        raise ValueError("Le message MQTT doit être un objet JSON.")

    credentials = pika.PlainCredentials(
        RABBITMQ_USER,
        RABBITMQ_PASSWORD
    )

    parameters = pika.ConnectionParameters(
        host=RABBITMQ_HOST,
        port=RABBITMQ_PORT,
        virtual_host=RABBITMQ_VHOST,
        credentials=credentials,
        heartbeat=60,
        blocked_connection_timeout=30
    )

    for tentative in range(1, 4):

        connection = None

        try:
            connection = pika.BlockingConnection(parameters)
            channel = connection.channel()

            channel.queue_declare(
                queue=RABBITMQ_QUEUE,
                durable=True
            )

            channel.confirm_delivery()

            message = json.dumps(
                donnees,
                ensure_ascii=False
            )

            channel.basic_publish(
                exchange="",
                routing_key=RABBITMQ_QUEUE,
                body=message,
                properties=pika.BasicProperties(
                    delivery_mode=2,
                    content_type="application/json"
                ),
                mandatory=True
            )

            logging.info(
                "Message transféré vers RabbitMQ : %s",
                message
            )

            return

        except Exception as erreur:

            logging.error(
                "Échec RabbitMQ (%s/3) : %s",
                tentative,
                erreur
            )

            if tentative < 3:
                time.sleep(2)

        finally:

            if connection and connection.is_open:
                connection.close()

    logging.error(
        "Message non transféré après 3 tentatives."
    )


# ==============================
# CALLBACK CONNEXION MQTT
# ==============================

def on_connect(client, userdata, flags, reason_code, properties):

    if reason_code == 0:

        logging.info("Connexion MQTT réussie.")

        client.subscribe(MQTT_TOPIC)

        logging.info(
            "Abonné au topic : %s",
            MQTT_TOPIC
        )

    else:

        logging.error(
            "Échec de connexion MQTT : %s",
            reason_code
        )


# ==============================
# CALLBACK DECONNEXION MQTT
# ==============================

def on_disconnect(
    client,
    userdata,
    disconnect_flags,
    reason_code,
    properties
):

    logging.warning(
        "Déconnexion MQTT détectée. Code : %s",
        reason_code
    )


# ==============================
# CALLBACK RECEPTION MQTT
# ==============================

def on_message(client, userdata, msg):

    try:

        donnees = json.loads(
            msg.payload.decode("utf-8")
        )

        logging.info(
            "Message MQTT reçu : %s",
            donnees
        )

        transferer_vers_rabbitmq(donnees)

    except (
        UnicodeDecodeError,
        json.JSONDecodeError,
        ValueError
    ) as erreur:

        logging.error(
            "Message MQTT invalide : %s",
            erreur
        )

    except Exception:

        logging.exception(
            "Erreur lors du traitement du message MQTT."
        )


# ==============================
# PROGRAMME PRINCIPAL
# ==============================

def main():

    if not RABBITMQ_USER or not RABBITMQ_PASSWORD:
        raise RuntimeError(
            "Identifiants RabbitMQ manquants."
        )

    client = mqtt.Client(
        callback_api_version=mqtt.CallbackAPIVersion.VERSION2,
        client_id=MQTT_CLIENT_ID
    )

    client.on_connect = on_connect
    client.on_disconnect = on_disconnect
    client.on_message = on_message

    client.reconnect_delay_set(
        min_delay=1,
        max_delay=30
    )

    logging.info(
        "Démarrage du pont MQTT vers RabbitMQ..."
    )

    logging.info(
        "Broker MQTT : %s:%s",
        MQTT_BROKER,
        MQTT_PORT
    )

    logging.info(
        "Topic : %s",
        MQTT_TOPIC
    )

    logging.info(
        "MQTT Client ID : %s",
        MQTT_CLIENT_ID
    )

    logging.info(
        "RabbitMQ : %s:%s",
        RABBITMQ_HOST,
        RABBITMQ_PORT
    )

    client.connect(
        MQTT_BROKER,
        MQTT_PORT,
        60
    )

    client.loop_forever()


if __name__ == "__main__":
    main()
