import React, { useEffect, useRef, useState } from 'react';
import { KeyboardAvoidingView, Platform, Pressable, ScrollView, StyleSheet, Text, TextInput, View } from 'react-native';
import { Button, ErrorNote, TextButton, useUiStyles } from './ui.js';
import { useStyles, useTheme } from './theme.js';

const resendSeconds = 60;
const codeLength = 6;

function BrandMark() {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  return (
    <View style={local.glowOuter} accessible={false}>
      <View style={local.glowInner}>
        <View style={local.mark}><Text style={local.markText}>T</Text></View>
      </View>
    </View>
  );
}

function CodeSlots({ code, setCode, editable, onComplete }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const input = useRef(null);
  const [focused, setFocused] = useState(false);
  return (
    <Pressable accessible={false} onPress={() => input.current?.focus()} style={local.slots}>
      {Array.from({ length: codeLength }, (_, index) => {
        const active = focused && index === Math.min(code.length, codeLength - 1);
        return (
          <View key={index} style={local.slot}>
            <View style={local.digitBox}>
              {code[index] ? <Text style={local.digit}>{code[index]}</Text> : active && <View style={local.caret} />}
            </View>
            <View style={[local.underline, active && local.underlineActive]} />
          </View>
        );
      })}
      <TextInput
        ref={input} value={code} autoFocus editable={editable} maxLength={codeLength}
        onChangeText={(value) => {
          const digits = value.replace(/\D/g, '').slice(0, codeLength);
          setCode(digits);
          if (digits.length === codeLength) onComplete(digits);
        }}
        onFocus={() => setFocused(true)} onBlur={() => setFocused(false)}
        keyboardType="number-pad" textContentType="oneTimeCode" autoComplete="one-time-code"
        accessibilityLabel="Six-digit code" caretHidden style={local.hiddenInput}
      />
    </Pressable>
  );
}

export default function SignIn({ api, onSignIn, notice }) {
  const { colors } = useTheme();
  const styles = useUiStyles();
  const local = useStyles(makeLocal);
  const [email, setEmail] = useState('');
  const [code, setCode] = useState('');
  const [step, setStep] = useState('email');
  const [busy, setBusy] = useState(false);
  const [error, setError] = useState(null);
  const [resendAt, setResendAt] = useState(0);
  const [now, setNow] = useState(Date.now());

  useEffect(() => {
    if (step !== 'code') return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [step]);

  const trimmedEmail = email.trim();
  const validEmail = /^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(trimmedEmail);
  const wait = Math.max(0, Math.ceil((resendAt - now) / 1000));

  async function requestCode() {
    setError(null);
    setBusy(true);
    try {
      await api('/session/otp/request', { method: 'POST', body: { email: trimmedEmail } });
      setCode('');
      setStep('code');
      setNow(Date.now());
      setResendAt(Date.now() + resendSeconds * 1000);
    } catch (err) {
      setError(err.message);
    } finally {
      setBusy(false);
    }
  }

  async function verify(value = code) {
    if (busy || !/^\d{6}$/.test(value)) return;
    setError(null);
    setBusy(true);
    try {
      await onSignIn(await api('/session/otp/verify', { method: 'POST', body: { email: trimmedEmail, code: value } }));
    } catch (err) {
      setError(err.message);
      setCode('');
      setBusy(false);
    }
  }

  function changeEmail() {
    setStep('email');
    setCode('');
    setError(null);
  }

  return (
    <KeyboardAvoidingView style={styles.page} behavior={Platform.OS === 'ios' ? 'padding' : 'height'}>
      <ScrollView keyboardShouldPersistTaps="handled" keyboardDismissMode="on-drag" contentContainerStyle={local.scroll}>
        <View style={local.body}>
          <BrandMark />
          {step === 'email' ? (
            <View style={local.copy}>
              <Text accessibilityRole="header" style={[styles.title, local.center]}>Welcome to Travl</Text>
              <Text style={[local.subtitle, local.center]}>Sign in with your work email</Text>
            </View>
          ) : (
            <View style={local.copy}>
              <Text accessibilityRole="header" style={[styles.title, local.center]}>Enter your code</Text>
              <Text style={[local.subtitle, local.center]} numberOfLines={1}>Sent to {trimmedEmail}</Text>
              <TextButton title="Change email" onPress={changeEmail} disabled={busy} />
            </View>
          )}
          <View style={local.form}>
            <ErrorNote error={error ?? notice} />
            {step === 'email' ? (
              <>
                <TextInput
                  style={styles.input} value={email} onChangeText={setEmail} placeholder="you@company.com"
                  placeholderTextColor={colors.muted} accessibilityLabel="Work email" autoCapitalize="none"
                  autoCorrect={false} keyboardType="email-address" autoComplete="email" textContentType="emailAddress"
                  returnKeyType="send" onSubmitEditing={() => validEmail && requestCode()} editable={!busy}
                />
                <Button title="Send code" onPress={requestCode} busy={busy} disabled={!validEmail} />
              </>
            ) : (
              <>
                <CodeSlots code={code} setCode={setCode} editable={!busy} onComplete={verify} />
                <Button title="Sign in" onPress={() => verify()} busy={busy} disabled={code.length !== codeLength} />
                <View style={local.resend}>
                  {wait > 0 ? (
                    <Text style={styles.muted}>Did not get it? Resend in {Math.floor(wait / 60)}:{String(wait % 60).padStart(2, '0')}</Text>
                  ) : (
                    <TextButton title="Resend code" onPress={requestCode} disabled={busy} />
                  )}
                </View>
              </>
            )}
          </View>
        </View>
        <Text style={[styles.muted, local.center, local.footer]}>
          {step === 'email' ? 'Protected by a one-time email code' : 'Codes expire after 10 minutes.'}
        </Text>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const makeLocal = (colors) => ({
  scroll: { flexGrow: 1, paddingHorizontal: 28, paddingTop: 48, paddingBottom: 20 },
  body: { flex: 1, alignItems: 'center', gap: 4, width: '100%', maxWidth: 460, alignSelf: 'center' },
  glowOuter: { width: 212, height: 212, borderRadius: 106, backgroundColor: colors.glowOuter, alignItems: 'center', justifyContent: 'center' },
  glowInner: { width: 138, height: 138, borderRadius: 69, backgroundColor: colors.glowInner, alignItems: 'center', justifyContent: 'center' },
  mark: { width: 80, height: 80, borderRadius: 20, backgroundColor: colors.teal, alignItems: 'center', justifyContent: 'center' },
  markText: { color: colors.onTeal, fontSize: 40, fontWeight: '800' },
  copy: { alignItems: 'center', gap: 8, marginTop: 2, width: '100%' },
  center: { textAlign: 'center' },
  subtitle: { fontSize: 17, color: colors.muted },
  form: { width: '100%', gap: 22, marginTop: 30 },
  slots: { flexDirection: 'row', justifyContent: 'space-between', paddingHorizontal: 4 },
  slot: { width: 42, alignItems: 'center', gap: 6 },
  digitBox: { height: 48, justifyContent: 'center', alignItems: 'center' },
  digit: { fontSize: 36, fontWeight: '600', color: colors.ink },
  caret: { width: 2.5, height: 32, backgroundColor: colors.teal, borderRadius: 1 },
  underline: { width: 40, height: 3, borderRadius: 2, backgroundColor: colors.line },
  underlineActive: { backgroundColor: colors.teal },
  hiddenInput: { position: 'absolute', width: 1, height: 1, opacity: 0 },
  resend: { alignItems: 'center' },
  footer: { marginTop: 24 },
});
