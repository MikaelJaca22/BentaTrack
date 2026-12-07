import React, { useEffect, useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import * as SecureStore from 'expo-secure-store';
import {
  AlertCircle,
  Check,
  Eye,
  EyeOff,
  Info,
  Lock,
  LogIn,
  User,
  UserPlus,
} from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext.js';
import { extractError } from '../../api/client.js';
import AuthLayout, {
  AuthOrDivider,
  AuthPrimaryButton,
  AuthSecondaryButton,
} from '../../components/AuthLayout.js';
import Input from '../../components/Input.js';

const REMEMBERED_USERNAME_KEY = 'bentatrack_remembered_username';

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [remember, setRemember] = useState(false);
  const [error, setError] = useState('');
  const [forgotInfo, setForgotInfo] = useState(false);
  const [busy, setBusy] = useState(false);

  // Pre-fill the username when "Remember me" was checked last time.
  useEffect(() => {
    let cancelled = false;
    (async () => {
      try {
        const saved = await SecureStore.getItemAsync(REMEMBERED_USERNAME_KEY);
        if (!cancelled && saved) {
          setUsername(saved);
          setRemember(true);
        }
      } catch {
        // Storage unavailable — the form simply starts empty.
      }
    })();
    return () => {
      cancelled = true;
    };
  }, []);

  async function onSubmit() {
    setError('');
    setBusy(true);
    try {
      // "Remember me" only pre-fills the username next time; the session
      // token itself is already persisted by the auth context.
      try {
        if (remember) {
          await SecureStore.setItemAsync(REMEMBERED_USERNAME_KEY, username);
        } else {
          await SecureStore.deleteItemAsync(REMEMBERED_USERNAME_KEY);
        }
      } catch {
        // Storage unavailable — login still proceeds.
      }
      await login(username, password);
      // RootNavigator switches automatically once user is set.
    } catch (err) {
      setError(extractError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <AuthLayout>
      <Input
        accessibilityLabel="Username"
        icon={User}
        placeholder="Enter your username"
        autoCapitalize="none"
        autoComplete="username"
        autoCorrect={false}
        returnKeyType="next"
        value={username}
        onChangeText={setUsername}
      />
      <Input
        accessibilityLabel="Password"
        icon={Lock}
        placeholder="Enter your password"
        secureTextEntry={!showPassword}
        autoComplete="current-password"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        value={password}
        onChangeText={setPassword}
        trailing={
          <Pressable
            onPress={() => setShowPassword((v) => !v)}
            accessibilityRole="button"
            accessibilityLabel={showPassword ? 'Hide password' : 'Show password'}
            accessibilityState={{ selected: showPassword }}
            hitSlop={8}
            className="items-center justify-center rounded-full p-1.5"
          >
            {showPassword ? (
              <EyeOff size={20} color="#000000" strokeWidth={1.8} />
            ) : (
              <Eye size={20} color="#000000" strokeWidth={1.8} />
            )}
          </Pressable>
        }
      />

      <View className="mb-3 flex-row items-center justify-between">
        <Pressable
          onPress={() => setRemember((v) => !v)}
          accessibilityRole="checkbox"
          accessibilityLabel="Remember me"
          accessibilityState={{ checked: remember }}
          className="flex-row items-center gap-2"
          hitSlop={6}
        >
          <View
            className={`h-[20px] w-[20px] items-center justify-center rounded-[6px] border-[1.5px] ${
              remember ? 'border-white bg-white' : 'border-gray300 bg-white'
            }`}
          >
            {remember ? <Check size={13} color="#000000" strokeWidth={3} /> : null}
          </View>
          <Text className="text-sm text-white">Remember me</Text>
        </Pressable>
        <Pressable
          onPress={() => setForgotInfo((v) => !v)}
          accessibilityRole="button"
          accessibilityLabel="Forgot password"
          accessibilityState={{ expanded: forgotInfo }}
          hitSlop={6}
        >
          <Text className="text-sm font-medium text-white">Forgot password?</Text>
        </Pressable>
      </View>

      {forgotInfo ? (
        <View className="mb-3 flex-row items-start gap-2 rounded-2xl bg-gray100 px-3.5 py-2.5">
          <Info size={14} color="#262626" strokeWidth={1.8} style={{ marginTop: 2 }} />
          <Text className="flex-1 text-xs leading-relaxed text-gray800">
            Password reset isn&rsquo;t available in BentaTrack yet (there is no
            email or reset flow). If you can&rsquo;t access your account, create
            a new account with a different username.
          </Text>
        </View>
      ) : null}

      {error ? (
        <View className="mb-3 flex-row items-center gap-1.5">
          <AlertCircle size={16} color="#000000" />
          <Text className="flex-1 text-sm font-medium text-white">{error}</Text>
        </View>
      ) : null}

      <AuthPrimaryButton
        icon={LogIn}
        onPress={onSubmit}
        disabled={busy}
        accessibilityLabel="Sign in"
      >
        {busy ? 'Signing in…' : 'Sign In'}
      </AuthPrimaryButton>

      <AuthOrDivider />

      <AuthSecondaryButton
        icon={UserPlus}
        onPress={() => navigation.navigate('CreateAccount')}
        accessibilityLabel="Create account"
      >
        Create Account
      </AuthSecondaryButton>
    </AuthLayout>
  );
}
