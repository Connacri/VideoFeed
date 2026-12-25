import React, {useEffect, useState} from 'react';
import {ActivityIndicator, AppState, Image, KeyboardAvoidingView, Linking, Platform, Pressable, ScrollView, Text, TextInput, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {supabase} from '../lib/supabase';

type AuthMode = 'login' | 'signup';
const AUTH_REDIRECT = 'videofeed://auth/callback';

export function LoginScreen() {
  const [mode, setMode] = useState<AuthMode>('login');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);
  const [notice, setNotice] = useState<string | null>(null);
  const [loading, setLoading] = useState(false);
  const [googleLoading, setGoogleLoading] = useState(false);

  useEffect(() => {
    const subscription = AppState.addEventListener('change', state => {
      if (state === 'active') setGoogleLoading(false);
    });
    return () => subscription.remove();
  }, []);

  async function signInWithGoogle() {
    setError(null); setNotice(null); setGoogleLoading(true);
    try {
      const {data, error: authError} = await supabase.auth.signInWithOAuth({
        provider: 'google',
        options: {redirectTo: AUTH_REDIRECT, skipBrowserRedirect: true,
          queryParams: {access_type: 'offline', prompt: 'select_account'}},
      });
      if (authError) throw authError;
      if (!data.url) throw new Error('URL de connexion Google introuvable.');
      await Linking.openURL(data.url);
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Connexion Google impossible.');
      setGoogleLoading(false);
    }
  }

  async function submit() {
    const normalizedEmail = email.trim().toLowerCase();
    if (!normalizedEmail || password.length < 6) {
      setError('Saisissez un email valide et un mot de passe de 6 caractères minimum.');
      return;
    }
    setError(null); setNotice(null); setLoading(true);
    try {
      if (mode === 'login') {
        const {error: authError} = await supabase.auth.signInWithPassword({email: normalizedEmail, password});
        if (authError) setError(authError.message);
      } else {
        const {data, error: authError} = await supabase.auth.signUp({email: normalizedEmail, password});
        if (authError) setError(authError.message);
        else if (!data.session) {
          setNotice('Compte créé. Vérifiez votre email pour confirmer votre inscription.');
          setMode('login'); setPassword('');
        }
      }
    } catch (cause) {
      setError(cause instanceof Error ? cause.message : 'Une erreur de connexion est survenue.');
    } finally { setLoading(false); }
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{flex: 1, backgroundColor: '#000'}}>
      <KeyboardAvoidingView style={{flex: 1, backgroundColor: '#000'}} behavior={Platform.OS === 'ios' ? 'padding' : undefined}>
        <ScrollView contentContainerStyle={{flexGrow: 1, justifyContent: 'center', padding: 24}} keyboardShouldPersistTaps="handled">
          <View style={{width: '100%', maxWidth: 440, alignSelf: 'center', gap: 16}}>
            <View style={{alignItems: 'center', marginBottom: 16}}>
              <View style={{width: 56, height: 56, borderRadius: 18, backgroundColor: '#fff', alignItems: 'center', justifyContent: 'center'}}>
                <Image source={require('../../resources/icon.png')} style={{width: 50, height: 50, borderRadius: 14}} resizeMode="cover" />
              </View>
              <Text style={{color: '#fff', fontSize: 25, fontWeight: '800', marginTop: 18}}>{mode === 'login' ? 'Connexion à VideoFeed' : 'Créer un compte'}</Text>
              <Text style={{color: '#999', textAlign: 'center', marginTop: 8, lineHeight: 20}}>Connectez-vous pour synchroniser vos favoris et votre historique.</Text>
            </View>
            <Pressable accessibilityRole="button" disabled={googleLoading || loading} onPress={() => void signInWithGoogle()}
              style={{minHeight: 52, borderRadius: 10, backgroundColor: '#fff', flexDirection: 'row', gap: 12,
                alignItems: 'center', justifyContent: 'center', opacity: googleLoading || loading ? 0.65 : 1}}>
              {googleLoading ? <ActivityIndicator color="#111" /> : <Text style={{color: '#4285F4', fontSize: 18, fontWeight: '900'}}>G</Text>}
              <Text style={{color: '#111', fontWeight: '800'}}>Continuer avec Google</Text>
            </Pressable>
            <View style={{flexDirection: 'row', alignItems: 'center', gap: 12}}>
              <View style={{height: 1, flex: 1, backgroundColor: '#333'}} /><Text style={{color: '#777', fontSize: 11}}>OU AVEC EMAIL</Text><View style={{height: 1, flex: 1, backgroundColor: '#333'}} />
            </View>
            <TextInput value={email} onChangeText={setEmail} placeholder="Adresse email" placeholderTextColor="#777"
              keyboardType="email-address" autoCapitalize="none" autoComplete="email" textContentType="emailAddress"
              editable={!loading && !googleLoading} style={{minHeight: 52, borderRadius: 10, borderWidth: 1, borderColor: '#333', backgroundColor: '#111', color: '#fff', paddingHorizontal: 16}} />
            <TextInput value={password} onChangeText={setPassword} placeholder="Mot de passe (6 caractères minimum)" placeholderTextColor="#777"
              secureTextEntry autoCapitalize="none" autoComplete={mode === 'login' ? 'current-password' : 'new-password'}
              textContentType={mode === 'login' ? 'password' : 'newPassword'} editable={!loading && !googleLoading}
              onSubmitEditing={() => void submit()} returnKeyType="go"
              style={{minHeight: 52, borderRadius: 10, borderWidth: 1, borderColor: '#333', backgroundColor: '#111', color: '#fff', paddingHorizontal: 16}} />
            {error ? <Text accessibilityRole="alert" style={{color: '#FE2C55'}}>{error}</Text> : null}
            {notice ? <Text style={{color: '#25F4EE'}}>{notice}</Text> : null}
            <Pressable accessibilityRole="button" disabled={loading || googleLoading} onPress={() => void submit()}
              style={{minHeight: 52, borderRadius: 10, backgroundColor: '#FE2C55', alignItems: 'center', justifyContent: 'center', opacity: loading ? 0.65 : 1}}>
              {loading ? <ActivityIndicator color="#fff" /> : <Text style={{color: '#fff', fontWeight: '700'}}>{mode === 'login' ? 'Se connecter' : 'Créer mon compte'}</Text>}
            </Pressable>
            <View style={{flexDirection: 'row', justifyContent: 'center', alignItems: 'center', gap: 6}}>
              <Text style={{color: '#aaa'}}>{mode === 'login' ? 'Pas encore de compte ?' : 'Déjà inscrit ?'}</Text>
              <Pressable accessibilityRole="button" disabled={loading || googleLoading}
                onPress={() => {setMode(mode === 'login' ? 'signup' : 'login'); setError(null); setNotice(null);}}>
                <Text style={{color: '#FE2C55', fontWeight: '700'}}>{mode === 'login' ? 'Inscription' : 'Connexion'}</Text>
              </Pressable>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}
