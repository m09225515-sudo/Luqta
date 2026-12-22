
import { API, apiRequest } from "./api.js";

// =====================================
// عناصر الصفحة
// =====================================

const form = document.getElementById("auth-form");
const nameInput = document.getElementById("name");
const emailInput = document.getElementById("email");
const passwordInput = document.getElementById("password");

const nameGroup = document.getElementById("name-group");
const title = document.getElementById("form-title");
const subtitle = document.getElementById("form-subtitle");
const submitButton = document.getElementById("submit-btn");
const message = document.getElementById("message");

const signupTab = document.getElementById("signup-tab");
const loginTab = document.getElementById("login-tab");

// =====================================
// وجهة التحويل بعد تسجيل الدخول
// =====================================

const redirectParameter =
    new URLSearchParams(window.location.search).get("redirect");

const redirectAfterAuth =
    redirectParameter === "report.html"
        ? "report.html"
        : "index.html";

let currentMode = "signup";

// =====================================
// عرض الرسائل
// =====================================

function showMessage(text, color = "#d93025") {
    message.textContent = text;
    message.style.color = color;
}

// =====================================
// التبديل بين إنشاء الحساب وتسجيل الدخول
// =====================================

function switchMode(mode) {
    currentMode = mode;

    form.reset();
    showMessage("");

    if (mode === "signup") {
        title.textContent = "إنشاء حساب";
        subtitle.textContent =
            "انضمي إلى مجتمع لُقطة وابدئي رحلتك معنا.";

        submitButton.textContent = "إنشاء حساب";

        nameGroup.style.display = "block";
        nameInput.required = true;

        signupTab.classList.add("active");
        loginTab.classList.remove("active");

    } else {
        title.textContent = "تسجيل الدخول";
        subtitle.textContent =
            "سجّلي الدخول للمتابعة إلى حسابك.";

        submitButton.textContent = "تسجيل الدخول";

        nameGroup.style.display = "none";
        nameInput.required = false;

        loginTab.classList.add("active");
        signupTab.classList.remove("active");
    }
}

signupTab.addEventListener("click", () => {
    switchMode("signup");
});

loginTab.addEventListener("click", () => {
    switchMode("login");
});

// =====================================
// ترجمة أخطاء الخادم
// =====================================

function getArabicError(error) {
    const detail = error.message || "";

    if (
        detail.includes("already") ||
        detail.includes("registered") ||
        detail.includes("مسجل")
    ) {
        return "هذا البريد الإلكتروني مسجل بالفعل.";
    }

    if (
        detail.includes("Invalid") ||
        detail.includes("incorrect") ||
        detail.includes("كلمة المرور") ||
        detail.includes("credentials")
    ) {
        return "البريد الإلكتروني أو كلمة المرور غير صحيحة.";
    }

    if (
        detail.includes("Email") ||
        detail.includes("email")
    ) {
        return "البريد الإلكتروني غير صحيح.";
    }

    if (
        detail.includes("password") ||
        detail.includes("Password")
    ) {
        return "كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.";
    }

    if (
        detail.includes("fetch") ||
        detail.includes("NetworkError")
    ) {
        return "تعذر الاتصال بالخادم، تأكدي من تشغيل الخدمات.";
    }

    return detail || "حدث خطأ، حاولي مرة أخرى.";
}

// =====================================
// إنشاء الحساب أو تسجيل الدخول
// =====================================

form.addEventListener("submit", async (event) => {
    event.preventDefault();

    const email = emailInput.value.trim();
    const password = passwordInput.value;
    const name = nameInput.value.trim();

    if (currentMode === "signup" && !name) {
        showMessage("يرجى إدخال الاسم الكامل.");
        return;
    }

    if (currentMode === "signup" && password.length < 8) {
        showMessage("كلمة المرور يجب أن تحتوي على 8 أحرف على الأقل.");
        return;
    }

    submitButton.disabled = true;
    submitButton.textContent = "يرجى الانتظار...";

    showMessage("");

    try {
        if (currentMode === "signup") {
            await apiRequest(API.users, "/register", {
                method: "POST",
                body: JSON.stringify({
                    full_name: name,
                    email,
                    password
                })
            });

            // تسجيل الدخول بعد إنشاء الحساب للحصول على الجلسة
            await apiRequest(API.users, "/login", {
                method: "POST",
                body: JSON.stringify({
                    email,
                    password
                })
            });

            showMessage(
                "تم إنشاء حسابك بنجاح! جاري تحويلك...",
                "#16834a"
            );

        } else {
            await apiRequest(API.users, "/login", {
                method: "POST",
                body: JSON.stringify({
                    email,
                    password
                })
            });

            showMessage(
                "تم تسجيل الدخول بنجاح! جاري تحويلك...",
                "#16834a"
            );
        }

        setTimeout(() => {
            window.location.href = redirectAfterAuth;
        }, 1200);

    } catch (error) {
        console.error("Authentication error:", error);
        showMessage(getArabicError(error));

    } finally {
        submitButton.disabled = false;

        submitButton.textContent =
            currentMode === "signup"
                ? "إنشاء حساب"
                : "تسجيل الدخول";
    }
});
