// The passkey browser library, served inline so the sign-in page loads no third-party script.
import webauthnBrowser from "../node_modules/@simplewebauthn/browser/dist/bundle/index.umd.min.js";

const escape = (s: string) => s.replace(/[&<>"']/g, (c) => `&#${c.charCodeAt(0)};`);

export type Requester = { name: string; returnHost: string; isClaude: boolean };

/**
 * The sign-in page an app opens. With no passkey yet, the setup code creates the first one.
 * With passkeys, "Add a passkey" enrols another device or person with the same setup code.
 */
export function signInPage(txn: string, enrolled: boolean, requester: Requester) {
  const who = requester.isClaude
    ? `<p><strong>Claude</strong> is asking to look after your website.</p>`
    : `<p class="warn"><strong>${escape(requester.name)}</strong> (returning to ${escape(requester.returnHost)}) is asking to look after your website. This is not Claude. Only continue if you set this app up yourself.</p>`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in to your site</title>
<style>body{font:17px/1.5 system-ui,sans-serif;max-width:28rem;margin:4rem auto;padding:0 1rem}
button,input{font:inherit;padding:.7rem 1rem;width:100%;margin:.4rem 0;box-sizing:border-box}
details{margin-top:2rem}#msg,.warn{color:#a00}</style></head>
<body><h1>Sign in to your site</h1>
${who}
${
  enrolled
    ? `<button id="signin">Sign in with your passkey</button>
<details><summary>Add a passkey</summary>
<p>Adding a passkey for a new phone, computer or person needs the setup code.</p>
<input id="code" autocomplete="one-time-code" placeholder="Setup code">
<button id="add">Add a passkey</button></details>`
    : `<p>No passkey is set up yet. Enter the setup code to create one.</p>
<input id="code" autocomplete="one-time-code" placeholder="Setup code">
<button id="add">Create passkey</button>`
}
<p id="msg" role="alert"></p>
<script>${webauthnBrowser}</script>
<script>
const { startRegistration, startAuthentication } = SimpleWebAuthnBrowser;
const txn = ${JSON.stringify(txn)};
const msg = document.getElementById("msg");
async function post(path, body) {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ txn, ...body }) });
  const data = await res.json().catch(() => ({ error: "Something went wrong. Start again from the app." }));
  if (!res.ok) throw new Error(data.error);
  return data;
}
async function run(register) {
  msg.textContent = "";
  try {
    const code = register ? document.getElementById("code").value : "";
    const { options } = await post("/passkey/options", { code, register });
    const response = register
      ? await startRegistration({ optionsJSON: options })
      : await startAuthentication({ optionsJSON: options });
    location.href = (await post("/passkey/verify", { response })).redirectTo;
  } catch (e) { msg.textContent = e.message || String(e); }
}
document.getElementById("signin")?.addEventListener("click", () => run(false));
document.getElementById("add")?.addEventListener("click", () => run(true));
</script></body></html>`;
}
