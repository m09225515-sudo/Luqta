import { API, apiRequest } from "./api.js";

const lostContainer = document.getElementById("lost-reports-container");
const foundContainer = document.getElementById("found-reports-container");

const searchInput = document.getElementById("home-search");
const searchButton = document.getElementById("search-btn");

const favoritesButton = document.getElementById("favorites-toggle");
const favoritesCount = document.getElementById("favorites-count");

let allReports = [];
let showingFavorites = false;

const FAVORITES_KEY = "luqta-favorites";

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

function getFavorites() {
    try {
        const saved = JSON.parse(
            localStorage.getItem(FAVORITES_KEY) || "[]"
        );

        return Array.isArray(saved) ? saved.map(String) : [];
    } catch (error) {
        console.warn("تعذر قراءة المفضلة:", error);
        return [];
    }
}

function saveFavorites(favorites) {
    try {
        localStorage.setItem(
            FAVORITES_KEY,
            JSON.stringify(favorites)
        );
    } catch (error) {
        alert("تعذر حفظ المفضلة في المتصفح.");
    }
}

function updateFavoritesCount() {
    if (favoritesCount) {
        favoritesCount.textContent = getFavorites().length;
    }
}

function createTextElement(tag, className, text) {
    const element = document.createElement(tag);
    element.className = className;
    element.textContent = text || "";
    return element;
}

function createFavoriteButton(report) {
    const button = document.createElement("button");
    button.type = "button";
    button.className = "favorite-button";

    const reportId = String(report.id);

    function updateButton() {
        const isFavorite = getFavorites().includes(reportId);

        button.classList.toggle("is-favorite", isFavorite);
        button.textContent = isFavorite ? "♥" : "♡";
        button.setAttribute(
            "aria-label",
            isFavorite ? "إزالة من المفضلة" : "إضافة إلى المفضلة"
        );
        button.title = isFavorite
            ? "إزالة من المفضلة"
            : "إضافة إلى المفضلة";
    }

    button.addEventListener("click", event => {
        event.preventDefault();
        event.stopPropagation();

        let favorites = getFavorites();
        const wasFavorite = favorites.includes(reportId);

        if (wasFavorite) {
            favorites = favorites.filter(id => id !== reportId);
        } else {
            favorites.push(reportId);
        }

        saveFavorites(favorites);
        updateFavoritesCount();

        alert(
            wasFavorite
                ? "تمت إزالة البلاغ من المفضلة."
                : "تمت إضافة البلاغ إلى المفضلة ❤️"
        );

        if (showingFavorites) {
            searchReports(false);
        } else {
            updateButton();
        }
    });

    updateButton();

    return button;
}

function createReportCard(report) {
    const card = document.createElement("article");
    card.className = "report-card";

    const image = document.createElement("div");
    image.className = "report-image";

    const isLost = report.report_type === "lost";

    image.classList.add(
        isLost ? "phone-image" : "card-image"
    );

    const typeBadge = createTextElement(
        "span",
        `report-type ${isLost ? "lost-type" : "found-type"}`,
        isLost ? "مفقود" : "موجود"
    );

    image.appendChild(typeBadge);
    image.appendChild(createFavoriteButton(report));

    if (report.image_path) {
        const reportImage = document.createElement("img");

        reportImage.src = `${API.reports}${report.image_path}`;
        reportImage.alt = report.title || "صورة الغرض";
        reportImage.className = "report-photo";
        reportImage.loading = "lazy";

        reportImage.onerror = function () {
            reportImage.remove();

            image.appendChild(
                createTextElement(
                    "span",
                    "item-emoji",
                    getItemEmoji(report.category)
                )
            );
        };

        image.appendChild(reportImage);
    } else {
        image.appendChild(
            createTextElement(
                "span",
                "item-emoji",
                getItemEmoji(report.category)
            )
        );
    }

    const info = document.createElement("div");
    info.className = "report-info";

    const meta = document.createElement("div");
    meta.className = "report-meta";

    const category = createTextElement(
        "span",
        "",
        categories[report.category] || report.category || "أخرى"
    );

    const date = createTextElement(
        "span",
        "",
        report.report_date || "تاريخ غير محدد"
    );

    meta.append(category, date);

    const title = createTextElement(
        "h3",
        "",
        report.title || "غرض بدون اسم"
    );

    const description = createTextElement(
        "p",
        "",
        report.description || "لا يوجد وصف لهذا الغرض."
    );

    const location = document.createElement("div");
    location.className = "report-location";

    location.append(
        createTextElement("span", "", "📍"),
        createTextElement(
            "span",
            "",
            report.location || "الموقع غير محدد"
        )
    );

    const link = document.createElement("a");
    link.className = "report-link";
    link.href = `details.html?id=${encodeURIComponent(report.id)}`;
    link.textContent = "عرض التفاصيل ←";

    info.append(meta, title, description, location, link);
    card.append(image, info);

    return card;
}

function displayReports(reports) {
    if (!lostContainer || !foundContainer) return;

    lostContainer.replaceChildren();
    foundContainer.replaceChildren();

    if (showingFavorites && reports.length === 0) {
        const emptyMessage = createTextElement(
            "p",
            "loading-message favorites-empty-message",
            "♡ قائمة المفضلة فارغة حالياً. اضغط على رمز القلب في أي بلاغ لإضافته إلى مفضلتك."
        );

        lostContainer.appendChild(emptyMessage);
        return;
    }

    const lostReports = reports.filter(
        report => report.report_type === "lost"
    );

    const foundReports = reports.filter(
        report => report.report_type === "found"
    );

    if (lostReports.length === 0) {
        lostContainer.appendChild(
            createTextElement(
                "p",
                "loading-message",
                showingFavorites
                    ? "لا توجد بلاغات مفضلة ضمن المفقودات."
                    : "لا توجد بلاغات مفقودات مطابقة حالياً."
            )
        );
    } else {
        lostReports.forEach(report => {
            lostContainer.appendChild(createReportCard(report));
        });
    }

    if (foundReports.length === 0) {
        foundContainer.appendChild(
            createTextElement(
                "p",
                "loading-message",
                showingFavorites
                    ? "لا توجد بلاغات مفضلة ضمن الموجودات."
                    : "لا توجد بلاغات موجودات مطابقة حالياً."
            )
        );
    } else {
        foundReports.forEach(report => {
            foundContainer.appendChild(createReportCard(report));
        });
    }
}

function scrollToSearchResults(reports) {
    const hasLostReports = reports.some(
        report => report.report_type === "lost"
    );

    const targetSection = document.getElementById(
        hasLostReports ? "lost" : "found"
    );

    if (targetSection) {
        targetSection.scrollIntoView({
            behavior: "smooth",
            block: "start"
        });
    }
}

function sortReports(reports) {
    return reports.sort((a, b) => {
        const dateA = a.created_at
            ? new Date(a.created_at).getTime()
            : 0;

        const dateB = b.created_at
            ? new Date(b.created_at).getTime()
            : 0;

        return dateB - dateA;
    });
}

async function loadReports() {
    if (!lostContainer || !foundContainer) return;

    try {
        const data = await apiRequest(
            API.reports,
            "/reports"
        );

        allReports = (data?.reports || []).filter(
            report => report.status === "active"
        );

        allReports = sortReports(allReports);

        updateFavoritesCount();
        displayReports(allReports);

    } catch (error) {
        console.error("Error loading reports:", error);

        const errorMessage =
            "تعذر تحميل البلاغات. تأكدي من تشغيل خدمة البلاغات والاتصال بالخادم.";

        lostContainer.textContent = errorMessage;
        foundContainer.textContent = errorMessage;
    }
}

function searchReports(shouldScroll = false) {
    if (!searchInput) return;

    const searchText = searchInput.value.trim().toLowerCase();
    const favoriteIds = getFavorites();

    let filteredReports = showingFavorites
        ? allReports.filter(report =>
            favoriteIds.includes(String(report.id))
        )
        : [...allReports];

    if (searchText) {
        filteredReports = filteredReports.filter(report => {
            const searchableText = [
                report.title,
                report.description,
                report.location,
                categories[report.category],
                report.category
            ].join(" ").toLowerCase();

            return searchableText.includes(searchText);
        });
    }

    displayReports(filteredReports);

    if (shouldScroll) {
        scrollToSearchResults(filteredReports);
    }
}

if (favoritesButton) {
    favoritesButton.addEventListener("click", () => {
        showingFavorites = !showingFavorites;

        favoritesButton.classList.toggle(
            "active",
            showingFavorites
        );

        favoritesButton.setAttribute(
            "aria-pressed",
            String(showingFavorites)
        );

        const label = favoritesButton.querySelector(
            ".favorites-label"
        );

        if (label) {
            label.textContent = showingFavorites
                ? "عرض كل البلاغات"
                : "المفضلة";
        }

        searchReports(true);
    });
}

if (searchButton) {
    searchButton.addEventListener("click", () => {
        searchReports(true);
    });
}

if (searchInput) {
    searchInput.addEventListener("input", () => {
        searchReports(false);
    });

    searchInput.addEventListener("keydown", event => {
        if (event.key === "Enter") {
            event.preventDefault();
            searchReports(true);
        }
    });
}

const themeToggle = document.getElementById("theme-toggle");
const themeIcon = document.getElementById("theme-icon");

const THEME_KEY = "luqta-theme";

function applyTheme(theme) {
    const selectedTheme = theme === "dark" ? "dark" : "light";

    document.documentElement.setAttribute(
        "data-theme",
        selectedTheme
    );

    if (themeIcon) {
        themeIcon.textContent =
            selectedTheme === "dark" ? "☀" : "☾";
    }

    if (themeToggle) {
        themeToggle.setAttribute(
            "aria-label",
            selectedTheme === "dark"
                ? "تفعيل الوضع الفاتح"
                : "تفعيل الوضع الداكن"
        );

        themeToggle.setAttribute(
            "title",
            selectedTheme === "dark"
                ? "الوضع الفاتح"
                : "الوضع الداكن"
        );
    }
}

function getSavedTheme() {
    try {
        return localStorage.getItem(THEME_KEY) || "light";
    } catch (error) {
        console.warn("تعذر قراءة الوضع المحفوظ:", error);
        return "light";
    }
}

function saveTheme(theme) {
    try {
        localStorage.setItem(THEME_KEY, theme);
    } catch (error) {
        console.warn("تعذر حفظ الوضع:", error);
    }
}

applyTheme(getSavedTheme());

if (themeToggle) {
    themeToggle.addEventListener("click", event => {
        event.preventDefault();

        const currentTheme =
            document.documentElement.getAttribute("data-theme") || "light";

        const newTheme =
            currentTheme === "dark" ? "light" : "dark";

        applyTheme(newTheme);
        saveTheme(newTheme);
    });
}

updateFavoritesCount();
loadReports();