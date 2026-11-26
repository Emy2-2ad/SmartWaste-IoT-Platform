# SmartWaste — Dashboard React

Interface frontend de supervision des poubelles intelligentes. Le projet démarre avec des données de démonstration et peut ensuite être connecté à FastAPI.

## 1. Prérequis

- Node.js (version 18 ou plus récente recommandée)
- npm
- Votre backend FastAPI, lorsque ses endpoints seront prêts

Vérifier l'installation :
```bash
node -v
npm -v
```

## 2. Installation et lancement

Ouvrir un terminal dans le dossier `smartwaste-react`, puis exécuter :
```bash
npm install
npm run dev
```
Ouvrir l'adresse affichée par Vite, généralement `http://localhost:5173`.

Pour créer une version de production :
```bash
npm run build
npm run preview
```

## 3. Données de test ou API

Le projet utilise les données de démonstration par défaut.

1. Copier `.env.example` vers `.env`.
2. Pour utiliser les données de test :
```env
VITE_USE_MOCK=true
VITE_API_URL=http://127.0.0.1:8000
```
3. Quand le backend est prêt, modifier `.env` :
```env
VITE_USE_MOCK=false
VITE_API_URL=http://127.0.0.1:8000
```
4. Redémarrer le serveur Vite après toute modification du fichier `.env`.

L'application appelle :
- `GET /bins`
- `GET /stats`
- `GET /bins/{bin_id}` lorsqu'on ouvre les détails d'une poubelle.

### Format de données attendu

Exemple pour `GET /bins` :
```json
[
  {
    "id": "BIN_001",
    "location": "Place Al Amal",
    "fill_level": 82,
    "distance": 18,
    "status": "ATTENTION",
    "latitude": 30.4278,
    "longitude": -9.5981,
    "updated_at": "2026-11-21T09:30:00"
  }
]
```

L'API peut aussi retourner un objet contenant la liste dans `bins`, par exemple `{ "bins": [...] }`.

Exemple de réponse `GET /stats` :
```json
{
  "total_bins": 12,
  "normal_bins": 6,
  "attention_bins": 4,
  "full_bins": 2
}
```
Si les noms des champs de votre API sont différents, adaptez le mapping dans `src/services/binService.js`.

## 4. Organisation du projet

```text
src/
  components/
    BinDetailsModal.jsx
    BinMap.jsx
    BinTable.jsx
    Header.jsx
    Sidebar.jsx
    StatCard.jsx
  data/
    mockData.js
  services/
    api.js
    binService.js
  App.jsx
  main.jsx
  styles.css
```

## 5. Personnalisation

- Nom/logo : `src/components/Sidebar.jsx`
- Couleurs et mise en page : `src/styles.css` (variables CSS au début du fichier)
- Données de démonstration : `src/data/mockData.js`
- URL et endpoints : `.env` et `src/services/binService.js`
- Seuils de statut : `getStatusFromFill()` dans `src/services/binService.js`

## 6. Carte

La carte utilise OpenStreetMap via React Leaflet. Les coordonnées GPS de démonstration sont situées autour d'Agadir. Remplacez-les par les coordonnées renvoyées par votre backend. Les marqueurs sans coordonnées valides ne sont pas affichés.

## 7. Dépannage

- **Erreur réseau/CORS** : vérifier que FastAPI est lancé et autorise l'origine `http://localhost:5173` avec `CORSMiddleware`.
- **Données non affichées** : vérifier le format JSON et le mapping dans `binService.js`.
- **Carte grise** : vérifier la connexion Internet et la présence de `latitude`/`longitude`.
- **Après modification de `.env`** : arrêter puis relancer `npm run dev`.

Le frontend ne démarre pas le backend automatiquement : lancez FastAPI dans un terminal séparé.
