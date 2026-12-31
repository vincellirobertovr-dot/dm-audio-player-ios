DM Audio Player 0.1.96 - progetto GitHub

Estrai tutto lo ZIP in una cartella. I file package.json, package-lock.json e la cartella .github devono essere nella radice del repository GitHub (non in una sottocartella aggiuntiva).

1. Crea un repository GitHub e carica il contenuto estratto, includendo la cartella nascosta .github.
2. Vai su Actions > Build iOS IPA > Run workflow e scegli il branch.
3. Al termine scarica l'artifact App-unsigned e apri lo ZIP: contiene App-unsigned.ipa e il suo SHA-256.
4. Firma l'IPA tramite Sideloadly/AltStore con il tuo account prima di installarlo. Lo ZIP del progetto non contiene un IPA precompilato.

Il workflow usa npm ci, rigenera www-ios, sincronizza ios e compila su macos-latest. Il progetto iOS usa Swift Package Manager: CocoaPods viene eseguito solo se esiste un Podfile. Dettagli in ios/BUILD-IPA.md.

Esclusi: node_modules, backup, chiavi/password di firma, cache, build, log, report, APK/IPA e asset iOS generati (rigenerati dal workflow). Le librerie Android vendorizzate in android/libs sono conservate per mantenere completo il progetto nativo esistente.

Le vecchie chiavi Android non sono incluse: conserva separatamente la cartella originale android/signing per aggiornare installazioni gia firmate. Non caricarla mai su GitHub.