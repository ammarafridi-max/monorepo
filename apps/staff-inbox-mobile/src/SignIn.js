import React, { useState } from 'react';
import { KeyboardAvoidingView, Platform, ScrollView, Text, TextInput, View } from 'react-native';
import { Button, colors, ErrorNote, styles } from './ui.js';

export default function SignIn({ api, onSignIn, notice }) {
  const [email, setEmail] = useState('');
  const [secret, setSecret] = useState('');
  const [mode, setMode] = useState('password');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);

  function changeMode(next) {
    setMode(next);
    setError(null);
    setSecret('');
  }

  async function submit() {
    setError(null);
    setBusy(true);
    try {
      const body = { email: email.trim() };
      if (mode === 'request') {
        await api('/session/otp/request', { method: 'POST', body });
        changeMode('code');
      } else {
        const path = mode === 'password' ? '/session/login' : '/session/otp/verify';
        await onSignIn(await api(path, {
          method: 'POST',
          body: { ...body, ...(mode === 'password' ? { password: secret } : { code: secret }) },
        }));
      }
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag"
        contentContainerStyle={{ flexGrow: 1, justifyContent: 'center', padding: 24 }}>
        <View style={{ gap: 17, width: '100%', maxWidth: 460, alignSelf: 'center' }}>
          <View style={{ gap: 5 }}>
            <Text style={{ color: colors.accent, fontSize: 16, fontWeight: '700' }}>VisaWadi</Text>
            <Text accessibilityRole="header" style={styles.title}>Staff inbox</Text>
            <Text style={styles.muted}>{mode === 'code' ? 'Enter the six-digit code sent to your staff email.' : 'Sign in with your VisaWadi staff account.'}</Text>
          </View>
          <ErrorNote error={error ?? notice} />
          <TextInput style={styles.input} value={email} onChangeText={setEmail} placeholder="Staff email"
            placeholderTextColor={colors.muted} accessibilityLabel="Staff email" autoCapitalize="none"
            keyboardType="email-address" autoComplete="email" editable={!busy && mode !== 'code'} />
          {mode !== 'request' && (
            <TextInput style={styles.input} value={secret} onChangeText={setSecret}
              placeholder={mode === 'password' ? 'Password' : 'Six-digit code'} placeholderTextColor={colors.muted}
              accessibilityLabel={mode === 'password' ? 'Password' : 'Six-digit code'}
              secureTextEntry={mode === 'password'} keyboardType={mode === 'code' ? 'number-pad' : 'default'}
              autoComplete={mode === 'password' ? 'current-password' : 'one-time-code'}
              maxLength={mode === 'code' ? 6 : undefined} editable={!busy} />
          )}
          <Button title={busy ? 'Please wait…' : mode === 'request' ? 'Email me a code' : 'Sign in'} onPress={submit}
            disabled={busy || !email.trim() || (mode === 'password' && !secret) || (mode === 'code' && !/^\d{6}$/.test(secret))} />
          <Button title={mode === 'password' ? 'Use a sign-in code' : 'Use password'} secondary disabled={busy}
            onPress={() => changeMode(mode === 'password' ? 'request' : 'password')} />
          {mode === 'code' && <Button title="Request a new code" secondary disabled={busy} onPress={() => changeMode('request')} />}
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}
