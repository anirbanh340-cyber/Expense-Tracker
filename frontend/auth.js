// ---------- Account authentication ----------
(function () {
    const API_BASE = "/api";
    const loginBtn = document.querySelector("#loginBtn");
    const signupBtn = document.querySelector("#signupBtn");
    const logoutBtn = document.querySelector("#logoutBtn");
    const userNameEl = document.querySelector("#userName");
    const overlay = document.querySelector("#authOverlay");
    const closeBtn = document.querySelector("#authCloseBtn");
    const tabLogin = document.querySelector("#tabLogin");
    const tabSignup = document.querySelector("#tabSignup");
    const loginForm = document.querySelector("#loginForm");
    const signupForm = document.querySelector("#signupForm");

    window.authReady = (async function () {
        try {
            const res = await fetch(`${API_BASE}/auth/me`, { credentials: "same-origin" });
            if (!res.ok) throw new Error("Not authenticated");
            const data = await res.json();
            updateNav(data.user);
            return data.user;
        } catch {
            clearSession();
            updateNav(null);
            return null;
        }
    })();

    function updateNav(user) {
        if (userNameEl) userNameEl.textContent = user ? `Hi, ${user.name.split(" ")[0]}` : "";
        loginBtn?.classList.toggle("hidden", !!user);
        signupBtn?.classList.toggle("hidden", !!user);
        logoutBtn?.classList.toggle("hidden", !user);
        userNameEl?.classList.toggle("hidden", !user);
    }

    function clearSession() {
        // Authentication is held in an HttpOnly cookie; there is no client token to clear.
    }

    function openModal(mode) {
        if (!overlay) return;
        overlay.classList.remove("hidden");
        document.body.style.overflow = "hidden";
        showTab(mode);
    }

    function closeModal() {
        overlay?.classList.add("hidden");
        document.body.style.overflow = "";
    }

    function showTab(mode) {
        const isLogin = mode === "login";
        tabLogin?.classList.toggle("active", isLogin);
        tabSignup?.classList.toggle("active", !isLogin);
        loginForm?.classList.toggle("hidden", !isLogin);
        signupForm?.classList.toggle("hidden", isLogin);
    }

    function showAuthError(form, message) {
        let error = form.querySelector(".auth-error");
        if (!error) {
            error = document.createElement("p");
            error.className = "auth-error";
            form.appendChild(error);
        }
        error.textContent = message;
    }

    async function submitAuth(url, payload, form, button) {
        button.disabled = true;
        button.textContent = url.includes("signup") ? "Creating account…" : "Logging in…";

        try {
            const res = await fetch(`${API_BASE}${url}`, {
                method: "POST",
                credentials: "same-origin",
                headers: { "Content-Type": "application/json" },
                body: JSON.stringify(payload),
            });
            const data = await res.json().catch(() => ({}));
            if (!res.ok) throw new Error(data.message || "Authentication failed");

            updateNav(data.user);
            closeModal();
            form.reset();
            window.location.reload();
        } catch (err) {
            showAuthError(form, err.message);
        } finally {
            button.disabled = false;
            button.textContent = url.includes("signup") ? "Create Account" : "Log In";
        }
    }

    loginBtn?.addEventListener("click", () => openModal("login"));
    signupBtn?.addEventListener("click", () => openModal("signup"));
    closeBtn?.addEventListener("click", closeModal);
    overlay?.addEventListener("click", (e) => { if (e.target === overlay) closeModal(); });
    document.addEventListener("keydown", (e) => {
        if (e.key === "Escape" && !overlay?.classList.contains("hidden")) closeModal();
    });
    tabLogin?.addEventListener("click", () => showTab("login"));
    tabSignup?.addEventListener("click", () => showTab("signup"));

    loginForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        submitAuth("/auth/login", {
            email: document.querySelector("#loginEmail").value.trim(),
            password: document.querySelector("#loginPassword").value,
        }, loginForm, loginForm.querySelector("button[type='submit']"));
    });

    signupForm?.addEventListener("submit", (e) => {
        e.preventDefault();
        const password = document.querySelector("#signupPassword").value;
        const confirmPassword = document.querySelector("#signupPasswordConfirm").value;
        if (password !== confirmPassword) {
            showAuthError(signupForm, "Passwords do not match.");
            return;
        }
        submitAuth("/auth/signup", {
            name: document.querySelector("#signupName").value.trim(),
            email: document.querySelector("#signupEmail").value.trim(),
            password,
        }, signupForm, signupForm.querySelector("button[type='submit']"));
    });

    logoutBtn?.addEventListener("click", async () => {
        try {
            await fetch(`${API_BASE}/auth/logout`, {
                method: "POST",
                credentials: "same-origin",
            });
        } finally {
            clearSession();
            window.location.href = "index.html";
        }
    });

    window.handleUnauthorized = function () {
        clearSession();
        window.location.href = "index.html";
    };

    window.showLogin = () => openModal("login");
    window.showSignup = () => openModal("signup");
})();
