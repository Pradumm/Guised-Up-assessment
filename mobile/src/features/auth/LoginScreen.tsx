import { useState } from 'react';
import { Controller, useForm } from 'react-hook-form';
import {
  ActivityIndicator,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { SafeAreaView } from 'react-native-safe-area-context';
import { useMutation } from '@tanstack/react-query';
import { theme } from '@/theme';
import { authApi } from '@/api/endpoints';
import { apiErrorMessage } from '@/api/client';
import { useAuth } from '@/store/useAuth';

interface FormValues {
  email: string;
  password: string;
}

export function LoginScreen() {
  const signIn = useAuth((s) => s.signIn);
  const [serverError, setServerError] = useState<string | null>(null);

  const { control, handleSubmit, formState } = useForm<FormValues>({
    defaultValues: { email: 'maya@example.com', password: 'password123' },
  });

  const login = useMutation({
    mutationFn: (v: FormValues) => authApi.login(v.email, v.password),
    onSuccess: (res) => signIn(res.token, res.user),
    onError: (err) => setServerError(apiErrorMessage(err, 'Login failed')),
  });

  const onSubmit = (v: FormValues) => {
    setServerError(null);
    login.mutate(v);
  };

  return (
    <SafeAreaView style={styles.safe}>
      <KeyboardAvoidingView
        style={styles.flex}
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
      >
        <View style={styles.container}>
          <Text style={styles.brand}>Guised Up</Text>
          <Text style={styles.tagline}>Show up authentically. Real people, real connections.</Text>

          <View style={styles.form}>
            <Field label="Email">
              <Controller
                control={control}
                name="email"
                rules={{ required: 'Email is required' }}
                render={({ field: { value, onChange, onBlur } }) => (
                  <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="you@example.com"
                    placeholderTextColor={theme.colors.textFaint}
                    autoCapitalize="none"
                    keyboardType="email-address"
                    autoCorrect={false}
                  />
                )}
              />
              {formState.errors.email ? (
                <Text style={styles.fieldError}>{formState.errors.email.message}</Text>
              ) : null}
            </Field>

            <Field label="Password">
              <Controller
                control={control}
                name="password"
                rules={{ required: 'Password is required' }}
                render={({ field: { value, onChange, onBlur } }) => (
                  <TextInput
                    style={styles.input}
                    value={value}
                    onChangeText={onChange}
                    onBlur={onBlur}
                    placeholder="••••••••"
                    placeholderTextColor={theme.colors.textFaint}
                    secureTextEntry
                  />
                )}
              />
              {formState.errors.password ? (
                <Text style={styles.fieldError}>{formState.errors.password.message}</Text>
              ) : null}
            </Field>

            {serverError ? <Text style={styles.serverError}>{serverError}</Text> : null}

            <Pressable
              style={({ pressed }) => [styles.button, pressed && styles.buttonPressed]}
              onPress={handleSubmit(onSubmit)}
              disabled={login.isPending}
            >
              {login.isPending ? (
                <ActivityIndicator color={theme.colors.text} />
              ) : (
                <Text style={styles.buttonText}>Sign in</Text>
              )}
            </Pressable>

            <Text style={styles.hint}>Seeded demo: maya@example.com / password123</Text>
          </View>
        </View>
      </KeyboardAvoidingView>
    </SafeAreaView>
  );
}

function Field({ label, children }: { label: string; children: React.ReactNode }) {
  return (
    <View style={styles.field}>
      <Text style={styles.label}>{label}</Text>
      {children}
    </View>
  );
}

const styles = StyleSheet.create({
  safe: { flex: 1, backgroundColor: theme.colors.bg },
  flex: { flex: 1 },
  container: { flex: 1, justifyContent: 'center', paddingHorizontal: theme.spacing(6) },
  brand: { color: theme.colors.text, fontSize: 34, fontWeight: '800', textAlign: 'center' },
  tagline: {
    color: theme.colors.textMuted,
    fontSize: theme.font.sm,
    textAlign: 'center',
    marginTop: theme.spacing(2),
    marginBottom: theme.spacing(8),
  },
  form: { gap: theme.spacing(4) },
  field: { gap: theme.spacing(2) },
  label: { color: theme.colors.textMuted, fontSize: theme.font.sm, fontWeight: '600' },
  input: {
    backgroundColor: theme.colors.surface,
    borderRadius: theme.radius.md,
    borderWidth: 1,
    borderColor: theme.colors.border,
    paddingHorizontal: theme.spacing(4),
    height: 50,
    color: theme.colors.text,
    fontSize: theme.font.md,
  },
  fieldError: { color: theme.colors.danger, fontSize: theme.font.xs },
  serverError: { color: theme.colors.danger, fontSize: theme.font.sm, textAlign: 'center' },
  button: {
    backgroundColor: theme.colors.primary,
    height: 52,
    borderRadius: theme.radius.md,
    alignItems: 'center',
    justifyContent: 'center',
    marginTop: theme.spacing(2),
  },
  buttonPressed: { opacity: 0.85 },
  buttonText: { color: theme.colors.text, fontSize: theme.font.md, fontWeight: '700' },
  hint: { color: theme.colors.textFaint, fontSize: theme.font.xs, textAlign: 'center', marginTop: theme.spacing(2) },
});
