import { describe, expect, it } from "vitest";
import {
  ConflictError,
  SiteError,
  TRAILER,
  history,
  proposeChange,
  publishChange,
  trailers,
  undoPublish,
} from "../src/site";
import { FakePlatform, FakeRemote } from "./fake-remote";

const SITE = { "content/home.md": "# Hello\n", "content/about.md": "About me\n" };

/** A site whose main has built and is live as version-1. */
async function site() {
  const remote = await FakeRemote.create(SITE);
  const platform = new FakePlatform();
  platform.built((await remote.resolve("main"))!);
  let deployed = 1;

  /** Propose a one-file change and let its preview build succeed. */
  async function propose(path: string, content: string, summary = "Edit") {
    const p = await proposeChange(remote, { summary, changes: [{ path, content }] });
    platform.built(p.commit);
    return p;
  }

  /** Publish, then let the production build finish and deploy a new version. */
  async function publishAndDeploy(p: { proposal: string; version: string }) {
    const result = await publishChange(remote, platform, p);
    platform.built(result.commit);
    platform.live = `version-${++deployed}`;
    return result;
  }

  return { remote, platform, propose, publishAndDeploy };
}

describe("site owner publishes a proposed change", () => {
  it("puts the proposal on main with publish trailers and removes the proposal branch", async () => {
    const { remote, platform, propose } = await site();
    const p = await propose("content/home.md", "# Hi there\n", "Friendlier greeting");
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Hello\n");

    const result = await publishChange(remote, platform, p);

    expect(result).toMatchObject({
      summary: "Friendlier greeting",
      files: ["content/home.md"],
      liveVersionBefore: "version-1",
      branchDeleted: true,
    });
    expect(await remote.resolve("main")).toBe(result.commit);
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Hi there\n");
    expect(trailers(await remote.message(result.commit))).toEqual({
      [TRAILER.publish]: p.proposal,
      [TRAILER.proposalCommit]: p.commit,
      [TRAILER.liveVersion]: "version-1",
    });
    expect((await remote.listBranches()).map((b) => b.name)).toEqual(["main"]);
  });

  it("refuses a proposal whose preview failed or has not finished building", async () => {
    const { remote, platform, propose } = await site();
    const p = await propose("content/home.md", "# Broken\n");
    const mainBefore = await remote.resolve("main");

    platform.built(p.commit, "fail");
    await expect(publishChange(remote, platform, p)).rejects.toThrow(/did not build/);
    platform.builds.delete(p.commit);
    await expect(publishChange(remote, platform, p)).rejects.toThrow(/still building/);

    expect(await remote.resolve("main")).toBe(mainBefore);
    expect(await remote.resolve(p.proposal)).toBe(p.commit);
  });

  it("refuses a proposal that was revised after the previewed version", async () => {
    const { remote, platform, propose } = await site();
    const first = await propose("content/home.md", "# First\n");
    const revised = await proposeChange(remote, {
      proposal: first.proposal,
      summary: "Edit",
      changes: [{ path: "content/about.md", content: "Revised\n" }],
    });
    platform.built(revised.commit);

    await expect(publishChange(remote, platform, first)).rejects.toThrow(/changed since/);
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Hello\n");
  });

  it("lands on top of edits made to main after the proposal, when they touch other files", async () => {
    const { remote, platform, propose } = await site();
    const p = await propose("content/home.md", "# New home\n");
    await remote.commitOnOrigin("main", { "content/about.md": "About us\n" }, "Small edit");

    await publishChange(remote, platform, p);

    expect(await remote.fileAt("main", "content/home.md")).toBe("# New home\n");
    expect(await remote.fileAt("main", "content/about.md")).toBe("About us\n");
  });

  it("refuses and leaves main untouched when main changed the same file", async () => {
    const { remote, platform, propose } = await site();
    const p = await propose("content/home.md", "# Proposal\n");
    const before = await remote.commitOnOrigin(
      "main",
      { "content/home.md": "# Live edit\n" },
      "Live",
    );

    await expect(publishChange(remote, platform, p)).rejects.toBeInstanceOf(ConflictError);
    expect(await remote.resolve("main")).toBe(before);
    expect(await remote.resolve(p.proposal)).not.toBeNull();
  });

  it("retries from a fresh copy when another writer wins the push race", async () => {
    const { remote, platform, propose } = await site();
    const p = await propose("content/home.md", "# Raced\n");
    remote.beforeNextPush = async () => {
      await remote.commitOnOrigin("main", { "content/about.md": "Racer\n" }, "Racer");
    };

    const result = await publishChange(remote, platform, p);

    expect(await remote.resolve("main")).toBe(result.commit);
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Raced\n");
    expect(await remote.fileAt("main", "content/about.md")).toBe("Racer\n");
  });

  it("gives up with a busy message after five lost races, leaving main as the racer left it", async () => {
    const { remote, platform, propose } = await site();
    const p = await propose("content/home.md", "# Never lands\n");
    let races = 0;
    const race = async () => {
      races++;
      await remote.commitOnOrigin("main", { "content/about.md": `Racer ${races}\n` }, "Racer");
      remote.beforeNextPush = race;
    };
    remote.beforeNextPush = race;

    await expect(publishChange(remote, platform, p)).rejects.toThrow(/busy/);
    remote.beforeNextPush = null;
    expect(races).toBe(5);
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Hello\n");
  });

  it("does not record a live version while the previous publish is still building", async () => {
    const { remote, platform, propose, publishAndDeploy } = await site();
    await publishAndDeploy(await propose("content/home.md", "# First\n"));
    platform.built((await remote.resolve("main"))!, null);

    const second = await publishChange(
      remote,
      platform,
      await propose("content/about.md", "Second\n"),
    );

    expect(second.liveVersionBefore).toBeNull();
    expect(trailers(await remote.message(second.commit))[TRAILER.liveVersion]).toBeUndefined();
  });

  it("says a proposal is already live instead of publishing it twice", async () => {
    const { remote, platform, propose } = await site();
    const p = await propose("content/home.md", "# Once\n");
    await remote.commitOnOrigin("main", { "content/home.md": "# Once\n" }, "Same edit by hand");
    const mainBefore = await remote.resolve("main");

    await expect(publishChange(remote, platform, p)).rejects.toThrow(/already live/);
    expect(await remote.resolve("main")).toBe(mainBefore);
    expect(await remote.resolve(p.proposal)).toBeNull();
  });

  it("publishes a deletion and a new file together, keeping a revised proposal's earlier changes", async () => {
    const { remote, platform, propose } = await site();
    const { proposal } = await propose("content/new.md", "New page\n");
    const revised = await proposeChange(remote, {
      proposal,
      summary: "New page, no about",
      changes: [{ path: "content/about.md", delete: true }],
    });
    platform.built(revised.commit);

    const result = await publishChange(remote, platform, revised);

    expect(result.files).toEqual(["content/about.md", "content/new.md"]);
    expect(await remote.fileAt("main", "content/new.md")).toBe("New page\n");
    expect(await remote.fileAt("main", "content/about.md")).toBeNull();
  });
});

describe("site owner undoes a publish", () => {
  async function publishedSite() {
    const s = await site();
    const published = await s.publishAndDeploy(
      await s.propose("content/home.md", "# Bad change\n", "Bad change"),
    );
    return { ...s, published };
  }

  it("restores the files, records the undo on main and rolls the Worker back at once", async () => {
    const { remote, platform, published } = await publishedSite();

    const result = await undoPublish(remote, platform);

    expect(result).toMatchObject({
      undone: "Bad change",
      publishCommit: published.commit,
      rolledBack: true,
      rollbackError: null,
    });
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Hello\n");
    expect(trailers(await remote.message(result.commit))).toEqual({
      [TRAILER.undoOf]: published.commit,
    });
    expect(platform.cancelled).toEqual([published.commit]);
    expect(platform.rollbacks).toEqual([{ versionId: "version-1", message: "Undo: Bad change" }]);
  });

  it("does not roll back over a deployment that landed after the undo was pushed", async () => {
    const { remote, platform } = await publishedSite();
    remote.beforeNextPush = async () => {
      platform.live = "version-from-a-newer-build";
    };

    const result = await undoPublish(remote, platform);

    expect(result.rolledBack).toBe(false);
    expect(platform.rollbacks).toEqual([]);
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Hello\n");
  });

  it("reverts only that publish without a Worker rollback when later edits are live", async () => {
    const { remote, platform } = await publishedSite();
    await remote.commitOnOrigin("main", { "content/about.md": "Later edit\n" }, "Later");

    const result = await undoPublish(remote, platform);

    expect(result.rolledBack).toBe(false);
    expect(platform.rollbacks).toEqual([]);
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Hello\n");
    expect(await remote.fileAt("main", "content/about.md")).toBe("Later edit\n");
  });

  it("refuses when the same file was edited after the publish", async () => {
    const { remote, platform } = await publishedSite();
    const head = await remote.commitOnOrigin(
      "main",
      { "content/home.md": "# Fixed by hand\n" },
      "Hand",
    );

    await expect(undoPublish(remote, platform)).rejects.toBeInstanceOf(ConflictError);
    expect(await remote.resolve("main")).toBe(head);
    expect(platform.rollbacks).toEqual([]);
  });

  it("restores a file a publish replaced with a folder of the same name", async () => {
    const s = await site();
    const p = await proposeChange(s.remote, {
      summary: "Docs folder",
      changes: [
        { path: "content/about.md", delete: true },
        { path: "content/about.md/index.md", content: "Folder now\n" },
      ],
    });
    s.platform.built(p.commit);
    await s.publishAndDeploy(p);

    await undoPublish(s.remote, s.platform);

    expect(await s.remote.fileAt("main", "content/about.md")).toBe("About me\n");
    expect(await s.remote.fileAt("main", "content/about.md/index.md")).toBeNull();
  });

  it("undoes publishes newest first, then says nothing is left", async () => {
    const { remote, platform, propose, publishAndDeploy } = await publishedSite();
    await publishAndDeploy(await propose("content/about.md", "Second\n", "Second change"));

    expect((await undoPublish(remote, platform)).undone).toBe("Second change");
    expect((await undoPublish(remote, platform)).undone).toBe("Bad change");
    expect(await remote.fileAt("main", "content/about.md")).toBe("About me\n");
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Hello\n");
    await expect(undoPublish(remote, platform)).rejects.toBeInstanceOf(SiteError);
    expect((await history(remote, 10)).map((h) => h.kind)).toEqual([
      "undo",
      "undo",
      "publish",
      "publish",
      "edit",
    ]);
  });
});
