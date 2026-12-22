# DM Audio Player per iPhone e iPad

Progetto Capacitor iOS separato dall'app Android Java esistente. Core, CLI e piattaforma iOS sono allineati alla versione **8.7.1**. La versione dell'app resta **0.1.84**.

L'archivio `DM-Player-iOS-progetto-0.1.84.zip` contiene il progetto iOS, gli asset web e il workflow; non contiene la build Android né le sue chiavi di firma.

## Preparazione e sincronizzazione

```sh
npm ci
npm run check
npm run build:ios
npx cap copy ios
npx cap sync ios
```

`www-ios/` e `ios/App/App/public/` sono generati. `scripts/prepare-ios.cjs` copia soltanto gli asset web necessari e aggiunge `ios-runtime.js` solo al pacchetto iOS. Non eseguire `cap add android` o `cap sync android`: Android continua a usare il proprio progetto e `android/build-apk.ps1`.

Su Mac con Xcode 26 o successivo:

```sh
npm run open:ios
```

Il target **App** supporta iPhone e iPad, iOS/iPadOS 15 o successivo, orientamento verticale e orizzontale. Il progetto usa Swift Package Manager, senza CocoaPods. `allowsInlineMediaPlayback` è configurato nel controller WKWebView; il debugging web è configurato in `capacitor.config.json`.

## Generazione dell'IPA su GitHub

1. Caricare il progetto in un repository GitHub, includendo `ios/`, `package-lock.json`, `capacitor.config.json`, `ios-runtime.js`, gli script e gli asset web.
2. Aprire **Actions → Build iOS IPA → Run workflow**.
3. Al termine scaricare l'artifact **DM-Player-Audio-by-RobDJ-ios**, che contiene `DM-Player-Audio-by-RobDJ-ios.ipa` e il relativo SHA-256.

Il workflow compila un archivio **per dispositivo**, non per simulatore, con `CODE_SIGNING_ALLOWED=NO`. L'IPA non è firmato: Sideloadly o AltStore devono firmarlo con l'account Apple dell'utente prima dell'installazione. Non servono certificati o password Apple nei segreti GitHub. Non è un pacchetto App Store/TestFlight.

Questa preparazione da Windows non verifica la compilazione Swift/Xcode o il funzionamento su dispositivo: la prima build macOS e la prova su iPhone/iPad devono ancora essere eseguite.

## Audio, rete e File

- `AVAudioSession` usa la categoria `.playback`, e `Info.plist` abilita `UIBackgroundModes: audio`. L'audio in riproduzione può continuare in background; non vengono avviati timer silenziosi per tenere viva l'app.
- Lock Screen e Bluetooth usano `navigator.mediaSession`, con metadati, copertina, posizione e azioni Play/Pausa, Precedente, Successivo e seek. Il ritorno in primo piano emette `dm:app-resumed`. L'integrazione non aggiunge una schermata CarPlay: una vera app CarPlay richiede un'integrazione e autorizzazioni Apple specifiche.
- Esplora riproduce direttamente gli URL HTTPS di Audius/Archive.org. Le richieste ai cataloghi usano `CapacitorHttp`, senza il server/proxy Java Android. Le copertine locali usano tag e ricerca nativa iTunes senza chiavi utente.
- LIVE usa direttamente l'indirizzo configurato: audio alla radice `/`, metadati a `/metadata`, copertina a `/cover.jpg`. Impostare IP e porta del proprio DM Recaster Pro. Consentire la rete locale quando iOS lo chiede; per la VPN il telefono deve poter raggiungere quell'indirizzo. Le autorizzazioni ATS non creano una connessione VPN.
- Per analizzare un flusso esterno tramite WebAudio il server audio deve consentire CORS per l'origine dell'app. Il proxy Android non viene usato né simulato su iOS.
- L'icona **Cartelle** apre il selettore dell'app File. Non viene eseguita una scansione globale della memoria o della libreria Apple Music. I file selezionati vengono copiati nella libreria privata IndexedDB dell'app, con metadati e cover, e ripristinati alla riapertura. La playlist personale e l'ultima posizione restano in memoria locale. Lo spazio disponibile sul dispositivo e i codec supportati da iOS restano vincolanti; i brani Apple Music protetti da DRM non sono file audio importabili.
- Le compilation YouTube usano il player ufficiale inline e il feed del canale, con elenco locale di riserva. Login, incorporabilità e riproduzione dei video restano soggetti al comportamento di YouTube/iOS.

Documentazione: [Capacitor iOS 8](https://capacitorjs.com/docs/v8/ios), [configurazione](https://capacitorjs.com/docs/config), [CapacitorHttp](https://capacitorjs.com/docs/apis/http).
