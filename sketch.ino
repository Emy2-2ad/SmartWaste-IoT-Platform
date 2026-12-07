
#include <WiFi.h>
#include <PubSubClient.h>

// Capteur HC-SR04
#define TRIG_PIN 5
#define ECHO_PIN 18

const float hauteurPoubelle = 100.0;

// Wi-Fi Wokwi
const char* ssid = "Wokwi-GUEST";
const char* password = "";

// Serveur MQTT
const char* mqtt_server = "test.mosquitto.org";
const int mqtt_port = 1883;

// Sujet MQTT de démonstration
const char* mqtt_topic = "smartwaste_demo/bin001/mesures";

WiFiClient espClient;
PubSubClient mqttClient(espClient);

void connecterWiFi() {
  Serial.print("Connexion WiFi");

  WiFi.begin(ssid, password);

  while (WiFi.status() != WL_CONNECTED) {
    delay(500);
    Serial.print(".");
  }

  Serial.println("\nWiFi connecte !");
}

void connecterMQTT() {
  while (!mqttClient.connected()) {
    Serial.print("Connexion MQTT...");

    if (mqttClient.connect("SmartWaste_ESP32_BIN001")) {
      Serial.println("Connecte !");
    } else {
      Serial.print("Echec, code : ");
      Serial.println(mqttClient.state());
      delay(2000);
    }
  }
}

void setup() {
  Serial.begin(115200);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  Serial.println("SYSTEME INTELLIGENT DE SURVEILLANCE DES DECHETS");

  connecterWiFi();

  mqttClient.setServer(mqtt_server, mqtt_port);

  connecterMQTT();
}

void loop() {

  if (!mqttClient.connected()) {
    connecterMQTT();
  }

  mqttClient.loop();

  // 1. Envoyer le signal ultrasonique
  digitalWrite(TRIG_PIN, LOW);
  delayMicroseconds(2);

  digitalWrite(TRIG_PIN, HIGH);
  delayMicroseconds(10);

  digitalWrite(TRIG_PIN, LOW);

  // 2. Lire la distance
  long duree = pulseIn(ECHO_PIN, HIGH, 30000);

  if (duree == 0) {
    Serial.println("Erreur : aucune mesure");
    delay(2000);
    return;
  }

  float distance = duree * 0.0343 / 2;

  if (distance > hauteurPoubelle) {
    Serial.println("Mesure hors de la poubelle");
    delay(2000);
    return;
  }

  // 3. Calculer le remplissage
  float remplissage =
    ((hauteurPoubelle - distance) / hauteurPoubelle) * 100;

  // 4. Déterminer l'état
  const char* etat;

  if (remplissage >= 90) {
    etat = "PLEINE";
  } else if (remplissage >= 80) {
    etat = "ATTENTION";
  } else {
    etat = "NORMAL";
  }

  // 5. Créer le message JSON
  char message[200];

  snprintf(message, sizeof(message),
    "{\"id\":\"BIN_001\",\"distance\":%.2f,"
    "\"remplissage\":%.2f,\"etat\":\"%s\"}",
    distance, remplissage, etat);

  // 6. Envoyer vers MQTT
  bool envoye = mqttClient.publish(mqtt_topic, message);

  Serial.println("\n--- MESURE DE LA POUBELLE ---");
  Serial.print("Distance : ");
  Serial.print(distance);
  Serial.println(" cm");

  Serial.print("Remplissage : ");
  Serial.print(remplissage);
  Serial.println(" %");

  Serial.print("Etat : ");
  Serial.println(etat);

  Serial.print("Message MQTT : ");
  Serial.println(envoye ? "ENVOYE" : "ECHEC");

  Serial.println(message);
  Serial.println("------------------------------");

  delay(2000);
}
