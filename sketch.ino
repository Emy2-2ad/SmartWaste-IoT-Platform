
#include <WiFi.h>
#include <PubSubClient.h>

// ==================================================
// 1. CONFIGURATION DU CAPTEUR HC-SR04
// ==================================================

#define TRIG_PIN 5
#define ECHO_PIN 18

const float hauteurPoubelle = 100.0;

// ==================================================
// 2. CONFIGURATION WIFI WOKWI
// ==================================================

const char* ssid = "Wokwi-GUEST";
const char* password = "";

// ==================================================
// 3. CONFIGURATION MQTT
// ==================================================

const char* mqtt_server = "broker.hivemq.com";
const int mqtt_port = 1883;

const char* mqtt_topic = "smartwaste_demo/bin001/mesures";

WiFiClient espClient;
PubSubClient mqttClient(espClient);

// ==================================================
// 4. CONNEXION WIFI
// ==================================================

void connecterWiFi() {

  Serial.println("\nConnexion WiFi...");

  WiFi.mode(WIFI_STA);
  WiFi.begin(ssid, password, 6);

  int essais = 0;

  while (WiFi.status() != WL_CONNECTED && essais < 40) {
    delay(500);
    Serial.print(".");
    essais++;
  }

  if (WiFi.status() == WL_CONNECTED) {

    Serial.println("\nWiFi connecte !");
    Serial.print("Adresse IP : ");
    Serial.println(WiFi.localIP());

  } else {

    Serial.println("\nERREUR : connexion WiFi impossible !");
  }
}

// ==================================================
// 5. TEST TCP VERS HIVEMQ
// ==================================================

void testerTCP() {

  Serial.println("\nTest TCP vers HiveMQ...");

  WiFiClient testClient;

  if (testClient.connect(mqtt_server, mqtt_port)) {

    Serial.println("TCP OK !");
    testClient.stop();

  } else {

    Serial.println("TCP ECHEC !");
  }
}

// ==================================================
// 6. CONNEXION MQTT
// ==================================================

void connecterMQTT() {

  while (WiFi.status() == WL_CONNECTED &&
         !mqttClient.connected()) {

    Serial.println("Connexion MQTT...");

    if (mqttClient.connect("SmartWaste_Wokwi_Test_01")) {

      Serial.println("MQTT connecte !");

      Serial.print("Broker : ");
      Serial.println(mqtt_server);

      Serial.print("Topic : ");
      Serial.println(mqtt_topic);

    } else {

      Serial.print("Echec MQTT, code : ");
      Serial.println(mqttClient.state());

      delay(3000);
    }
  }
}

// ==================================================
// 7. INITIALISATION
// ==================================================

void setup() {

  Serial.begin(115200);
  delay(1000);

  pinMode(TRIG_PIN, OUTPUT);
  pinMode(ECHO_PIN, INPUT);

  Serial.println("\n================================");
  Serial.println("SMARTWASTE - SURVEILLANCE IOT");
  Serial.println("================================");

  connecterWiFi();

  if (WiFi.status() != WL_CONNECTED) {
    return;
  }

  mqttClient.setServer(mqtt_server, mqtt_port);
  mqttClient.setBufferSize(512);
  mqttClient.setKeepAlive(60);
  mqttClient.setSocketTimeout(10);

  testerTCP();

  connecterMQTT();
}

// ==================================================
// 8. BOUCLE PRINCIPALE
// ==================================================

void loop() {

  // Vérifier le WiFi
  if (WiFi.status() != WL_CONNECTED) {

    connecterWiFi();
    return;
  }

  // Vérifier MQTT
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

    Serial.println("Erreur : aucune mesure du capteur");

    delay(2000);
    return;
  }

  float distance = duree * 0.0343 / 2;

  if (distance > hauteurPoubelle || distance < 0) {

    Serial.println("Mesure hors limites");

    delay(2000);
    return;
  }

  // 3. Calculer le remplissage
  float remplissage =
    ((hauteurPoubelle - distance) / hauteurPoubelle) * 100;

  // 4. Déterminer l'etat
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

  snprintf(
    message,
    sizeof(message),
    "{\"id\":\"BIN_001\",\"distance\":%.2f,"
    "\"remplissage\":%.2f,\"etat\":\"%s\"}",
    distance,
    remplissage,
    etat
  );

  // 6. Publier vers MQTT
  bool envoye = mqttClient.publish(
    mqtt_topic,
    message,
    false
  );

  // 7. Afficher les résultats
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

  Serial.print("JSON : ");
  Serial.println(message);

  Serial.println("------------------------------");

  delay(2000);
}
