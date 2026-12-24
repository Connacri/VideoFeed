import React from 'react';
import {Button, View, Text} from 'react-native';
import {supabase} from '../lib/supabase';

export function ProfileScreen() {
  return <View style={{flex: 1, padding: 24, gap: 16}}>
    <Text>Profil utilisateur</Text>
    <Button title="Se déconnecter" onPress={() => { void supabase.auth.signOut(); }} />
  </View>;
}
