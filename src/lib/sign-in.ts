import { setOpen } from "../components/ui";
import { supabase } from "./supabase";

const clientId = import.meta.env.NEXT_PUBLIC_GOOGLE_CLIENT_ID || import.meta.env.PUBLIC_GOOGLE_CLIENT_ID;

/** Signs in, or creates the account if there is none. Returns true if the email address has to be verified first. */
async function signInWithEmail(email: string, password: string) {
  const { error } = await supabase.auth.signInWithPassword({ email, password });
  if (!error) return false;
  if (!error.message.includes("Invalid login credentials")) throw error;

  const { data, error: signUpError } = await supabase.auth.signUp({
    email,
    password,
    options: { emailRedirectTo: window.location.origin + window.location.pathname },
  });
  if (signUpError?.message.includes("already registered")) throw new Error("Invalid password. Please try again.");
  if (signUpError) throw signUpError;
  if (data.user?.identities?.length === 0) {
    throw new Error("This email is already registered. If you used Google before, continue with Google, or check your password.");
  }
  return !data.session;
}

/** Google's script loads on its own time, and some in-app browsers block it. */
async function waitForGoogle() {
  for (let tries = 0; tries < 30; tries++) {
    const id = (window as any).google?.accounts?.id;
    if (id) return id;
    await new Promise((resolve) => setTimeout(resolve, 100));
  }
  throw new Error("Google sign-in did not load");
}

/** Runs the sign-in on the page (components/SignIn.astro), then shows the locked content or opens the next page. */
export async function setUpSignIn() {
  const section = document.querySelector<HTMLElement>("[data-sign-in]");
  if (!section || section.dataset.ready) return;
  section.dataset.ready = "true";

  const find = <T extends HTMLElement>(name: string) => section.querySelector<T>(`[data-${name}]`)!;
  const status = find("status");
  const options = find("options");
  const google = find("google");
  const toggle = find<HTMLButtonElement>("email-toggle");
  const form = find<HTMLFormElement>("email-form");
  const submit = form.querySelector<HTMLButtonElement>('button[type="submit"]')!;
  const password = form.querySelector<HTMLInputElement>('input[name="password"]')!;
  const reveal = find<HTMLButtonElement>("password-toggle");
  const message = find("message");

  const say = (text: string, failed = false) => {
    message.textContent = text;
    message.classList.toggle("is-error", failed);
  };
  const wait = (text = "") => {
    status.textContent = text;
    status.hidden = !text;
    options.hidden = Boolean(text);
  };
  const finish = () => {
    const locked = document.querySelector("[data-locked]");
    if (!locked) return window.location.replace(section.dataset.next || "/");
    section.remove();
    locked.removeAttribute("data-locked");
  };

  const { data, error } = await supabase.auth.getSession();
  if (error) console.error("Session check error:", error);
  if (data.session) return finish();

  // Moving between pages drops the styles Google adds to the page, which breaks its button. Loading afresh keeps them.
  if ((window as any).softNavigation) return window.location.reload();

  wait();

  reveal.addEventListener("click", () => {
    const show = password.type === "password";
    password.type = show ? "text" : "password";
    reveal.setAttribute("aria-pressed", String(show));
  });

  // In some in-app browsers the keyboard covers the fields.
  form.addEventListener("focusin", (event) => {
    if (window.innerWidth >= 768 || !(event.target instanceof HTMLInputElement)) return;
    const field = event.target;
    setTimeout(() => field.scrollIntoView({ behavior: "smooth", block: "center" }), 300);
  });

  form.addEventListener("submit", async (event) => {
    event.preventDefault();
    const fields = new FormData(form);
    say("");
    submit.disabled = true;
    submit.textContent = "Signing in…";
    try {
      const unverified = await signInWithEmail(String(fields.get("email")), String(fields.get("password")));
      if (!unverified) return finish();
      say("Account created. Check your email to verify it, then sign in here.");
    } catch (error) {
      say((error as Error).message || "Could not sign in. Please try again.", true);
    }
    submit.disabled = false;
    submit.textContent = "Continue";
  });

  const useEmail = () => {
    google.hidden = true;
    toggle.hidden = true;
    setOpen(toggle, true);
    say("To use Google, open this page in your browser.");
  };

  try {
    const id = await waitForGoogle();
    id.initialize({
      client_id: clientId,
      callback: async ({ credential }: { credential: string }) => {
        say("");
        wait("Signing you in…");
        const { error } = await supabase.auth.signInWithIdToken({ provider: "google", token: credential });
        if (!error) return finish();
        console.error("Google sign-in error:", error);
        wait();
        say("Could not sign in with Google. Please try again.", true);
      },
    });
    // Google draws its button at a fixed width, so draw it again when the space for it changes.
    let drawn = 0;
    let timer: ReturnType<typeof setTimeout>;
    const draw = () => {
      const width = Math.min(google.clientWidth, 400);
      if (!width || width === drawn) return;
      drawn = width;
      id.renderButton(google, { theme: "outline", size: "large", shape: "pill", text: "continue_with", width });
    };
    draw();
    new ResizeObserver(() => {
      clearTimeout(timer);
      timer = setTimeout(draw, 100);
    }).observe(google);
    setTimeout(() => {
      if (!google.childElementCount) useEmail();
    }, 1000);
  } catch {
    useEmail();
  }
}
