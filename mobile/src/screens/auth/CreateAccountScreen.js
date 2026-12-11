import React, { useState } from 'react';
import { View, Text, Pressable } from 'react-native';
import {
  AlertCircle,
  AtSign,
  Eye,
  EyeOff,
  Lock,
  LogIn,
  Store,
  Truck,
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

function PasswordVisibilityToggle({ show, onToggle, label }) {
  return (
    <Pressable
      onPress={onToggle}
      accessibilityRole="button"
      accessibilityLabel={show ? `Hide ${label}` : `Show ${label}`}
      accessibilityState={{ selected: show }}
      hitSlop={8}
      className="items-center justify-center rounded-full p-1.5"
    >
      {show ? (
        <EyeOff size={18} color="#2563EB" strokeWidth={1.8} />
      ) : (
        <Eye size={18} color="#2563EB" strokeWidth={1.8} />
      )}
    </Pressable>
  );
}

export default function CreateAccountScreen({ navigation }) {
  const { register } = useAuth();
  const [role, setRole] = useState('store_owner');
  const [name, setName] = useState('');
  const [username, setUsername] = useState('');
  const [password, setPassword] = useState('');
  const [confirm, setConfirm] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [showConfirm, setShowConfirm] = useState(false);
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
  const namePlaceholder =
    role === 'store_owner' ? 'Enter your full name' : 'Enter your supplier name';

  return (
    <AuthLayout>
      <Text className="mb-1.5 text-sm font-medium text-black">Account Type</Text>
      <View className="mb-3 flex-row gap-2">
        {[
          { v: 'store_owner', l: 'Store Owner', icon: Store, color: '#0F766E' },
          { v: 'supplier', l: 'Supplier', icon: Truck, color: '#7C3AED' },
        ].map((opt) => {
          const active = role === opt.v;
          return (
            <Pressable
              key={opt.v}
              onPress={() => setRole(opt.v)}
              accessibilityRole="radio"
              accessibilityLabel={opt.l}
              accessibilityState={{ selected: active, checked: active }}
              className="flex-1 flex-row items-center justify-center gap-2 rounded-full border-2 px-3"
              style={{
                minHeight: 46,
                backgroundColor: active ? opt.color : '#FFFFFF',
                borderColor: opt.color,
              }}
            >
              <opt.icon
                size={16}
                strokeWidth={2}
                color={active ? '#FFFFFF' : opt.color}
              />
              <Text
                style={{ color: active ? '#FFFFFF' : opt.color }}
                className="text-sm font-semibold"
              >
                {opt.l}
              </Text>
            </Pressable>
          );
        })}
      </View>

      <Input
        accessibilityLabel={nameLabel}
        icon={User}
        placeholder={namePlaceholder}
        value={name}
        onChangeText={setName}
        error={fieldErr.name}
      />
      <Input
        accessibilityLabel="Username"
        icon={AtSign}
        placeholder="Username (4-20 characters)"
        autoCapitalize="none"
        autoComplete="username"
        autoCorrect={false}
        value={username}
        onChangeText={setUsername}
        error={fieldErr.username}
      />
      <Input
        accessibilityLabel="Password"
        icon={Lock}
        placeholder="Password (at least 8 characters)"
        secureTextEntry={!showPassword}
        autoComplete="new-password"
        autoCorrect={false}
        value={password}
        onChangeText={setPassword}
        error={fieldErr.password}
        trailing={
          <PasswordVisibilityToggle
            show={showPassword}
            onToggle={() => setShowPassword((v) => !v)}
            label="password"
          />
        }
      />
      <Input
        accessibilityLabel="Confirm Password"
        icon={Lock}
        placeholder="Re-enter your password"
        secureTextEntry={!showConfirm}
        autoComplete="new-password"
        autoCorrect={false}
        returnKeyType="done"
        onSubmitEditing={onSubmit}
        value={confirm}
        onChangeText={setConfirm}
        error={fieldErr.confirm}
        trailing={
          <PasswordVisibilityToggle
            show={showConfirm}
            onToggle={() => setShowConfirm((v) => !v)}
            label="confirm password"
          />
        }
      />

      {error ? (
        <View className="mb-3 flex-row items-center gap-1.5">
          <AlertCircle size={16} color="#D97706" />
          <Text className="flex-1 text-sm font-medium text-black">{error}</Text>
        </View>
      ) : null}

      <AuthPrimaryButton
        icon={UserPlus}
        onPress={onSubmit}
        disabled={busy}
        accessibilityLabel="Create account"
      >
        {busy ? 'Creating…' : 'Create Account'}
      </AuthPrimaryButton>

      <AuthOrDivider />

      <AuthSecondaryButton
        icon={LogIn}
        onPress={() => navigation.goBack()}
        accessibilityLabel="Back to sign in"
      >
        Back to Sign In
      </AuthSecondaryButton>
    </AuthLayout>
  );
}
