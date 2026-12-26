# Familien-App

Wochenplan, Rezepte und gemeinsame Einkaufsliste für die Familie, als installierbare Web-App (PWA). Der Familien-Kalender kommt später als zweiter Bereich dazu.

**App:** https://strykeforglory-byte.github.io/familien-app/

Dieses Repository ist öffentlich. Echte Namen, Vorlieben und Pläne gehören nur in die geschützte Datenbank, nicht in Code, Tests oder Beispieldaten.

## Funktionen
- Gemeinsamer Haushalt mit Google-Anmeldung und Einladungslink, Änderungen erscheinen sofort bei allen
- Wochenplan für Mittag- und Abendessen, pro Gericht mit Personen und Gästen
- Wochenvorschlag nach den Vorlieben der Kinder, mit 1 bis 2 neuen Gerichten
- Einkaufsliste aus dem Plan, gleiche Zutaten zusammengefasst, auch offline abhakbar
- 32 Startrezepte, eigene Rezepte mit Foto und Link

## Aufbau
- React, TypeScript und Vite, gehostet auf GitHub Pages (Push auf `main` veröffentlicht)
- Firebase: Authentication (Google) und Firestore. `src/firebaseConfig.ts` enthält nur öffentliche Kennungen, den Zugriff regelt `firestore.rules`
- `src/logic` enthält die reine Logik, `src/store` den Datenzugriff (Firestore oder nur im Speicher)

Die Anmeldung leitet direkt zu Google und zurück zur App (`src/cloud/googleSignIn.ts`). Die Adresse der App muss dafür in der [Google Cloud Console](https://console.cloud.google.com/apis/credentials) beim OAuth-Client „Web client“ unter „Authorized redirect URIs“ stehen.

Änderungen an `firestore.rules` müssen in der Firebase-Konsole unter Firestore › Rules veröffentlicht werden.

## Entwicklung
```bash
npm install
npm test
npm run build:demo   # Vorschau ohne Anmeldung, eine HTML-Datei in dist-demo
```
Mit der Firebase CLI (`firebase-tools`, braucht Java):
```bash
npm run test:rules   # Zugriffsregeln und Abgleich gegen die Emulatoren
firebase emulators:start --project demo-familie
VITE_EMULATOR=1 npm run dev
```
