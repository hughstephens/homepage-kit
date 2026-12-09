/** What the steward needs from the Cloudflare account beyond Git. */
export interface Platform {
  /** The Worker version serving all live traffic, or null when traffic is split or unknown. */
  liveVersion(): Promise<string | null>;
  rollback(versionId: string, message: string): Promise<void>;
  /** Recent builds, newest first. Builds older than 90 days are not listed. */
  recentBuilds(): Promise<Build[]>;
  buildFor(commit: string): Promise<Build | null>;
  buildLog(buildId: string): Promise<string>;
  /** Stop a queued or running build of this commit, if there is one. */
  cancelBuildFor(commit: string): Promise<void>;
}

export type Build = {
  id: string;
  branch: string | null;
  commit: string | null;
  /** queued, initializing, running, stopped */
  status: string;
  /** success, fail, cancelled, or null while running */
  outcome: string | null;
  createdOn: string | null;
};

type ApiEnvelope<T> = { success: boolean; errors?: { code: number; message: string }[]; result: T };

export class CloudflarePlatform implements Platform {
  constructor(
    private accountId: string,
    private token: string,
    private worker: string,
    private workerTag: string,
  ) {}

  private async api<T>(method: string, path: string, body?: unknown): Promise<T> {
    const res = await fetch(
      `https://api.cloudflare.com/client/v4/accounts/${this.accountId}${path}`,
      {
        method,
        headers: {
          authorization: `Bearer ${this.token}`,
          ...(body === undefined ? {} : { "content-type": "application/json" }),
        },
        body: body === undefined ? undefined : JSON.stringify(body),
      },
    );
    const text = await res.text();
    let parsed: ApiEnvelope<T> | null = null;
    try {
      parsed = JSON.parse(text) as ApiEnvelope<T>;
    } catch {}
    if (!res.ok || !parsed?.success) {
      const why =
        parsed?.errors?.map((e) => `${e.code} ${e.message}`).join("; ") || text.slice(0, 300);
      throw new Error(`Cloudflare API ${method} ${path} failed (${res.status}): ${why}`);
    }
    return parsed.result;
  }

  async liveVersion() {
    const result = await this.api<{
      deployments?: {
        created_on?: string;
        versions?: { version_id: string; percentage: number }[];
      }[];
    }>("GET", `/workers/scripts/${this.worker}/deployments`);
    const newest = [...(result.deployments ?? [])].sort((a, b) =>
      (b.created_on ?? "").localeCompare(a.created_on ?? ""),
    )[0];
    const versions = newest?.versions ?? [];
    return versions.length === 1 && versions[0]!.percentage === 100
      ? versions[0]!.version_id
      : null;
  }

  async rollback(versionId: string, message: string) {
    await this.api("POST", `/workers/scripts/${this.worker}/deployments`, {
      strategy: "percentage",
      versions: [{ version_id: versionId, percentage: 100 }],
      annotations: { "workers/message": message.slice(0, 100) },
    });
  }

  async recentBuilds(): Promise<Build[]> {
    const result = await this.api<
      {
        build_uuid: string;
        status: string;
        build_outcome: string | null;
        created_on?: string;
        build_trigger_metadata?: { branch?: string; commit_hash?: string };
      }[]
    >("GET", `/builds/workers/${this.workerTag}/builds`);
    return result.map((b) => ({
      id: b.build_uuid,
      branch: b.build_trigger_metadata?.branch ?? null,
      commit: b.build_trigger_metadata?.commit_hash ?? null,
      status: b.status,
      outcome: b.build_outcome ?? null,
      createdOn: b.created_on ?? null,
    }));
  }

  async buildFor(commit: string) {
    return (await this.recentBuilds()).find((b) => b.commit === commit) ?? null;
  }

  async buildLog(buildId: string) {
    const result = await this.api<unknown>("GET", `/builds/builds/${buildId}/logs`);
    const lines = (result as { lines?: unknown[] } | null)?.lines;
    if (Array.isArray(lines))
      return lines.map((l) => (Array.isArray(l) ? String(l[l.length - 1]) : String(l))).join("\n");
    return JSON.stringify(result, null, 1);
  }

  async cancelBuildFor(commit: string) {
    const build = await this.buildFor(commit);
    if (build && build.status !== "stopped")
      await this.api("PUT", `/builds/builds/${build.id}/cancel`);
  }
}
