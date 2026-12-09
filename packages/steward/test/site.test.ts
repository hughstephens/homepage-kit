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

async function proposed(remote: FakeRemote, path: string, content: string, summary = "Edit") {
  return proposeChange(remote, { summary, changes: [{ path, content }] });
}

describe("site owner publishes a proposed change", () => {
  it("puts the proposal on main with publish trailers and removes the proposal branch", async () => {
    const remote = await FakeRemote.create(SITE);
    const platform = new FakePlatform();
    const { proposal, commit: proposalCommit } = await proposed(
      remote,
      "content/home.md",
      "# Hi there\n",
      "Friendlier greeting",
    );
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Hello\n");

    const result = await publishChange(remote, platform, { proposal });

    expect(result).toMatchObject({
      summary: "Friendlier greeting",
      files: ["content/home.md"],
      liveVersionBefore: "version-1",
      branchDeleted: true,
    });
    expect(await remote.resolve("main")).toBe(result.commit);
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Hi there\n");
    expect(trailers(await remote.message(result.commit))).toEqual({
      [TRAILER.publish]: proposal,
      [TRAILER.proposalCommit]: proposalCommit,
      [TRAILER.liveVersion]: "version-1",
    });
    expect((await remote.listBranches()).map((b) => b.name)).toEqual(["main"]);
  });

  it("refuses a proposal whose preview build failed, leaving main and the proposal as they were", async () => {
    const remote = await FakeRemote.create(SITE);
    const platform = new FakePlatform();
    const { proposal, commit } = await proposed(remote, "content/home.md", "# Broken\n");
    const mainBefore = await remote.resolve("main");
    platform.builds.set(commit, {
      id: "b1",
      branch: proposal,
      commit,
      status: "stopped",
      outcome: "fail",
      createdOn: null,
    });

    await expect(publishChange(remote, platform, { proposal })).rejects.toThrow(/did not build/);
    expect(await remote.resolve("main")).toBe(mainBefore);
    expect(await remote.resolve(proposal)).toBe(commit);
  });

  it("lands on top of edits made to main after the proposal, when they touch other files", async () => {
    const remote = await FakeRemote.create(SITE);
    const { proposal } = await proposed(remote, "content/home.md", "# New home\n");
    await remote.commitOnOrigin("main", { "content/about.md": "About us\n" }, "Small edit");

    await publishChange(remote, new FakePlatform(), { proposal });

    expect(await remote.fileAt("main", "content/home.md")).toBe("# New home\n");
    expect(await remote.fileAt("main", "content/about.md")).toBe("About us\n");
  });

  it("refuses and leaves main untouched when main changed the same file", async () => {
    const remote = await FakeRemote.create(SITE);
    const { proposal } = await proposed(remote, "content/home.md", "# Proposal\n");
    const before = await remote.commitOnOrigin(
      "main",
      { "content/home.md": "# Live edit\n" },
      "Live",
    );

    await expect(publishChange(remote, new FakePlatform(), { proposal })).rejects.toBeInstanceOf(
      ConflictError,
    );
    expect(await remote.resolve("main")).toBe(before);
    expect(await remote.resolve(proposal)).not.toBeNull();
  });

  it("retries from a fresh copy when another writer wins the push race", async () => {
    const remote = await FakeRemote.create(SITE);
    const { proposal } = await proposed(remote, "content/home.md", "# Raced\n");
    remote.beforeNextPush = async () => {
      await remote.commitOnOrigin("main", { "content/about.md": "Racer\n" }, "Racer");
    };

    const result = await publishChange(remote, new FakePlatform(), { proposal });

    expect(await remote.resolve("main")).toBe(result.commit);
    expect(await remote.fileAt("main", "content/home.md")).toBe("# Raced\n");
    expect(await remote.fileAt("main", "content/about.md")).toBe("Racer\n");
  });

  it("publishes a deletion and a new file together, keeping a revised proposal's earlier changes", async () => {
    const remote = await FakeRemote.create(SITE);
    const { proposal } = await proposed(remote, "content/new.md", "New page\n");
    await proposeChange(remote, {
      proposal,
      summary: "New page, no about",
      changes: [{ path: "content/about.md", delete: true }],
    });

    const result = await publishChange(remote, new FakePlatform(), { proposal });

    expect(result.files).toEqual(["content/about.md", "content/new.md"]);
    expect(await remote.fileAt("main", "content/new.md")).toBe("New page\n");
    expect(await remote.fileAt("main", "content/about.md")).toBeNull();
  });
});

describe("site owner undoes a publish", () => {
  async function publishedSite() {
    const remote = await FakeRemote.create(SITE);
    const platform = new FakePlatform();
    const { proposal } = await proposed(remote, "content/home.md", "# Bad change\n", "Bad change");
    const published = await publishChange(remote, platform, { proposal });
    platform.live = "version-2";
    return { remote, platform, published };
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

  it("undoes publishes newest first, then says nothing is left", async () => {
    const { remote, platform } = await publishedSite();
    const { proposal } = await proposed(remote, "content/about.md", "Second\n", "Second change");
    await publishChange(remote, platform, { proposal });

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
