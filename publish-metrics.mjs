// One append-only analytics batch per export. Run from the private data checkout.
import { execFileSync } from "node:child_process";
import { readFileSync, writeFileSync, mkdirSync, existsSync } from "node:fs";
import { basename, resolve } from "node:path";
import { createHash } from "node:crypto";
const [file, flag] = process.argv.slice(2);
if (!file) throw Error("Pass the exported metrics CSV. Add --push to publish.");
const csv = readFileSync(file, "utf8").trim();
const [header, ...rows] = csv.split(/\r?\n/);
const event = basename(file).match(
  /^(\d{4}[a-z][a-z0-9_-]*)-metrics(?: \(\d+\))?\.csv$/,
)?.[1];
if (
  !event ||
  !/^team,qualification,points,average,sd,last_three,samples,rank,auto_pct,uptime_pct(,count_[a-zA-Z]\w*)+$/.test(
    header,
  ) ||
  !rows.length ||
  rows.some(
    (r) =>
      r.split(",").length !== header.split(",").length ||
      !r.split(",").every((v) => v === "" || /^\d+(\.\d+)?$/.test(v)),
  )
)
  throw Error("Use the unmodified numeric Rankings export.");
const hash = createHash("sha256").update(csv).digest("hex").slice(0, 20);
const folder = "snapshots/" + event;
const target = folder + "/" + hash + ".csv";
console.log("Checked", rows.length, "reports for", event, "→", target);
if (flag !== "--push") {
  console.log("Dry run. No changes.");
  process.exit(0);
}
const git = (...args) => execFileSync("git", args, { encoding: "utf8" }).trim();
if (
  resolve(git("rev-parse", "--show-toplevel")) !== process.cwd() ||
  git("status", "--porcelain")
)
  throw Error("Use a clean private data repo root.");
const remote = git("remote", "get-url", "--push", "origin");
const repo = remote.match(
  /^(?:https:\/\/github\.com\/|git@github\.com:)(FRC5549Robotics\/[a-zA-Z0-9_.-]+?)(?:\.git)?$/i,
)?.[1];
if (
  !repo ||
  execFileSync(
    "gh",
    ["repo", "view", repo, "--json", "visibility", "--jq", ".visibility"],
    { encoding: "utf8" },
  ).trim() !== "PRIVATE"
)
  throw Error("A private FRC5549Robotics GitHub destination is required.");
const branch = git("branch", "--show-current");
if (!branch || git("rev-parse", "--abbrev-ref", "@{u}") !== "origin/" + branch)
  throw Error("Use a branch tracking origin.");
git("pull", "--ff-only");
if (git("rev-parse", "HEAD") !== git("rev-parse", "@{u}"))
  throw Error("Resolve pending commits first.");
if (existsSync(target)) {
  console.log("Already published");
  process.exit(0);
}
mkdirSync(folder, { recursive: true });
writeFileSync(target, csv + "\n", { flag: "wx" });
git("add", "--", target);
git(
  "commit",
  "-m",
  "Record " + event + " scouting metrics " + hash,
  "--",
  target,
);
git("push", "origin", "HEAD:refs/heads/" + branch);
console.log("Published", target);
