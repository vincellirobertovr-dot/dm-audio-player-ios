# DM Player Audio & Streaming by RobDJ

Web app responsive per smartphone e tablet, ad uso privato, con musica locale e ricezione audio da DM Recaster Pro. Logo e simboli ripresi dal progetto DM Player esistente.

Avvio: `npm start`, poi aprire `http://localhost:8080`. Sul telefono o tablet collegato alla stessa rete aprire `http://IP-DEL-PC:8080` (il firewall deve consentire la porta 8080).

Il trasmettitore predefinito è DM Recaster Pro sul PC NB-Lenovo-1-DM: `http://192.168.1.101:7060/`. Audio, metadati e copertine provengono tutti da questo indirizzo. Per cambiarlo in PowerShell: `$env:DM_RECASTER_URL='http://IP-RECASTER:7060/'; npm start`.

Il pulsante Play avvia l'audio senza aspettare la preparazione dei grafici. Toccando Streaming parte automaticamente la connessione audio, mentre metadati e copertina si caricano in parallelo. In caso di errore di rete il lettore riprova dopo tre secondi; pausa, stop e cambio al lettore locale interrompono i tentativi automatici. Se il browser richiede un ulteriore gesto per autorizzare l'audio, il lettore mostra di premere Play.

Il server riceve audio `/`, metadati `/metadata` e copertine `/cover.jpg` dal trasmettitore configurato. Non invia comandi a Recaster. In diretta precedente, successivo e aggiunta brani sono disabilitati: la scaletta è gestita dal trasmettitore.

I file locali sono scelti dall'utente, restano nel dispositivo e vanno riselezionati alla riapertura. `music-metadata` legge nel browser titolo, artista, autore/compositore, album, genere, anno e copertina incorporata (MP3, M4A, FLAC, Ogg, WAV e altri formati supportati dalla libreria). La riproduzione dei formati dipende dal browser. Se mancano i tag, viene usato il nome del file; il formato `Artista - Titolo.mp3` permette di ricavare entrambi i campi. I testi lunghi scorrono automaticamente e rispettano la preferenza di movimento ridotto del dispositivo.

La copertina incorporata o ricevuta da Recaster ha sempre priorità. Se manca o non si carica, la web app invia soltanto titolo, artista e album a `/api/cover`: il server cerca la registrazione su MusicBrainz e la copertina su Cover Art Archive. Non vengono caricati file audio. Il catalogo deve avere una corrispondenza di titolo e artista; con il solo titolo si accetta esclusivamente un artista univoco. La ricerca riguarda il brano selezionato. Ricerche duplicate sono accorpate e le risposte conservate temporaneamente in memoria. Se la ricerca non trova risultati o la rete non è disponibile resta la copertina predefinita. Il collegamento sotto ai metadati indica la fonte della copertina online.

Il lettore dei tag è già incluso in `metadata-reader.js`. Per rigenerarlo: `npm ci` e `npm run build`. Le licenze delle librerie sono riportate nel bundle. La ricerca usa [MusicBrainz](https://musicbrainz.org/doc/MusicBrainz_API) e [Cover Art Archive](https://musicbrainz.org/doc/Cover_Art_Archive/API).

Manifest e service worker inclusi per l'installazione come web app. Su smartphone l'installazione PWA e la cache offline richiedono pubblicazione tramite HTTPS; il semplice indirizzo HTTP in LAN permette la prova nel browser. È disponibile anche l'APK Android autonomo nella cartella `dist`, con istruzioni in [android/README.md](android/README.md). Non è incluso un pacchetto iOS IPA.

Toccare la copertina (oppure premere Invio/Spazio quando è selezionata) per alternare: copertina, spettro analogico a lancette stereo, spettro digitale, forma d'onda stereo, spaziale stereo, VU meter LED verde/arancione/rosso e VU meter Nexus blu/verde, quindi tornare alla copertina. La scelta è ricordata sul dispositivo. Le visualizzazioni analizzano l'audio reale locale o ricevuto da Recaster usando Web Audio; non richiedono microfono. I meter riportano livelli RMS in dBFS e indicatori di picco. In pausa o stop tornano a zero; il disegno si arresta anche con la sola copertina o l'app nascosta. Il grafico spaziale mostra il segnale mid/side dei due canali.

Verifiche: `npm run check`, `npm test` e `npm run test:browser` (quest'ultimo usa Google Chrome nel percorso Windows specificato in `playwright.config.cjs`). I test coprono tag incorporati, copertine presenti/assenti, corrispondenza del catalogo, deduplicazione, guasti di rete, testo scorrevole, dimensioni smartphone/tablet e cambio sorgente durante una ricerca. Per verificare l'audio in diretta avviare DM Recaster Pro e premere Streaming, poi Play.

