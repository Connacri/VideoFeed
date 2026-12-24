import React, {useState} from 'react';
import {Button, Text, TextInput, View} from 'react-native';
import {supabase} from '../lib/supabase';

export function LoginScreen() {
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState<string | null>(null);

  async function login() {
    setError(null);
    const {error: authError} = await supabase.auth.signInWithPassword({email, password});
    if (authError) setError(authError.message);
  }

  return <View style={{flex: 1, justifyContent: 'center', padding: 24, gap: 12}}>
    <Text>Connexion VideoFeed</Text>
    <TextInput autoCapitalize="none" keyboardType="email-address" value={email}
      onChangeText={setEmail} placeholder="Email" />
    <TextInput secureTextEntry value={password} onChangeText={setPassword}
      placeholder="Mot de passe" />
    {error ? <Text>{error}</Text> : null}
    <Button title="Se connecter" onPress={() => { void login(); }} />
  </View>;
}
