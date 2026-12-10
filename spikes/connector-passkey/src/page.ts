export function signInPage(txn: string, enrolled: boolean) {
  const setup = enrolled
    ? ""
    : `<p>No passkey is set up yet. Enter the setup code to create one.</p>
       <input id="code" autocomplete="one-time-code" placeholder="Setup code">`;
  return `<!doctype html>
<html lang="en"><head><meta charset="utf-8"><meta name="viewport" content="width=device-width,initial-scale=1">
<title>Sign in to your site</title>
<style>body{font:17px/1.5 system-ui,sans-serif;max-width:28rem;margin:4rem auto;padding:0 1rem}
button,input{font:inherit;padding:.7rem 1rem;width:100%;margin:.4rem 0;box-sizing:border-box}
#msg{color:#a00}</style></head>
<body><h1>Sign in to your site</h1>
<p>Claude is asking to manage your website.</p>${setup}
<button id="go">${enrolled ? "Sign in with your passkey" : "Create passkey"}</button>
<p id="msg" role="alert"></p>
<script type="module">
import { startRegistration, startAuthentication } from "https://esm.sh/@simplewebauthn/browser@14.0.0";
const txn = ${JSON.stringify(txn)};
const enrolled = ${enrolled};
const msg = document.getElementById("msg");
document.getElementById("go").onclick = async () => {
  msg.textContent = "";
  try {
    const code = enrolled ? "" : document.getElementById("code").value;
    const optRes = await fetch("/passkey/options", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ txn, code }) });
    const opt = await optRes.json();
    if (!optRes.ok) throw new Error(opt.error);
    const response = enrolled
      ? await startAuthentication({ optionsJSON: opt.options })
      : await startRegistration({ optionsJSON: opt.options });
    const verRes = await fetch("/passkey/verify", { method: "POST", headers: { "content-type": "application/json" }, body: JSON.stringify({ txn, response }) });
    const ver = await verRes.json();
    if (!verRes.ok) throw new Error(ver.error);
    location.href = ver.redirectTo;
  } catch (e) { msg.textContent = e.message || String(e); }
};
</script></body></html>`;
}
