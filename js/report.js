
import { API, apiRequest } from "./api.js";

const form = document.getElementById("report-form");
const message = document.getElementById("form-message");
const submitButton = form?.querySelector(".submit-btn");

const imageInput = document.getElementById("item-image");
const fileName = document.getElementById("file-name");

let currentUser = null;

// يحتفظ بالبلاغ الذي تم إنشاؤه إذا فشل رفع صورته
let pendingImageReportId = null;

// =====================================
// LOGIN REQUIRED NOTICE
// =====================================

function createLoginNotice() {
    const notice = document.createElement("section");
    notice.className = "auth-required-notice";

    notice.style.cssText = `
        padding: 30px 22px;
        margin-top: 25px;
        border: 1px solid var(--border);
        border-radius: 22px;
        background: var(--surface);
        box-shadow: var(--shadow);
        text-align: center;
    `;

    const icon = document.createElement("div");
    icon.textContent = "🔐";
    icon.style.cssText = `
        font-size: 42px;
        margin-bottom: 12px;
    `;

    const title = document.createElement("h2");
    title.textContent = "تسجيل الدخول مطلوب";
    title.style.cssText = `
        color: var(--text);
        font-size: 21px;
        font-weight: 900;
        margin-bottom: 10px;
    `;

    const description = document.createElement("p");
    description.textContent =
        "لإضافة بلاغ عن غرض مفقود أو موجود، يجب تسجيل الدخول إلى حسابك أولاً.";

    description.style.cssText = `
        color: var(--muted);
        font-size: 13px;
        line-height: 2;
        margin-bottom: 20px;
    `;

    const loginLink = document.createElement("a");
    loginLink.href = "auth.html?redirect=report.html";
    loginLink.textContent = "تسجيل الدخول أو إنشاء حساب";

    loginLink.style.cssText = `
        display: inline-flex;
        justify-content: center;
        align-items: center;
        padding: 13px 24px;
        border-radius: 13px;
        color: white;
        background: var(--primary);
        font-family: inherit;
        font-size: 13px;
        font-weight: 900;
        text-decoration: none;
    `;

    notice.append(icon, title, description, loginLink);

    return notice;
}

const loginNotice = createLoginNotice();

// =====================================
// AUTHENTICATION CHECK
// =====================================

if (form) {
    form.hidden = true;

    const heading = document.querySelector(".report-heading");

    if (heading) {
        heading.insertAdjacentElement("afterend", loginNotice);
    }
}

async function checkAuthentication() {
    try {
        const result = await apiRequest(API.users, "/me");

        if (!result.authenticated || !result.user) {
            currentUser = null;
        } else {
            currentUser = result.user;
        }

    } catch (error) {
        console.error("Authentication check error:", error);
        currentUser = null;
    }

    if (!form) return;

    if (currentUser) {
        form.hidden = false;
        loginNotice.hidden = true;
    } else {
        form.hidden = true;
        loginNotice.hidden = false;
    }
}

// =====================================
// IMAGE FILE NAME
// =====================================

if (imageInput && fileName) {
    imageInput.addEventListener("change", function () {
        fileName.textContent = this.files.length
            ? this.files[0].name
            : "لم يتم اختيار صورة";
    });
}

// =====================================
// UPLOAD REPORT IMAGE
// =====================================

async function uploadReportImage(reportId, image) {
    const imageFormData = new FormData();
    imageFormData.append("image", image);

    const response = await fetch(
        `${API.reports}/reports/${reportId}/image`,
        {
            method: "POST",
            credentials: "include",
            body: imageFormData
        }
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            data?.detail || "تعذر رفع الصورة"
        );
    }

    return data;
}

// =====================================
// SUBMIT REPORT
// =====================================

if (form) {
    form.addEventListener("submit", async function (event) {
        event.preventDefault();

        if (message) {
            message.textContent = "";
            message.style.color = "";
        }

        if (!currentUser) {
            form.hidden = true;
            loginNotice.hidden = false;
            return;
        }

        const selectedImage = imageInput?.files?.[0] || null;

        // لو عندنا بلاغ سابق ينتظر رفع الصورة،
        // نكمل عليه بدل إنشاء بلاغ جديد.
        if (pendingImageReportId && !selectedImage) {
            message.textContent =
                "البلاغ تم إنشاؤه بالفعل. اختاري الصورة مرة أخرى لإكمال رفعها.";

            message.style.color = "#c0392b";
            return;
        }

        try {
            submitButton.disabled = true;

            let reportId = pendingImageReportId;

            if (!reportId) {
                submitButton.textContent = "جاري نشر البلاغ...";

                const formData = new FormData(form);

                const report = {
                    report_type: formData.get("reportType"),
                    title: formData.get("itemName")?.trim() || "",
                    category: formData.get("category"),
                    report_date: formData.get("reportDate"),
                    description: formData.get("description")?.trim() || "",
                    location: formData.get("location"),
                    color: null,
                    allow_email_contact:
                        formData.get("allowEmailContact") === "on"
                };

                const createdReport = await apiRequest(
                    API.reports,
                    "/reports",
                    {
                        method: "POST",
                        body: JSON.stringify(report)
                    }
                );

                reportId = createdReport.id;

                // نحفظ رقم البلاغ قبل محاولة رفع الصورة
                if (selectedImage) {
                    pendingImageReportId = reportId;
                }
            }

            if (selectedImage) {
                submitButton.textContent = "جاري رفع الصورة...";

                await uploadReportImage(reportId, selectedImage);
            }

            // اكتمل النشر ورفع الصورة بنجاح
            pendingImageReportId = null;

            message.textContent = selectedImage
                ? "تم نشر البلاغ ورفع الصورة بنجاح! 🎉"
                : "تم نشر البلاغ بنجاح! 🎉";

            message.style.color = "#16834a";

            form.reset();

            if (fileName) {
                fileName.textContent = "لم يتم اختيار صورة";
            }

        } catch (error) {
            console.error("Report error:", error);

            message.textContent = pendingImageReportId
                ? "تم إنشاء البلاغ، لكن تعذر رفع الصورة. اختاري الصورة مرة أخرى واضغطي نشر البلاغ لإكمال الرفع دون إنشاء بلاغ جديد."
                : error.message ||
                  "حدث خطأ أثناء نشر البلاغ. حاولي مرة أخرى.";

            message.style.color = "#c0392b";

        } finally {
            submitButton.disabled = false;
            submitButton.textContent = "نشر البلاغ ←";
        }
    });
}

checkAuthentication();
