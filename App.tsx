import {
  useCallback,
  useEffect,
  useRef,
  useState,
} from "react";

import {
  ActivityIndicator,
  Alert,
  KeyboardAvoidingView,
  Platform,
  Pressable,
  ScrollView,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { StatusBar } from "expo-status-bar";

import {
  clearSession,
  login,
  restoreSession,
} from "./src/services/auth";

import type { User } from "./src/services/auth";

import RiskListScreen from "./src/screens/RiskListScreen";
import RiskDetailScreen from "./src/screens/RiskDetailScreen";

export default function App() {
  const [email, setEmail] = useState("");
  const [password, setPassword] = useState("");
  const [loading, setLoading] = useState(false);
  const [showPassword, setShowPassword] = useState(false);

  const [user, setUser] = useState<User | null>(null);

  const [selectedRiskId, setSelectedRiskId] =
    useState<string | null>(null);

  const [checkingSession, setCheckingSession] = useState(true);
  const [sessionError, setSessionError] = useState("");
  const [sessionAttempt, setSessionAttempt] = useState(0);

  const sessionEnding = useRef(false);

  useEffect(() => {
    let active = true;

    async function checkSession() {
      setCheckingSession(true);
      setSessionError("");

      try {
        const restoredUser = await restoreSession();

        if (active) {
          sessionEnding.current = false;
          setUser(restoredUser);
        }
      } catch (error) {
        if (active) {
          setSessionError(
            error instanceof Error
              ? error.message
              : "Não foi possível verificar sua sessão."
          );
        }
      } finally {
        if (active) {
          setCheckingSession(false);
        }
      }
    }

    void checkSession();

    return () => {
      active = false;
    };
  }, [sessionAttempt]);

  const handleSessionExpired = useCallback(async () => {
    if (sessionEnding.current) return;

    sessionEnding.current = true;

    setSelectedRiskId(null);
    setUser(null);
    setPassword("");
    setShowPassword(false);
    setLoading(true);

    try {
      await clearSession();
    } catch {
      // Um token expirado continuará sendo rejeitado pela API.
    } finally {
      setLoading(false);
    }

    Alert.alert(
      "Sessão expirada",
      "Entre novamente para continuar."
    );
  }, []);

  const handleBack = useCallback(() => {
    setSelectedRiskId(null);
  }, []);

  async function handleLogin() {
    if (loading) return;

    if (!email.trim() || !password) {
      Alert.alert(
        "Preencha os campos",
        "Informe seu e-mail e sua senha."
      );
      return;
    }

    setLoading(true);

    try {
      const authenticatedUser = await login(email, password);

      sessionEnding.current = false;

      setPassword("");
      setShowPassword(false);
      setSelectedRiskId(null);
      setUser(authenticatedUser);
    } catch (error) {
      Alert.alert(
        "Não foi possível entrar",
        error instanceof Error
          ? error.message
          : "Verifique sua conexão e tente novamente."
      );
    } finally {
      setLoading(false);
    }
  }

  async function handleLogout() {
    try {
      await clearSession();

      setSelectedRiskId(null);
      setUser(null);
      setPassword("");
      setShowPassword(false);
    } catch {
      Alert.alert(
        "Erro",
        "Não foi possível encerrar a sessão."
      );
    }
  }

  if (checkingSession || sessionError) {
    return (
      <View style={styles.sessionScreen}>
        <StatusBar style="dark" />

        <View style={styles.brandMark}>
          <Text style={styles.brandLetter}>S</Text>
        </View>

        <Text style={styles.brand}>SRMS</Text>

        {checkingSession ? (
          <>
            <ActivityIndicator
              size="large"
              color="#18181b"
            />

            <Text style={styles.description}>
              Verificando sua sessão...
            </Text>
          </>
        ) : (
          <>
            <Text
              style={[
                styles.description,
                styles.centerText,
              ]}
            >
              {sessionError}
            </Text>

            <Pressable
              style={styles.button}
              onPress={() =>
                setSessionAttempt((value) => value + 1)
              }
              accessibilityRole="button"
            >
              <Text style={styles.buttonText}>
                Tentar novamente
              </Text>
            </Pressable>

            <Pressable
              onPress={() => setSessionError("")}
              accessibilityRole="button"
              style={styles.secondaryButton}
            >
              <Text style={styles.label}>
                Ir para o login
              </Text>
            </Pressable>
          </>
        )}
      </View>
    );
  }

  if (user) {
    return (
      <>
        <StatusBar style="dark" />

        {selectedRiskId ? (
          <RiskDetailScreen
            riskId={selectedRiskId}
            onBack={handleBack}
            onSessionExpired={handleSessionExpired}
          />
        ) : (
          <RiskListScreen
            user={user}
            onLogout={handleLogout}
            onSelectRisk={setSelectedRiskId}
            onSessionExpired={handleSessionExpired}
          />
        )}
      </>
    );
  }

  return (
    <KeyboardAvoidingView
      style={styles.screen}
      behavior={
        Platform.OS === "ios" ? "padding" : "height"
      }
    >
      <StatusBar style="dark" />

      <ScrollView
        contentContainerStyle={styles.content}
        keyboardShouldPersistTaps="handled"
        showsVerticalScrollIndicator={false}
      >
        <View style={styles.container}>
          <View style={styles.brandArea}>
            <View style={styles.brandMark}>
              <Text style={styles.brandLetter}>S</Text>
            </View>

            <Text style={styles.brand}>SRMS</Text>

            <Text style={styles.brandSubtitle}>
              Supplier Risk Management System
            </Text>
          </View>

          <View style={styles.card}>
            <View style={styles.cardHeader}>
              <Text style={styles.title}>
                Bem-vindo de volta
              </Text>

              <Text style={styles.description}>
                Entre na sua conta para acompanhar os riscos
                de fornecedores.
              </Text>
            </View>

            <View style={styles.form}>
              <View style={styles.field}>
                <Text style={styles.label}>E-mail</Text>

                <TextInput
                  style={styles.input}
                  placeholder="Seu e-mail"
                  placeholderTextColor="#a1a1aa"
                  value={email}
                  onChangeText={setEmail}
                  keyboardType="email-address"
                  autoCapitalize="none"
                  autoCorrect={false}
                  autoComplete="email"
                  editable={!loading}
                  accessibilityLabel="E-mail"
                />
              </View>

              <View style={styles.field}>
                <Text style={styles.label}>Senha</Text>

                <View style={styles.passwordContainer}>
                  <TextInput
                    style={styles.passwordInput}
                    placeholder="Sua senha"
                    placeholderTextColor="#a1a1aa"
                    value={password}
                    onChangeText={setPassword}
                    secureTextEntry={!showPassword}
                    autoCapitalize="none"
                    autoCorrect={false}
                    autoComplete="current-password"
                    returnKeyType="go"
                    onSubmitEditing={handleLogin}
                    editable={!loading}
                    accessibilityLabel="Senha"
                  />

                  <Pressable
                    onPress={() =>
                      setShowPassword((value) => !value)
                    }
                    accessibilityRole="button"
                    accessibilityLabel={
                      showPassword
                        ? "Ocultar senha"
                        : "Mostrar senha"
                    }
                    disabled={loading}
                    style={styles.passwordToggle}
                  >
                    <Text style={styles.passwordToggleText}>
                      {showPassword ? "Ocultar" : "Mostrar"}
                    </Text>
                  </Pressable>
                </View>
              </View>

              <Pressable
                onPress={handleLogin}
                disabled={loading}
                accessibilityRole="button"
                accessibilityState={{ disabled: loading }}
                style={({ pressed }) => [
                  styles.button,
                  (pressed || loading) &&
                    styles.buttonDimmed,
                ]}
              >
                <Text style={styles.buttonText}>
                  {loading ? "Entrando..." : "Entrar"}
                </Text>

                {!loading && (
                  <Text style={styles.buttonArrow}>→</Text>
                )}
              </Pressable>
            </View>

            <View style={styles.cardFooter}>
              <View style={styles.footerDot} />

              <Text style={styles.cardFooterText}>
                Utilize suas credenciais do SRMS
              </Text>
            </View>
          </View>

          <Text style={styles.footer}>
            Riscos de fornecedores, sempre à mão.
          </Text>

          <View style={styles.moduleBadge}>
            <Text style={styles.moduleText}>
              SRMS Mobile
            </Text>

            <Text style={styles.moduleSeparator}>·</Text>

            <Text style={styles.moduleText}>
              Consulta de RMs
            </Text>
          </View>
        </View>
      </ScrollView>
    </KeyboardAvoidingView>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#fafafa",
  },
  sessionScreen: {
    flex: 1,
    backgroundColor: "#fafafa",
    justifyContent: "center",
    alignItems: "center",
    padding: 32,
    gap: 18,
  },
  centerText: {
    textAlign: "center",
  },
  secondaryButton: {
    padding: 12,
  },
  content: {
    flexGrow: 1,
    justifyContent: "center",
    paddingHorizontal: 24,
    paddingVertical: 72,
  },
  container: {
    width: "100%",
    maxWidth: 440,
    alignSelf: "center",
  },
  brandArea: {
    alignItems: "center",
    marginBottom: 32,
    gap: 8,
  },
  brandMark: {
    width: 52,
    height: 52,
    borderRadius: 15,
    backgroundColor: "#18181b",
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 8,
  },
  brandLetter: {
    color: "#ffffff",
    fontSize: 27,
    fontWeight: "800",
  },
  brand: {
    color: "#18181b",
    fontSize: 29,
    fontWeight: "800",
    letterSpacing: 2,
  },
  brandSubtitle: {
    color: "#71717a",
    fontSize: 12,
    textAlign: "center",
    lineHeight: 20,
  },
  card: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 16,
    overflow: "hidden",
  },
  cardHeader: {
    padding: 24,
    paddingBottom: 8,
    gap: 10,
  },
  title: {
    color: "#18181b",
    fontSize: 23,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  description: {
    color: "#71717a",
    fontSize: 13,
    lineHeight: 21,
  },
  form: {
    padding: 24,
    gap: 20,
  },
  field: {
    gap: 8,
  },
  label: {
    color: "#27272a",
    fontSize: 13,
    fontWeight: "600",
  },
  input: {
    backgroundColor: "#ffffff",
    color: "#18181b",
    borderWidth: 1,
    borderColor: "#d4d4d8",
    borderRadius: 9,
    paddingHorizontal: 13,
    paddingVertical: 14,
    fontSize: 16,
  },
  passwordContainer: {
    flexDirection: "row",
    alignItems: "center",
    borderWidth: 1,
    borderColor: "#d4d4d8",
    borderRadius: 9,
    backgroundColor: "#ffffff",
  },
  passwordInput: {
    flex: 1,
    color: "#18181b",
    paddingHorizontal: 13,
    paddingVertical: 14,
    fontSize: 16,
    minWidth: 0,
  },
  passwordToggle: {
    paddingHorizontal: 12,
    minHeight: 48,
    justifyContent: "center",
  },
  passwordToggleText: {
    color: "#71717a",
    fontSize: 11,
    fontWeight: "600",
  },
  button: {
    backgroundColor: "#18181b",
    borderRadius: 9,
    paddingHorizontal: 18,
    minHeight: 50,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "center",
    gap: 12,
    marginTop: 2,
  },
  buttonDimmed: {
    opacity: 0.65,
  },
  buttonText: {
    color: "#ffffff",
    fontSize: 14,
    fontWeight: "600",
  },
  buttonArrow: {
    color: "#ffffff",
    fontSize: 18,
  },
  cardFooter: {
    backgroundColor: "#fafafa",
    borderTopWidth: 1,
    borderTopColor: "#f0f0f1",
    paddingHorizontal: 20,
    paddingVertical: 16,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    gap: 7,
  },
  footerDot: {
    width: 5,
    height: 5,
    borderRadius: 3,
    backgroundColor: "#a1a1aa",
  },
  cardFooterText: {
    color: "#71717a",
    fontSize: 11,
    flexShrink: 1,
  },
  footer: {
    color: "#71717a",
    textAlign: "center",
    fontSize: 12,
    marginTop: 25,
    lineHeight: 20,
  },
  moduleBadge: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "center",
    gap: 8,
    marginTop: 12,
  },
  moduleText: {
    color: "#a1a1aa",
    fontSize: 10,
  },
  moduleSeparator: {
    color: "#d4d4d8",
    fontSize: 10,
  },
});