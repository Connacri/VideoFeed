# Cahier des charges — VideoFeed
## Application Android de lecture de flux YouTube et TikTok
**Document destiné à Google AI Studio — Build / génération de l'application**

- Version : 1.0
- Date : 24 décembre 2026
- Statut : spécifications fonctionnelles et techniques de référence
- Plateforme initiale : Android
- Nom de travail : VideoFeed

---

## 1. Objectif du projet

Construire une application Android permettant à des utilisateurs authentifiés de consulter un flux vidéo centralisé, composé de contenus YouTube et TikTok sélectionnés et administrés depuis Supabase.

Les administrateurs enregistrent des liens de contenus ou de collections compatibles. L'application récupère les données autorisées, normalise les contenus et les présente dans une expérience mobile cohérente.

L'application doit proposer :
- un flux vidéo vertical et paginé ;
- la lecture via les lecteurs officiels des plateformes ;
- un historique personnel de lecture ;
- une liste de favoris ;
- un cache local des métadonnées ;
- un fonctionnement dégradé hors connexion ;
- une synchronisation différée avec Supabase ;
- une séparation stricte entre les droits administrateur et utilisateur.

**Règle fondamentale :** ne pas télécharger, extraire, contourner ou redistribuer les flux vidéo des plateformes. Utiliser leurs lecteurs et mécanismes d'intégration officiels. L'application orchestre l'expérience et les métadonnées ; YouTube et TikTok restent responsables de l'hébergement et de la lecture de leurs contenus.

## 2. Décisions validées

| Sujet | Décision |
|---|---|
| Sources | YouTube et TikTok |
| Types de sources | Vidéo individuelle, playlist/collection compatible, profil |
| Authentification | Obligatoire via Supabase Auth |
| Historique | SQLite local + synchronisation Supabase |
| Favoris | SQLite local + synchronisation Supabase |
| Offline | Cache avancé des données, historique et favoris ; lecture vidéo généralement en ligne |
| UI Android | React Native + TypeScript |
| Logique métier | Rust |
| Base distante | Supabase PostgreSQL |
| Sécurité | PostgreSQL RLS, aucun secret serveur dans l'application |
| Première cible | Android, priorité ARM64 |
| Langue initiale | Français ; architecture prête pour l'internationalisation |

## 3. Instructions impératives à Google AI Studio

Agir comme une équipe senior composée d'un architecte mobile, d'un ingénieur Rust, d'un ingénieur React Native, d'un ingénieur Supabase/PostgreSQL et d'un ingénieur QA/DevOps.

### 3.1 Méthode de travail

1. Inspecter les fichiers et la structure du projet avant toute modification.
2. Établir un plan d'implémentation et un registre des chantiers.
3. Implémenter par lots cohérents, sans générer tout le code dans un seul fichier.
4. Conserver une architecture modulaire, testable et maintenable.
5. Après chaque lot : formatter, compiler, exécuter les tests et corriger les régressions.
6. Ne jamais déclarer une fonctionnalité terminée sans preuve de compilation ou test correspondant.
7. Ne pas remplacer une vraie intégration par des données fictives ou un faux succès.
8. Ne pas supprimer une fonctionnalité existante sans justification et validation.
9. Ne pas réécrire inutilement les fichiers générés par React Native ou Android Gradle.
10. Si une API officielle ne permet pas une fonctionnalité, expliquer précisément la limite et proposer un comportement conforme.

### 3.2 Contraintes de code

- TypeScript strict ; éviter `any`.
- Rust stable, `cargo fmt`, `cargo clippy` sans avertissements et tests unitaires.
- Aucun secret dans Git, dans le bundle JS ou dans l'APK.
- Aucun `service_role` Supabase côté mobile.
- Aucun scraping HTML des plateformes.
- Aucune extraction de URL de flux vidéo.
- Aucune WebView utilisée pour construire toute l'application : WebView uniquement pour les lecteurs embarqués si nécessaire.
- Aucun lecteur simultané non maîtrisé : un seul lecteur actif à la fois.
- Listes virtualisées ; pas de `ScrollView` contenant tous les éléments du feed.
- Pagination côté serveur et rendu progressif.
- Éviter les appels réseau répétés et les re-renders inutiles.
- Toute opération réseau doit gérer chargement, erreur, timeout, retry et annulation lorsque pertinent.

## 4. Périmètre fonctionnel

### 4.1 Authentification et session

L'accès aux flux exige une session valide.

Fonctions :
- connexion par email et mot de passe avec Supabase Auth ;
- inscription si activée par la politique produit ;
- réinitialisation du mot de passe ;
- persistance de session via un stockage mobile adapté ;
- renouvellement du token ;
- déconnexion ;
- gestion des sessions expirées ;
- écran d'accès refusé pour un compte désactivé.

Le rôle utilisateur ne doit jamais être fourni ou modifiable par le client. Le trigger de création de profil attribue par défaut le rôle `user`. Le rôle `admin` est attribué par une opération serveur/opérateur protégée.

### 4.2 Rôles

**Utilisateur**
- consulter les sources et contenus actifs ;
- lire les vidéos via les lecteurs officiels ;
- consulter et gérer son historique ;
- ajouter et retirer ses favoris ;
- utiliser le cache local ;
- synchroniser ses données personnelles.

**Administrateur**
- toutes les capacités utilisateur ;
- ajouter, modifier, activer, désactiver et supprimer des sources ;
- gérer les contenus normalisés associés ;
- définir l'ordre d'affichage ;
- consulter l'état de disponibilité des sources ;
- contrôler la publication des contenus.

Ne pas créer de compte administrateur codé en dur. Prévoir une procédure documentée d'attribution du premier rôle admin depuis un environnement Supabase de confiance.

### 4.3 Gestion des sources administrées

Chaque source possède au minimum :
- identifiant UUID ;
- plateforme (`youtube` ou `tiktok`) ;
- type (`video`, `playlist`, `profile`) ;
- URL source ;
- titre ou libellé facultatif ;
- état actif/inactif ;
- ordre d'affichage ;
- auteur de création ;
- dates de création et modification.

À l'ajout d'une URL :
1. valider le schéma HTTPS ;
2. vérifier strictement le domaine ;
3. identifier la plateforme ;
4. classifier le type de source ;
5. normaliser l'URL ;
6. vérifier les doublons ;
7. enregistrer la source ;
8. importer uniquement les métadonnées autorisées et disponibles ;
9. afficher clairement les erreurs ou limitations du fournisseur.

Domaines autorisés à valider explicitement :
- `youtube.com` et sous-domaines nécessaires ;
- `youtu.be` ;
- `tiktok.com` et sous-domaines officiels nécessaires.

Refuser les domaines ressemblants ou non autorisés, par exemple `youtube.com.example.org`.

Ne jamais faire un fetch serveur arbitraire vers une URL administrateur sans protections SSRF, liste d'hôtes autorisés, validation des redirections et limites réseau.

### 4.4 Comportement selon le type de source

| Plateforme / type | Comportement attendu |
|---|---|
| YouTube vidéo | lecteur officiel IFrame |
| YouTube playlist | lecteur officiel avec identifiant de playlist |
| YouTube profil/chaîne | fiche ou lien de chaîne ; ne pas promettre un feed complet sans API officielle autorisée |
| TikTok vidéo | Embed Player officiel |
| TikTok playlist | Embed Player si le type est pris en charge par l'intégration officielle |
| TikTok profil | carte de profil intégrée ; pas de garantie d'accès programmatique à toutes les publications |

Pour un feed vertical unifié, l'administrateur doit pouvoir enregistrer des liens de publications individuelles. Un profil ne doit pas être présenté comme une liste complète de vidéos si l'API officielle ne le permet pas.

La disponibilité des intégrations, leurs paramètres, leurs restrictions, les règles d'autoplay et les événements exposés doivent être vérifiés dans la documentation officielle à la date de développement. Ne pas inventer de fonctions API.

### 4.5 Feed vidéo

Écran principal :
- affichage vertical ;
- une vidéo par page/élément ;
- navigation par swipe ;
- lecteur adapté à la plateforme ;
- titre et attribution ;
- bouton favori ;
- accès à l'historique ;
- état de chargement ;
- état indisponible/supprimé ;
- message réseau si le contenu nécessite Internet.

Règles de performance :
- liste virtualisée (`FlatList` ou équivalent) ;
- `keyExtractor` stable ;
- `initialNumToRender` réduit ;
- `windowSize` maîtrisé ;
- pagination par curseur ;
- préchargement limité au prochain élément ;
- un seul lecteur actif ;
- pause du lecteur précédent avant activation du suivant ;
- libération des ressources à la sortie de l'écran ;
- pause en arrière-plan et à la perte de focus ;
- éviter le montage simultané de nombreux WebView.

Ne pas promettre un autoplay si le fournisseur ou Android le bloque. Prévoir un bouton de lecture lorsque nécessaire.

### 4.6 Historique

Chaque événement d'historique comprend :
- `event_id` UUID généré côté client ;
- `user_id` ;
- `feed_item_id` ;
- `occurred_at` UTC ;
- progression si exposée par le lecteur ;
- durée si exposée ;
- indicateur `completed` ;
- état local de synchronisation.

L'historique doit :
- s'enregistrer localement immédiatement ;
- être visible sans attendre le réseau ;
- être synchronisé en arrière-plan ;
- résister à la fermeture forcée de l'application ;
- éviter les doublons grâce à `event_id` ;
- être isolé par utilisateur ;
- permettre l'effacement de l'historique personnel selon la politique produit.

Les événements réellement disponibles diffèrent selon les lecteurs. Ne pas inventer une progression précise si le lecteur ne l'expose pas.

### 4.7 Favoris

- ajouter/retirer un contenu des favoris ;
- persister localement ;
- synchroniser avec Supabase ;
- gérer les conflits de manière déterministe ;
- afficher les contenus supprimés ou inactifs avec un état explicite, sans tenter de les lire.

### 4.8 Mode hors connexion

Disponible hors connexion :
- derniers contenus et métadonnées mis en cache ;
- historique local ;
- favoris locaux ;
- actions en attente de synchronisation ;
- consultation des écrans locaux.

Non garanti hors connexion :
- lecture des vidéos YouTube/TikTok ;
- chargement des contenus non mis en cache ;
- récupération de nouvelles métadonnées.

Au retour du réseau :
1. vérifier l'état de session ;
2. renouveler le token si nécessaire ;
3. synchroniser l'outbox ;
4. dédupliquer les événements ;
5. récupérer les changements distants ;
6. mettre à jour le cache ;
7. exposer l'état de synchronisation à l'interface.

Ne jamais supprimer un événement de l'outbox avant accusé de réception serveur.

## 5. Architecture technique cible

### 5.1 Monorepo

```text
videofeed/
├── apps/
│   └── android/
│       ├── src/
│       │   ├── app/
│       │   ├── navigation/
│       │   ├── screens/
│       │   ├── components/
│       │   ├── features/
│       │   │   ├── auth/
│       │   │   ├── feed/
│       │   │   ├── history/
│       │   │   ├── favorites/
│       │   │   └── admin/
│       │   ├── players/
│       │   │   ├── youtube/
│       │   │   └── tiktok/
│       │   ├── services/
│       │   └── types/
│       ├── specs/
│       └── android/
├── crates/
│   ├── domain/
│   ├── application/
│   ├── infrastructure/
│   └── core/
├── supabase/
│   ├── migrations/
│   ├── tests/
│   └── seed.sql
├── docs/
├── scripts/
└── .github/
    └── workflows/
```

### 5.2 React Native

Responsabilités :
- interface et navigation ;
- formulaires et validation de présentation ;
- état de session ;
- intégration Supabase Auth ;
- cycle de vie des lecteurs ;
- affichage des données fournies par Rust ;
- accessibilité et internationalisation.

React Native ne doit pas devenir le lieu où sont dupliquées les règles métier.

### 5.3 Rust

Crates et responsabilités :

**`domain`**
- entités et types métier ;
- plateformes et types de sources ;
- validation des invariants ;
- erreurs métier.

**`application`**
- cas d'utilisation ;
- validation des commandes ;
- orchestration du feed, historique, favoris et synchronisation.

**`infrastructure`**
- SQLite ;
- repositories ;
- outbox ;
- client HTTP Supabase ;
- retry et backoff ;
- sérialisation.

**`core`**
- façade publique stable ;
- API appelée depuis le pont natif ;
- export de bibliothèque Android.

Le code métier et la synchronisation doivent être en Rust. Kotlin est limité à la couche d'intégration Android/JNI, aux APIs système indispensables et à l'enregistrement du TurboModule.

### 5.4 Pont React Native / Rust

Utiliser un Turbo Native Module typé (Codegen) exposant des fonctions asynchrones, par exemple :
- `initialize(databasePath)`
- `setAccessToken(jwt)`
- `normalizeSourceUrl(url)`
- `loadCachedFeed(cursor, limit)`
- `recordWatchEvent(payload)`
- `getHistory(cursor, limit)`
- `toggleFavorite(feedItemId)`
- `syncNow()`
- `getSyncStatus()`

Le module Kotlin doit rester mince. Il transmet les appels à Rust via JNI. Le nommage, les signatures JNI, le chargement `.so` et l'enregistrement Codegen doivent être validés sur la version React Native réellement verrouillée.

Ne pas présenter un fichier TypeScript de spécification comme une intégration native terminée.

### 5.5 SQLite

Tables locales minimales :
- `cached_feed_items`
- `cached_feed_sources`
- `watch_events`
- `favorites`
- `outbox`
- `sync_metadata`

Index requis :
- feed par position ;
- historique par utilisateur et date ;
- outbox par état et date ;
- favoris par utilisateur.

Activer les clés étrangères et WAL si le moteur SQLite retenu le permet. Utiliser des transactions pour toute écriture liée à l'outbox.

### 5.6 Supabase

Utiliser :
- Supabase Auth ;
- PostgreSQL ;
- RLS ;
- migrations SQL versionnées ;
- tests pgTAP ;
- Storage uniquement si un besoin réel de médias propres à l'application apparaît.

L'application mobile utilise uniquement la clé publique anon/publishable et le JWT de l'utilisateur. Toute clé `service_role` reste dans un environnement serveur sécurisé.

## 6. Modèle de données PostgreSQL

### 6.1 `profiles`

| Champ | Type | Règle |
|---|---|---|
| id | uuid | PK, référence `auth.users(id)` |
| display_name | text | nullable |
| role | enum | `user` par défaut, `admin` attribué côté confiance |
| is_active | boolean | true par défaut |
| created_at | timestamptz | now() |
| updated_at | timestamptz | now() |

### 6.2 `feed_sources`

| Champ | Type | Règle |
|---|---|---|
| id | uuid | PK |
| platform | enum | youtube / tiktok |
| source_type | enum | video / playlist / profile |
| source_url | text | URL validée |
| title | text | nullable |
| is_active | boolean | true par défaut |
| sort_order | integer | 0 par défaut |
| created_by | uuid | FK profiles |
| created_at | timestamptz | now() |
| updated_at | timestamptz | now() |

### 6.3 `feed_items`

| Champ | Type | Règle |
|---|---|---|
| id | uuid | PK |
| source_id | uuid | FK feed_sources |
| platform | enum | youtube / tiktok |
| external_id | text | identifiant externe |
| canonical_url | text | URL canonique |
| title | text | nullable |
| thumbnail_url | text | nullable |
| position | bigint | ordre du feed |
| is_active | boolean | true par défaut |
| created_at | timestamptz | now() |
| updated_at | timestamptz | now() |

Contrainte d'unicité recommandée : `(platform, external_id)` lorsque l'identifiant externe est stable et disponible.

### 6.4 `watch_history`

| Champ | Type | Règle |
|---|---|---|
| event_id | uuid | PK, idempotence |
| user_id | uuid | FK profiles |
| feed_item_id | uuid | FK feed_items |
| occurred_at | timestamptz | UTC |
| progress_seconds | integer | nullable, >= 0 |
| duration_seconds | integer | nullable, >= 0 |
| completed | boolean | false par défaut |
| created_at | timestamptz | now() |

### 6.5 `favorites`

- `user_id` UUID ;
- `feed_item_id` UUID ;
- `created_at` timestamptz ;
- clé primaire composite `(user_id, feed_item_id)`.

## 7. Sécurité RLS obligatoire

Activer RLS sur toutes les tables accessibles depuis le client.

| Table | SELECT | INSERT | UPDATE | DELETE |
|---|---|---|---|---|
| profiles | soi-même ou admin | trigger serveur | aucune mise à jour de rôle depuis client | aucune |
| feed_sources | sources actives ou admin | admin | admin | admin |
| feed_items | contenus actifs de sources actives ou admin | admin | admin | admin |
| watch_history | propriétaire ou admin | propriétaire uniquement | propriétaire uniquement | propriétaire ou admin |
| favorites | propriétaire ou admin | propriétaire uniquement | inutile | propriétaire |

Exigences :
- `auth.uid()` doit correspondre à `user_id` pour les écritures personnelles.
- Le client ne peut jamais modifier `role` ou `is_active` dans `profiles`.
- Le trigger signup crée toujours un profil `user`.
- La fonction de vérification admin doit être étroite, stable, avec `search_path` fixé et droits minimaux.
- Tester les politiques avec au moins deux utilisateurs ordinaires et un admin.
- Vérifier les accès anonymes : aucune donnée privée ne doit être accessible.
- Ne pas se fier aux contrôles UI pour la sécurité.

## 8. API et contrats applicatifs

Définir des contrats typés entre UI et Rust.

Exemples de commandes :
- `NormalizeSourceUrl { url }`
- `LoadFeed { cursor, limit }`
- `RecordWatchEvent { event_id, feed_item_id, occurred_at, progress_seconds, duration_seconds, completed }`
- `ToggleFavorite { feed_item_id }`
- `SyncPending { max_batch_size }`

Exemples de réponses :
- `Result<T, AppError>` ;
- erreur avec code stable, message affichable et caractère retryable ;
- pagination `{ items, next_cursor, has_more }` ;
- état sync `{ pending_count, last_success_at, last_error, is_running }`.

Ne pas exposer les détails SQLite, JNI ou HTTP à l'interface.

## 9. UX/UI — écrans requis

### 9.1 Authentification
- écran connexion ;
- écran inscription si activée ;
- récupération mot de passe ;
- états de chargement et erreurs ;
- session expirée.

### 9.2 Navigation principale
Navigation inférieure :
1. Flux
2. Historique
3. Favoris
4. Profil

L'administration peut être un écran séparé visible uniquement aux administrateurs.

### 9.3 Flux
- contenu plein écran ou quasi plein écran ;
- swipe vertical ;
- actions accessibles ;
- indication plateforme ;
- état de lecture ;
- chargement et erreur ;
- contenu indisponible ;
- pagination progressive.

### 9.4 Historique
- liste inversée chronologiquement ;
- date/heure ;
- titre et plateforme ;
- progression si connue ;
- accès au contenu ;
- suppression individuelle et effacement global avec confirmation.

### 9.5 Favoris
- liste virtualisée ;
- suppression rapide ;
- état indisponible ;
- tri récent.

### 9.6 Administration
- liste des sources ;
- ajout URL ;
- validation et aperçu ;
- modification du titre ;
- activation/désactivation ;
- suppression avec confirmation ;
- gestion de l'ordre ;
- état d'import et erreurs.

### 9.7 Profil et paramètres
- identité et rôle ;
- état de connexion ;
- état de synchronisation ;
- espace/cache utilisé si disponible ;
- action synchroniser maintenant ;
- déconnexion.

## 10. Design system

Créer une interface moderne, sobre et orientée vidéo.

Principes :
- mode sombre prioritaire pour le lecteur ;
- contraste WCAG adapté ;
- typographie lisible ;
- cibles tactiles confortables ;
- safe areas Android ;
- navigation cohérente ;
- animations courtes et non bloquantes ;
- placeholders/skeletons ;
- états vides et erreurs travaillés ;
- prise en charge des tailles d'écran Android.

Ne pas copier pixel par pixel TikTok ou YouTube. Concevoir une identité propre à VideoFeed.

## 11. Performance et consommation

Objectifs à mesurer, pas à supposer :
- démarrage et affichage du shell UI rapides ;
- première page du feed affichée dès que le cache le permet ;
- une seule instance de lecteur active ;
- mémoire contrôlée lors du swipe prolongé ;
- pagination et images différées ;
- requêtes groupées ;
- debounce des événements de progression ;
- synchronisation en lots ;
- retry avec exponential backoff et jitter ;
- pas de boucle de polling agressive ;
- arrêt des tâches quand l'application est inactive.

Fournir des mesures Android (profiling mémoire, CPU, réseau) avant release.

## 12. Gestion des erreurs

Prévoir des catégories :
- `AUTH_REQUIRED`
- `SESSION_EXPIRED`
- `FORBIDDEN`
- `INVALID_SOURCE_URL`
- `UNSUPPORTED_SOURCE`
- `PROVIDER_UNAVAILABLE`
- `NETWORK_UNAVAILABLE`
- `SYNC_RETRYABLE`
- `SYNC_CONFLICT`
- `LOCAL_STORAGE_ERROR`
- `UNKNOWN`

Les messages utilisateur doivent être compréhensibles. Les logs techniques ne doivent contenir ni mot de passe, ni JWT, ni clé privée.

## 13. Tests requis

### 13.1 Rust
- parsing et normalisation URL ;
- rejet des domaines usurpés ;
- classification vidéo/playlist/profil ;
- validation progression/durée ;
- insertion SQLite ;
- transaction outbox ;
- déduplication `event_id` ;
- retry et backoff ;
- isolation des données par utilisateur.

Commandes :
```bash
cargo fmt --all -- --check
cargo clippy --workspace --all-targets -- -D warnings
cargo test --workspace
```

### 13.2 React Native
- tests des écrans et états ;
- validation des URL côté UI (sans remplacer Rust) ;
- session et navigation ;
- feed vide/chargement/erreur ;
- favoris ;
- historique ;
- tests de pagination ;
- absence de montage de plusieurs lecteurs actifs.

### 13.3 Supabase / SQL
- migrations depuis une base vide ;
- trigger signup ;
- RLS utilisateur A vs utilisateur B ;
- accès admin ;
- refus d'écriture des sources par user ;
- refus de modification du rôle ;
- historique privé ;
- favoris privés ;
- événements idempotents.

### 13.4 Android réel
- installation propre ;
- connexion et déconnexion ;
- reprise après fermeture forcée ;
- perte et retour réseau ;
- navigation rapide dans le feed ;
- pause arrière-plan ;
- rotation et changements de fenêtre ;
- lecture YouTube ;
- lecture TikTok ;
- appareil ARM64 ;
- mémoire après une session de lecture prolongée.

## 14. CI/CD GitHub Actions

### 14.1 CI sur pull request et `main`

Jobs :
1. checkout ;
2. setup Rust stable et cache Cargo ;
3. `cargo fmt --check` ;
4. `cargo clippy` ;
5. `cargo test` ;
6. setup Node avec version verrouillée ;
7. `npm ci` ;
8. typecheck TypeScript ;
9. lint ;
10. tests Jest ;
11. démarrage Supabase local ;
12. `supabase db reset` ;
13. `supabase test db` ;
14. build Android Debug si le projet Android natif est présent.

### 14.2 Release

Déclenchement par tag `v*` :
- build Rust pour `arm64-v8a` ;
- build APK release ;
- signature via secrets GitHub ;
- contrôle que l'APK existe et n'est pas vide ;
- génération SHA-256 ;
- notes de version ;
- publication GitHub Release.

Secrets autorisés :
- `ANDROID_KEYSTORE_BASE64`
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_PASSWORD`

Ne jamais mettre les secrets Supabase serveur dans le pipeline mobile. Les valeurs publiques Supabase peuvent être injectées au build, mais RLS doit rester la frontière de sécurité.

## 15. Documentation à produire

- `README.md` : installation et démarrage ;
- `docs/ARCHITECTURE.md` ;
- `docs/DATABASE.md` ;
- `docs/SECURITY.md` ;
- `docs/SYNC.md` ;
- `docs/PROVIDERS.md` ;
- `docs/BUILD-ANDROID.md` ;
- `docs/TESTING.md` ;
- `docs/RELEASE.md` ;
- `docs/DECISIONS.md` : décisions d'architecture et compromis.

## 16. Registre de chantier

Maintenir `docs/WORKLOG.md` avec les colonnes :

| ID | Chantier | Statut | Preuve | Blocage |
|---|---|---|---|---|
| P0 | Monorepo et toolchains | open | — | — |
| P1 | Compilation Rust | open | logs CI | — |
| P2 | Projet React Native Android | open | build Debug | — |
| P3 | TurboModule JNI | open | test bridge | — |
| P4 | Auth Supabase | open | tests auth | — |
| P5 | Schéma et RLS | open | pgTAP | — |
| P6 | Sources admin | open | tests CRUD/RLS | — |
| P7 | Feed et pagination | open | tests UI | — |
| P8 | SQLite et outbox | open | tests intégration | — |
| P9 | Synchronisation | open | test offline/online | — |
| P10 | Lecteur YouTube | open | test appareil | — |
| P11 | Lecteur TikTok | open | test appareil | — |
| P12 | Historique et favoris | open | tests e2e | — |
| P13 | CI/CD et signature | open | GitHub Release | — |
| P14 | QA Android | open | rapport de test | — |

Statuts autorisés : `open`, `in_progress`, `blocked`, `done`. Un chantier ne passe à `done` qu'avec une preuve vérifiable.

## 17. Ordre d'implémentation obligatoire

### Phase 0 — Audit et fondations
- inspecter le dépôt ;
- confirmer versions et toolchains ;
- corriger l'arborescence ;
- générer le projet Android React Native avec versions verrouillées ;
- committer les lockfiles.

### Phase 1 — Build minimal
- compiler Rust ;
- compiler l'application Android vide ;
- intégrer le `.so` ;
- faire fonctionner le TurboModule ;
- tester un aller-retour TypeScript → Kotlin/JNI → Rust.

### Phase 2 — Backend et sécurité
- appliquer migrations ;
- tester RLS ;
- auth ;
- profils et rôles ;
- CRUD admin des sources.

### Phase 3 — Données et offline
- SQLite ;
- repositories ;
- outbox transactionnelle ;
- synchronisation idempotente ;
- tests de coupure réseau.

### Phase 4 — Expérience de lecture
- feed paginé ;
- adaptateur YouTube ;
- adaptateur TikTok ;
- cycle de vie du lecteur ;
- historique et favoris.

### Phase 5 — Qualité et release
- tests automatisés ;
- tests physiques ;
- profiling ;
- signature ;
- checksum ;
- GitHub Release.

Ne pas commencer la phase suivante si les critères de sortie de la phase courante ne sont pas satisfaits.

## 18. Critères d'acceptation finaux

Le produit est accepté uniquement si :

1. Un utilisateur non connecté ne peut pas accéder au feed.
2. Un utilisateur normal ne peut pas créer/modifier/supprimer une source.
3. Un administrateur peut gérer les sources.
4. Les URL non YouTube/TikTok sont refusées.
5. Les domaines usurpés sont refusés.
6. Les contenus actifs apparaissent dans un feed paginé.
7. Les lecteurs officiels s'ouvrent correctement sur appareil Android réel.
8. Un seul lecteur est actif à la fois.
9. L'historique est enregistré localement sans réseau.
10. L'historique se synchronise après retour du réseau sans doublons.
11. Les favoris survivent au redémarrage et se synchronisent.
12. Les données d'un utilisateur ne sont pas visibles par un autre.
13. Le rôle admin ne peut pas être modifié depuis le client.
14. L'application affiche clairement les limites de lecture hors ligne.
15. Les tests Rust, TypeScript et Supabase passent.
16. L'APK release est signé et installable.
17. Un checksum SHA-256 accompagne la release.
18. Aucun secret serveur n'est présent dans le dépôt ou l'APK.

## 19. Consignes de sortie de Google AI Studio

À chaque étape, fournir :
- les fichiers créés/modifiés ;
- les décisions techniques prises ;
- les commandes exécutées ;
- les résultats réels des tests ;
- les erreurs restantes ;
- les tâches ouvertes ;
- les risques ou limitations fournisseurs.

Ne jamais écrire « terminé », « compilé », « testé » ou « publié » sans preuve correspondante.

Commencer par auditer le dépôt existant et comparer son contenu à ce cahier des charges. Ensuite, proposer un plan priorisé et exécuter le premier chantier sans écraser les fichiers utiles.
