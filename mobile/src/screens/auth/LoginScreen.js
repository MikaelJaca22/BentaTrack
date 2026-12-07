import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  KeyboardAvoidingView,
  Platform,
} from 'react-native';
import { useSafeAreaInsets } from 'react-native-safe-area-context';
import { AlertCircle } from 'lucide-react-native';
import { useAuth } from '../../context/AuthContext.js';
import { extractError } from '../../api/client.js';
import Button from '../../components/Button.js';
import Input from '../../components/Input.js';
import GlassSurface from '../../components/GlassSurface.js';
import ScreenBackground from '../../components/ScreenBackground.js';

const LOGO = require('../../../assets/logo.png');

export default function LoginScreen({ navigation }) {
  const { login } = useAuth();
  const insets = useSafeAreaInsets();
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [error, setError] = useState('');
  const [busy, setBusy] = useState(false);

  async function onSubmit() {
    setError('');
    setBusy(true);
    try {
      await login(username, password);
      // RootNavigator switches automatically once user is set.
    } catch (err) {
      setError(extractError(err).message);
    } finally {
      setBusy(false);
    }
  }

  return (
    <ScreenBackground solid>
      <KeyboardAvoidingView
        behavior={Platform.OS === 'ios' ? 'padding' : undefined}
        className="flex-1"
      >
        <ScrollView
          contentContainerStyle={{
            flexGrow: 1,
            justifyContent: 'center',
            paddingTop: insets.top + 24,
            paddingBottom: insets.bottom + 24,
          }}
          keyboardShouldPersistTaps="handled"
        >
          <View className="w-full self-center px-5" style={{ maxWidth: 384 }}>
            <View className="mb-6 items-center">
              <Image
                source={LOGO}
                resizeMode="contain"
                accessibilityLabel="BentaTrack logo"
                style={{ width: 240, height: 120 }}
              />
            </View>

            <GlassSurface className="w-full" rounded="rounded-2xl" solid>
              <View className="p-5">
                <Input
                  label="Username"
                  placeholder="Enter your username"
                  autoCapitalize="none"
                  autoComplete="username"
                  value={username}
                  onChangeText={setUsername}
                  solid
                />
                <Input
                  label="Password"
                  placeholder="Enter your password"
                  secureTextEntry
                  autoComplete="current-password"
                  value={password}
                  onChangeText={setPassword}
                  solid
                />

                {error ? (
                  <View className="mb-1 flex-row items-center gap-1.5">
                    <AlertCircle size={16} color="#000000" />
                    <Text className="flex-1 text-sm font-medium text-black">{error}</Text>
                  </View>
                ) : null}
              </View>
            </GlassSurface>

            <View className="mt-4 flex-row items-center justify-center gap-3">
              <Button onPress={onSubmit} disabled={busy} solid>
                {busy ? 'Signing in…' : 'Sign In'}
              </Button>
              <Button variant="secondary" onPress={() => navigation.navigate('CreateAccount')} solid>
                Create Account
              </Button>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}
