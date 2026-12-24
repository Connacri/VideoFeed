# VideoFeed — React Native + Rust + Supabase

Monorepo de démarrage pour un lecteur Android administré de contenus YouTube et TikTok.

## État du livrable

Ce dépôt est un **starter technique structuré**, pas une application déjà validée sur appareil ni une intégration fournisseur certifiée. Les points marqués `TODO` doivent être terminés et testés avant production, notamment le raccordement du TurboModule Kotlin/JNI, les lecteurs WebView et la configuration Supabase réelle.

### État exact des cibles Android

- Le workflow `Release Website & Android APK` construit actuellement le site Vite puis l'empaquette dans un conteneur **Capacitor Android**. Il ne compile pas le dossier React Native `apps/android`.
- `apps/android` contient une base de code React Native indépendante. La CI vérifie son TypeScript et ses tests unitaires, mais aucun projet Gradle React Native complet n'est encore versionné.
- Le TurboModule `NativeVideoCore` est une spécification Codegen uniquement. L'implémentation Kotlin, l'enregistrement du module, le chargement de la bibliothèque Rust et le pont JNI restent à réaliser et à valider sur appareil.
- Un APK Capacitor signé ne doit donc pas être présenté comme une version native React Native/Rust.


## Architecture

- `apps/android`: React Native / TypeScript, navigation et UI.
- `crates/*`: logique métier Rust, SQLite, synchronisation et pont JNI.
- `supabase/migrations`: schéma PostgreSQL, fonctions et politiques RLS.
- `supabase/tests`: tests pgTAP.
- `.github/workflows`: CI et release Android.

### Flux de confiance

1. L'utilisateur s'authentifie avec Supabase Auth dans React Native.
2. Le client transmet l'access token au moteur Rust.
3. Rust appelle Supabase REST avec l'anon/publishable key et le JWT utilisateur.
4. PostgreSQL applique RLS. Aucun `service_role` n'est embarqué dans l'APK.
5. Les modifications locales sont persistées dans SQLite et une outbox.
6. Le moteur synchronise les événements lorsque le réseau est disponible.

L'authentification reste gérée par `@supabase/supabase-js` afin de bénéficier du SDK maintenu. Rust consomme le JWT courant et exécute les opérations métier/data. Ne jamais stocker le mot de passe utilisateur dans Rust ou SQLite.

## Prérequis

- Node.js LTS compatible avec la version React Native verrouillée.
- JDK 17 (à confirmer selon le template RN utilisé).
- Android SDK + NDK.
- Rust stable + target `aarch64-linux-android`.
- Android Studio pour émulateur et tests physiques.
- Supabase CLI pour migrations et tests locaux.

## Démarrage

1. Installer les dépendances JS :
   ```bash
   cd apps/android
   npm ci
   ```
2. Copier `.env.example` en `.env` et renseigner les valeurs Supabase publiques :
   ```env
   SUPABASE_URL=https://YOUR_PROJECT.supabase.co
   SUPABASE_ANON_KEY=YOUR_PUBLISHABLE_OR_ANON_KEY
   ```
   Ces valeurs ne sont pas des secrets serveur. Ne jamais ajouter `service_role`.
3. Installer la CLI Supabase, démarrer le stack local et appliquer les migrations :
   ```bash
   supabase start
   supabase db reset
   supabase test db
   ```
4. Construire Rust :
   ```bash
   cargo test --workspace
   cargo build -p videofeed-core --release
   ```
5. Android : générer le projet React Native avec la version exacte du template choisie, puis intégrer le dossier `apps/android/android` et le module natif décrit dans `apps/android/specs/NativeVideoCore.ts`. Le code Kotlin/JNI est un point d'intégration documenté et doit être complété/validé avec Codegen avant le premier APK.
6. Construire :
   ```bash
   cd apps/android/android
   ./gradlew assembleDebug
   ```

> Le dossier Android généré par React Native contient des fichiers dépendants de la version du CLI, du Gradle Plugin et du SDK. Ce starter ne fige pas artificiellement ces fichiers binaires/générés. Générer le squelette natif avec la version RN verrouillée, puis appliquer le module décrit ici.

## Décisions produit

- Sources ajoutées exclusivement par les administrateurs.
- `video`, `playlist` et `profile` sont des types de source, mais une source profil ne garantit pas un flux de vidéos exploitable par API.
- YouTube : IFrame Player officiel. Une playlist peut être intégrée via l'ID officiel.
- TikTok : Embed Player officiel pour une vidéo/playlist; embed profil pour la carte profil.
- Le feed unifié nécessite une liste de publications individuelles normalisées. Pas de scraping HTML ni d'extraction de flux vidéo.
- Offline : cache de métadonnées, historique, favoris et outbox. Pas de téléchargement/relecture hors ligne des vidéos de plateformes.
- Historique : local immédiat, synchronisation différée, déduplication par `event_id`.
- Un seul lecteur actif; pagination par curseur et préchargement limité.

## Sécurité

- RLS activée sur toutes les tables exposées.
- Les rôles sont attribués côté serveur par un administrateur de confiance, jamais depuis l'application.
- Les utilisateurs ne peuvent lire que leur historique/favoris.
- Les utilisateurs ne peuvent pas écrire les sources.
- Le rôle `admin` doit être attribué via SQL/dashboard protégé ou une fonction administrative contrôlée.
- Aucun secret `service_role`, clé privée de signature ou secret OAuth dans le dépôt ou l'APK.

## Validation avant production

- [ ] Créer le projet Supabase et appliquer les migrations.
- [ ] Vérifier les politiques RLS avec des comptes admin et user distincts.
- [ ] Finaliser l'implémentation Kotlin/JNI du TurboModule.
- [ ] Tester login, refresh token et logout.
- [ ] Tester les lecteurs sur appareils Android réels.
- [ ] Vérifier le comportement autoplay, pause, rotation, arrière-plan et navigation.
- [ ] Tester l'outbox après coupure réseau et fermeture forcée.
- [ ] Tester les migrations sur une base vide et une base existante.
- [ ] Signer l'APK avec une clé stockée dans GitHub Secrets.
- [ ] Faire un test de sécurité et de conformité des intégrations fournisseurs.

## Versions et reproductibilité

Les dépendances Rust sont déclarées dans `Cargo.toml`; conserver et committer `Cargo.lock`. Le template React Native doit être généré avec une version explicitement verrouillée, puis `package-lock.json` doit être commité. Ne pas utiliser `latest` en CI.
