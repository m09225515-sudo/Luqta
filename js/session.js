
import { API, apiRequest } from "./api.js";

// =====================================
// تحديث واجهة المستخدم حسب حالة الجلسة
// =====================================

async function updateSessionUI() {
    const loginLinks = document.querySelectorAll(".login-btn");
    const signupLinks = document.querySelectorAll(".signup-btn");

    let user = null;

    try {
        user = await apiRequest(API.users, "/me");
    } catch (error) {
        // المستخدم غير مسجل الدخول أو الجلسة غير صالحة
        user = null;
    }

    // تحديث زر تسجيل الدخول أو حسابي
    loginLinks.forEach((link) => {
        if (user) {
            link.textContent = "حسابي";
            link.href = "account.html";
        } else {
            link.textContent = "تسجيل الدخول";
            link.href = "auth.html";
        }
    });

    // إخفاء إنشاء الحساب عند تسجيل الدخول
    signupLinks.forEach((link) => {
        link.hidden = !!user;
    });
}

// متابعة حالة الجلسة عند فتح الصفحة
updateSessionUI();

// =====================================
// تسجيل الخروج
// =====================================

window.logoutLuqta = async function () {
    try {
        await apiRequest(API.users, "/logout", {
            method: "POST"
        });

        window.location.href = "index.html";

    } catch (error) {
        console.error("Logout error:", error);
        alert("تعذر تسجيل الخروج، حاولي مرة أخرى.");
    }
};
