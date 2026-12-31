# Familien-App

Kalender, Aufgaben, Wochenplan, Rezepte und gemeinsame Einkaufsliste für die Familie, als installierbare Web-App (PWA).

**App:** https://strykeforglory-byte.github.io/familien-app/

Dieses Repository ist öffentlich. Echte Namen, Vorlieben, Termine und Pläne gehören nur in die geschützte Datenbank, nicht in Code, Tests oder Beispieldaten.

## Funktionen
- Gemeinsamer Haushalt mit Google-Anmeldung und Einladungslink, Änderungen erscheinen sofort bei allen
- Startseite „Heute“: Einpacken, Termine, Aufgaben, Essen und Einkauf
- Kalender mit Tag, Woche und Monat, einmalige und wöchentliche Termine, Ferien und Feiertage der Steiermark
- Pro Termin: wer bringt und holt, was einzupacken ist, Änderungen nur für einen Tag
- Erinnerungen aufs Handy, am Vorabend und in der Früh
- Wochenplan für Mittag- und Abendessen, pro Gericht mit Personen und Gästen
- Wochenvorschlag nach den Vorlieben der Kinder, mit 1 bis 2 neuen Gerichten
- Einkaufslisten pro Geschäft
- Einkaufsliste aus dem Plan, gleiche Zutaten zusammengefasst, auch offline abhakbar
- 32 Startrezepte, eigene Rezepte mit Foto und Link

## Aufbau
- React, TypeScript und Vite, gehostet auf GitHub Pages (Push auf `main` veröffentlicht)
- Firebase: Authentication (Google) und Firestore. `src/firebaseConfig.ts` enthält nur öffentliche Kennungen, den Zugriff regelt `firestore.rules`
- `src/logic` enthält die reine Logik, `src/store` den Datenzugriff (Firestore oder nur im Speicher)

Die Anmeldung leitet direkt zu Google und zurück zur App (`src/cloud/googleSignIn.ts`). Die Adresse der App muss dafür in der [Google Cloud Console](https://console.cloud.google.com/apis/credentials) beim OAuth-Client „Web client“ unter „Authorized redirect URIs“ stehen.

Änderungen an `firestore.rules` müssen in der Firebase-Konsole unter Firestore › Rules veröffentlicht werden.

## Erinnerungen
Der Ordner `reminders` enthält einen kleinen Dienst für Cloudflare Workers (kostenloser Tarif). Die App berechnet die Erinnerungen der nächsten 28 Tage, verschlüsselt sie für jedes Handy und übergibt sie mit der Uhrzeit. Der Dienst schickt sie zur richtigen Zeit weiter. Er kann sie nicht lesen und hat keinen eigenen Zugang zur Datenbank: Ob jemand zum Haushalt gehört, fragt er mit der Anmeldung dieser Person bei Firestore ab.

Einrichten: bei Cloudflare unter „Workers & Pages“ eine Anwendung aus diesem Repository anlegen, Name `familien-erinnerungen`, Root directory `reminders`, Deploy command `npx wrangler deploy`. Die Adresse des Dienstes kommt danach in `src/push/service.ts`. Schlüssel müssen nirgends eingetragen werden, der Dienst erzeugt seinen selbst.

Wird die App 28 Tage lang von niemandem geöffnet, enden die Erinnerungen bis zum nächsten Öffnen.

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
