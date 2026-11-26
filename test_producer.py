import pika
import json

credentials = pika.PlainCredentials(
    "smartwaste_user",
    "SmartWaste2026!"
)

connection = pika.BlockingConnection(
    pika.ConnectionParameters(
        host="100.77.252.19",
        port=5672,
        virtual_host="/",
        credentials=credentials
    )
)

channel = connection.channel()

message = {
    "id": "BIN_001",
    "distance": 35.33,
    "remplissage": 64.67,
    "etat": "NORMAL"
}

channel.basic_publish(
    exchange="",
    routing_key="bin_measurements",
    body=json.dumps(message)
)

print("Message envoyé avec succès !")

connection.close()