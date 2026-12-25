import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Text, View} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import type {Session} from '@supabase/supabase-js';
import {supabase} from './src/lib/supabase';
import {FeedScreen} from './src/screens/FeedScreen';
import {HistoryScreen} from './src/screens/HistoryScreen';
import {FavoritesScreen} from './src/screens/FavoritesScreen';
import {LoginScreen} from './src/screens/LoginScreen';
import {ProfileScreen} from './src/screens/ProfileScreen';

const Tab = createBottomTabNavigator();

export default function App() {
  const [session, setSession] = useState<Session | null>(null);
  const [authLoading, setAuthLoading] = useState(true);

  useEffect(() => {
    let mounted = true;
    const {data: {subscription}} = supabase.auth.onAuthStateChange((_event, nextSession) => {
      if (mounted) {
        setSession(nextSession);
        setAuthLoading(false);
      }
    });

    void supabase.auth.getSession().then(({data, error}) => {
      if (!mounted) return;
      if (error) console.warn('Unable to restore Supabase session:', error.message);
      setSession(data.session);
      setAuthLoading(false);
    });

    return () => {
      mounted = false;
      subscription.unsubscribe();
    };
  }, []);

  if (authLoading) {
    return (
      <View style={{flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#000'}}>
        <ActivityIndicator color="#FE2C55" />
        <Text style={{color: '#aaa', marginTop: 12}}>Initialisation de VideoFeed…</Text>
      </View>
    );
  }

  return (
    <NavigationContainer>
      <Tab.Navigator screenOptions={{
        headerShown: false,
        tabBarStyle: {backgroundColor: '#090909', borderTopColor: '#242424'},
        tabBarActiveTintColor: '#FE2C55',
        tabBarInactiveTintColor: '#888',
      }}>
        <Tab.Screen name="Flux" component={FeedScreen} />
        <Tab.Screen name="Historique">
          {() => session ? <HistoryScreen /> : <LoginScreen />}
        </Tab.Screen>
        <Tab.Screen name="Favoris">
          {() => session ? <FavoritesScreen /> : <LoginScreen />}
        </Tab.Screen>
        <Tab.Screen name="Profil">
          {() => session ? <ProfileScreen session={session} /> : <LoginScreen />}
        </Tab.Screen>
      </Tab.Navigator>
    </NavigationContainer>
  );
}
