# SpeseSmart

App Android per le spese giornaliere, i conti correnti e le carte di credito. I dati restano sul telefono.

## Installazione con Obtainium
1. In Obtainium tocca **Aggiungi app** e incolla `https://github.com/llabriola-lab/spesesmart`.
2. Installa. Ogni nuova versione pubblicata nelle Release arriva come aggiornamento.

## Cosa fa
- **Oggi**: totale del mese, budget, inserimento rapido con un tocco, spese del giorno.
- **Mese**: calendario con il totale di ogni giorno e vista *Foglio* come l'Excel (giorni × categorie, totali).
- **Anno**: elenco dettagliato con ricerca e filtri, riepilogo mesi × categorie.
- **Grafici**: torta per categoria, andamento mensile con confronto sull'anno prima.
- **Conti**: saldi stimati dei conti, carte di credito con addebito il mese dopo.
- **Impostazioni**: categorie, conti, carte, spese ricorrenti; backup automatico, import ed export Excel.
- **Quadratura con la banca**: da Conti → Importa movimenti banca si carica il file Excel/CSV dei movimenti; l'app riconosce ciò che è già registrato e propone il resto.

## Sviluppo
- Il codice dell'app è in `index.html`, `app.js`, `styles.css` (funziona anche nel browser).
- `npm run build` prepara `www/`, `npx cap sync android` lo copia nel progetto Android.
- Ogni push su `main` costruisce l'APK firmato con GitHub Actions e lo pubblica come Release.
- La chiave di firma sta nei secret `KEYSTORE_BASE64` e `KEYSTORE_PASSWORD`.
