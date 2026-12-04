import { useEffect, useState } from "react";

import {
  ActivityIndicator,
  FlatList,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  TextInput,
  View,
} from "react-native";

import { SessionExpiredError } from "../services/auth";
import type { User } from "../services/auth";

import { listRisks } from "../services/risks";
import type {
  RiskListResponse,
  RiskStats,
} from "../services/risks";

type Props = {
  user: User;
  onLogout: () => Promise<void>;
  onSelectRisk: (id: string) => void;
  onSessionExpired: () => Promise<void>;
};

const riskConfig: Record<
  string,
  { label: string; color: string; background: string }
> = {
  RED: {
    label: "Vermelho",
    color: "#b91c1c",
    background: "#fef2f2",
  },
  YELLOW: {
    label: "Amarelo",
    color: "#a16207",
    background: "#fefce8",
  },
  GREEN: {
    label: "Verde",
    color: "#15803d",
    background: "#f0fdf4",
  },
  ORANGE: {
    label: "Laranja",
    color: "#c2410c",
    background: "#fff7ed",
  },
  GREY: {
    label: "Cinza",
    color: "#52525b",
    background: "#f4f4f5",
  },
  BLUE: {
    label: "Azul",
    color: "#1d4ed8",
    background: "#eff6ff",
  },
};

const statusLabels: Record<string, string> = {
  OPEN: "Aberta",
  CLOSED: "Concluída",
  CANCELED: "Cancelada",
};

type FilterOption = {
  value: string;
  label: string;
};

function FilterRow({
  label,
  value,
  options,
  onChange,
}: {
  label: string;
  value: string;
  options: FilterOption[];
  onChange: (value: string) => void;
}) {
  return (
    <View style={styles.filterGroup}>
      <Text style={styles.filterLabel}>{label}</Text>

      <ScrollView
        horizontal
        showsHorizontalScrollIndicator={false}
        contentContainerStyle={styles.filterOptions}
      >
        {options.map((option) => {
          const selected = value === option.value;

          return (
            <Pressable
              key={option.value}
              onPress={() => onChange(option.value)}
              accessibilityRole="button"
              accessibilityState={{ selected }}
              style={[
                styles.chip,
                selected && styles.chipSelected,
              ]}
            >
              <Text
                style={[
                  styles.chipText,
                  selected && styles.chipTextSelected,
                ]}
              >
                {option.label}
              </Text>
            </Pressable>
          );
        })}
      </ScrollView>
    </View>
  );
}

export default function RiskListScreen({
  user,
  onLogout,
  onSelectRisk,
  onSessionExpired,
}: Props) {
  const [searchInput, setSearchInput] = useState("");
  const [search, setSearch] = useState("");
  const [workflowStatus, setWorkflowStatus] = useState("");
  const [riskLevel, setRiskLevel] = useState("");
  const [onlyMine, setOnlyMine] = useState(false);
  const [page, setPage] = useState(1);

  const [result, setResult] =
    useState<RiskListResponse | null>(null);

  const [stats, setStats] = useState<RiskStats | null>(null);
  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      const filters = {
        workflowStatus,
        riskLevel,
        assignedToId: onlyMine ? user.id : "",
      };

      try {
        const [response, overview] = await Promise.all([
          listRisks(page, search, controller.signal, filters),

          // Mantém a distribuição completa dos faróis mesmo
          // quando a lista está filtrada por uma única cor.
          riskLevel
            ? listRisks(1, search, controller.signal, {
                ...filters,
                riskLevel: "",
                pageSize: 1,
              })
            : Promise.resolve(null),
        ]);

        if (!active) return;

        setResult(response);
        setStats(overview?.stats ?? response.stats ?? null);
      } catch (err) {
        if (!active) return;

        if (err instanceof SessionExpiredError) {
          void onSessionExpired();
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível carregar as RMs."
        );
      } finally {
        if (active) setLoading(false);
      }
    }

    void load();

    return () => {
      active = false;
      controller.abort();
    };
  }, [
    page,
    search,
    workflowStatus,
    riskLevel,
    onlyMine,
    user.id,
    reload,
    onSessionExpired,
  ]);

  function handleSearch() {
    setPage(1);
    setSearch(searchInput.trim());
    setReload((value) => value + 1);
  }

  function clearFilters() {
    setSearchInput("");
    setSearch("");
    setWorkflowStatus("");
    setRiskLevel("");
    setOnlyMine(false);
    setPage(1);
    setReload((value) => value + 1);
  }

  const total = result?.pagination.total ?? 0;
  const totalPages = result?.pagination.totalPages ?? 1;

  const hasFilters =
    Boolean(search) ||
    Boolean(workflowStatus) ||
    Boolean(riskLevel) ||
    onlyMine;

  const initials =
    user.name
      .trim()
      .split(/\s+/)
      .slice(0, 2)
      .map((part) => part[0])
      .join("")
      .toUpperCase() || "U";

  const indicators = [
    {
      label: "Total",
      value: stats?.total,
      color: "#18181b",
      background: "#ffffff",
    },
    {
      label: "Vermelhas",
      value: stats?.red,
      color: "#b91c1c",
      background: "#fef2f2",
    },
    {
      label: "Amarelas",
      value: stats?.yellow,
      color: "#a16207",
      background: "#fefce8",
    },
    {
      label: "Verdes",
      value: stats?.green,
      color: "#15803d",
      background: "#f0fdf4",
    },
  ];

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.topBar}>
        <Text style={styles.brand}>SRMS</Text>

        <View style={styles.account}>
          <View style={styles.avatar}>
            <Text style={styles.avatarText}>{initials}</Text>
          </View>

          <Pressable
            onPress={() => void onLogout()}
            style={styles.logoutButton}
            accessibilityRole="button"
            accessibilityLabel="Sair da conta"
          >
            <Text style={styles.logoutText}>Sair</Text>
          </Pressable>
        </View>
      </View>

      <FlatList
        data={loading || error ? [] : result?.data ?? []}
        keyExtractor={(item) => item.id}
        contentContainerStyle={styles.content}
        showsVerticalScrollIndicator={false}
        keyboardShouldPersistTaps="handled"
        ListHeaderComponent={
          <>
            <View style={styles.heading}>
              <Text style={styles.eyebrow}>
                GERENCIAMENTO DE RISCOS
              </Text>

              <Text style={styles.title}>RMs</Text>

              <Text style={styles.description}>
                Acompanhe os riscos dos seus fornecedores.
              </Text>
            </View>

            <View style={styles.indicatorGrid}>
              {indicators.map((indicator) => (
                <View
                  key={indicator.label}
                  style={[
                    styles.indicator,
                    { backgroundColor: indicator.background },
                  ]}
                >
                  <Text style={styles.indicatorLabel}>
                    {indicator.label}
                  </Text>

                  <Text
                    style={[
                      styles.indicatorValue,
                      { color: indicator.color },
                    ]}
                  >
                    {loading ? "—" : indicator.value ?? "—"}
                  </Text>
                </View>
              ))}
            </View>

            <Text style={styles.indicatorHint}>
              {riskLevel
                ? "Resumo da busca antes do filtro de farol."
                : "Resumo conforme a busca, situação e responsável."}
            </Text>

            <View style={styles.searchPanel}>
              <Text style={styles.sectionLabel}>
                Buscar RMs
              </Text>

              <View style={styles.searchRow}>
                <TextInput
                  style={styles.input}
                  placeholder="Código ou fornecedor"
                  placeholderTextColor="#a1a1aa"
                  value={searchInput}
                  onChangeText={setSearchInput}
                  onSubmitEditing={handleSearch}
                  returnKeyType="search"
                  autoCorrect={false}
                  accessibilityLabel="Buscar RMs"
                />

                <Pressable
                  onPress={handleSearch}
                  style={styles.searchButton}
                  accessibilityRole="button"
                >
                  <Text style={styles.searchButtonText}>
                    Buscar
                  </Text>
                </Pressable>
              </View>

              <FilterRow
                label="Responsável"
                value={onlyMine ? "mine" : ""}
                onChange={(value) => {
                  setOnlyMine(value === "mine");
                  setPage(1);
                }}
                options={[
                  { value: "", label: "Todas as RMs" },
                  { value: "mine", label: "Minhas RMs" },
                ]}
              />

              <FilterRow
                label="Situação"
                value={workflowStatus}
                onChange={(value) => {
                  setWorkflowStatus(value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "Todas" },
                  { value: "OPEN", label: "Abertas" },
                  { value: "CLOSED", label: "Concluídas" },
                  { value: "CANCELED", label: "Canceladas" },
                ]}
              />

              <FilterRow
                label="Farol"
                value={riskLevel}
                onChange={(value) => {
                  setRiskLevel(value);
                  setPage(1);
                }}
                options={[
                  { value: "", label: "Todos" },
                  { value: "RED", label: "Vermelho" },
                  { value: "YELLOW", label: "Amarelo" },
                  { value: "GREEN", label: "Verde" },
                ]}
              />

              {hasFilters && (
                <Pressable
                  onPress={clearFilters}
                  accessibilityRole="button"
                  style={styles.clearButton}
                >
                  <Text style={styles.clearText}>
                    Limpar busca e filtros
                  </Text>
                </Pressable>
              )}
            </View>

            <View style={styles.listHeading}>
              <Text style={styles.sectionLabel}>
                {onlyMine ? "Minhas RMs" : "Eventos de risco"}
              </Text>

              {!loading && !error && (
                <Text style={styles.helper}>
                  {total} {total === 1 ? "registro" : "registros"}
                </Text>
              )}
            </View>
          </>
        }
        ListEmptyComponent={
          loading ? (
            <View style={styles.empty}>
              <ActivityIndicator
                size="large"
                color="#18181b"
              />
              <Text style={styles.helper}>
                Carregando RMs...
              </Text>
            </View>
          ) : error ? (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                Não foi possível carregar
              </Text>

              <Text style={styles.emptyDescription}>
                {error}
              </Text>

              <Pressable
                onPress={() => setReload((value) => value + 1)}
                style={styles.searchButton}
                accessibilityRole="button"
              >
                <Text style={styles.searchButtonText}>
                  Tentar novamente
                </Text>
              </Pressable>
            </View>
          ) : (
            <View style={styles.empty}>
              <Text style={styles.emptyTitle}>
                Nenhuma RM encontrada
              </Text>

              <Text style={styles.emptyDescription}>
                {onlyMine
                  ? "Nenhuma RM atribuída a você corresponde aos filtros."
                  : "Tente ajustar a busca ou os filtros."}
              </Text>
            </View>
          )
        }
        renderItem={({ item }) => {
          const badge = riskConfig[item.riskLevel] ?? {
            label: item.riskLevel,
            color: "#52525b",
            background: "#f4f4f5",
          };

          return (
            <Pressable
              onPress={() => onSelectRisk(item.id)}
              accessibilityRole="button"
              accessibilityLabel={`Consultar ${item.code}`}
              style={({ pressed }) => [
                styles.card,
                pressed && styles.cardPressed,
              ]}
            >
              <View style={styles.cardBody}>
                <View style={styles.cardTop}>
                  <View style={styles.codeGroup}>
                    <Text style={styles.code}>
                      {item.code}
                    </Text>

                    <View style={styles.workflowBadge}>
                      <Text style={styles.workflowText}>
                        {statusLabels[item.workflowStatus] ??
                          item.workflowStatus}
                      </Text>
                    </View>
                  </View>

                  <View
                    style={[
                      styles.riskBadge,
                      { backgroundColor: badge.background },
                    ]}
                  >
                    <View
                      style={[
                        styles.dot,
                        { backgroundColor: badge.color },
                      ]}
                    />

                    <Text
                      style={[
                        styles.riskBadgeText,
                        { color: badge.color },
                      ]}
                    >
                      {badge.label}
                    </Text>
                  </View>
                </View>

                <Text style={styles.supplier}>
                  {item.supplier?.name ?? "Sem fornecedor"}
                </Text>

                {!!item.title && (
                  <Text
                    numberOfLines={2}
                    style={styles.riskTitle}
                  >
                    {item.title}
                  </Text>
                )}

                <View style={styles.responsibleRow}>
                  <Text style={styles.fieldLabel}>
                    Responsável
                  </Text>
                  <Text style={styles.responsibleName}>
                    {item.assignedTo?.name ?? "Não atribuído"}
                  </Text>
                </View>
              </View>

              <View style={styles.cardFooter}>
                <Text style={styles.countText}>
                  {item.counts.parts} PNs ·{" "}
                  {item.counts.actionPlans} ações
                </Text>

                <Text style={styles.detailsLink}>
                  Detalhes →
                </Text>
              </View>
            </Pressable>
          );
        }}
        ListFooterComponent={
          !loading && !error && result ? (
            <View style={styles.pagination}>
              <Pressable
                disabled={page <= 1}
                onPress={() => setPage((value) => value - 1)}
                accessibilityRole="button"
                accessibilityState={{ disabled: page <= 1 }}
                style={[
                  styles.pageButton,
                  page <= 1 && styles.dimmed,
                ]}
              >
                <Text style={styles.pageButtonText}>
                  ‹ Anterior
                </Text>
              </Pressable>

              <Text style={styles.helper}>
                {page} de {totalPages}
              </Text>

              <Pressable
                disabled={page >= totalPages}
                onPress={() => setPage((value) => value + 1)}
                accessibilityRole="button"
                accessibilityState={{
                  disabled: page >= totalPages,
                }}
                style={[
                  styles.pageButton,
                  page >= totalPages && styles.dimmed,
                ]}
              >
                <Text style={styles.pageButtonText}>
                  Próxima ›
                </Text>
              </Pressable>
            </View>
          ) : null
        }
      />
    </View>
  );
}

const styles = StyleSheet.create({
  screen: {
    flex: 1,
    backgroundColor: "#fafafa",
    paddingTop:
      Platform.OS === "ios"
        ? 60
        : (StatusBar.currentHeight ?? 0) + 8,
  },
  topBar: {
    minHeight: 56,
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7",
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  brand: {
    color: "#18181b",
    fontSize: 17,
    fontWeight: "800",
    letterSpacing: 1,
  },
  account: {
    flexDirection: "row",
    alignItems: "center",
    gap: 12,
  },
  avatar: {
    width: 30,
    height: 30,
    borderRadius: 15,
    backgroundColor: "#f4f4f5",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    justifyContent: "center",
    alignItems: "center",
  },
  avatarText: {
    color: "#52525b",
    fontSize: 10,
    fontWeight: "700",
  },
  logoutButton: {
    minHeight: 48,
    justifyContent: "center",
    paddingHorizontal: 5,
  },
  logoutText: {
    color: "#71717a",
    fontSize: 12,
    fontWeight: "600",
  },
  content: {
    padding: 20,
    paddingBottom: 48,
  },
  heading: {
    gap: 8,
    marginBottom: 20,
  },
  eyebrow: {
    color: "#71717a",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  title: {
    color: "#09090b",
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -1,
  },
  description: {
    color: "#71717a",
    fontSize: 13,
    lineHeight: 21,
  },
  indicatorGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  indicator: {
    width: "48.5%",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 12,
    padding: 14,
    gap: 8,
  },
  indicatorLabel: {
    color: "#71717a",
    fontSize: 11,
  },
  indicatorValue: {
    fontSize: 26,
    fontWeight: "700",
  },
  indicatorHint: {
    color: "#a1a1aa",
    fontSize: 10,
    lineHeight: 16,
    marginTop: 9,
    marginBottom: 20,
  },
  searchPanel: {
    padding: 15,
    borderWidth: 1,
    borderColor: "#e4e4e7",
    backgroundColor: "#ffffff",
    borderRadius: 12,
    gap: 16,
  },
  sectionLabel: {
    color: "#3f3f46",
    fontSize: 12,
    fontWeight: "600",
  },
  searchRow: {
    flexDirection: "row",
    gap: 8,
  },
  input: {
    flex: 1,
    minWidth: 0,
    borderWidth: 1,
    borderColor: "#d4d4d8",
    borderRadius: 8,
    paddingHorizontal: 12,
    paddingVertical: 12,
    color: "#18181b",
    fontSize: 14,
    backgroundColor: "#ffffff",
  },
  searchButton: {
    justifyContent: "center",
    alignItems: "center",
    backgroundColor: "#18181b",
    borderRadius: 8,
    paddingHorizontal: 16,
    minHeight: 46,
  },
  searchButtonText: {
    color: "#ffffff",
    fontSize: 12,
    fontWeight: "600",
  },
  filterGroup: {
    gap: 8,
  },
  filterLabel: {
    color: "#71717a",
    fontSize: 11,
  },
  filterOptions: {
    gap: 7,
  },
  chip: {
    paddingHorizontal: 12,
    paddingVertical: 10,
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 8,
    backgroundColor: "#ffffff",
  },
  chipSelected: {
    backgroundColor: "#18181b",
    borderColor: "#18181b",
  },
  chipText: {
    color: "#71717a",
    fontSize: 11,
    fontWeight: "500",
  },
  chipTextSelected: {
    color: "#ffffff",
  },
  clearButton: {
    alignSelf: "flex-start",
    paddingVertical: 8,
  },
  clearText: {
    color: "#52525b",
    fontSize: 11,
    fontWeight: "600",
    textDecorationLine: "underline",
  },
  listHeading: {
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
    paddingTop: 24,
    paddingBottom: 14,
  },
  helper: {
    color: "#71717a",
    fontSize: 11,
  },
  card: {
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 13,
    backgroundColor: "#ffffff",
    marginBottom: 12,
    overflow: "hidden",
  },
  cardPressed: {
    borderColor: "#a1a1aa",
    opacity: 0.8,
  },
  cardBody: {
    padding: 16,
    gap: 11,
  },
  cardTop: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 10,
  },
  codeGroup: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
  },
  code: {
    color: "#18181b",
    fontSize: 16,
    fontWeight: "800",
  },
  workflowBadge: {
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 6,
    paddingHorizontal: 7,
    paddingVertical: 3,
  },
  workflowText: {
    color: "#71717a",
    fontSize: 10,
  },
  riskBadge: {
    flexDirection: "row",
    alignItems: "center",
    gap: 5,
    paddingHorizontal: 8,
    paddingVertical: 5,
    borderRadius: 6,
  },
  dot: {
    width: 5,
    height: 5,
    borderRadius: 3,
  },
  riskBadgeText: {
    fontSize: 10,
    fontWeight: "700",
  },
  supplier: {
    color: "#27272a",
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "600",
  },
  riskTitle: {
    color: "#71717a",
    fontSize: 12,
    lineHeight: 19,
  },
  responsibleRow: {
    gap: 4,
    marginTop: 2,
  },
  fieldLabel: {
    color: "#a1a1aa",
    fontSize: 10,
  },
  responsibleName: {
    color: "#52525b",
    fontSize: 12,
    lineHeight: 19,
  },
  cardFooter: {
    backgroundColor: "#fafafa",
    borderTopWidth: 1,
    borderTopColor: "#f0f0f1",
    paddingHorizontal: 16,
    paddingVertical: 12,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    flexWrap: "wrap",
    gap: 12,
  },
  countText: {
    color: "#71717a",
    fontSize: 11,
  },
  detailsLink: {
    color: "#27272a",
    fontSize: 11,
    fontWeight: "600",
  },
  pagination: {
    paddingTop: 10,
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    gap: 8,
  },
  pageButton: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 8,
    paddingHorizontal: 12,
    minHeight: 44,
    justifyContent: "center",
  },
  pageButtonText: {
    color: "#3f3f46",
    fontSize: 11,
    fontWeight: "600",
  },
  dimmed: {
    opacity: 0.4,
  },
  empty: {
    paddingHorizontal: 12,
    paddingVertical: 32,
    alignItems: "center",
    gap: 16,
  },
  emptyTitle: {
    color: "#3f3f46",
    fontSize: 14,
    fontWeight: "600",
    textAlign: "center",
  },
  emptyDescription: {
    color: "#71717a",
    fontSize: 12,
    lineHeight: 20,
    textAlign: "center",
  },
});