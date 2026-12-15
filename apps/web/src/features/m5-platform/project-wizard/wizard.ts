// Pure rules for the project-creation wizard (M5.4.F01). No React, no network.
// Step order and copy follow Figma 6290:40083, 6290:40609, 6290:40652, 6290:40172.
import { PROJECT_ROLE_VALUES, RUNNER_NODE_VERSION_VALUES } from "@chainops/contracts";
import type { ProjectRole, RunnerNodeVersion } from "@chainops/contracts";

export const WIZARD_STEPS = [
  { id: "details", title: "Project details", description: "Name, description and framework" },
  { id: "repository", title: "Connect repository", description: "Link your source code" },
  { id: "pipeline", title: "Configure pipeline", description: "Set up build and security checks" },
  { id: "team", title: "Invite team", description: "Invite members and assign roles" },
  { id: "review", title: "Review & create", description: "Confirm project and team access" },
] as const;
export type StepId = (typeof WIZARD_STEPS)[number]["id"];

export const NAME_MAX = 100;
export const DESCRIPTION_MAX = 500;
/** M1's limits (LATER-M1-001); M1 checks them again. */
export const COMMAND_MAX = 500;
export const ROOT_DIRECTORY_MAX = 200;
export const RPC_URL_MAX = 2048;
export const NODE_VERSIONS: readonly RunnerNodeVersion[] = RUNNER_NODE_VERSION_VALUES;
export const ROLE_LABELS: Readonly<Record<ProjectRole, string>> = {
  pm: "Project Manager (PM)",
  developer: "Developer",
};
export const PROJECT_ROLES: readonly ProjectRole[] = PROJECT_ROLE_VALUES;

export type Invitation = { readonly email: string; readonly role: ProjectRole };

export type WizardDraft = {
  readonly name: string;
  readonly description: string;
  readonly repositoryId: string;
  readonly rootDirectory: string;
  readonly nodeVersion: RunnerNodeVersion;
  readonly installCommand: string;
  readonly compileCommand: string;
  readonly testCommand: string;
  /** Held only until submit; never rendered back, logged or kept after the project is created. */
  readonly sepoliaRpcUrl: string;
  readonly invitations: readonly Invitation[];
};

/**
 * ASSUMPTION: the Figma commands (`npm ci`, `npx hardhat compile`, `npx hardhat test`) are the
 * Hardhat defaults. Node 24 is the platform's Node (ADR-001); Figma shows "20 LTS", which is not
 * in RUNNER_NODE_VERSION_VALUES, so the contract wins (AGENTS.md R5).
 */
export const EMPTY_DRAFT: WizardDraft = {
  name: "",
  description: "",
  repositoryId: "",
  rootDirectory: "./",
  nodeVersion: "24",
  installCommand: "npm ci",
  compileCommand: "npx hardhat compile",
  testCommand: "npx hardhat test",
  sepoliaRpcUrl: "",
  invitations: [],
};

export type StepErrors = Readonly<Record<string, string>>;

const EMAIL = /^[^\s@]+@[^\s@]+\.[^\s@]+$/;

export function normalizeEmail(value: string): string {
  return value.trim().toLowerCase();
}

/** Checks the shape only. M1 owns the real rules (SSRF guard, allowed hosts: M1_ENVIRONMENT_RPC_URL_REJECTED). */
export function rpcUrlProblem(value: string): string | undefined {
  const trimmed = value.trim();
  if (!trimmed) return undefined;
  if (trimmed.length > RPC_URL_MAX) return `Use at most ${RPC_URL_MAX} characters.`;
  let url: URL;
  try {
    url = new URL(trimmed);
  } catch {
    return "Enter a full https:// address.";
  }
  return url.protocol === "https:" ? undefined : "The RPC URL must start with https://.";
}

export function validateInvitation(
  email: string,
  existing: readonly Invitation[],
): string | undefined {
  const normalized = normalizeEmail(email);
  if (!normalized) return "Enter an email address.";
  if (!EMAIL.test(normalized)) return "Enter a valid email address.";
  if (existing.some((entry) => entry.email === normalized)) return "This person is already listed.";
  return undefined;
}

export function validateStep(step: StepId, draft: WizardDraft): StepErrors {
  const errors: Record<string, string> = {};
  if (step === "details") {
    const name = draft.name.trim();
    if (!name) errors["name"] = "Enter a project name.";
    else if (name.length > NAME_MAX) errors["name"] = `Use at most ${NAME_MAX} characters.`;
    if (draft.description.trim().length > DESCRIPTION_MAX) {
      errors["description"] = `Use at most ${DESCRIPTION_MAX} characters.`;
    }
  }
  if (step === "repository" && !draft.repositoryId) {
    errors["repositoryId"] = "Choose a repository.";
  }
  if (step === "pipeline") {
    for (const field of ["installCommand", "compileCommand", "testCommand"] as const) {
      if (draft[field].length > COMMAND_MAX)
        errors[field] = `Use at most ${COMMAND_MAX} characters.`;
    }
    if (draft.rootDirectory.trim().length > ROOT_DIRECTORY_MAX) {
      errors["rootDirectory"] = `Use at most ${ROOT_DIRECTORY_MAX} characters.`;
    }
    const rpc = rpcUrlProblem(draft.sepoliaRpcUrl);
    if (rpc) errors["sepoliaRpcUrl"] = rpc;
  }
  return errors;
}

/** The first step with a problem, so the review can send the user back to it. */
export function firstInvalidStep(draft: WizardDraft): StepId | undefined {
  return WIZARD_STEPS.find((step) => Object.keys(validateStep(step.id, draft)).length > 0)?.id;
}

/** Body of POST /orgs/{slug}/projects (#163). Invitations and the RPC URL are not part of it. */
export type CreateProjectBody = {
  readonly name: string;
  readonly description?: string;
  readonly repositoryId: string;
  readonly pipelineConfig: {
    readonly nodeVersion: RunnerNodeVersion;
    readonly installCommand?: string;
    readonly compileCommand?: string;
    readonly testCommand?: string;
    readonly settings: { readonly rootDirectory?: string };
  };
};

export function toCreateProjectBody(draft: WizardDraft): CreateProjectBody {
  const description = draft.description.trim();
  const rootDirectory = draft.rootDirectory.trim();
  const installCommand = draft.installCommand.trim();
  const compileCommand = draft.compileCommand.trim();
  const testCommand = draft.testCommand.trim();
  return {
    name: draft.name.trim(),
    ...(description ? { description } : {}),
    repositoryId: draft.repositoryId,
    pipelineConfig: {
      nodeVersion: draft.nodeVersion,
      ...(installCommand ? { installCommand } : {}),
      ...(compileCommand ? { compileCommand } : {}),
      ...(testCommand ? { testCommand } : {}),
      settings: rootDirectory ? { rootDirectory } : {},
    },
  };
}

/** A repository from M1's list; `repositoryId` is the ID the create command takes. */
export type WizardRepository = {
  readonly repositoryId: string;
  readonly fullName: string;
  readonly defaultBranch: string;
  readonly mainExists: boolean;
  readonly alreadyLinkedProjectId: string | null;
};

export class UnreadableWizardResponseError extends Error {
  constructor(what: string) {
    super(`Unreadable ${what} response`);
    this.name = "UnreadableWizardResponseError";
  }
}

function record(value: unknown): value is Record<string, unknown> {
  return typeof value === "object" && value !== null && !Array.isArray(value);
}

export function parseRepositories(value: unknown): readonly WizardRepository[] {
  if (!record(value) || !Array.isArray(value["repositories"])) {
    throw new UnreadableWizardResponseError("repository list");
  }
  return (value["repositories"] as unknown[]).map((entry) => {
    if (
      !record(entry) ||
      typeof entry["repositoryId"] !== "string" ||
      typeof entry["fullName"] !== "string" ||
      typeof entry["defaultBranch"] !== "string" ||
      typeof entry["mainExists"] !== "boolean"
    ) {
      throw new UnreadableWizardResponseError("repository list");
    }
    const linked = entry["alreadyLinkedProjectId"];
    return {
      repositoryId: entry["repositoryId"],
      fullName: entry["fullName"],
      defaultBranch: entry["defaultBranch"],
      mainExists: entry["mainExists"],
      alreadyLinkedProjectId: typeof linked === "string" ? linked : null,
    };
  });
}

/** Why a repository cannot be chosen, or undefined when it can (ADR-024: release branch is `main`). */
export function repositoryBlock(repository: WizardRepository): string | undefined {
  if (repository.alreadyLinkedProjectId) return "Already linked to a project";
  if (!repository.mainExists) return "No main branch";
  return undefined;
}

export type CreatedProject = {
  readonly projectId: string;
  readonly firstRunNumber: number;
};

export function parseCreatedProject(value: unknown): CreatedProject {
  if (
    !record(value) ||
    typeof value["projectId"] !== "string" ||
    typeof value["firstRunNumber"] !== "number"
  ) {
    throw new UnreadableWizardResponseError("create project");
  }
  return { projectId: value["projectId"], firstRunNumber: value["firstRunNumber"] };
}

/**
 * One Idempotency-Key per attempt (ADR-024 rule 6.4) and one request at a time. The key is reused
 * while the draft is unchanged, so a retry replays the first answer instead of creating a second
 * project; any edit calls `renew()` so a changed draft never reuses an old key.
 */
export function createAttemptGuard(newKey: () => string = () => crypto.randomUUID()) {
  let key: string | null = null;
  let busy = false;
  return {
    /** The key to send, or undefined while a request is already in flight (double click). */
    begin(): string | undefined {
      if (busy) return undefined;
      busy = true;
      key ??= newKey();
      return key;
    },
    end(): void {
      busy = false;
    },
    renew(): void {
      key = null;
    },
  };
}

/**
 * The submit wiring the screen uses: take the guard, send once, release it when the request
 * settles. Returns false (nothing sent) while a request is already in flight, so a double click
 * sends one request with one key.
 */
export function startSubmit(
  guard: ReturnType<typeof createAttemptGuard>,
  send: (idempotencyKey: string, settled: () => void) => void,
): boolean {
  const key = guard.begin();
  if (!key) return false;
  send(key, () => guard.end());
  return true;
}

export type CreateOutcome = {
  readonly project: CreatedProject;
  /** `failed`: the project exists, only the Sepolia environment was not saved. */
  readonly environment: "none" | "created" | "failed";
  readonly environmentError?: unknown;
};

export type CreateCalls = {
  readonly createProject: (
    body: CreateProjectBody,
    idempotencyKey: string,
  ) => Promise<CreatedProject>;
  readonly createEnvironment: (projectId: string, rpcUrl: string) => Promise<void>;
};

/**
 * Create the project, then (only if an RPC URL was typed) its Sepolia environment. A failed
 * project call throws; a failed environment call does not, because the project already exists.
 */
export async function createWithEnvironment(
  calls: CreateCalls,
  draft: WizardDraft,
  idempotencyKey: string,
): Promise<CreateOutcome> {
  const project = await calls.createProject(toCreateProjectBody(draft), idempotencyKey);
  const rpcUrl = draft.sepoliaRpcUrl.trim();
  if (!rpcUrl) return { project, environment: "none" };
  try {
    await calls.createEnvironment(project.projectId, rpcUrl);
    return { project, environment: "created" };
  } catch (environmentError) {
    return { project, environment: "failed", environmentError };
  }
}

/** Paths the create route reports (dot-joined, API schema-validation pipe) and where each is edited. */
const SERVER_FIELDS = {
  name: { step: "details", field: "name" },
  description: { step: "details", field: "description" },
  repositoryId: { step: "repository", field: "repositoryId" },
  "pipelineConfig.nodeVersion": { step: "pipeline", field: "nodeVersion" },
  "pipelineConfig.installCommand": { step: "pipeline", field: "installCommand" },
  "pipelineConfig.compileCommand": { step: "pipeline", field: "compileCommand" },
  "pipelineConfig.testCommand": { step: "pipeline", field: "testCommand" },
} as const satisfies Record<string, { step: StepId; field: string }>;
export const SERVER_FIELD_PATHS = Object.keys(SERVER_FIELDS) as (keyof typeof SERVER_FIELDS)[];

/**
 * Where to send the user after the server refused the create body: the earliest step that owns a
 * refused field, with that step's messages keyed by the form field name.
 */
export function placeServerErrors(
  fields: ReadonlyMap<string, readonly string[]>,
): { readonly step: StepId; readonly errors: StepErrors } | undefined {
  for (const step of WIZARD_STEPS) {
    const errors: Record<string, string> = {};
    for (const [path, messages] of fields) {
      const target = (SERVER_FIELDS as Record<string, { step: StepId; field: string } | undefined>)[
        path
      ];
      if (target?.step === step.id && messages[0]) errors[target.field] = messages.join(" ");
    }
    if (Object.keys(errors).length > 0) return { step: step.id, errors };
  }
  return undefined;
}

/** M1 refusals about the chosen repository (Error-Codes.md), shown on the repository field. */
const REPOSITORY_REFUSALS: Readonly<Record<string, string | undefined>> = {
  M1_REPOSITORY_ALREADY_LINKED:
    "This repository is already linked to another project. Choose another one.",
  M1_REPOSITORY_NOT_GRANTED: "ChainOps can't access this repository. Grant access in GitHub.",
  M1_RELEASE_BRANCH_MISSING:
    "This repository has no main branch yet. Add a first commit on main and try again.",
};
const PIPELINE_FIELDS = [
  "rootDirectory",
  "nodeVersion",
  "installCommand",
  "compileCommand",
  "testCommand",
];

/** The step that can fix an M1 refusal of the create command, with its field messages. */
export function placeM1Refusal(
  problem:
    | {
        readonly code: string;
        readonly denialReasons?: readonly { readonly code: string; readonly message: string }[];
      }
    | undefined,
): { readonly step: StepId; readonly errors: StepErrors } | undefined {
  if (!problem) return undefined;
  const repository = Object.hasOwn(REPOSITORY_REFUSALS, problem.code)
    ? REPOSITORY_REFUSALS[problem.code]
    : undefined;
  if (repository) return { step: "repository", errors: { repositoryId: repository } };
  if (problem.code !== "M1_PIPELINE_CONFIG_INVALID") return undefined;
  const reasons = (problem.denialReasons ?? []).filter((r) => PIPELINE_FIELDS.includes(r.code));
  if (reasons.length === 0) return undefined;
  return {
    step: "pipeline",
    errors: Object.fromEntries(reasons.map((reason) => [reason.code, reason.message])),
  };
}
