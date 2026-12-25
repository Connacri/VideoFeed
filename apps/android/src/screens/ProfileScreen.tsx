import React, {useState} from 'react';
import {ActivityIndicator, Alert, Pressable, Text, View} from 'react-native';
import {SafeAreaView} from 'react-native-safe-area-context';
import {SafeAreaView} from 'react-native-safe-area-context';
import type {Session} from '@supabase/supabase-js';
import {supabase} from '../lib/supabase';

export function ProfileScreen({session}: {session: Session}) {
  const [signingOut, setSigningOut] = useState(false);

  async function signOut() {
    setSigningOut(true);
    const {error} = await supabase.auth.signOut();
    setSigningOut(false);
    if (error) Alert.alert('Déconnexion impossible', error.message);
  }

  return (
    <SafeAreaView edges={['top', 'left', 'right']} style={{flex: 1, backgroundColor: '#000', padding: 24, gap: 16}}>
      <Text style={{color: '#fff', fontSize: 24, fontWeight: '800'}}>Mon profil</Text>
      <Text style={{color: '#999'}}>Compte connecté</Text>
      <Text selectable style={{color: '#fff', fontSize: 16}}>
        {session.user.email ?? 'Utilisateur VideoFeed'}
      </Text>
      <Pressable accessibilityRole="button" disabled={signingOut}
        onPress={() => void signOut()}
        style={{minHeight: 48, borderRadius: 10, backgroundColor: '#242424',
          alignItems: 'center', justifyContent: 'center'}}>
        {signingOut ? <ActivityIndicator color="#fff" /> :
          <Text style={{color: '#fff', fontWeight: '700'}}>Se déconnecter</Text>}
      </Pressable>
    </SafeAreaView>
  );
}
