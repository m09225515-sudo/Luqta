
import { API, apiRequest } from "./api.js";

const loadMatchesButton = document.getElementById("load-matches-btn");
const matchingResults = document.getElementById("matching-results");

function createTextElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text || "";
    return element;
}

function createMatchCard(match) {
    const card = document.createElement("article");
    card.className = "report-card";

    const heading = createTextElement(
        "h3",
        "",
        `${match.lost_report.title} ↔ ${match.found_report.title}`
    );

    const score = createTextElement(
        "p",
        "",
        `نسبة التشابه: ${match.similarity_score}%`
    );

    const lostLocation = createTextElement(
        "p",
        "",
        `المفقود: ${match.lost_report.location || "غير محدد"}`
    );

    const foundLocation = createTextElement(
        "p",
        "",
        `الموجود: ${match.found_report.location || "غير محدد"}`
    );

    const reasons = createTextElement(
        "p",
        "",
        `أسباب التشابه: ${match.reasons.join("، ")}`
    );

    const lostLink = document.createElement("a");
    lostLink.className = "report-link";
    lostLink.href = `details.html?id=${encodeURIComponent(match.lost_report.id)}`;
    lostLink.textContent = "عرض البلاغ المفقود";

    const foundLink = document.createElement("a");
    foundLink.className = "report-link";
    foundLink.href = `details.html?id=${encodeURIComponent(match.found_report.id)}`;
    foundLink.textContent = "عرض البلاغ الموجود";

    card.append(
        heading,
        score,
        lostLocation,
        foundLocation,
        reasons,
        lostLink,
        foundLink
    );

    return card;
}

async function loadMatches() {
    if (!matchingResults || !loadMatchesButton) return;

    loadMatchesButton.disabled = true;
    matchingResults.replaceChildren(
        createTextElement("p", "loading-message", "جاري البحث عن المطابقات...")
    );

    try {
        const data = await apiRequest(
            API.matching,
            "/matches"
        );

        matchingResults.replaceChildren();

        if (!data.matches || data.matches.length === 0) {
            matchingResults.appendChild(
                createTextElement(
                    "p",
                    "loading-message",
                    "لم يتم العثور على مطابقات حالياً."
                )
            );
            return;
        }

        const total = createTextElement(
            "p",
            "loading-message",
            `تم العثور على ${data.total_matches} مطابقة.`
        );

        matchingResults.appendChild(total);

        data.matches.forEach(match => {
            matchingResults.appendChild(createMatchCard(match));
        });

    } catch (error) {
        console.error("Matching error:", error);

        matchingResults.replaceChildren(
            createTextElement(
                "p",
                "error-message",
                "تعذر تحميل المطابقات. تأكد من تشغيل الخدمات وحاول مرة أخرى."
            )
        );
    } finally {
        loadMatchesButton.disabled = false;
    }
}

if (loadMatchesButton) {
    loadMatchesButton.addEventListener("click", loadMatches);
}
