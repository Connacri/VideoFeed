import React from 'react';
import {Text, View} from 'react-native';

type Props = {
  routeName: string;
  focused: boolean;
  color: string;
};

export function NativeTabIcon({routeName, focused, color}: Props) {
  if (routeName === 'Flux') {
    return (
      <View style={{width: 24, height: 24}}>
        <View style={{
          position: 'absolute', left: 5, top: 4, width: 14, height: 14,
          borderLeftWidth: 2, borderTopWidth: 2, borderColor: color,
          borderTopLeftRadius: 2, transform: [{rotate: '45deg'}],
        }} />
        <View style={{
          position: 'absolute', left: 4, top: 10, width: 16, height: 12,
          borderLeftWidth: 2, borderRightWidth: 2, borderBottomWidth: 2,
          borderColor: color, borderBottomLeftRadius: 3, borderBottomRightRadius: 3,
        }} />
        <View style={{
          position: 'absolute', left: 10, bottom: 1, width: 4, height: 7,
          borderLeftWidth: 1.5, borderRightWidth: 1.5, borderTopWidth: 1.5,
          borderColor: color, borderTopLeftRadius: 2, borderTopRightRadius: 2,
        }} />
      </View>
    );
  }

  if (routeName === 'Historique') {
    return (
      <View style={{
        width: 21, height: 21, borderRadius: 11, borderWidth: 2,
        borderColor: color, alignItems: 'center', justifyContent: 'center',
      }}>
        <View style={{
          position: 'absolute', top: 4, left: 8.5, width: 2, height: 6,
          borderRadius: 1, backgroundColor: color,
        }} />
        <View style={{
          position: 'absolute', top: 9, left: 9, width: 6, height: 2,
          borderRadius: 1, backgroundColor: color, transform: [{rotate: '25deg'}],
        }} />
      </View>
    );
  }

  if (routeName === 'Favoris') {
    return (
      <Text style={{
        color, fontSize: focused ? 24 : 25, lineHeight: 27,
        fontWeight: focused ? '800' : '400', includeFontPadding: false,
      }}>
        {focused ? '♥' : '♡'}
      </Text>
    );
  }

  return (
    <View style={{width: 24, height: 24, alignItems: 'center', justifyContent: 'center'}}>
      <View style={{
        width: 8, height: 8, borderRadius: 4, borderWidth: 2, borderColor: color,
        marginBottom: 2,
      }} />
      <View style={{
        width: 18, height: 9, borderTopWidth: 2, borderLeftWidth: 2,
        borderRightWidth: 2, borderColor: color, borderTopLeftRadius: 10,
        borderTopRightRadius: 10,
      }} />
    </View>
  );
}
