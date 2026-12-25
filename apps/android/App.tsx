import React, {useEffect, useState} from 'react';
import {ActivityIndicator, Image, Linking, StatusBar, Text, View} from 'react-native';
import {NavigationContainer} from '@react-navigation/native';
import {createBottomTabNavigator} from '@react-navigation/bottom-tabs';
import {SafeAreaProvider} from 'react-native-safe-area-context';
import type {Session} from '@supabase/supabase-js';
import {supabase} from './src/lib/supabase';
import {FeedScreen} from './src/screens/FeedScreen';
import {HistoryScreen} from './src/screens/HistoryScreen';
import {FavoritesScreen} from './src/screens/FavoritesScreen';
import {LoginScreen} from './src/screens/LoginScreen';
import {ProfileScreen} from './src/screens/ProfileScreen';
import {NativeTabIcon} from './src/components/NativeTabIcon';

const Tab = createBottomTabNavigator();
const AUTH_CALLBACK_PREFIX = 'videofeed://auth/callback';

async function handleAuthCallback(rawUrl: string) {
  if (!rawUrl.startsWith(AUTH_CALLBACK_PREFIX)) return;
  const callback = new URL(rawUrl);
  const authError = callback.searchParams.get('error_description') ?? callback.searchParams.get('error');
  if (authError) {
    console.warn('Google OAuth callback error:', authError);
    return;
  }
  const code = callback.searchParams.get('code');
  if (code) {
    const {error} = await supabase.auth.exchangeCodeForSession(code);
    if (error) console.warn('Unable to exchange Google OAuth code:', error.message);
    return;
  }
  const hash = callback.hash.startsWith('#') ? callback.hash.slice(1) : '';
  const params = new URLSearchParams(hash);
  const accessToken = params.get('access_token');
  const refreshToken = params.get('refresh_token');
  if (accessToken && refreshToken) {
    const {error} = await supabase.auth.setSession({access_token: accessToken, refresh_token: refreshToken});
    if (error) console.warn('Unable to restore Google OAuth session:', error.message);
  }
}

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
    const urlSubscription = Linking.addEventListener('url', ({url}) => {
      void handleAuthCallback(url).catch(error => console.warn('Google OAuth callback failed:', error));
    });
    void Linking.getInitialURL().then(url => url ? handleAuthCallback(url) : undefined)
      .catch(error => console.warn('Unable to read initial auth URL:', error));
    return () => {
      mounted = false;
      subscription.unsubscribe();
      urlSubscription.remove();
    };
  }, []);

  if (authLoading) {
    return (
      <SafeAreaProvider>
        <StatusBar barStyle="light-content" backgroundColor="#050507" />
        <View style={{flex: 1, alignItems: 'center', justifyContent: 'center', backgroundColor: '#050507', gap: 14}}>
          <View style={{width: 62, height: 62, borderRadius: 20, backgroundColor: '#111116', borderWidth: 1,
            borderColor: '#292932', alignItems: 'center', justifyContent: 'center'}}>
            <Image source={require('./resources/icon.png')} style={{width: 50, height: 50, borderRadius: 14}} resizeMode="cover" />
          </View>
          <ActivityIndicator color="#22D3EE" size="small" />
          <Text style={{color: '#9A9AA5', fontSize: 13, fontWeight: '600'}}>Initialisation de VideoFeed…</Text>
        </View>
      </SafeAreaProvider>
    );
  }

  return (
    <SafeAreaProvider>
      <StatusBar barStyle="light-content" backgroundColor="#050507" />
      <NavigationContainer>
        <Tab.Navigator screenOptions={({route}) => ({
          headerShown: false,
          tabBarIcon: ({focused, color}) => <NativeTabIcon routeName={route.name} focused={focused} color={color} />,
          tabBarStyle: {backgroundColor: '#08080D', borderTopColor: 'rgba(255,255,255,0.10)', borderTopWidth: 1, paddingTop: 5},
          tabBarActiveTintColor: '#FFFFFF', tabBarInactiveTintColor: '#858591',
          tabBarLabelStyle: {fontSize: 10, fontWeight: '600', marginTop: 1, marginBottom: 2},
          tabBarIconStyle: {marginTop: 1}, tabBarHideOnKeyboard: true,
        })}>
          <Tab.Screen name="Flux" component={FeedScreen} options={{title: 'Pour toi'}} />
          <Tab.Screen name="Historique">{() => session ? <HistoryScreen /> : <LoginScreen />}</Tab.Screen>
          <Tab.Screen name="Favoris">{() => session ? <FavoritesScreen /> : <LoginScreen />}</Tab.Screen>
          <Tab.Screen name="Profil">{() => session ? <ProfileScreen session={session} /> : <LoginScreen />}</Tab.Screen>
        </Tab.Navigator>
      </NavigationContainer>
    </SafeAreaProvider>
  );
}
