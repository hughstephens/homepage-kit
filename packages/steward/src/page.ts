/**
 * The sign-in page Claude opens. With no passkey yet, the setup code creates the first one.
 * With passkeys, "Add a passkey" lets a second person (Hugh) enrol with the same setup code.
 */
export function signInPage(txn: string, enrolled: boolean) {
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in to your site</title>
<style>body{font:17px/1.5 system-ui,sans-serif;max-width:28rem;margin:4rem auto;padding:0 1rem}
button,input{font:inherit;padding:.7rem 1rem;width:100%;margin:.4rem 0;box-sizing:border-box}
details{margin-top:2rem}#msg{color:#a00}</style></head>
<body><h1>Sign in to your site</h1>
<p>Claude is asking to look after your website.</p>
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
<script type="module">
import { startRegistration, startAuthentication } from "https://esm.sh/@simplewebauthn/browser@14.0.0";
const txn = ${JSON.stringify(txn)};
const msg = document.getElementById("msg");
async function post(path, body) {
  const res = await fetch(path, { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ txn, ...body }) });
  const data = await res.json();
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
