import { useEffect, useState } from 'react';
import {
  ActivityIndicator,
  Keyboard,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from 'react-native';
import { Ionicons } from '@expo/vector-icons';
import { useRouter } from 'expo-router';
import { useAuth } from '@/contexts/auth-context';
import { useAppTheme } from '@/contexts/theme-context';

type AuthMode = 'login' | 'register';
type Action = 'submit' | 'resend' | 'demo' | null;
type FocusedField = 'name' | 'email' | 'password' | 'confirm' | 'code' | null;

const QUICK_LOGIN_ACCOUNT = {
  email: 'minhanh@engorace.demo',
  password: 'Engorace@2026',
};

function formatCountdown(seconds: number): string {
  return `${String(Math.floor(seconds / 60)).padStart(2, '0')}:${String(seconds % 60).padStart(2, '0')}`;
}

export default function AuthForm({ mode }: { mode: AuthMode }) {
  const router = useRouter();
  const auth = useAuth();
  const { theme } = useAppTheme();
  const dark = theme === 'dark';
  const [activeMode, setActiveMode] = useState<AuthMode>(mode);
  const isRegister = activeMode === 'register';
  const [name, setName] = useState('');
  const [email, setEmail] = useState('');
  const [password, setPassword] = useState('');
  const [confirmPassword, setConfirmPassword] = useState('');
  const [showPassword, setShowPassword] = useState(false);
  const [focusedField, setFocusedField] = useState<FocusedField>(null);
  const [error, setError] = useState('');
  const [info, setInfo] = useState('');
  const [action, setAction] = useState<Action>(null);
  const [challenge, setChallenge] = useState<(Awaited<ReturnType<typeof auth.startRegistration>> & {
    expiresAt: number;
    resendAt: number;
  }) | null>(null);
  const [code, setCode] = useState('');
  const [now, setNow] = useState(Date.now);
  const busy = action !== null;
  const expiresIn = challenge ? Math.max(0, Math.ceil((challenge.expiresAt - now) / 1000)) : 0;
  const resendIn = challenge ? Math.max(0, Math.ceil((challenge.resendAt - now) / 1000)) : 0;

  const panelBackground = dark ? '#13212B' : '#F2FBFE';
  const fieldBackground = dark ? '#101B24' : '#F2FBFE';
  const borderColor = dark ? '#315163' : '#A9DFF0';
  const primaryText = dark ? '#F3FAFD' : '#245364';
  const mutedText = dark ? '#A7C0CD' : '#557D8D';

  useEffect(() => {
    setActiveMode(mode);
  }, [mode]);

  useEffect(() => {
    if (!challenge) return;
    const timer = setInterval(() => setNow(Date.now()), 1000);
    return () => clearInterval(timer);
  }, [challenge]);

  function setPending(pending: Awaited<ReturnType<typeof auth.startRegistration>>) {
    const receivedAt = Date.now();
    setNow(receivedAt);
    setChallenge({
      ...pending,
      expiresAt: receivedAt + pending.expires_in_seconds * 1000,
      resendAt: receivedAt + pending.resend_after_seconds * 1000,
    });
    setCode('');
  }

  function switchMode(nextMode: AuthMode) {
    if (busy) return;
    Keyboard.dismiss();
    setActiveMode(nextMode);
    setChallenge(null);
    setCode('');
    setError('');
    setInfo('');
  }

  async function submit(): Promise<void> {
    if (busy) return;
    setError('');
    setInfo('');
    if (challenge) {
      if (Date.now() >= challenge.expiresAt) return;
      if (!/^\d{6}$/.test(code)) {
        setError('Vui lòng nhập đủ 6 chữ số.');
        return;
      }
    } else if (isRegister) {
      const validationError = name.trim().length < 2 ? 'Họ và tên phải có ít nhất 2 ký tự.'
        : !/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim()) ? 'Email không đúng định dạng.'
          : password.length < 6 ? 'Mật khẩu phải có ít nhất 6 ký tự.'
            : password !== confirmPassword ? 'Mật khẩu xác nhận không khớp.' : '';
      if (validationError) {
        setError(validationError);
        return;
      }
    } else if (!email.trim() || !password) {
      setError('Vui lòng nhập đầy đủ email và mật khẩu.');
      return;
    } else if (!/^[^\s@]+@[^\s@]+\.[^\s@]+$/.test(email.trim())) {
      setError('Email không đúng định dạng.');
      return;
    }

    setAction('submit');
    try {
      if (challenge) await auth.verifyRegistration(challenge.email, code);
      else if (isRegister) {
        setPending(await auth.startRegistration(name.trim(), email.trim(), password));
        setPassword('');
        setConfirmPassword('');
        return;
      } else {
        await auth.login(email.trim(), password);
      }
      router.replace('/');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể xác thực. Hãy thử lại.');
    } finally {
      setAction(null);
    }
  }

  async function quickLogin(): Promise<void> {
    if (busy) return;
    setError('');
    setAction('demo');
    try {
      await auth.login(QUICK_LOGIN_ACCOUNT.email, QUICK_LOGIN_ACCOUNT.password);
      router.replace('/');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không thể đăng nhập tài khoản demo.');
    } finally {
      setAction(null);
    }
  }

  async function resend(): Promise<void> {
    if (!challenge || busy || Date.now() < challenge.resendAt) return;
    setAction('resend');
    setError('');
    setInfo('');
    try {
      setPending(await auth.resendRegistrationOtp(challenge.email));
      setInfo('Đã gửi mã mới. Hãy kiểm tra hộp thư của bạn.');
    } catch (requestError) {
      setError(requestError instanceof Error ? requestError.message : 'Không gửi lại được mã.');
    } finally {
      setAction(null);
    }
  }

  function closeForm() {
    Keyboard.dismiss();
    if (router.canGoBack()) router.back();
    else switchMode('login');
  }

  function reportSocialUnavailable(provider: 'Google' | 'Facebook') {
    setError(`Đăng nhập ${provider} chưa được cấu hình trên ứng dụng di động.`);
  }

  const isFocused = (field: FocusedField) => focusedField === field;

  return (
    <KeyboardAvoidingView
      style={[styles.screen, { backgroundColor: dark ? '#081725' : '#102A3A' }]}
      behavior={Platform.OS === 'ios' ? 'padding' : undefined}
    >
      <ScrollView
        contentContainerStyle={styles.screenContent}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={[styles.panel, { backgroundColor: panelBackground, borderColor: dark ? '#254454' : '#D0EDF7' }]}>
          <View style={styles.header}>
            <Text accessibilityLabel="Engorace" style={styles.brand}>
              <Text style={{ color: '#00A8D8' }}>Eng</Text>
              <Text style={{ color: '#59B86B' }}>o</Text>
              <Text style={{ color: '#E58927' }}>race</Text>
            </Text>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đóng"
              onPress={closeForm}
              style={styles.closeButton}
            >
              <Ionicons name="close" size={20} color={mutedText} />
            </Pressable>
          </View>

          <View accessibilityRole="tablist" style={[styles.tabs, { backgroundColor: dark ? '#112431' : '#EAF8FD', borderColor }]}>
            {(['login', 'register'] as const).map((tab) => (
              <Pressable
                key={tab}
                accessibilityRole="tab"
                accessibilityState={{ selected: activeMode === tab }}
                disabled={busy}
                onPress={() => switchMode(tab)}
                style={[
                  styles.tab,
                  activeMode === tab && { backgroundColor: dark ? '#1A3442' : '#F7FCFE' },
                ]}
              >
                <Text style={[styles.tabText, { color: activeMode === tab ? (dark ? '#8BE2FF' : '#0878A4') : mutedText }]}>
                  {tab === 'login' ? 'Đăng nhập' : 'Đăng ký'}
                </Text>
              </Pressable>
            ))}
          </View>

          {challenge ? (
            <View style={styles.form}>
              <Text accessibilityRole="header" style={[styles.otpTitle, { color: primaryText }]}>Xác minh email</Text>
              <Text style={[styles.otpNote, { color: mutedText }]}>
                {challenge.dev_code ? 'Mã thử nghiệm dành cho:' : 'Nhập mã đã gửi đến:'} {challenge.email}
              </Text>
              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: primaryText }]}>Mã xác minh</Text>
                <View style={[
                  styles.inputWrap,
                  { backgroundColor: fieldBackground, borderColor: isFocused('code') ? '#00C7FF' : borderColor },
                ]}>
                  <Ionicons name="shield-checkmark-outline" size={18} color={mutedText} />
                  <TextInput
                    accessibilityLabel="Mã xác minh"
                    autoComplete="one-time-code"
                    textContentType="oneTimeCode"
                    editable={!busy && expiresIn > 0}
                    keyboardType="number-pad"
                    maxLength={6}
                    onBlur={() => setFocusedField(null)}
                    onChangeText={(value) => setCode(value.replace(/\D/g, ''))}
                    onFocus={() => setFocusedField('code')}
                    onSubmitEditing={() => void submit()}
                    placeholder="6 chữ số"
                    placeholderTextColor={dark ? '#819BA8' : '#91AAB5'}
                    style={[styles.input, { color: primaryText }]}
                    value={code}
                  />
                </View>
                {__DEV__ && challenge.dev_code ? (
                  <Pressable accessibilityRole="button" disabled={busy || expiresIn === 0} onPress={() => setCode(challenge.dev_code ?? '')}>
                    <Text style={[styles.inlineLink, { color: '#0878A4' }]}>Dùng mã kiểm thử: {challenge.dev_code}</Text>
                  </Pressable>
                ) : null}
                <Text style={[styles.otpNote, { color: mutedText }]}>
                  {expiresIn > 0 ? `Mã hết hạn sau ${formatCountdown(expiresIn)}` : 'Mã đã hết hạn. Hãy gửi lại mã.'}
                </Text>
              </View>
            </View>
          ) : (
            <View style={styles.form}>
              {isRegister ? (
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: primaryText }]}>Họ và tên</Text>
                  <View style={[
                    styles.inputWrap,
                    { backgroundColor: fieldBackground, borderColor: isFocused('name') ? '#00C7FF' : borderColor },
                  ]}>
                    <Ionicons name="person-outline" size={18} color={mutedText} />
                    <TextInput
                      accessibilityLabel="Họ và tên"
                      autoComplete="name"
                      autoCapitalize="words"
                      editable={!busy}
                      onBlur={() => setFocusedField(null)}
                      onChangeText={setName}
                      onFocus={() => setFocusedField('name')}
                      placeholder="Nguyễn Văn An"
                      placeholderTextColor={dark ? '#819BA8' : '#91AAB5'}
                      style={[styles.input, { color: primaryText }]}
                      value={name}
                    />
                  </View>
                </View>
              ) : null}

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: primaryText }]}>Địa chỉ Email</Text>
                <View style={[
                  styles.inputWrap,
                  { backgroundColor: fieldBackground, borderColor: isFocused('email') ? '#00C7FF' : borderColor },
                ]}>
                  <Ionicons name="mail-outline" size={18} color={mutedText} />
                  <TextInput
                    accessibilityLabel="Địa chỉ Email"
                    autoComplete="email"
                    autoCapitalize="none"
                    editable={!busy}
                    keyboardType="email-address"
                    onBlur={() => setFocusedField(null)}
                    onChangeText={setEmail}
                    onFocus={() => setFocusedField('email')}
                    onSubmitEditing={() => {
                      if (!isRegister) void submit();
                    }}
                    placeholder="tenban@example.com"
                    placeholderTextColor={dark ? '#819BA8' : '#91AAB5'}
                    returnKeyType={isRegister ? 'next' : 'done'}
                    style={[styles.input, { color: primaryText }]}
                    textContentType="emailAddress"
                    value={email}
                  />
                </View>
              </View>

              <View style={styles.fieldGroup}>
                <Text style={[styles.label, { color: primaryText }]}>
                  {isRegister ? 'Mật khẩu (tối thiểu 6 ký tự)' : 'Mật khẩu'}
                </Text>
                <View style={[
                  styles.inputWrap,
                  { backgroundColor: fieldBackground, borderColor: isFocused('password') ? '#00C7FF' : borderColor },
                ]}>
                  <Ionicons name="lock-closed-outline" size={18} color={mutedText} />
                  <TextInput
                    accessibilityLabel="Mật khẩu"
                    autoComplete={isRegister ? 'new-password' : 'current-password'}
                    editable={!busy}
                    onBlur={() => setFocusedField(null)}
                    onChangeText={setPassword}
                    onFocus={() => setFocusedField('password')}
                    onSubmitEditing={() => {
                      if (!isRegister) void submit();
                    }}
                    placeholder={isRegister ? 'Ít nhất 6 ký tự' : '••••••••'}
                    placeholderTextColor={dark ? '#819BA8' : '#91AAB5'}
                    returnKeyType={isRegister ? 'next' : 'done'}
                    secureTextEntry={!showPassword}
                    style={[styles.input, { color: primaryText }]}
                    textContentType={isRegister ? 'newPassword' : 'password'}
                    value={password}
                  />
                  <Pressable
                    accessibilityRole="button"
                    accessibilityLabel={showPassword ? 'Ẩn mật khẩu' : 'Hiện mật khẩu'}
                    onPress={() => setShowPassword((current) => !current)}
                    style={styles.passwordToggle}
                  >
                    <Ionicons name={showPassword ? 'eye-off-outline' : 'eye-outline'} size={18} color={mutedText} />
                  </Pressable>
                </View>
              </View>

              {isRegister ? (
                <View style={styles.fieldGroup}>
                  <Text style={[styles.label, { color: primaryText }]}>Xác nhận mật khẩu</Text>
                  <View style={[
                    styles.inputWrap,
                    { backgroundColor: fieldBackground, borderColor: isFocused('confirm') ? '#00C7FF' : borderColor },
                  ]}>
                    <Ionicons name="lock-closed-outline" size={18} color={mutedText} />
                    <TextInput
                      accessibilityLabel="Xác nhận mật khẩu"
                      autoComplete="new-password"
                      editable={!busy}
                      onBlur={() => setFocusedField(null)}
                      onChangeText={setConfirmPassword}
                      onFocus={() => setFocusedField('confirm')}
                      onSubmitEditing={() => void submit()}
                      placeholder="••••••••"
                      placeholderTextColor={dark ? '#819BA8' : '#91AAB5'}
                      returnKeyType="done"
                      secureTextEntry={!showPassword}
                      style={[styles.input, { color: primaryText }]}
                      textContentType="newPassword"
                      value={confirmPassword}
                    />
                  </View>
                </View>
              ) : null}
            </View>
          )}

          {error ? (
            <Text accessibilityRole="alert" style={styles.error}>{error}</Text>
          ) : null}
          {info ? (
            <Text accessibilityLiveRegion="polite" style={styles.info}>{info}</Text>
          ) : null}

          <Pressable
            accessibilityRole="button"
            accessibilityState={{ busy: action === 'submit' }}
            disabled={busy || (challenge !== null && expiresIn === 0)}
            onPress={() => void submit()}
            style={({ pressed }) => [
              styles.submit,
              pressed && styles.pressed,
              (busy || (challenge !== null && expiresIn === 0)) && styles.disabled,
            ]}
          >
            {action === 'submit'
              ? <ActivityIndicator accessibilityLabel="Đang xử lý" color="#0C2633" />
              : <Text style={styles.submitText}>{challenge ? 'Xác minh mã' : isRegister ? 'Tạo tài khoản' : 'Đăng nhập'}</Text>}
          </Pressable>

          {!challenge && !isRegister ? (
            <Pressable
              accessibilityRole="button"
              accessibilityState={{ busy: action === 'demo' }}
              disabled={busy}
              onPress={() => void quickLogin()}
              style={({ pressed }) => [styles.quickButton, pressed && styles.pressed, busy && styles.disabled]}
            >
              {action === 'demo'
                ? <ActivityIndicator size="small" color="#0878A4" />
                : <Ionicons name="flash" size={15} color="#0878A4" />}
              <Text style={styles.quickButtonText}>
                {action === 'demo' ? 'Đang đăng nhập…' : 'Đăng nhập nhanh (demo)'}
              </Text>
            </Pressable>
          ) : null}

          <View style={styles.footer}>
            {challenge ? (
              <>
                <Pressable accessibilityRole="button" disabled={busy || resendIn > 0} onPress={() => void resend()} style={styles.footerAction}>
                  <Text style={[styles.footerLink, (busy || resendIn > 0) && { color: mutedText }]}>
                    {action === 'resend' ? 'Đang gửi…' : resendIn > 0 ? `Gửi lại sau ${formatCountdown(resendIn)}` : 'Gửi lại mã'}
                  </Text>
                </Pressable>
                <Pressable accessibilityRole="button" disabled={busy} onPress={() => switchMode('register')} style={styles.footerAction}>
                  <Text style={styles.footerLink}>Đổi email</Text>
                </Pressable>
              </>
            ) : (
              <>
                <Text style={[styles.footerText, { color: mutedText }]}>
                  {isRegister ? 'Đã có tài khoản?' : 'Chưa có tài khoản?'}
                </Text>
                <Pressable
                  accessibilityRole="link"
                  disabled={busy}
                  onPress={() => switchMode(isRegister ? 'login' : 'register')}
                  style={styles.footerAction}
                >
                  <Text style={styles.footerLink}>{isRegister ? 'Đăng nhập ngay' : 'Đăng ký ngay'}</Text>
                </Pressable>
              </>
            )}
          </View>

          <View style={styles.divider}>
            <View style={[styles.dividerLine, { backgroundColor: borderColor }]} />
            <Text style={[styles.dividerText, { color: mutedText }]}>hoặc</Text>
            <View style={[styles.dividerLine, { backgroundColor: borderColor }]} />
          </View>

          <View style={styles.socialRow}>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đăng nhập bằng Google"
              onPress={() => reportSocialUnavailable('Google')}
              style={styles.socialButton}
            >
              <Ionicons name="logo-google" size={19} color="#4285F4" />
            </Pressable>
            <Pressable
              accessibilityRole="button"
              accessibilityLabel="Đăng nhập bằng Facebook"
              onPress={() => reportSocialUnavailable('Facebook')}
              style={styles.socialButton}
            >
              <Ionicons name="logo-facebook" size={19} color="#1877F2" />
            </Pressable>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: { flex: 1 },
  screenContent: { flexGrow: 1, justifyContent: 'center', paddingHorizontal: 8, paddingVertical: 12 },
  panel: {
    width: '100%',
    maxWidth: 430,
    alignSelf: 'center',
    paddingHorizontal: 23,
    paddingTop: 16,
    paddingBottom: 18,
    borderWidth: 1,
    borderRadius: 16,
  },
  header: { minHeight: 34, flexDirection: 'row', alignItems: 'center', justifyContent: 'space-between', marginBottom: 12 },
  brand: { fontSize: 21, fontWeight: '900', letterSpacing: -0.8 },
  closeButton: { width: 32, height: 32, alignItems: 'center', justifyContent: 'center', borderRadius: 7 },
  tabs: { flexDirection: 'row', gap: 3, padding: 3, borderWidth: 1, borderRadius: 8, marginBottom: 19 },
  tab: { flex: 1, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 6 },
  tabText: { fontSize: 13, fontWeight: '700' },
  form: { gap: 12 },
  fieldGroup: { gap: 5 },
  label: { fontSize: 12.5, fontWeight: '700' },
  inputWrap: { minHeight: 44, flexDirection: 'row', alignItems: 'center', gap: 10, paddingLeft: 12, paddingRight: 6, borderWidth: 1, borderRadius: 7 },
  input: { flex: 1, minWidth: 0, minHeight: 42, paddingVertical: 0, fontSize: 12.5 },
  passwordToggle: { width: 32, height: 36, alignItems: 'center', justifyContent: 'center', borderRadius: 5 },
  error: { marginTop: 10, padding: 10, borderWidth: 1, borderColor: '#D94C4C', borderRadius: 7, backgroundColor: '#FFF1F0', color: '#A52E3C', fontSize: 11, lineHeight: 16 },
  info: { marginTop: 10, padding: 10, borderWidth: 1, borderColor: '#62AB82', borderRadius: 7, backgroundColor: '#E8F8EF', color: '#166843', fontSize: 11, lineHeight: 16 },
  submit: { minHeight: 45, alignItems: 'center', justifyContent: 'center', marginTop: 3, borderRadius: 7, backgroundColor: '#00C7FF' },
  submitText: { color: '#092632', fontSize: 14, fontWeight: '700' },
  quickButton: { minHeight: 38, flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 7, marginTop: -4, borderWidth: 1, borderStyle: 'dashed', borderColor: '#A9DFF0', borderRadius: 7, backgroundColor: '#DDF5FC' },
  quickButtonText: { color: '#0878A4', fontSize: 12.5, fontWeight: '700' },
  pressed: { opacity: 0.85 },
  disabled: { opacity: 0.6 },
  footer: { minHeight: 28, flexDirection: 'row', flexWrap: 'wrap', alignItems: 'center', justifyContent: 'center', marginTop: 12 },
  footerText: { fontSize: 12.5 },
  footerAction: { minHeight: 32, justifyContent: 'center', paddingHorizontal: 3 },
  footerLink: { color: '#0878A4', fontSize: 12.5, fontWeight: '700', textDecorationLine: 'underline' },
  divider: { flexDirection: 'row', alignItems: 'center', gap: 12, marginTop: 8, marginBottom: 8 },
  dividerLine: { height: 1, flex: 1 },
  dividerText: { fontSize: 12 },
  socialRow: { flexDirection: 'row', alignItems: 'center', justifyContent: 'center', gap: 12 },
  socialButton: { width: 46, height: 46, alignItems: 'center', justifyContent: 'center', borderRadius: 23 },
  otpTitle: { fontSize: 19, fontWeight: '800' },
  otpNote: { fontSize: 12, lineHeight: 18 },
  inlineLink: { fontSize: 12, fontWeight: '700', textDecorationLine: 'underline' },
});
