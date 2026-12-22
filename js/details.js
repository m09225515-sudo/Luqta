import { API, apiRequest } from "./api.js";
const detailsContainer = document.getElementById("details-container");

const categories = {
    electronics: "إلكترونيات",
    cards: "بطاقات وهويات",
    bags: "حقائب",
    books: "كتب وملفات",
    accessories: "إكسسوارات",
    clothing: "ملابس",
    other: "أخرى"
};

function getItemEmoji(category) {
    const emojis = {
        electronics: "📱",
        cards: "💳",
        bags: "🎒",
        books: "📚",
        accessories: "⌚",
        clothing: "👕",
        other: "📦"
    };

    return emojis[category] || "📦";
}

function createTextElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text || "";
    return element;
}

function showMessage(text, className = "error-message") {
    detailsContainer.replaceChildren(
        createTextElement("div", className, text)
    );
}

function createDetailsSection(title, value) {
    const section = document.createElement("section");
    section.className = "details-section";

    const heading = createTextElement("h3", "", title);
    const paragraph = createTextElement("p", "", value || "غير محدد");

    section.append(heading, paragraph);

    return section;
}

async function showContactEmail(reportId, button, contactMessage) {
    button.disabled = true;
    button.textContent = "جاري تحميل البريد الإلكتروني...";

    try {
        const contact = await apiRequest(
            API.reports,
            `/reports/${encodeURIComponent(reportId)}/contact`
        );

        if (!contact.allowed || !contact.email) {
            contactMessage.textContent =
                contact.message || "التواصل عبر البريد الإلكتروني غير متاح.";

            button.hidden = true;
            return;
        }

        contactMessage.replaceChildren();

        const emailLink = document.createElement("a");
        emailLink.href = `mailto:${contact.email}`;
        emailLink.textContent = contact.email;
        emailLink.className = "contact-button";

        contactMessage.appendChild(emailLink);

        button.hidden = true;

    } catch (error) {
        console.error("Contact error:", error);

        contactMessage.textContent =
            error.message || "تعذر تحميل البريد الإلكتروني. حاول مرة أخرى.";

        button.disabled = false;
        button.textContent = "إظهار البريد الإلكتروني";
    }
}

function displayReport(report, user) {
    detailsContainer.replaceChildren();

    const card = document.createElement("article");
    card.className = "details-card";

    const isLost = report.report_type === "lost";

    const itemHeader = document.createElement("div");
    itemHeader.className = "item-header";

    const itemIcon = createTextElement(
        "div",
        "item-icon",
        getItemEmoji(report.category)
    );

    const itemHeading = document.createElement("div");
    itemHeading.className = "item-heading";

    const badge = createTextElement(
        "span",
        `type-badge ${isLost ? "lost-type" : "found-type"}`,
        isLost ? "غرض مفقود" : "غرض موجود"
    );

    const title = createTextElement(
        "h2",
        "",
        report.title || "غرض بدون اسم"
    );

    itemHeading.append(badge, title);
    itemHeader.append(itemIcon, itemHeading);

    // عرض صورة البلاغ إذا كانت موجودة
    if (report.image_path) {
        const imageSection = document.createElement("section");
        imageSection.className = "details-image-section";

        const image = document.createElement("img");
        image.src = `${API.reports}${report.image_path}`;
        image.alt = `صورة ${report.title || "البلاغ"}`;
        image.className = "details-report-image";
        image.loading = "lazy";

        image.onerror = () => {
            imageSection.remove();
        };

        imageSection.appendChild(image);
        card.appendChild(imageSection);
    }

    const details = document.createElement("div");

    details.append(
        createDetailsSection(
            "التصنيف",
            categories[report.category] || report.category || "أخرى"
        ),
        createDetailsSection(
            "الوصف",
            report.description || "لا يوجد وصف لهذا الغرض."
        ),
        createDetailsSection(
            "الموقع",
            report.location || "غير محدد"
        ),
        createDetailsSection(
            "تاريخ البلاغ",
            report.report_date || "غير محدد"
        )
    );

    card.append(itemHeader, details);

    const contactSection = document.createElement("section");
    contactSection.className = "contact-section";

    const contactTitle = createTextElement(
        "h3",
        "",
        "التواصل مع صاحب البلاغ"
    );

    const contactDescription = createTextElement(
        "p",
        "",
        "يمكنك التواصل مع صاحب البلاغ عبر البريد الإلكتروني."
    );

    contactSection.append(contactTitle, contactDescription);

    if (!user) {
        const loginLink = document.createElement("a");

        loginLink.href = `auth.html?redirect=${encodeURIComponent(
            `details.html?id=${report.id}`
        )}`;

        loginLink.className = "contact-button";
        loginLink.textContent = "تسجيل الدخول";

        contactSection.appendChild(loginLink);

    } else if (
        report.allow_email_contact === true &&
        Number(report.user_id) !== Number(user.id)
    ) {
        const contactMessage = document.createElement("p");
        contactMessage.className = "contact-message";

        const contactButton = document.createElement("button");
        contactButton.type = "button";
        contactButton.className = "contact-button";
        contactButton.textContent = "إظهار البريد الإلكتروني";

        contactButton.addEventListener("click", () => {
            showContactEmail(report.id, contactButton, contactMessage);
        });

        contactSection.append(contactButton, contactMessage);

    } else {
        contactDescription.textContent =
            Number(report.user_id) === Number(user.id)
                ? "هذا بلاغك المنشور."
                : "صاحب البلاغ لا يسمح بالتواصل عبر البريد الإلكتروني.";
    }

    card.appendChild(contactSection);
    detailsContainer.appendChild(card);
}

async function loadReport() {
    const params = new URLSearchParams(window.location.search);
    const reportId = params.get("id");

    if (!reportId) {
        showMessage("لم يتم تحديد البلاغ المطلوب.");
        return;
    }

    try {
        const [reportData, userData] = await Promise.all([
            apiRequest(
                API.reports,
                `/reports/${encodeURIComponent(reportId)}`
            ),
            apiRequest(
                API.users,
                "/me"
            ).catch(error => {
                console.warn("تعذر التحقق من جلسة المستخدم:", error);
                return { authenticated: false };
            })
        ]);

        const report = reportData?.report || reportData;

        if (!report || !report.id) {
            showMessage("هذا البلاغ غير موجود أو لم يعد متاحاً.");
            return;
        }

        if (report.status !== "active") {
            showMessage("هذا البلاغ لم يعد نشطاً.");
            return;
        }

        const user = userData?.authenticated === true
            ? userData.user
            : null;

        displayReport(report, user);

    } catch (error) {
        console.error("Loading report error:", error);

        if (error.message?.includes("404")) {
            showMessage("هذا البلاغ غير موجود أو لم يعد متاحاً.");
            return;
        }

        showMessage(
            "تعذر تحميل تفاصيل البلاغ. تأكدي من تشغيل الخدمات وحاولي مرة أخرى."
        );
    }
}

loadReport();