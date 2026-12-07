import React, { useState } from 'react';
import {
  View,
  Text,
  Image,
  ScrollView,
  Pressable,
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

export default function CreateAccountScreen({ navigation }) {
  const { register } = useAuth();
  const insets = useSafeAreaInsets();
  const [role, setRole] = useState('store_owner');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [error, setError] = useState('');
  const [fieldErr, setFieldErr] = useState({});
  const [busy, setBusy] = useState(false);

  function clientValidate() {
    const fe = {};
    if (!name.trim()) fe.name = 'Name is required';
    if (!/^[A-Za-z0-9_.]{4,20}$/.test(username))
      fe.username = 'Username must be 4-20 chars: letters, numbers, underscore, period';
    if (password.length < 8) fe.password = 'Password must be at least 8 characters';
    if (password !== confirm) fe.confirm = 'Passwords do not match';
    setFieldErr(fe);
    return Object.keys(fe).length === 0;
  }

  async function onSubmit() {
    setError('');
    if (!clientValidate()) return;
    setBusy(true);
    try {
      await register({ role, name, username, password });
    } catch (err) {
      const { message, field } = extractError(err);
      setError(message);
      if (field) setFieldErr((p) => ({ ...p, [field]: message }));
    } finally {
      setBusy(false);
    }
  }

  const nameLabel = role === 'store_owner' ? 'Store Owner Name' : 'Supplier Name';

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
          <View className="w-full self-center px-5" style={{ maxWidth: 420 }}>
            <GlassSurface className="w-full" rounded="rounded-2xl" solid>
              <View className="p-5">
                <View className="mb-4 items-center">
                  <Image
                    source={LOGO}
                    resizeMode="contain"
                    accessibilityLabel="BentaTrack logo"
                    style={{ width: 200, height: 100 }}
                  />
                </View>

                <Text className="mb-1.5 text-sm font-medium text-ink">Account Type</Text>
                <View className="mb-4 flex-row gap-2">
                  {[
                    { v: 'store_owner', l: 'Store Owner' },
                    { v: 'supplier', l: 'Supplier' },
                  ].map((opt) => {
                    const active = role === opt.v;
                    return (
                      <Pressable
                        key={opt.v}
                        onPress={() => setRole(opt.v)}
                        accessibilityRole="button"
                        accessibilityState={{ selected: active }}
                        className={`flex-1 items-center rounded-xl border px-3 py-3 ${
                          active ? 'bg-black border-black' : 'bg-white border-gray300'
                        }`}
                      >
                        <Text className={`text-sm font-medium ${active ? 'text-white' : 'text-ink'}`}>
                          {opt.l}
                        </Text>
                      </Pressable>
                    );
                  })}
                </View>

                <Input
                  label={nameLabel}
                  value={name}
                  onChangeText={setName}
                  error={fieldErr.name}
                  solid
                />
                <Input
                  label="Username"
                  placeholder="4-20 characters"
                  autoCapitalize="none"
                  autoComplete="username"
                  value={username}
                  onChangeText={setUsername}
                  error={fieldErr.username}
                  solid
                />
                <Input
                  label="Password"
                  placeholder="At least 8 characters"
                  secureTextEntry
                  autoComplete="new-password"
                  value={password}
                  onChangeText={setPassword}
                  error={fieldErr.password}
                  solid
                />
                <Input
                  label="Confirm Password"
                  placeholder="Re-enter your password"
                  secureTextEntry
                  autoComplete="new-password"
                  value={confirm}
                  onChangeText={setConfirm}
                  error={fieldErr.confirm}
                  solid
                />

                {error ? (
                  <View className="mb-1 flex-row items-center gap-1.5">
                    <AlertCircle size={16} color="#000000" />
                    <Text className="flex-1 text-sm font-medium text-black">{error}</Text>
                  </View>
                ) : null}

                <Button onPress={onSubmit} disabled={busy} className="w-full" solid>
                  {busy ? 'Creating…' : 'Create Account'}
                </Button>
              </View>
            </GlassSurface>

            <View className="mt-4 items-center">
              <Button variant="secondary" onPress={() => navigation.goBack()} solid>
                Back to Sign In
              </Button>
            </View>
          </View>
        </ScrollView>
      </KeyboardAvoidingView>
    </ScreenBackground>
  );
}
