import { API, apiRequest } from "./api.js";

const accountName = document.getElementById("account-name");
const accountEmail = document.getElementById("account-email");
const userAvatar = document.getElementById("user-avatar");
const reportCount = document.getElementById("report-count");
const reportsContainer = document.getElementById("my-reports-container");

let currentUser = null;

function showUserInfo(user) {
    const name = user.full_name || "مستخدم لُقطة";

    accountName.textContent = name;
    accountEmail.textContent = user.email || "لا يوجد بريد إلكتروني";
    userAvatar.textContent = name.charAt(0);
}

// تنسيق أزرار إدارة البلاغ
function createActionButton(text, background, onClick) {
    const button = document.createElement("button");

    button.type = "button";
    button.textContent = text;

    button.style.cssText = `
        border: none;
        background: ${background};
        color: white;
        padding: 9px 13px;
        border-radius: 9px;
        font-family: inherit;
        font-size: 13px;
        font-weight: 700;
        cursor: pointer;
    `;

    button.addEventListener("click", onClick);

    return button;
}

// رفع صورة جديدة للبلاغ
async function uploadNewReportImage(reportId, imageFile) {
    const formData = new FormData();
    formData.append("image", imageFile);

    const response = await fetch(
        `${API.reports}/reports/${reportId}/image`,
        {
            method: "POST",
            credentials: "include",
            body: formData
        }
    );

    const data = await response.json().catch(() => null);

    if (!response.ok) {
        throw new Error(
            data?.detail || "تعذر رفع الصورة الجديدة."
        );
    }

    return data;
}

// إنشاء بطاقة البلاغ
function createReportCard(report) {
    const card = document.createElement("article");

    card.style.cssText = `
        background: var(--surface);
        color: var(--text);
        padding: 20px;
        border-radius: 15px;
        box-shadow: var(--shadow);
        border: 1px solid var(--border);
        transition: background 0.3s ease, color 0.3s ease;
    `;

    const typeLabel = report.report_type === "lost"
        ? "غرض مفقود"
        : "غرض موجود";

    const typeColor = report.report_type === "lost"
        ? "#d35b70"
        : "#23865a";

    const typeBackground = report.report_type === "lost"
        ? "rgba(211, 91, 112, 0.12)"
        : "rgba(35, 134, 90, 0.12)";

    const type = document.createElement("span");
    type.textContent = typeLabel;
    type.style.cssText = `
        display: inline-block;
        color: ${typeColor};
        background: ${typeBackground};
        padding: 4px 10px;
        border-radius: 20px;
        font-size: 12px;
        margin-bottom: 12px;
    `;

    const title = document.createElement("h3");
    title.textContent = report.title || "بدون اسم";
    title.style.cssText = `
        color: var(--text);
        font-size: 18px;
        margin-bottom: 10px;
    `;

    const description = document.createElement("p");
    description.textContent = report.description || "لا يوجد وصف.";
    description.style.cssText = `
        color: var(--muted);
        font-size: 14px;
        line-height: 1.8;
        margin-bottom: 10px;
    `;

    const location = document.createElement("p");
    location.textContent = "📍 " + (report.location || "غير محدد");
    location.style.cssText = `
        color: var(--muted);
        font-size: 13px;
        margin-bottom: 7px;
    `;

    const category = document.createElement("p");
    category.textContent = "التصنيف: " + (report.category || "غير محدد");
    category.style.cssText = `
        color: var(--muted);
        font-size: 13px;
        margin-bottom: 16px;
    `;

    const actions = document.createElement("div");
    actions.style.cssText = `
        display: flex;
        flex-wrap: wrap;
        gap: 8px;
        margin-top: 10px;
    `;

    // زر تعديل الصورة يظهر فقط لو البلاغ عنده صورة
    if (report.image_path) {
        const imageButton = createActionButton(
            "تعديل الصورة",
            "#4776a8",
            () => {
                imageInput.click();
            }
        );

        const imageInput = document.createElement("input");
        imageInput.type = "file";
        imageInput.accept = "image/jpeg,image/png,image/webp";
        imageInput.hidden = true;

        imageInput.addEventListener("change", async () => {
            const selectedImage = imageInput.files?.[0];

            if (!selectedImage) return;

            const allowedTypes = [
                "image/jpeg",
                "image/png",
                "image/webp"
            ];

            if (!allowedTypes.includes(selectedImage.type)) {
                alert("اختاري صورة بصيغة JPG أو PNG أو WEBP.");
                imageInput.value = "";
                return;
            }

            if (selectedImage.size > 5 * 1024 * 1024) {
                alert("حجم الصورة يجب ألا يتجاوز 5 ميجابايت.");
                imageInput.value = "";
                return;
            }

            const confirmed = confirm(
                "هل أنتِ متأكدة من استبدال صورة هذا البلاغ؟"
            );

            if (!confirmed) {
                imageInput.value = "";
                return;
            }

            imageButton.disabled = true;
            imageButton.textContent = "جاري رفع الصورة...";

            try {
                await uploadNewReportImage(
                    report.id,
                    selectedImage
                );

                alert("تم استبدال الصورة بنجاح.");
                await loadMyReports();

            } catch (error) {
                console.error("Update report image error:", error);

                alert(
                    error.message ||
                    "تعذر استبدال الصورة. حاولي مرة أخرى."
                );

                imageButton.disabled = false;
                imageButton.textContent = "تعديل الصورة";
                imageInput.value = "";
            }
        });

        actions.append(imageButton, imageInput);
    }

    const resolveButton = createActionButton(
        "تم حل البلاغ",
        "#23865a",
        async () => {
            const confirmed = confirm(
                "هل أنتِ متأكدة إن البلاغ تم حله؟"
            );

            if (!confirmed) return;

            resolveButton.disabled = true;

            try {
                await apiRequest(
                    API.reports,
                    `/reports/${report.id}/status`,
                    {
                        method: "PATCH",
                        body: JSON.stringify({
                            status: "closed"
                        })
                    }
                );

                alert("تم تحديث البلاغ بنجاح.");
                await loadMyReports();

            } catch (error) {
                console.error("Resolve report error:", error);
                alert(error.message || "تعذر تحديث البلاغ. حاولي مرة أخرى.");
                resolveButton.disabled = false;
            }
        }
    );

    const deleteButton = createActionButton(
        "حذف البلاغ",
        "#d34d61",
        async () => {
            const confirmed = confirm(
                "هل أنتِ متأكدة من حذف هذا البلاغ نهائياً؟"
            );

            if (!confirmed) return;

            deleteButton.disabled = true;

            try {
                await apiRequest(
                    API.reports,
                    `/reports/${report.id}`,
                    {
                        method: "DELETE"
                    }
                );

                alert("تم حذف البلاغ بنجاح.");
                await loadMyReports();

            } catch (error) {
                console.error("Delete report error:", error);
                alert(error.message || "تعذر حذف البلاغ. حاولي مرة أخرى.");
                deleteButton.disabled = false;
            }
        }
    );

    actions.append(resolveButton, deleteButton);

    card.append(type, title, description, location, category, actions);

    return card;
}

// تحميل بلاغات المستخدم
async function loadMyReports() {
    reportsContainer.innerHTML = "";

    const loading = document.createElement("div");
    loading.className = "empty-message";
    loading.textContent = "جاري تحميل بلاغاتك...";
    reportsContainer.appendChild(loading);

    try {
        const result = await apiRequest(
            API.reports,
            "/reports/my"
        );

        const reports = (result.reports || [])
            .filter((report) => report.status === "active");

        reportCount.textContent = reports.length;
        reportsContainer.innerHTML = "";

        if (reports.length === 0) {
            const emptyMessage = document.createElement("div");
            emptyMessage.className = "empty-message";
            emptyMessage.textContent =
                "ما عندكش بلاغات نشطة حالياً.";
            reportsContainer.appendChild(emptyMessage);
            return;
        }

        reports.sort((a, b) => {
            const dateA = new Date(a.created_at || 0).getTime();
            const dateB = new Date(b.created_at || 0).getTime();

            return dateB - dateA;
        });

        reports.forEach((report) => {
            reportsContainer.appendChild(
                createReportCard(report)
            );
        });

    } catch (error) {
        console.error("Loading reports error:", error);

        reportCount.textContent = "—";
        reportsContainer.innerHTML = "";

        const errorMessage = document.createElement("div");
        errorMessage.className = "empty-message";
        errorMessage.textContent =
            "تعذر تحميل البلاغات. تأكدي من الاتصال بالخادم.";

        reportsContainer.appendChild(errorMessage);
    }
}

// التحقق من جلسة المستخدم
async function initializeAccount() {
    try {
        const result = await apiRequest(
            API.users,
            "/me"
        );

        if (!result.authenticated || !result.user) {
            window.location.href = "auth.html";
            return;
        }

        currentUser = result.user;

        showUserInfo(currentUser);
        await loadMyReports();

    } catch (error) {
        console.error("Account initialization error:", error);

        if (error.message === "Not authenticated") {
            window.location.href = "auth.html";
            return;
        }

        accountName.textContent = "تعذر تحميل الحساب";
        accountEmail.textContent = "";
        reportCount.textContent = "—";

        reportsContainer.innerHTML = "";

        const errorMessage = document.createElement("div");
        errorMessage.className = "empty-message";
        errorMessage.textContent =
            "تعذر الاتصال بالخادم. حاولي تحديث الصفحة.";

        reportsContainer.appendChild(errorMessage);
    }
}

initializeAccount();