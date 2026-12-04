import { useEffect, useState } from "react";

import {
  ActivityIndicator,
  BackHandler,
  Platform,
  Pressable,
  ScrollView,
  StatusBar,
  StyleSheet,
  Text,
  View,
} from "react-native";

import { SessionExpiredError } from "../services/auth";

import {
  assessmentQuestions,
  getRiskDetail,
} from "../services/risks";

import type { RiskDetail } from "../services/risks";

type Props = {
  riskId: string;
  onBack: () => void;
  onSessionExpired: () => Promise<void>;
};

type Tab = "general" | "parts" | "actions";

const openingReasons: Record<string, string> = {
  TIER_2_CHANGE: "Troca ou adição de Tier 2",
  PLANT_CHANGE: "Alteração de planta",
  SUPPLIER_TRANSFER_PHASE_OUT:
    "Transferência de Fornecedor (Phase Out)",
  MANUFACTURING_PROCESS_CHANGE:
    "Mudança no processo de fabricação",
};

const workflowLabels: Record<string, string> = {
  OPEN: "Aberta",
  CLOSED: "Concluída",
  CANCELED: "Cancelada",
};

const actionLabels: Record<string, string> = {
  OPEN: "Aberto",
  PENDING: "Pendente",
  IN_PROGRESS: "Em andamento",
  COMPLETED: "Concluído",
  CANCELED: "Cancelado",
  PENDING_VALIDATION: "Aguardando validação",
  AWAITING_VALIDATION: "Aguardando validação",
  REJECTED: "Rejeitado",
};

const priorityLabels: Record<string, string> = {
  LOW: "Baixa",
  MEDIUM: "Média",
  HIGH: "Alta",
  CRITICAL: "Crítica",
};

const riskStyles: Record<
  string,
  { label: string; color: string; background: string }
> = {
  GREEN: {
    label: "Verde",
    color: "#15803d",
    background: "#f0fdf4",
  },
  YELLOW: {
    label: "Amarelo",
    color: "#a16207",
    background: "#fefce8",
  },
  RED: {
    label: "Vermelho",
    color: "#b91c1c",
    background: "#fef2f2",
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

function formatDate(value?: string | null) {
  if (!value) return "Não informado";

  const date = new Date(value);

  return Number.isNaN(date.getTime())
    ? "Não informado"
    : date.toLocaleDateString("pt-BR");
}

function RiskBadge({ status }: { status: string }) {
  const config = riskStyles[status] ?? {
    label: status,
    color: "#52525b",
    background: "#f4f4f5",
  };

  return (
    <View
      style={[
        styles.badge,
        { backgroundColor: config.background },
      ]}
    >
      <View
        style={[
          styles.dot,
          { backgroundColor: config.color },
        ]}
      />

      <Text
        style={[
          styles.badgeText,
          { color: config.color },
        ]}
      >
        {config.label}
      </Text>
    </View>
  );
}

function Field({
  label,
  value,
}: {
  label: string;
  value?: string | null;
}) {
  return (
    <View style={styles.field}>
      <Text style={styles.fieldLabel}>{label}</Text>

      <Text selectable style={styles.fieldValue}>
        {value || "Não informado"}
      </Text>
    </View>
  );
}

function EmptyState({
  title,
  description,
}: {
  title: string;
  description: string;
}) {
  return (
    <View style={styles.empty}>
      <View style={styles.emptyIcon}>
        <Text style={styles.emptyIconText}>—</Text>
      </View>

      <Text style={styles.emptyTitle}>{title}</Text>

      <Text style={styles.emptyDescription}>
        {description}
      </Text>
    </View>
  );
}

export default function RiskDetailScreen({
  riskId,
  onBack,
  onSessionExpired,
}: Props) {
  const [risk, setRisk] = useState<RiskDetail | null>(null);
  const [tab, setTab] = useState<Tab>("general");

  const [expandedPartId, setExpandedPartId] =
    useState<string | null>(null);

  const [loading, setLoading] = useState(true);
  const [error, setError] = useState("");
  const [reload, setReload] = useState(0);

  useEffect(() => {
    const subscription = BackHandler.addEventListener(
      "hardwareBackPress",
      () => {
        onBack();
        return true;
      }
    );

    return () => subscription.remove();
  }, [onBack]);

  useEffect(() => {
    setTab("general");
    setExpandedPartId(null);
  }, [riskId]);

  useEffect(() => {
    const controller = new AbortController();
    let active = true;

    async function load() {
      setLoading(true);
      setError("");

      try {
        const data = await getRiskDetail(
          riskId,
          controller.signal
        );

        if (active) setRisk(data);
      } catch (err) {
        if (!active) return;

        if (err instanceof SessionExpiredError) {
          void onSessionExpired();
          return;
        }

        setError(
          err instanceof Error
            ? err.message
            : "Não foi possível consultar esta RM."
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
  }, [riskId, reload, onSessionExpired]);

  const tabs: {
    key: Tab;
    label: string;
    count?: number;
  }[] = [
    { key: "general", label: "Geral" },
    {
      key: "parts",
      label: "Peças",
      count: risk?.parts.length ?? 0,
    },
    {
      key: "actions",
      label: "Ações",
      count: risk?.actionPlans.length ?? 0,
    },
  ];

  return (
    <View style={styles.screen}>
      <StatusBar barStyle="dark-content" />

      <View style={styles.topBar}>
        <Pressable
          style={styles.backButton}
          onPress={onBack}
          accessibilityRole="button"
          accessibilityLabel="Voltar para a lista de RMs"
        >
          <Text style={styles.backArrow}>‹</Text>
          <Text style={styles.backLabel}>RMs</Text>
        </Pressable>

        <Text style={styles.brand}>SRMS</Text>

        <View style={styles.topBarSpacer} />
      </View>

      {loading ? (
        <View style={styles.center}>
          <ActivityIndicator
            size="large"
            color="#18181b"
          />

          <Text style={styles.helper}>
            Carregando informações...
          </Text>
        </View>
      ) : error ? (
        <View style={styles.center}>
          <Text style={styles.errorTitle}>
            Não foi possível carregar
          </Text>

          <Text style={styles.errorMessage}>
            {error}
          </Text>

          <Pressable
            style={styles.primaryButton}
            onPress={() =>
              setReload((value) => value + 1)
            }
            accessibilityRole="button"
          >
            <Text style={styles.primaryButtonText}>
              Tentar novamente
            </Text>
          </Pressable>
        </View>
      ) : risk ? (
        <ScrollView
          contentContainerStyle={styles.content}
          showsVerticalScrollIndicator={false}
        >
          <View style={styles.identity}>
            <Text style={styles.eyebrow}>
              GERENCIAMENTO DE RISCOS
            </Text>

            <View style={styles.headingRow}>
              <Text style={styles.code}>
                {risk.code}
              </Text>

              <View style={styles.workflowBadge}>
                <Text style={styles.workflowText}>
                  {workflowLabels[risk.workflowStatus] ??
                    risk.workflowStatus}
                </Text>
              </View>
            </View>

            <Text style={styles.supplier}>
              {risk.supplier?.name ?? "Sem fornecedor"}
            </Text>

            <View style={styles.riskRow}>
              <Text style={styles.helper}>
                Farol da RM
              </Text>
              <RiskBadge status={risk.riskLevel} />
            </View>
          </View>

          <View style={styles.summaryGrid}>
            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>
                Fornecedor
              </Text>
              <Text style={styles.summaryValue}>
                {risk.supplier?.name ?? "Não informado"}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>
                Responsável
              </Text>
              <Text style={styles.summaryValue}>
                {risk.assignedTo?.name ?? "Não atribuído"}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>
                Semana / Ano
              </Text>
              <Text style={styles.summaryNumber}>
                {risk.createdWeek && risk.createdYear
                  ? `${risk.createdWeek}/${risk.createdYear}`
                  : "—"}
              </Text>
            </View>

            <View style={styles.summaryCard}>
              <Text style={styles.summaryLabel}>
                PNs vinculados
              </Text>
              <Text style={styles.summaryNumber}>
                {risk.parts.length}
              </Text>
            </View>
          </View>

          <View style={styles.tabs}>
            {tabs.map((item) => {
              const selected = tab === item.key;

              return (
                <Pressable
                  key={item.key}
                  onPress={() => setTab(item.key)}
                  accessibilityRole="tab"
                  accessibilityState={{ selected }}
                  style={[
                    styles.tab,
                    selected && styles.tabActive,
                  ]}
                >
                  <Text
                    style={[
                      styles.tabText,
                      selected && styles.tabTextActive,
                    ]}
                  >
                    {item.label}
                  </Text>

                  {item.count !== undefined && (
                    <View style={styles.tabCount}>
                      <Text style={styles.tabCountText}>
                        {item.count}
                      </Text>
                    </View>
                  )}
                </Pressable>
              );
            })}
          </View>

          {tab === "general" && (
            <View style={styles.panel}>
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>
                  Dados Gerais
                </Text>
                <Text style={styles.panelDescription}>
                  Informações de abertura e acompanhamento.
                </Text>
              </View>

              <View style={styles.panelBody}>
                <Field
                  label="Motivo da abertura"
                  value={
                    openingReasons[risk.openingReason] ??
                    risk.openingReason
                  }
                />

                <View style={styles.divider} />

                <Field label="Título" value={risk.title} />

                <View style={styles.divider} />

                <View style={styles.fieldGrid}>
                  <View style={styles.halfField}>
                    <Field
                      label="Commodity"
                      value={risk.commodity}
                    />
                  </View>

                  <View style={styles.halfField}>
                    <Field
                      label="Data de abertura"
                      value={formatDate(risk.createdAt)}
                    />
                  </View>
                </View>

                <View style={styles.divider} />

                <Field
                  label="Criado por"
                  value={risk.createdBy?.name}
                />

                <View style={styles.divider} />

                <Field
                  label="Descrição"
                  value={risk.description}
                />
              </View>
            </View>
          )}

          {tab === "parts" && (
            <View style={styles.panel}>
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>
                  Part Numbers
                </Text>

                <Text style={styles.panelDescription}>
                  Toque em uma peça para consultar seu checklist.
                </Text>
              </View>

              {risk.parts.length === 0 ? (
                <EmptyState
                  title="Nenhuma peça vinculada"
                  description="Os PNs associados a esta RM aparecerão aqui."
                />
              ) : (
                risk.parts.map((part, index) => {
                  const expanded =
                    expandedPartId === part.id;

                  const answered =
                    assessmentQuestions.filter(
                      (question) =>
                        typeof part.assessment?.[
                          question.key
                        ] === "boolean"
                    ).length;

                  return (
                    <View
                      key={part.id}
                      style={[
                        styles.listItem,
                        index > 0 &&
                          styles.listItemBorder,
                      ]}
                    >
                      <Pressable
                        onPress={() =>
                          setExpandedPartId(
                            expanded ? null : part.id
                          )
                        }
                        accessibilityRole="button"
                        accessibilityLabel={
                          `Checklist do PN ${part.partNumber.partNumber}`
                        }
                        accessibilityState={{ expanded }}
                        style={styles.partButton}
                      >
                        <View style={styles.itemHeading}>
                          <View style={styles.partIdentity}>
                            <Text style={styles.miniLabel}>
                              PART NUMBER
                            </Text>

                            <Text style={styles.partCode}>
                              {part.partNumber.partNumber}
                            </Text>
                          </View>

                          <RiskBadge status={part.status} />
                        </View>

                        <Text style={styles.partDescription}>
                          {part.partNumber.description ||
                            "Sem descrição cadastrada"}
                        </Text>

                        <View style={styles.checklistLinkRow}>
                          <Text style={styles.checklistLink}>
                            {expanded
                              ? "Ocultar checklist"
                              : "Consultar checklist"}
                          </Text>

                          <Text style={styles.checklistArrow}>
                            {expanded ? "−" : "+"}
                          </Text>
                        </View>
                      </Pressable>

                      {expanded && (
                        <>
                          <View style={styles.metadataBox}>
                            <Field
                              label="Programa"
                              value={
                                part.partNumber.vehicleProgram
                              }
                            />

                            <Field
                              label="Responsável"
                              value={
                                part.assignedTo?.name ??
                                "Não atribuído"
                              }
                            />
                          </View>

                          <View style={styles.checklistHeader}>
                            <Text style={styles.checklistTitle}>
                              Avaliação da peça
                            </Text>

                            <Text style={styles.helper}>
                              {answered}/
                              {assessmentQuestions.length}{" "}
                              respondidos
                            </Text>
                          </View>

                          {!part.assessment && (
                            <Text style={styles.panelDescription}>
                              Esta peça ainda não possui uma
                              avaliação cadastrada.
                            </Text>
                          )}

                          <View style={styles.checklist}>
                            {assessmentQuestions.map(
                              (question, questionIndex) => {
                                const value =
                                  part.assessment?.[
                                    question.key
                                  ];

                                const hasAnswer =
                                  typeof value === "boolean";

                                return (
                                  <View
                                    key={question.key}
                                    style={[
                                      styles.questionRow,
                                      questionIndex > 0 &&
                                        styles.questionBorder,
                                    ]}
                                  >
                                    <Text
                                      style={
                                        styles.questionLabel
                                      }
                                    >
                                      {question.label}
                                    </Text>

                                    <View
                                      style={[
                                        styles.answerBadge,
                                        value === true &&
                                          styles.answerYes,
                                      ]}
                                    >
                                      <Text
                                        style={[
                                          styles.answerText,
                                          value === true &&
                                            styles.answerYesText,
                                        ]}
                                      >
                                        {hasAnswer
                                          ? value
                                            ? "Sim"
                                            : "Não"
                                          : "Não informado"}
                                      </Text>
                                    </View>
                                  </View>
                                );
                              }
                            )}
                          </View>
                        </>
                      )}
                    </View>
                  );
                })
              )}
            </View>
          )}

          {tab === "actions" && (
            <View style={styles.panel}>
              <View style={styles.panelHeader}>
                <Text style={styles.panelTitle}>
                  Planos de Ação
                </Text>
                <Text style={styles.panelDescription}>
                  Acompanhe ações, responsáveis e prazos.
                </Text>
              </View>

              {risk.actionPlans.length === 0 ? (
                <EmptyState
                  title="Nenhum plano de ação"
                  description="Os planos cadastrados nesta RM aparecerão aqui."
                />
              ) : (
                risk.actionPlans.map((plan, index) => (
                  <View
                    key={plan.id}
                    style={[
                      styles.listItem,
                      index > 0 &&
                        styles.listItemBorder,
                    ]}
                  >
                    <View style={styles.actionBadges}>
                      <View style={styles.neutralBadge}>
                        <Text style={styles.neutralBadgeText}>
                          {actionLabels[plan.status] ??
                            plan.status}
                        </Text>
                      </View>

                      {plan.isOverdue && (
                        <View style={styles.overdueBadge}>
                          <Text style={styles.overdueText}>
                            Em atraso
                          </Text>
                        </View>
                      )}
                    </View>

                    <Text style={styles.actionTitle}>
                      {plan.title}
                    </Text>

                    {!!plan.description && (
                      <Text style={styles.bodyText}>
                        {plan.description}
                      </Text>
                    )}

                    {!!plan.requiredAction && (
                      <View style={styles.requiredAction}>
                        <Text style={styles.fieldLabel}>
                          Ação necessária
                        </Text>
                        <Text style={styles.bodyText}>
                          {plan.requiredAction}
                        </Text>
                      </View>
                    )}

                    <View style={styles.metadataBox}>
                      <Field
                        label="Responsável"
                        value={
                          plan.assignedTo?.name ??
                          "Não atribuído"
                        }
                      />

                      <View style={styles.fieldGrid}>
                        <View style={styles.halfField}>
                          <Field
                            label="Prazo"
                            value={formatDate(plan.dueDate)}
                          />
                        </View>

                        <View style={styles.halfField}>
                          <Field
                            label="Prioridade"
                            value={
                              priorityLabels[plan.priority] ??
                              plan.priority
                            }
                          />
                        </View>
                      </View>

                      {!!plan.responsibleArea && (
                        <Field
                          label="Área responsável"
                          value={plan.responsibleArea}
                        />
                      )}
                    </View>
                  </View>
                ))
              )}
            </View>
          )}

          <Text style={styles.footer}>
            SRMS · Consulta de riscos de fornecedores
          </Text>
        </ScrollView>
      ) : null}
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
    backgroundColor: "#ffffff",
    borderBottomWidth: 1,
    borderBottomColor: "#e4e4e7",
    minHeight: 56,
    paddingHorizontal: 20,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
  },
  backButton: {
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    minWidth: 72,
    minHeight: 48,
  },
  backArrow: {
    fontSize: 32,
    color: "#18181b",
    marginTop: -3,
  },
  backLabel: {
    fontSize: 14,
    fontWeight: "600",
    color: "#3f3f46",
  },
  brand: {
    color: "#18181b",
    fontSize: 16,
    fontWeight: "800",
    letterSpacing: 1,
  },
  topBarSpacer: {
    width: 72,
  },
  content: {
    padding: 20,
    paddingBottom: 48,
    gap: 22,
  },
  identity: {
    gap: 10,
  },
  eyebrow: {
    color: "#71717a",
    fontSize: 10,
    fontWeight: "700",
    letterSpacing: 1.5,
  },
  headingRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 12,
  },
  code: {
    color: "#09090b",
    fontSize: 32,
    fontWeight: "800",
    letterSpacing: -1,
  },
  workflowBadge: {
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 7,
    backgroundColor: "#ffffff",
    paddingHorizontal: 9,
    paddingVertical: 4,
  },
  workflowText: {
    color: "#3f3f46",
    fontSize: 11,
    fontWeight: "600",
  },
  supplier: {
    color: "#52525b",
    fontSize: 18,
    fontWeight: "500",
  },
  riskRow: {
    flexDirection: "row",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 10,
    marginTop: 3,
  },
  badge: {
    alignSelf: "flex-start",
    flexDirection: "row",
    alignItems: "center",
    gap: 6,
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 7,
  },
  dot: {
    width: 6,
    height: 6,
    borderRadius: 3,
  },
  badgeText: {
    fontSize: 11,
    fontWeight: "700",
  },
  summaryGrid: {
    flexDirection: "row",
    flexWrap: "wrap",
    justifyContent: "space-between",
    rowGap: 10,
  },
  summaryCard: {
    width: "48.5%",
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 12,
    padding: 14,
    minHeight: 92,
    gap: 10,
  },
  summaryLabel: {
    color: "#71717a",
    fontSize: 11,
    fontWeight: "500",
  },
  summaryValue: {
    color: "#18181b",
    fontSize: 14,
    fontWeight: "600",
    lineHeight: 21,
  },
  summaryNumber: {
    color: "#18181b",
    fontSize: 23,
    fontWeight: "700",
    letterSpacing: -0.5,
  },
  tabs: {
    backgroundColor: "#eeeeef",
    padding: 4,
    borderRadius: 10,
    flexDirection: "row",
    gap: 4,
  },
  tab: {
    flex: 1,
    paddingVertical: 11,
    flexDirection: "row",
    justifyContent: "center",
    alignItems: "center",
    borderRadius: 7,
    gap: 5,
  },
  tabActive: {
    backgroundColor: "#ffffff",
  },
  tabText: {
    color: "#71717a",
    fontSize: 13,
    fontWeight: "500",
  },
  tabTextActive: {
    color: "#18181b",
    fontWeight: "700",
  },
  tabCount: {
    backgroundColor: "#f4f4f5",
    borderRadius: 5,
    paddingHorizontal: 5,
    paddingVertical: 1,
  },
  tabCountText: {
    color: "#52525b",
    fontSize: 10,
    fontWeight: "600",
  },
  panel: {
    backgroundColor: "#ffffff",
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 14,
    overflow: "hidden",
  },
  panelHeader: {
    padding: 18,
    gap: 5,
    borderBottomWidth: 1,
    borderBottomColor: "#f0f0f1",
  },
  panelTitle: {
    color: "#18181b",
    fontSize: 16,
    fontWeight: "700",
  },
  panelDescription: {
    color: "#71717a",
    fontSize: 12,
    lineHeight: 19,
  },
  panelBody: {
    padding: 18,
  },
  field: {
    gap: 6,
  },
  fieldLabel: {
    color: "#71717a",
    fontSize: 11,
    fontWeight: "500",
  },
  fieldValue: {
    color: "#27272a",
    fontSize: 13,
    lineHeight: 21,
    fontWeight: "500",
  },
  divider: {
    height: 1,
    backgroundColor: "#f0f0f1",
    marginVertical: 17,
  },
  fieldGrid: {
    flexDirection: "row",
    gap: 14,
  },
  halfField: {
    flex: 1,
    minWidth: 0,
  },
  listItem: {
    padding: 18,
    gap: 14,
  },
  listItemBorder: {
    borderTopWidth: 1,
    borderTopColor: "#e4e4e7",
  },
  partButton: {
    gap: 12,
  },
  itemHeading: {
    flexDirection: "row",
    alignItems: "flex-start",
    flexWrap: "wrap",
    gap: 10,
  },
  partIdentity: {
    flexGrow: 1,
    flexShrink: 1,
    gap: 5,
  },
  miniLabel: {
    color: "#a1a1aa",
    fontSize: 9,
    fontWeight: "700",
    letterSpacing: 1,
  },
  partCode: {
    color: "#18181b",
    fontSize: 16,
    fontWeight: "700",
  },
  partDescription: {
    color: "#52525b",
    fontSize: 12,
    lineHeight: 20,
  },
  checklistLinkRow: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    paddingVertical: 5,
  },
  checklistLink: {
    color: "#3f3f46",
    fontSize: 11,
    fontWeight: "600",
  },
  checklistArrow: {
    color: "#71717a",
    fontSize: 20,
  },
  checklistHeader: {
    flexDirection: "row",
    justifyContent: "space-between",
    alignItems: "center",
    flexWrap: "wrap",
    gap: 8,
    marginTop: 3,
  },
  checklistTitle: {
    color: "#27272a",
    fontSize: 13,
    fontWeight: "600",
  },
  checklist: {
    borderWidth: 1,
    borderColor: "#e4e4e7",
    borderRadius: 10,
    overflow: "hidden",
  },
  questionRow: {
    paddingHorizontal: 12,
    paddingVertical: 13,
    flexDirection: "row",
    alignItems: "center",
    justifyContent: "space-between",
    gap: 10,
  },
  questionBorder: {
    borderTopWidth: 1,
    borderTopColor: "#f0f0f1",
  },
  questionLabel: {
    flex: 1,
    color: "#52525b",
    fontSize: 11,
    lineHeight: 18,
  },
  answerBadge: {
    backgroundColor: "#f4f4f5",
    borderRadius: 6,
    paddingHorizontal: 8,
    paddingVertical: 5,
    maxWidth: "43%",
  },
  answerYes: {
    backgroundColor: "#27272a",
  },
  answerText: {
    color: "#71717a",
    fontSize: 10,
    fontWeight: "600",
  },
  answerYesText: {
    color: "#ffffff",
  },
  metadataBox: {
    padding: 13,
    backgroundColor: "#fafafa",
    borderRadius: 9,
    gap: 14,
  },
  actionBadges: {
    flexDirection: "row",
    flexWrap: "wrap",
    gap: 7,
  },
  neutralBadge: {
    backgroundColor: "#f4f4f5",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
  },
  neutralBadgeText: {
    color: "#52525b",
    fontSize: 10,
    fontWeight: "600",
  },
  overdueBadge: {
    backgroundColor: "#fef2f2",
    paddingHorizontal: 9,
    paddingVertical: 5,
    borderRadius: 6,
  },
  overdueText: {
    color: "#b91c1c",
    fontSize: 10,
    fontWeight: "600",
  },
  actionTitle: {
    color: "#18181b",
    fontSize: 15,
    lineHeight: 22,
    fontWeight: "700",
  },
  bodyText: {
    color: "#52525b",
    fontSize: 13,
    lineHeight: 21,
  },
  requiredAction: {
    borderLeftWidth: 2,
    borderLeftColor: "#d4d4d8",
    paddingLeft: 12,
    gap: 5,
  },
  empty: {
    alignItems: "center",
    paddingHorizontal: 24,
    paddingVertical: 36,
    gap: 10,
  },
  emptyIcon: {
    width: 42,
    height: 42,
    backgroundColor: "#f4f4f5",
    borderRadius: 12,
    justifyContent: "center",
    alignItems: "center",
    marginBottom: 4,
  },
  emptyIconText: {
    color: "#a1a1aa",
    fontSize: 22,
  },
  emptyTitle: {
    color: "#3f3f46",
    fontSize: 13,
    fontWeight: "600",
    textAlign: "center",
  },
  emptyDescription: {
    color: "#71717a",
    fontSize: 12,
    lineHeight: 20,
    textAlign: "center",
  },
  center: {
    flex: 1,
    justifyContent: "center",
    alignItems: "center",
    padding: 28,
    gap: 16,
  },
  helper: {
    color: "#71717a",
    fontSize: 11,
  },
  errorTitle: {
    color: "#18181b",
    fontSize: 17,
    fontWeight: "700",
    textAlign: "center",
  },
  errorMessage: {
    color: "#71717a",
    fontSize: 13,
    lineHeight: 21,
    textAlign: "center",
  },
  primaryButton: {
    backgroundColor: "#18181b",
    borderRadius: 9,
    paddingHorizontal: 20,
    paddingVertical: 13,
  },
  primaryButtonText: {
    color: "#ffffff",
    fontSize: 13,
    fontWeight: "600",
  },
  footer: {
    color: "#a1a1aa",
    fontSize: 10,
    textAlign: "center",
    marginTop: 2,
  },
});