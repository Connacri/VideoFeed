import 'react-native-url-polyfill/auto';
import {createClient} from '@supabase/supabase-js';
import AsyncStorage from '@react-native-async-storage/async-storage';
import {BUILD_CONFIG} from './buildConfig';

// Only the public anon/publishable key belongs in a mobile binary.
const url = BUILD_CONFIG.supabaseUrl;
const anonKey = BUILD_CONFIG.supabaseAnonKey;

if (!url || !anonKey) {
  console.warn('Supabase configuration missing: Android build must inject the public project URL and anon/publishable key.');
}

export const supabase = createClient(url || 'https://invalid.local', anonKey || 'missing-key', {
  auth: {
    storage: AsyncStorage,
    flowType: 'pkce',
    autoRefreshToken: true,
    persistSession: true,
    detectSessionInUrl: false,
  },
});
