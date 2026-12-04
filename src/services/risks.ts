import { authenticatedRequest } from "./auth";

export type Risk = {
  id: string;
  code: string;
  title: string | null;
  workflowStatus: string;
  riskLevel: string;
  supplier: { name: string } | null;
  assignedTo: { name: string } | null;
  counts: {
    parts: number;
    actionPlans: number;
  };
};

export type RiskStats = {
  total: number;
  open: number;
  closed: number;
  red: number;
  yellow: number;
  green: number;
};

export type RiskListResponse = {
  data: Risk[];
  stats: RiskStats;
  pagination: {
    page: number;
    pageSize: number;
    total: number;
    totalPages: number;
  };
};

export type RiskFilters = {
  workflowStatus?: string;
  riskLevel?: string;
  assignedToId?: string;
  pageSize?: number;
};

export type Assessment = {
  id?: string;
  isPartCanceled?: boolean | null;
  hasDemand?: boolean | null;
  sourceNamed?: boolean | null;
  actionPlanReceived?: boolean | null;
  scheduleMeetsDevelopment?: boolean | null;
  technicalCommercialOk?: boolean | null;
  productionRiskMitigated?: boolean | null;
  eopManagementOk?: boolean | null;
  deviationPfpFinished?: boolean | null;
  vdaApproved?: boolean | null;
  modificationImplemented?: boolean | null;
};

export const assessmentQuestions: {
  key: keyof Assessment;
  label: string;
}[] = [
  {
    key: "isPartCanceled",
    label: "PN cancelado",
  },
  {
    key: "hasDemand",
    label: "Possui demanda",
  },
  {
    key: "sourceNamed",
    label: "Fonte nomeada",
  },
  {
    key: "actionPlanReceived",
    label: "Plano de ação recebido",
  },
  {
    key: "scheduleMeetsDevelopment",
    label: "Cronograma atende ao desenvolvimento",
  },
  {
    key: "technicalCommercialOk",
    label: "Condições técnicas e comerciais atendidas",
  },
  {
    key: "productionRiskMitigated",
    label: "Risco de produção mitigado",
  },
  {
    key: "eopManagementOk",
    label: "Gestão de EOP atendida",
  },
  {
    key: "deviationPfpFinished",
    label: "Desvio / PFP finalizado",
  },
  {
    key: "vdaApproved",
    label: "VDA aprovado",
  },
  {
    key: "modificationImplemented",
    label: "Modificação implementada",
  },
];

export type RiskDetail = Omit<Risk, "counts"> & {
  description: string | null;
  openingReason: string;
  commodity: string | null;
  createdAt: string;
  createdWeek?: number | null;
  createdYear?: number | null;
  createdBy?: { name: string } | null;

  parts: {
    id: string;
    status: string;
    assessment?: Assessment | null;
    partNumber: {
      partNumber: string;
      description: string | null;
      vehicleProgram: string | null;
    };
    assignedTo: { name: string } | null;
  }[];

  actionPlans: {
    id: string;
    title: string;
    description: string | null;
    requiredAction: string | null;
    responsibleArea: string | null;
    status: string;
    priority: string;
    dueDate: string | null;
    isOverdue: boolean;
    assignedTo: { name: string } | null;
  }[];
};

export async function listRisks(
  page: number,
  search: string,
  signal?: AbortSignal,
  filters: RiskFilters = {}
): Promise<RiskListResponse> {
  const params = [
    `page=${page}`,
    `pageSize=${filters.pageSize ?? 20}`,
    `search=${encodeURIComponent(search)}`,
  ];

  if (filters.workflowStatus) {
    params.push(
      `workflowStatus=${encodeURIComponent(filters.workflowStatus)}`
    );
  }

  if (filters.riskLevel) {
    params.push(
      `riskLevel=${encodeURIComponent(filters.riskLevel)}`
    );
  }

  if (filters.assignedToId) {
    params.push(
      `assignedToId=${encodeURIComponent(filters.assignedToId)}`
    );
  }

  const body = await authenticatedRequest<RiskListResponse>(
    `/api/risk?${params.join("&")}`,
    signal
  );

  if (
    !body ||
    !Array.isArray(body.data) ||
    !body.pagination ||
    !Number.isInteger(body.pagination.page) ||
    !Number.isInteger(body.pagination.totalPages)
  ) {
    throw new Error("O formato da lista de RMs é inválido.");
  }

  return body;
}

export async function getRiskDetail(
  id: string,
  signal?: AbortSignal
): Promise<RiskDetail> {
  const body = await authenticatedRequest<RiskDetail>(
    `/api/risk/${encodeURIComponent(id)}`,
    signal
  );

  if (
    !body ||
    typeof body.id !== "string" ||
    !Array.isArray(body.parts) ||
    !Array.isArray(body.actionPlans)
  ) {
    throw new Error("O formato dos detalhes da RM é inválido.");
  }

  return body;
}