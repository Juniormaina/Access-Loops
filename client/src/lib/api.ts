import axios, {
  type AxiosError,
  type AxiosRequestConfig,
  type InternalAxiosRequestConfig,
} from "axios";

const BASE_URL = import.meta.env.VITE_API_URL as string;
const ACCESS_TOKEN_KEY = "accessloop.accessToken";

let memoryToken: string | null = null;

/** Returns the in-memory access token, hydrating once from localStorage. */
export function getAccessToken(): string | null {
  if (memoryToken) return memoryToken;
  try {
    memoryToken = window.localStorage.getItem(ACCESS_TOKEN_KEY);
  } catch {
    memoryToken = null;
  }
  return memoryToken;
}

/** Stores or clears the access token in memory and localStorage. */
export function setAccessToken(token: string | null): void {
  memoryToken = token;
  try {
    if (token) window.localStorage.setItem(ACCESS_TOKEN_KEY, token);
    else window.localStorage.removeItem(ACCESS_TOKEN_KEY);
  } catch {
    /* storage unavailable (private mode); memory token still applies */
  }
}

export const api = axios.create({
  baseURL: BASE_URL,
  withCredentials: true,
  headers: { "Content-Type": "application/json" },
});

type RetriableConfig = InternalAxiosRequestConfig & {
  _retry?: boolean;
  skipAuthRefresh?: boolean;
};

api.interceptors.request.use((config) => {
  const token = getAccessToken();
  if (token) config.headers.Authorization = `Bearer ${token}`;
  // Required by the API CSRF check on refresh/logout; harmless elsewhere.
  config.headers["X-AccessLoop-CSRF"] = "1";
  return config;
});

let refreshPromise: Promise<string> | null = null;

async function refreshAccessToken(): Promise<string> {
  if (refreshPromise) return refreshPromise;
  const promise = api
    .post("/auth/refresh", null, {
      skipAuthRefresh: true,
    } as AxiosRequestConfig)
    .then((response) => {
      const token = response.data.accessToken as string;
      setAccessToken(token);
      return token;
    })
    .finally(() => {
      refreshPromise = null;
    });
  refreshPromise = promise;
  return promise;
}

api.interceptors.response.use(
  (response) => response,
  async (error: AxiosError) => {
    const original = error.config as RetriableConfig | undefined;
    if (
      original &&
      error.response?.status === 401 &&
      !original._retry &&
      !original.skipAuthRefresh
    ) {
      original._retry = true;
      try {
        await refreshAccessToken();
        return api(original);
      } catch {
        setAccessToken(null);
        window.dispatchEvent(new CustomEvent("accessloop:unauthorized"));
        return Promise.reject(error);
      }
    }
    return Promise.reject(error);
  },
);

export type ConditionGrade =
  | "EXCELLENT"
  | "GOOD"
  | "FAIR"
  | "POOR"
  | "UNSAFE";

export interface Category {
  id: string;
  name: string;
  description: string | null;
}

export interface DeviceSummary {
  id: string;
  name: string;
  description: string | null;
  conditionGrade: ConditionGrade;
  createdAt: string;
  category: { id: string; name: string };
  organisation: { id: string; name: string; countryCode: string };
}

export interface DeviceDetail {
  id: string;
  name: string;
  description: string | null;
  conditionGrade: ConditionGrade;
  category: { id: string; name: string };
  organisation: { id: string; name: string; countryCode: string };
}

export interface Page<T> {
  items: T[];
  nextCursor: string | null;
}

export type DeviceStatus =
  | "AVAILABLE"
  | "RESERVED"
  | "ON_LOAN"
  | "PENDING_INSPECTION"
  | "IN_REPAIR"
  | "RETIRED";

export interface OrgDevice {
  id: string;
  assetTag: string;
  name: string;
  description: string | null;
  status: DeviceStatus;
  conditionGrade: ConditionGrade;
  category: { id: string; name: string; description: string | null };
  createdAt: string;
  updatedAt: string;
}

export interface OrgDeviceDetail {
  id: string;
  assetTag: string;
  name: string;
  description: string | null;
  status: DeviceStatus;
  conditionGrade: ConditionGrade;
  category: { id: string; name: string; description: string | null };
  categoryId: string;
  createdAt: string;
  updatedAt?: string;
  organisation: {
    id: string;
    name: string;
    countryCode: string;
    verificationStatus: string;
  };
}

export async function getOrgDevice(id: string): Promise<OrgDeviceDetail> {
  const response = await api.get<OrgDeviceDetail>(`/devices/${id}`);
  return response.data;
}

export type OrgRole = "ORG_ADMIN" | "ORG_STAFF";

export interface OrganisationMember {
  id: string;
  userId: string;
  email: string;
  fullName: string;
  role: OrgRole;
  status: "ACTIVE" | "SUSPENDED";
  joinedAt: string;
}

export interface CreateDeviceInput {
  name: string;
  description?: string | null;
  categoryId: string;
  assetTag?: string | null;
  conditionGrade?: ConditionGrade;
}

export interface UpdateDeviceInput {
  name?: string | null;
  description?: string | null;
}

export interface CreateInspectionInput {
  conditionGrade: ConditionGrade;
  sanitised: boolean;
  checklist: {
    structuralIntegrity: "PASS" | "FAIL" | "NOT_APPLICABLE";
    wheelsAndBrakes: "PASS" | "FAIL" | "NOT_APPLICABLE";
    cleanliness: "PASS" | "FAIL" | "NOT_APPLICABLE";
    accessories: "PASS" | "FAIL" | "NOT_APPLICABLE";
  };
  notes?: string | null;
  outcome: "RESTOCK" | "REPAIR" | "RETIRE";
  loanId?: string | null;
}

export interface DecideRequestInput {
  reason: string;
}

export interface OrgRequest {
  id: string;
  deviceId: string;
  organisationId: string;
  status: RequestStatus;
  requestedStartsAt: string;
  requestedDueAt: string;
  createdAt: string;
}

export interface OrgLoan {
  id: string;
  deviceId: string;
  borrowerId: string;
  status: string;
  dueAt: string;
  overdue: boolean;
  createdAt: string;
}

export interface CreateInvitationInput {
  email: string;
  role: OrgRole;
}

export type RequestStatus =
  | "PENDING"
  | "APPROVED"
  | "REJECTED"
  | "CANCELLED"
  | "EXPIRED";

export interface DeviceRequest {
  id: string;
  deviceId: string;
  organisationId: string;
  status: RequestStatus;
  requestedStartsAt: string;
  requestedDueAt: string;
  createdAt: string;
}

export interface AuthUser {
  id: string;
  email: string;
  fullName: string;
  platformRole: "USER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  activeOrganisationId: string | null;
  memberships: Array<{ organisationId: string; role: string; name: string }>;
  createdAt: string;
  deletedAt: string | null;
}

export interface AuthResult {
  accessToken: string;
  tokenType: "Bearer";
  expiresIn: number;
  mfaRequired: false;
  user?: { id: string; email: string; fullName: string };
}

export interface RegisterInput {
  fullName: string;
  email: string;
  password: string;
  termsPolicyVersion: string;
  privacyPolicyVersion: string;
}

export interface CreateRequestInput {
  deviceId: string;
  requestedStartsAt: string;
  requestedDueAt: string;
  justification?: string;
}

/** Logs in and returns the issued access token payload. */
export async function login(
  email: string,
  password: string,
): Promise<AuthResult> {
  const response = await api.post("/auth/login", { email, password });
  return response.data as AuthResult;
}

/** Registers a user with both mandatory policy consents. */
export async function register(input: RegisterInput): Promise<AuthResult> {
  const response = await api.post("/auth/register", {
    email: input.email,
    password: input.password,
    fullName: input.fullName,
    consents: [
      { purpose: "TERMS_OF_SERVICE", policyVersion: input.termsPolicyVersion },
      { purpose: "PRIVACY_NOTICE", policyVersion: input.privacyPolicyVersion },
    ],
  });
  return response.data as AuthResult;
}

/** Revokes the refresh session and clears the access token. */
export async function logout(): Promise<void> {
  try {
    await api.post("/auth/logout");
  } finally {
    setAccessToken(null);
  }
}

/** Fetches the authenticated user's profile. */
export async function fetchMe(): Promise<AuthUser> {
  const response = await api.get("/users/me");
  return response.data as AuthUser;
}

/** Updates the authenticated user's display name. */
export async function updateMe(fullName: string): Promise<AuthUser> {
  const response = await api.patch("/users/me", { fullName });
  return response.data as AuthUser;
}

/** Grants the current health-data processing consent (idempotent on 409). */
export async function grantHealthDataConsent(): Promise<void> {
  try {
    await api.post("/users/me/consents/health-data-processing", {
      accepted: true,
    });
  } catch (error) {
    if (axios.isAxiosError(error) && error.response?.status === 409) return;
    throw error;
  }
}

/** Lists publicly discoverable devices with optional filters. */
export async function listDevices(params?: {
  q?: string;
  categoryId?: string;
  minimumConditionGrade?: ConditionGrade;
  cursor?: string;
  limit?: number;
}): Promise<Page<DeviceSummary>> {
  const response = await api.get("/devices", { params });
  return response.data as Page<DeviceSummary>;
}

/** Fetches one publicly discoverable device. */
export async function getDevice(id: string): Promise<DeviceDetail> {
  const response = await api.get(`/devices/${id}`);
  return response.data as DeviceDetail;
}

/** Lists active device categories. */
export async function listCategories(): Promise<Category[]> {
  const response = await api.get("/categories");
  return response.data as Category[];
}

/** Creates a device request; requires an Idempotency-Key. */
export async function createRequest(
  input: CreateRequestInput,
  idempotencyKey: string,
): Promise<DeviceRequest> {
  const response = await api.post("/requests", input, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  return response.data as DeviceRequest;
}

/** Lists the caller's own device requests. */
export async function listMyRequests(cursor?: string): Promise<Page<DeviceRequest>> {
  const response = await api.get("/requests", {
    params: cursor ? { cursor } : undefined,
  });
  return response.data as Page<DeviceRequest>;
}

/** Cancels a pending request owned by the caller. */
export async function cancelRequest(
  id: string,
  idempotencyKey: string,
): Promise<{ id: string; status: RequestStatus }> {
  const response = await api.post(`/requests/${id}/cancel`, null, {
    headers: { "Idempotency-Key": idempotencyKey },
  });
  return response.data as { id: string; status: RequestStatus };
}

/** Maps an unknown thrown value to a user-facing message. */
export function apiErrorMessage(error: unknown): string {
  if (axios.isAxiosError(error)) {
    const data = error.response?.data as
      | { message?: unknown; code?: unknown }
      | undefined;
    const message = data?.message;
    if (typeof message === "string" && message.trim()) return message;
    if (Array.isArray(message) && message.length > 0) return String(message[0]);
    if (typeof data?.code === "string") return data.code;
    if (error.message) return error.message;
  }
  return "Something went wrong. Please try again.";
}

/** Generates a unique Idempotency-Key for a mutating request. */
export function newIdempotencyKey(): string {
  if (typeof crypto !== "undefined" && "randomUUID" in crypto) {
    return crypto.randomUUID();
  }
  return `idem-${Date.now()}-${Math.random().toString(36).slice(2)}`;
}

/* ---------------------------------------------------------------- */
/* Organisation staff / admin API                                   */
/* ---------------------------------------------------------------- */

/** Lists the active organisation's full inventory (all statuses). */
export async function listOrgDevices(): Promise<OrgDevice[]> {
  const response = await api.get<OrgDevice[]>("/org/devices");
  return response.data;
}

/** Creates one inventory device in the active organisation. */
export async function createDevice(input: CreateDeviceInput): Promise<OrgDevice> {
  const response = await api.post<OrgDevice>("/devices", input);
  return response.data;
}

/** Updates allow-listed descriptive fields of an organisation device. */
export async function updateDevice(
  id: string,
  input: UpdateDeviceInput,
): Promise<OrgDeviceDetail> {
  const response = await api.patch<OrgDeviceDetail>(`/devices/${id}`, input);
  return response.data;
}

/** Retires (soft-deletes) an organisation device when it has no open activity. */
export async function retireDevice(id: string): Promise<{ deleted: true }> {
  const response = await api.delete<{ deleted: true }>(`/devices/${id}`);
  return response.data;
}

/** Captures an inspection and its resulting inventory transition. */
export async function createInspection(
  deviceId: string,
  input: CreateInspectionInput,
  idempotencyKey: string,
): Promise<unknown> {
  const response = await api.post(
    `/devices/${deviceId}/inspections`,
    input,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  return response.data;
}

/** Lists the active organisation's device requests with optional status filter. */
export async function listOrgRequests(params?: {
  status?: RequestStatus;
  cursor?: string;
  limit?: number;
}): Promise<Page<OrgRequest>> {
  const response = await api.get<Page<OrgRequest>>("/org/requests", {
    params: {
      ...(params?.status ? { status: params.status } : undefined),
      ...(params?.cursor ? { cursor: params.cursor } : undefined),
      ...(params?.limit ? { limit: String(params.limit) } : undefined),
    },
  });
  return response.data;
}

/** Approves or rejects a pending organisation request (idempotent). */
export async function decideRequest(
  id: string,
  event: "APPROVE" | "REJECT",
  input: DecideRequestInput,
  idempotencyKey: string,
): Promise<{ id: string; status: RequestStatus; loanId?: string }> {
  const response = await api.post(
    `/requests/${id}/${event.toLowerCase()}`,
    input,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  return response.data;
}

/** Lists the active organisation's loans, optionally filtered to overdue. */
export async function listOrgLoans(params?: {
  overdue?: boolean;
  cursor?: string;
  limit?: number;
}): Promise<Page<OrgLoan>> {
  const response = await api.get<Page<OrgLoan>>("/org/loans", {
    params: {
      ...(params?.overdue !== undefined ? { overdue: String(params.overdue) } : undefined),
      ...(params?.cursor ? { cursor: params.cursor } : undefined),
      ...(params?.limit ? { limit: String(params.limit) } : undefined),
    },
  });
  return response.data;
}

/** Transitions a loan custody state (handover / return / cancel). */
export async function transitionLoan(
  id: string,
  event: "HANDOVER" | "RETURN" | "CANCEL",
  idempotencyKey: string,
): Promise<{ id: string; status: string; deviceStatus: DeviceStatus }> {
  const response = await api.post(
    `/loans/${id}/${event.toLowerCase()}`,
    null,
    { headers: { "Idempotency-Key": idempotencyKey } },
  );
  return response.data;
}

/** Lists the active organisation's members. */
export async function listMembers(
  organisationId: string,
): Promise<OrganisationMember[]> {
  const response = await api.get<OrganisationMember[]>(
    `/organisations/${organisationId}/members`,
  );
  return response.data;
}

/** Changes a member's role (ORG_ADMIN only). */
export async function updateMemberRole(
  organisationId: string,
  memberId: string,
  role: OrgRole,
): Promise<OrganisationMember> {
  const response = await api.patch<OrganisationMember>(
    `/organisations/${organisationId}/members/${memberId}`,
    { role },
  );
  return response.data;
}

/** Removes a member from the organisation (ORG_ADMIN only). */
export async function removeMember(
  organisationId: string,
  memberId: string,
): Promise<{ removed: true }> {
  const response = await api.delete<{ removed: true }>(
    `/organisations/${organisationId}/members/${memberId}`,
  );
  return response.data;
}

/** Creates a one-time invitation for the organisation (ORG_ADMIN only). */
export async function inviteMember(
  organisationId: string,
  input: CreateInvitationInput,
): Promise<{ invitationId: string; token: string; expiresInSeconds: number }> {
  const response = await api.post(
    `/organisations/${organisationId}/invitations`,
    input,
  );
  return response.data;
}

/** Switches the access token to a different membership of the user. */
export async function switchOrganisation(
  organisationId: string,
): Promise<{ accessToken: string; tokenType: "Bearer"; expiresIn: number }> {
  const response = await api.post("/auth/switch-org", { organisationId });
  return response.data;
}

/* ---------------------------------------------------------------- */
/* Platform ADMIN API                                               */
/* ---------------------------------------------------------------- */

export interface AuditLogEntry {
  id: string;
  chainKey: string;
  chainSeq: string;
  organisationId: string | null;
  actorUserId: string | null;
  action: string;
  entityType: string;
  entityId: string | null;
  requestId: string | null;
  metadata: Record<string, string | number | boolean | null>;
  prevHash: string;
  rowHash: string;
  createdAt: string;
}

export interface AuditLogsPage {
  items: AuditLogEntry[];
  nextCursor: string | null;
}

export interface AuditVerifyResult {
  chainKey: string;
  fromSeq: string;
  checked: number;
  firstBrokenSeq: string | null;
  nextSeq: string | null;
  valid: boolean;
}

export interface AdminUser {
  id: string;
  email: string;
  fullName: string;
  platformRole: "USER" | "ADMIN";
  status: "ACTIVE" | "SUSPENDED";
  activeOrganisationId: string | null;
  memberships: Array<{ organisationId: string; role: string; name: string }>;
  createdAt: string;
  deletedAt: string | null;
}

export interface AdminOrganisation {
  id: string;
  name: string;
  countryCode: string;
  verificationStatus: "UNVERIFIED" | "PENDING" | "VERIFIED" | "REJECTED";
  createdAt: string;
  updatedAt: string;
  ownerId: string;
}

export interface UpdateUserStatusInput {
  status: "ACTIVE" | "SUSPENDED";
}

export interface VerifyOrganisationInput {
  verificationStatus: "VERIFIED" | "REJECTED";
  notes?: string | null;
}

/** Lists platform audit logs with optional filters (ADMIN only). */
export async function listAdminAuditLogs(params?: {
  action?: string;
  entityType?: string;
  actor?: string;
  from?: string;
  to?: string;
  chainKey?: string;
  cursor?: string;
  limit?: number;
}): Promise<AuditLogsPage> {
  const response = await api.get<AuditLogsPage>("/admin/audit-logs", { params });
  return response.data;
}

/** Verifies a bounded platform hash chain range (ADMIN only). */
export async function verifyAdminAuditChain(params: {
  chainKey: string;
  fromSeq: string;
  limit?: number;
}): Promise<AuditVerifyResult> {
  const response = await api.get<AuditVerifyResult>("/admin/audit-logs/verify", {
    params,
  });
  return response.data;
}

/** Lists all users with platform role info (ADMIN only). */
export async function listAdminUsers(params?: {
  platformRole?: "USER" | "ADMIN";
  status?: "ACTIVE" | "SUSPENDED";
  cursor?: string;
  limit?: number;
}): Promise<Page<AdminUser>> {
  const response = await api.get<Page<AdminUser>>("/admin/users", { params });
  return response.data;
}

/** Updates a user's platform status (ADMIN only). */
export async function updateUserStatus(
  userId: string,
  input: UpdateUserStatusInput,
): Promise<AdminUser> {
  const response = await api.patch<AdminUser>(`/users/admin/${userId}/status`, input);
  return response.data;
}

/** Lists all organisations with verification status (ADMIN only). */
export async function listAdminOrganisations(params?: {
  verificationStatus?: string;
  cursor?: string;
  limit?: number;
}): Promise<Page<AdminOrganisation>> {
  const response = await api.get<Page<AdminOrganisation>>("/admin/organisations", {
    params,
  });
  return response.data;
}

/** Updates an organisation's verification status (ADMIN only). */
export async function verifyOrganisation(
  organisationId: string,
  input: VerifyOrganisationInput,
): Promise<AdminOrganisation> {
  const response = await api.post<AdminOrganisation>(
    `/admin/organisations/${organisationId}/verification`,
    input,
  );
  return response.data;
}