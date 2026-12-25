# Guide de configuration — Google Sign-In, Website et Release APK

Ce guide décrit les étapes exactes à effectuer pour activer **Google Sign-In**, déployer le **site web** et publier l'**APK Android signé** dans **GitHub Releases**.

---

## 1. Appliquer les migrations Supabase

Exécutez les trois migrations SQL dans **Supabase Dashboard → SQL Editor** (ou via `supabase db push`) :

1. `supabase/migrations/202612240001_initial.sql`
2. `supabase/migrations/202612240002_google_auth_profile.sql` (remplit `display_name` depuis Google `full_name` / `name`)
3. `supabase/migrations/202612240003_public_feed_read.sql` (autorise la lecture publique des vidéos actives sans connexion, façon TikTok)

Après votre première connexion, promouvez votre compte en administrateur (en remplaçant l'UUID) :

```sql
update public.profiles
set role = 'admin'
where id = '<VOTRE_UUID_AUTH_USER>';
```

---

## 2. Configurer Google Sign-In

### A. Google Cloud Console
1. Ouvrez **Google Cloud Console → APIs & Services → Credentials**.
2. Créez un **OAuth 2.0 Client ID** de type **Web application**.
3. Dans **Authorized redirect URIs**, ajoutez l'URL de callback Supabase :
   `https://<VOTRE_PROJECT_REF>.supabase.co/auth/v1/callback`
4. Copiez le **Client ID** et le **Client Secret**.

### B. Supabase Dashboard
1. Allez dans **Authentication → Providers → Google**.
2. Activez **Enable Sign in with Google** et collez le **Client ID** et **Client Secret**.
3. Allez dans **Authentication → URL Configuration** :
   - **Site URL** : votre URL de production (ex. `https://connacri.github.io/VideoFeed/` ou l'URL AI Studio).
   - **Redirect URLs** : ajoutez :
     - `http://localhost:3000`
     - `https://connacri.github.io/VideoFeed/**`
     - `videofeed://auth/callback` (obligatoire pour le retour OAuth Google dans l'application React Native Android). Le manifeste Android généré en CI déclare automatiquement ce deep link.

---

## 3. Secrets GitHub (déjà ajoutés / à vérifier)

Dans **GitHub → Settings → Secrets and variables → Actions** :

### Pour le Website & CI (accepte l'un ou l'autre nom)
- `SUPABASE_URL` (ou `VITE_SUPABASE_URL`)
- `SUPABASE_PUBLISHABLE_KEY` (ou `SUPABASE_ANON_KEY` ou `VITE_SUPABASE_ANON_KEY`)

> **Important** : n'utilisez **jamais** la clé `service_role` dans le front-end ni dans l'APK.

### Pour l'APK Android signé
- `ANDROID_KEYSTORE_BASE64` (`base64 -w 0 release.keystore`)
- `ANDROID_KEY_ALIAS`
- `ANDROID_KEYSTORE_PASSWORD`
- `ANDROID_KEY_PASSWORD`

---

## 4. Déployer le Website (GitHub Pages)

1. Synchronisez le projet vers GitHub depuis AI Studio.
2. Dans **GitHub → Settings → Pages**, choisissez **Source: GitHub Actions**.
3. Chaque push sur `main` déclenche `.github/workflows/deploy-web.yml` et publie automatiquement le site web.

---

## 5. Générer la Release Website + APK sur GitHub Releases

1. Créez et poussez un tag de version :
   ```bash
   git tag v1.0.0
   git push origin v1.0.0
   ```
2. Le workflow `.github/workflows/release-android.yml` :
   - compile le site web et attache `videofeed-web.tar.gz` + `WEB-SHA256SUMS.txt` à la **GitHub Release** ;
   - compile et signe l'APK Android (`*.apk` + `APK-SHA256SUMS.txt`) **dès que** le projet natif `apps/android/android/gradlew` et les 4 secrets `ANDROID_*` sont présents dans le dépôt.
3. Tant que le dossier natif React Native `apps/android/android/` n'est pas généré localement (via `npx @react-native-community/cli init`), le workflow publie proprement le bundle web avec un avertissement explicite au lieu de planter.


## Google Sign-In dans l'application Android React Native

L'écran de connexion natif expose « Continuer avec Google ». Le flux utilise Supabase OAuth avec PKCE : l'application demande une URL à Supabase, ouvre le navigateur système, reçoit le retour sur videofeed://auth/callback puis échange le code avec exchangeCodeForSession. Le PKCE verifier est conservé par Supabase dans AsyncStorage.

Le manifeste Android est généré en CI ; le script configure-react-native-android.mjs ajoute l'intent-filter du schéma videofeed et le mode singleTask à MainActivity. Aucun Google Client Secret ni clé Supabase service_role n'est embarqué dans l'APK.

Le fournisseur Google doit être activé dans Supabase. Dans Google Cloud, le redirect URI autorisé reste l'URL Supabase /auth/v1/callback. Dans Supabase Authentication > URL Configuration, ajoutez videofeed://auth/callback aux Redirect URLs.

## Safe areas Android

Les écrans de connexion, flux, historique, favoris et profil utilisent SafeAreaView depuis react-native-safe-area-context. Le flux mesure sa hauteur après l'inset supérieur afin que le snap vertical corresponde à la zone réellement visible ; la barre d'onglets conserve l'inset inférieur géré par React Navigation.
