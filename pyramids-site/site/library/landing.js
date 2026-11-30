function startPyramidsGuide() {
    "use strict";
    /*
    ==================================================
    INTEGRATION WITH THE EXISTING FTS GUIDE
    Cursor must connect window.FTSGuide to the existing
    application functions and existing content.
    Supported adapter methods:
    FTSGuide.openStation(id, language, mode)
    FTSGuide.openSection(section, language)
    FTSGuide.getAudioTracks(stationId, language)
    FTSGuide.getVerifiedStations()
    FTSGuide.getVerifiedFacilities(type)
    FTSGuide.getVerifiedShuttleRoutes()
    FTSGuide.setLanguage(language)
    FTSGuide.setTourMode(mode)
    No new database or backend is required.
    ==================================================
    */
    const $ = id => document.getElementById(id);
    const adapter = () => window.FTSGuide || {};
    const refreshIcons = () => {
        try { if (window.lucide) lucide.createIcons(); } catch {}
    };
    window.addEventListener("load", () => { refreshIcons(); setTimeout(refreshIcons, 800); });
    function readStorage(key, fallback) {
        try {
            return JSON.parse(localStorage.getItem(key))
                   ?? fallback;
        } catch {
            return fallback;
        }
    }
    function saveStorage(key, value) {
        try {
            localStorage.setItem(key, JSON.stringify(value));
        } catch {}
    }
    const state = {
        language: readStorage("fts-language", "ar"),
        mode: readStorage("fts-mode", "classic"),
        selected: readStorage("fts-selected", "gate"),
        completed: readStorage("fts-completed", []),
        track: null
    };
    try { const tl = localStorage.getItem("fts-textlang"); if (["ar","en","de","fr","es","it","ru"].includes(tl)) state.language = tl; } catch {}
    if (!["ar","en","de","fr","es","it","ru"].includes(state.language)) {
        state.language = "en";
    }
    if (!Array.isArray(state.completed)) {
        state.completed = [];
    }
    if (!["express","classic","explorer"].includes(state.mode)) state.mode = "classic";
    if (typeof state.selected !== "string") state.selected = "gate";
    const isArabic = () => state.language === "ar";
    let TRD = {};
    fetch("data/tr.json").then(r => r.json()).then(j => { TRD = j; try { renderLanguage(); } catch {} }).catch(() => {});
    const bi = (en, ar) => isArabic() ? ar : ((TRD[state.language] && TRD[state.language][en]) || en);
    const escapeHtml = value =>
        String(value ?? "").replace(/[&<>"']/g, c => ({
            "&": "&amp;",
            "<": "&lt;",
            ">": "&gt;",
            '"': "&quot;",
            "'": "&#39;"
        }[c]));
    
    const photos = { panorama: "img/panorama.jpg" };
    
    /*
    Existing licensed station photos can be supplied
    as window.FTSGuideImages before this script runs.
    Generic photos below represent the Giza plateau,
    not exact station views.
    */
    const stations = [
        {
            id: "gate", sec: "pre_arrival",
            n: 1,
            en: "Visitors' Center",
            ar: "مركز الزوار",
            descEn: "Begin your journey into ancient Egypt.",
            descAr: "بداية رحلتك عبر تاريخ مصر القديمة.",
            count: 11,
            icon: "building-2",
            coordinates: [29.9662765,31.1136316] // OpenStreetMap node 11431849132 "Visitor Center"
        },
        {
            id: "panorama", sec: "panorama",
            n: 2,
            en: "Panorama Viewpoint",
            ar: "محطة البانوراما",
            descEn: "The engineering secrets of the pyramids.",
            descAr: "أسرار بناء الأهرامات وهندستها.",
            count: 13,
            image: photos.panorama,
            coordinates: [29.9730012,31.1196261] // OpenStreetMap node 5216248042 "Panorama"
        },
        {
            id: "menkaure", sec: "menkaure",
            n: 3,
            en: "Pyramid of Menkaure",
            ar: "هرم منقرع",
            descEn: "Red granite and the lost royal sarcophagus.",
            descAr: "الجرانيت الأحمر وقصة التابوت المفقود.",
            count: 10,
            image: "img/menkaure.jpg",
            coordinates: [29.9725,31.1283]
        },
        {
            id: "khufu", sec: "khufu",
            n: 4,
            en: "The Great Pyramid",
            ar: "هرم خوفو الأكبر",
            descEn: "Ancient wonders and modern discoveries.",
            descAr: "عجائب العالم القديم والاكتشافات الحديثة.",
            count: 26,
            image: "img/khufu.jpg",
            coordinates: [29.9792,31.1342]
        },
        {
            id: "khafre", sec: "khafre",
            n: 5,
            en: "Pyramid of Khafre",
            ar: "هرم خفرع",
            descEn: "Royal power and original limestone casing.",
            descAr: "الملكية والكسوة الحجرية الأصلية.",
            count: 13,
            image: "img/khafre.jpg",
            coordinates: [29.9761,31.1307]
        },
        {
            id: "sphinx", sec: "sphinx",
            n: 6,
            en: "The Great Sphinx",
            ar: "أبو الهول ومعبد الوادي",
            descEn: "The guardian of Giza and its mysteries.",
            descAr: "حارس الأهرامات وقصصه وألغازه.",
            count: 18,
            image: "img/sphinx.jpg",
            coordinates: [29.9753,31.1376]
        },
        {
            id: "return", sec: "return",
            n: 7,
            en: "Return to Visitors' Center",
            ar: "العودة لمركز الزوار",
            descEn: "Complete your journey and find your driver.",
            descAr: "اختتم رحلتك وعد إلى نقطة الالتقاء.",
            count: 1,
            icon: "bus-front",
            coordinates: null
        }
    ];
    const expressStops = [
        "gate", "panorama", "khufu", "sphinx", "return"
    ];
    const currentStations = () =>
        state.mode === "express"
        ? stations.filter(s => expressStops.includes(s.id))
        : stations;
    const stationName = station => bi(station.en,station.ar);
    const copy = {
        eyebrow: ["YOUR JOURNEY THROUGH HISTORY",
                  "رحلتك عبر آلاف السنين"],
        heroTitle: ["Discover the Giza Pyramids",
                    "اكتشف أهرامات الجيزة"],
        heroDescription: [
            "Explore ancient Egypt at your own pace. Extraordinary stories, ancient mysteries and a smarter way to experience Giza.",
            "استكشف مصر القديمة بطريقتك الخاصة. قصص استثنائية وأسرار تاريخية وتجربة سياحية ذكية."
        ],
        start: ["Start your adventure","ابدأ مغامرتك"],
        viewMap: ["View map","شاهد الخريطة"],
        stops: ["Tour stops","محطات الجولة"],
        stories: ["Recordings","تسجيلات"],
        years: ["Kids adventures","مغامرات الأطفال"],
        yourExperience: ["YOUR EXPERIENCE","تجربتك الخاصة"],
        chooseTour: ["Choose your tour","اختر جولتك"],
        express: ["Express","جولة سريعة"],
        classic: ["Classic","جولة كلاسيكية"],
        explorer: ["Explorer","جولة متعمقة"],
        durationNotice: [
            "Suggested visit durations, excluding unexpected delays.",
            "مدد الزيارة تقديرية ولا تشمل التأخيرات غير المتوقعة."
        ],
        exploreMap: ["Explore the plateau","استكشف الهضبة"],
        monuments: ["Monuments","المعالم"],
        shuttle: ["Shuttle","الأتوبيسات"],
        wc: ["Restrooms","دورات المياه"],
        familyAdv: ["FAMILY ADVENTURE","مغامرة عائلية"],
        travelConf: ["TRAVEL WITH CONFIDENCE","سافر بثقة"],
        exploreWord: ["EXPLORE","استكشف"],
        atm: ["ATM","ماكينة صراف"],
        cafes: ["Cafes","الكافيهات"],
        location: ["My location","موقعي الحالي"],
        restrooms: ["Restrooms","دورات المياه"],
        returnGate: ["Station 7: return","المحطة 7: العودة"],
        mapNotice: [
            "Monument positions are checked against Wikidata and OpenStreetMap. This is a sightseeing overview, not a navigation map: visitor routes, gates and facilities are not shown until verified.",
            "مواقع المعالم مطابقة لبيانات ويكيداتا وOpenStreetMap. هذه خريطة تعريفية وليست للملاحة: لا تظهر المسارات والبوابات والخدمات إلا بعد التحقق منها."
        ],
        progress: ["Your journey","تقدم جولتك"],
        continueTour: ["Continue exploring","استكمل جولتك"],
        quickAccess: ["Quick access","وصول سريع"],
        audioGuide: ["Audio guide","الدليل الصوتي"],
        audioDescription: [
            "Explore historical stories and discoveries.",
            "استمع إلى القصص والاكتشافات التاريخية."
        ],
        visitorTips: ["Visitor tips","نصائح الزائر"],
        tipsDescription: [
            "Useful advice for a comfortable visit.",
            "نصائح عملية لزيارة مريحة."
        ],
        insidePyramids: ["Content status","حالة المحتوى"],
        interiorDescription: [
            "",
            "استكشف الحجرات والهندسة القديمة."
        ],
        tickets: ["Tickets","التذاكر"],
        photo: ["Photo spots","نقاط التصوير"],
        ticketDescription: [
            "Understand admission and optional visits.",
            "تعرف على تذاكر الدخول والزيارات الإضافية."
        ],
        discover: ["DISCOVER ANCIENT EGYPT","اكتشف مصر القديمة"],
        tourStations: ["Your tour stations","محطات جولتك"],
        kidsTitle: ["Little Pharaohs","الفراعنة الصغار"],
        kidsDescription: [
            "Join Tamim and Tamara on ten exciting adventures. Solve mysteries, collect stamps and become a Little Pharaoh!",
            "انضم إلى تميم وتمارا في عشر مغامرات شيقة، وحل الألغاز واجمع الأختام لتصبح فرعونًا صغيرًا!"
        ],
        kidsStart: ["Start adventure","ابدأ المغامرة"],
        needHelp: ["How can we help?","كيف نساعدك؟"],
        emergency: ["Emergency assistance","مساعدة الطوارئ"],
        explore: ["Explore","استكشف"],
        audio: ["Audio","الصوت"],
        facilities: ["Facilities","الخدمات"],
        kids: ["Kids","الأطفال"],
        help: ["Help","المساعدة"]
    };
    let toastTimer;
    function notify(message) {
        clearTimeout(toastTimer);
        $("toast").textContent = message;
        $("toast").classList.remove("hidden");
        toastTimer = setTimeout(() => {
            $("toast").classList.add("hidden");
        }, 3500);
    }
    function scrollToSection(id) {
        $(id)?.scrollIntoView({
            behavior: matchMedia("(prefers-reduced-motion: reduce)").matches
                     ? "auto" : "smooth",
            block: "start"
        });
    }
    function stopCount(s) {
        if (!TOURS) return s.count;
        const g = tourItems(state.mode).find(x => x.stop === s.id);
        return g ? g.ids.length : 0;
    }
    function renderStations() {
        if (!$("stationList")) return;
        $("stationList").innerHTML =
            currentStations().map(s => {
                const image =
                    window.FTSGuideImages?.[s.id] || s.image;
                const cover = image
                    ? `<img src="${escapeHtml(image)}"
                            alt="${escapeHtml(stationName(s))}"
                            loading="lazy">`
                    : `<div style="height:100%;display:grid;
                         place-items:center;color:#B8500C">
                         <i data-lucide="${s.icon || "landmark"}"></i>
                       </div>`;
                const complete = state.completed.includes(s.id);
                return `
                    <button class="station-card
                      ${state.selected === s.id ? "selected" : ""}"
                      data-station="${s.id}">
                        <div class="station-image">
                            ${cover}
                            <span class="station-number">
                                ${s.n}
                            </span>
                        </div>
                        <div class="station-info">
                            <h3>${escapeHtml(stationName(s))}</h3>
                            <p>${escapeHtml(bi(s.descEn,s.descAr))}</p>
                            <div class="station-meta">
                                <i data-lucide="book-open"
                                   style="width:14px"></i>
                                ${stopCount(s)}
                                ${bi("recordings in this tour","تسجيلًا في هذه الجولة")}
                            </div>
                            ${complete
                              ? `<span class="completed-tag">
                                   ${bi("Visited","تمت الزيارة")}
                                 </span>`
                              : ""}
                        </div>
                        <div class="station-chevron">
                            <i data-lucide="${
                               isArabic() ? "chevron-left" :
                                            "chevron-right"}"></i>
                        </div>
                    </button>`;
            }).join("");
        refreshIcons();
    }
    function renderProgress() {
        const visible = currentStations();
        const count = visible.filter(
            s => state.completed.includes(s.id)
        ).length;
        $("progressText").textContent =
            `${count} / ${visible.length}`;
        $("progressFill").style.width =
            `${100 * count / visible.length}%`;
    }
    let TOURS = null, AUDX = {}, DREC = {}, DUR = {};
    Promise.all([
        fetch("data/tours.json").then(r => r.json()),
        fetch("i18n/audio.json").then(r => r.json()),
        fetch("data.json").then(r => r.json()),
        fetch("data/durations.json").then(r => r.json())
    ]).then(([t,a,d,du]) => {
        TOURS = t; AUDX = a; DUR = du;
        d.records.forEach(r => { DREC[r.id] = r; });
        renderModes(); renderStations();
    }).catch(() => {});
    const MODE_META = {
        express: {icon:"zap", en:"Express", ar:"جولة سريعة", t:[90,120,"m"],
            bestEn:"Short on time: the essentials of the Panorama, the Great Pyramid and the Sphinx.",
            bestAr:"لمن وقته محدود: أهم ما في محطة البانوراما وهرم خوفو وأبي الهول."},
        classic: {icon:"compass", en:"Classic", ar:"جولة كلاسيكية", t:[3,4,"h"],
            bestEn:"For most visitors: all seven stops, selected stories and practical tips.",
            bestAr:"مناسبة لمعظم الزوار: المحطات السبع مع قصص مختارة ونصائح عملية."},
        explorer: {icon:"binoculars", en:"Explorer", ar:"جولة متعمقة", t:[5,6,"h"],
            bestEn:"For history lovers: the main stories plus the secrets and discoveries.",
            bestAr:"لمحبي التاريخ: المكتبة الكاملة من القصص بترتيب مسار الزيارة."}
    };
    const audioLang = () => ["ar","en","de","fr","es"].includes(state.language) ? state.language : "en";
    function tourItems(mode) {
        const t = TOURS && TOURS[mode]; if (!t) return [];
        const L = audioLang();
        return t.groups.map(g => ({
            stop: g.stop,
            ids: g.ids.filter(i => AUDX[i] && AUDX[i][L])
        }));
    }
    const minsOf = ids => Math.round(ids.reduce((a,i) => a + ((DUR[i] && DUR[i][audioLang()]) || 0), 0) / 60);
    function visitTime(m) {
        const [a,b,u] = m.t, l = state.language;
        if (l === "ar") return `من ${a} إلى ${b} ${u==="m" ? "دقيقة" : (b<=10 ? "ساعات" : "ساعة")}`;
        if (l === "de") return `${a} bis ${b} ${u==="m" ? "Min." : "Std."}`;
        if (l === "fr") return `${a} à ${b} ${u==="m" ? "min" : "h"}`;
        return `${a}–${b} ${u==="m" ? "min" : "hours"}`;
    }
    const stopLabel = id => {
        if (id === "tips") return bi("Visitor tips","نصائح الزائر الذكي");
        const st = stations.find(s => s.id === id);
        return st ? stationName(st) : id;
    };
    function renderModes() {
        const box = $("tourModes"), plan = $("tourPlan"), lead = $("tourLead");
        if (!box) return;
        lead.textContent = bi("Pick the time you have. Each tour is a ready-made playlist along the route, and you can switch at any time.",
            "اختر الوقت المتاح لديك. كل جولة قائمة استماع جاهزة على طول المسار، ويمكنك التغيير في أي وقت.");
        box.innerHTML = Object.keys(MODE_META).map(k => {
            const m = MODE_META[k];
            const items = tourItems(k);
            const n = items.reduce((a,g) => a + g.ids.length, 0);
            const sel = k === state.mode;
            return `<button class="mode-card ${sel ? "active" : ""}" data-mode="${k}"
                        role="radio" aria-checked="${sel}" aria-pressed="${sel}">
                    <i data-lucide="${m.icon}"></i>
                    <strong>${bi(m.en, m.ar)}</strong>
                    <span class="mode-lab">${bi("Visit","الزيارة")}</span>
                    <span class="mode-time" dir="auto">${visitTime(m)}</span>
                    ${TOURS ? `<span class="mode-lab">${bi("Listening","الاستماع")}</span><span class="mode-time" dir="auto">${bi("about","حوالي")} ${minsOf(items.flatMap(g => g.ids))} ${bi("min","دقيقة")}</span>` : ""}
                </button>`;
        }).join("");
        const m = MODE_META[state.mode];
        document.body.classList.toggle("no-track", !state.track);
        $("playerTitle").textContent = state.track ? $("playerTitle").textContent : "FTS Audio Guide · " + bi(m.en, m.ar);
        if (!TOURS) { plan.innerHTML = ""; refreshIcons(); return; }
        const items = tourItems(state.mode);
        const all = items.flatMap(g => g.ids);
        const noAudioNote = "" ? "" :
            `<p class="plan-note">${bi("Audio in this language is not available yet. The tour plays in English.","")}</p>`;
        const deNote = "";
        const frNote = "";
        const esNote = "";
        plan.innerHTML = `
            <div class="plan-card">
                <h3>${bi(m.en, m.ar)}</h3>
                <p>${bi(m.bestEn, m.bestAr)}</p>
                <div class="plan-stats">
                    <span><b>${all.length}</b> ${bi("recordings","تسجيل")}</span>
                    <span>${bi("about","حوالي")} <b>${minsOf(all)}</b> ${bi("min of listening","دقيقة استماع")}</span>
                    <span>${bi("visit","الزيارة")}: <b dir="auto">${visitTime(m)}</b></span>
                </div>
                <p class="plan-hint">${bi("Tap a stop for details, services and its recordings.","اضغط على أي محطة لمعرفة التفاصيل والخدمات وتسجيلاتها.")}</p>
                <ol class="plan-stops">
                    ${items.filter(g => g.ids.length).map((g,i) => `
                    <li class="plan-stop" data-station="${g.stop}" role="button" tabindex="0"><span class="plan-n">${i+1}</span>
                        <span class="plan-name">${escapeHtml(stopLabel(g.stop))}</span>
                        <span class="plan-c"><span>${g.ids.length} ${bi("rec.","تسجيل")}</span> <span class="plan-sep">|</span> <span>${minsOf(g.ids)} ${bi("min","دقيقة")}</span></span><i class="plan-chev" aria-hidden="true"></i></li>`).join("")}
                </ol>
                <button class="btn btn-gold btn-full" id="startTourBtn" data-starttour="1">
                    <i data-lucide="headphones"></i> ${bi("Start this tour","ابدأ هذه الجولة")}
                </button>
                ${noAudioNote}${deNote}${frNote}${esNote}
                <p class="plan-note">${bi("Visit times are planning estimates and depend on crowds, transport, breaks and extra tickets.",
                    "أوقات الزيارة تقديرية وتتأثر بالزحام والنقل وفترات الراحة والتذاكر الإضافية.")}</p>
            </div>` + libraryBlock();
        refreshIcons();
    }
    function libraryBlock() {
        if (!TOURS) return "";
        const ids = tourItems("library").flatMap(g => g.ids);
        return `<a class="lib-card" href="reader.html#/tour/library" data-libl="1">
            <i data-lucide="book-open"></i>
            <span><strong>${bi("Complete library","المكتبة الكاملة")}</strong>
            <small>${ids.length} ${bi("recordings","تسجيل")} · ${bi("about","حوالي")} ${minsOf(ids)} ${bi("min of listening, in route order. Pick any story.","دقيقة استماع بترتيب المسار. اختر أي قصة.")}</small></span></a>`;
    }
    function startTour() {
        try { localStorage.setItem("fts-textlang", state.language); } catch {}
        location.href = "reader.html#/tour/" + state.mode;
    }
    const helpItems = [
        ["water","droplet","Drinking water","مياه الشرب"],
        ["shuttle","bus","Shuttle bus","الأتوبيسات"],
        ["rides","compass","Horse & camel","الخيل والجمال"],
        ["photography","camera","Photography","التصوير"],
        ["driver","car-front","Find my driver","العثور على السائق"],
        ["accessibility","accessibility","Accessibility","سهولة الوصول"],
        ["assistance","shield-check","Tourist help","مساعدة سياحية"],
        ["tickets","ticket","Extra tickets","تذاكر إضافية"],
        ["enter","door-open","Entering the pyramids","دخول الأهرامات"],
        ["offers","hand","Avoiding unwanted offers","تجنب العروض غير المرغوبة"],
        ["shop","shopping-bag","Shopping and tipping","التسوق والإكرامية"],
        ["heat","sun","Heat and hydration","الحرارة وشرب الماء"],
        ["visitkids","baby","Visiting with children","الزيارة مع الأطفال"],
        ["seniors","users","Visiting with seniors","الزيارة مع كبار السن"],
        ["aid","heart-pulse","First aid","الإسعافات الأولية"],
        ["ftscontact","phone","Contact FTS Travels","التواصل مع FTS Travels"]
    ];
    function renderHelp() {
        $("helpGrid").innerHTML = [["tips","lightbulb","Travel tips","نصائح السفر"]].concat(helpItems.filter(item => item[0] === "ftscontact")).map(item => `
            <button class="btn btn-light btn-full" style="margin-top:12px" data-open="${item[0]}">
                <i data-lucide="${item[1]}"></i>
                <span>${bi(item[2],item[3])}</span>
            </button>
        `).join("");
        refreshIcons();
    }
    function updateMapNote() {
        const n = $("mapNote");
        if (n) n.textContent = bi(
            "Restroom, café, ATM and photo-spot points come from OpenStreetMap and are not verified on site. Shuttle routes, first aid, shopping and rides have no sourced locations yet.",
            "نقاط دورات المياه والكافيهات والصراف والتصوير من OpenStreetMap ولم يتم التحقق منها في الموقع. لا توجد مواقع مؤكدة للأتوبيسات والإسعاف والتسوق والركوب بعد.");
    }
    function updateMapPending() {
        const p = $("mapPending");
        if (p) p.textContent = bi("Not on the map yet (no source): Equestrian District, King Khufu's Center, 9 Pyramids Lounge, first aid points.","ليست على الخريطة بعد (بدون مصدر): الحي الفروسي، مركز الملك خوفو، 9 Pyramids Lounge، نقاط الإسعاف.");
    }
    const STAT = new WeakMap();
    function staticTranslate() {
        const lang = state.language, D = TRD[lang] || {};
        const w = document.createTreeWalker(document.body, NodeFilter.SHOW_TEXT);
        let nd;
        while ((nd = w.nextNode())) {
            const p = nd.parentElement;
            if (!p || /^(SCRIPT|STYLE)$/.test(p.tagName) || p.closest("[data-t],#detailSheet,#sheetContent")) continue;
            if (!STAT.has(nd)) { const t = nd.textContent.trim(); if (!t) continue; STAT.set(nd, [nd.textContent, t]); }
            const [orig, en] = STAT.get(nd);
            if (isArabic()) { nd.textContent = orig; continue; }
            const tr = D[en];
            nd.textContent = tr ? orig.replace(en, tr) : orig;
        }
    }

    const FOOT = {
        ar: ["موثوق به من آلاف المسافرين حول العالم.","الاعتمادات","اعتمادات الصور","قد يتم اقتصاص الصور لتناسب الشاشة.","صور المحطات تحمل اعتمادها الخاص داخل لوحة كل محطة.","بيانات الخريطة"],
        en: ["Trusted by thousands of travelers worldwide.","Credits","Image credits","Images may be cropped for screen layout.","Stop photos carry their own credit inside each stop panel.","Map data"],
        de: ["Das Vertrauen tausender Reisender weltweit.","Bildnachweise","Bildnachweise","Bilder können für die Bildschirmdarstellung zugeschnitten sein.","Die Fotos der Stationen tragen ihren eigenen Nachweis im jeweiligen Stationsfenster.","Kartendaten"],
        fr: ["La confiance de milliers de voyageurs dans le monde entier.","Crédits","Crédits photos","Les images peuvent être recadrées pour l'écran.","Les photos des étapes portent leur propre crédit dans le panneau de chaque étape.","Données cartographiques"],
        es: ["La confianza de miles de viajeros de todo el mundo.","Créditos","Créditos de las imágenes","Las imágenes pueden recortarse para ajustarse a la pantalla.","Las fotos de las paradas llevan su propio crédito en el panel de cada parada.","Datos del mapa"],
        it: ["La fiducia di migliaia di viaggiatori in tutto il mondo.","Crediti","Crediti delle immagini","Le immagini possono essere ritagliate per adattarsi allo schermo.","Le foto delle tappe riportano il proprio credito nel pannello di ciascuna tappa.","Dati della mappa"],
        ru: ["Нам доверяют тысячи путешественников по всему миру.","Авторские права","Авторы изображений","Изображения могут быть обрезаны под экран.","Фотографии остановок содержат указание автора в окне каждой остановки.","Данные карты"]
    };
    const TRIPS = [
        {url:"https://www.getyourguide.com/cairo-l92/cairo-national-museum-of-egyptian-civilization-qr-tickets-t1542956/", img:"img/trip-nmec.jpg"},
        {url:"https://www.getyourguide.com/cairo-l92/cairo-citadel-of-salahdin-mohamed-ali-mosque-qr-ticket-t1539167/", img:"img/trip-citadel.jpg"}
    ];
    const TT = {
        en: {nav:"More trips", label:"FROM FTS TRAVELS", h:"More trips", cta:"Book now", info:"QR ticket · Skip the ticket line · Free cancellation up to 24 hours before",
             t:["National Museum of Egyptian Civilization QR Tickets","Citadel of Salah El Din & Mohamed Ali Mosque QR Ticket"],
             d:["Discover the history of Egyptian civilization, including the royal mummies display.","Visit the Citadel of Salah El Din and the Mohamed Ali Mosque in Cairo with an online QR ticket."]},
        ar: {nav:"رحلات أخرى", label:"من FTS TRAVELS", h:"رحلات أخرى", cta:"احجز الآن", info:"تذكرة QR · تجاوز طابور التذاكر · إلغاء مجاني حتى 24 ساعة قبل الموعد",
             t:["تذاكر QR للمتحف القومي للحضارة المصرية","تذكرة QR لقلعة صلاح الدين ومسجد محمد علي"],
             d:["اكتشف تاريخ الحضارة المصرية، مع عرض المومياوات الملكية.","زر قلعة صلاح الدين ومسجد محمد علي في القاهرة بتذكرة QR إلكترونية."]},
        de: {nav:"Weitere Touren", label:"VON FTS TRAVELS", h:"Weitere Touren", cta:"Jetzt buchen", info:"QR-Ticket · Ohne Anstehen · Kostenlos stornierbar bis 24 Stunden vorher",
             t:["QR-Tickets für das Nationalmuseum der Ägyptischen Zivilisation","QR-Ticket für die Saladin-Zitadelle und die Muhammad-Ali-Moschee"],
             d:["Entdecken Sie die Geschichte der ägyptischen Zivilisation, einschließlich der Ausstellung der königlichen Mumien.","Besuchen Sie die Saladin-Zitadelle und die Muhammad-Ali-Moschee in Kairo mit einem Online-QR-Ticket."]},
        fr: {nav:"Autres excursions", label:"DE FTS TRAVELS", h:"Autres excursions", cta:"Réserver", info:"Billet QR · Coupe-file · Annulation gratuite jusqu'à 24 heures avant",
             t:["Billets QR pour le Musée national de la civilisation égyptienne","Billet QR pour la Citadelle de Saladin et la mosquée Mohamed Ali"],
             d:["Découvrez l'histoire de la civilisation égyptienne, avec l'exposition des momies royales.","Visitez la Citadelle de Saladin et la mosquée Mohamed Ali au Caire avec un billet QR en ligne."]},
        es: {nav:"Más excursiones", label:"DE FTS TRAVELS", h:"Más excursiones", cta:"Reservar ahora", info:"Entrada QR · Sin colas en taquilla · Cancelación gratuita hasta 24 horas antes",
             t:["Entradas QR del Museo Nacional de la Civilización Egipcia","Entrada QR de la Ciudadela de Saladino y la mezquita de Mohamed Alí"],
             d:["Descubra la historia de la civilización egipcia, con la exposición de las momias reales.","Visite la Ciudadela de Saladino y la mezquita de Mohamed Alí en El Cairo con una entrada QR en línea."]},
        it: {nav:"Altre escursioni", label:"DA FTS TRAVELS", h:"Altre escursioni", cta:"Prenota ora", info:"Biglietto QR · Salta la fila · Cancellazione gratuita fino a 24 ore prima",
             t:["Biglietti QR per il Museo Nazionale della Civiltà Egizia","Biglietto QR per la Cittadella di Saladino e la Moschea di Muhammad Ali"],
             d:["Scopra la storia della civiltà egizia, con l'esposizione delle mummie reali.","Visiti la Cittadella di Saladino e la Moschea di Muhammad Ali al Cairo con un biglietto QR online."]},
        ru: {nav:"Другие экскурсии", label:"ОТ FTS TRAVELS", h:"Другие экскурсии", cta:"Забронировать", info:"QR-билет · Без очереди в кассу · Бесплатная отмена за 24 часа",
             t:["QR-билеты в Национальный музей египетской цивилизации","QR-билет в Цитадель Саладина и мечеть Мухаммеда Али"],
             d:["Узнайте историю египетской цивилизации, включая экспозицию царских мумий.","Посетите Цитадель Саладина и мечеть Мухаммеда Али в Каире с онлайн QR-билетом."]}
    };
    function renderTrips() {
        const f = TT[state.language] || TT.en;
        const set = (id, v) => { const e = document.getElementById(id); if (e) e.textContent = v; };
        set("navTripsLbl", f.nav); set("mtLabel", f.label); set("mtH", f.h);
        const list = document.getElementById("mtList");
        if (!list) return;
        list.innerHTML = TRIPS.map((t, i) => `<a class="mt-card" href="${t.url}" target="_blank" rel="noopener noreferrer">
            <img class="mt-img" src="${t.img}" alt="" width="76" height="76" loading="lazy">
            <div class="mt-body"><h3>${escapeHtml(f.t[i])}</h3><p>${escapeHtml(f.d[i])}</p><small>${escapeHtml(f.info)}</small>
            <span class="btn btn-dark mt-cta">${escapeHtml(f.cta)}</span></div></a>`).join("");
    }
    function renderFooter() {
        const f = FOOT[state.language] || FOOT.en;
        const t = document.getElementById("ffTag"), c = document.getElementById("ffCredits");
        if (t) t.textContent = f[0];
        if (c) c.textContent = f[1];
    }
    function showCredits() {
        const f = FOOT[state.language] || FOOT.en;
        const L = (u, x) => `<a href="${u}" target="_blank" rel="noopener noreferrer">${x}</a>`;
        showSheet(f[1], `<div class="sheet-text" dir="${isArabic() ? "rtl" : "ltr"}" style="text-align:start">
            <h3>${f[2]}</h3>
            <p>${L("https://commons.wikimedia.org/wiki/File:Sphinx_and_pyramids_of_Giza_panorama.jpg","Kallerna, Wikimedia Commons")} · ${L("https://creativecommons.org/licenses/by-sa/3.0/","CC BY-SA 3.0")}</p>
            <p>${L("https://commons.wikimedia.org/wiki/File:The_pyramids_of_Giza.jpg","Myousry6666, Wikimedia Commons")} · ${L("https://creativecommons.org/licenses/by-sa/4.0/","CC BY-SA 4.0")}</p>
            <p>${f[4]}</p>
            <p>${f[3]}</p>
            <h3>${f[5]}</h3>
            <p>${L("https://www.openstreetmap.org/copyright","© OpenStreetMap contributors")}</p></div>`);
    }
    document.addEventListener("click", e => { if (e.target.closest && e.target.closest("#ffCredits")) showCredits(); });
    function renderLanguage() {
        document.documentElement.lang = state.language;
        document.documentElement.dir = isArabic() ? "rtl" : "ltr";
        try { renderFooter(); } catch {}
        try { renderTrips(); } catch {}
        staticTranslate();
        if (window.__instRefresh) window.__instRefresh();
        updateMapNote();
        updateMapPending();
        if (window.__renderTips) window.__renderTips();
        if (window.__renderOff) window.__renderOff();
        document.documentElement.lang = state.language;
        document.documentElement.dir =
            isArabic() ? "rtl" : "ltr";
        $("languageLabel").textContent =
            state.language.toUpperCase();
        { const bc=document.querySelector(".brand-caption"), bn=document.querySelector(".brand-name"), gl=document.querySelector("#exploreMap .section-label");
          if(bc) bc.textContent=bi("DISCOVER EGYPT","اكتشف مصر"); if(bn) bn.textContent=bi("Smart Guide","الدليل الذكي"); if(gl) gl.textContent=bi("GIZA PLATEAU","هضبة الجيزة"); }
        document.querySelectorAll("[data-t]").forEach(el => {
            const text = copy[el.dataset.t];
            if (text) el.textContent = bi(text[0],text[1]);
        });
        if (!state.track) {
            $("playerSubtitle").textContent = state.language === "es" ? "Pulse reproducir para iniciar su recorrido" : bi(
                "Press play to start your tour",
                "اضغط تشغيل لبدء جولتك"
            );
        }
        for (const fn of [renderStations, renderHelp, renderModes, renderProgress]) { try { fn(); } catch (err) {} }
        refreshIcons();
    }
    /* MODALS */
    function showSheet(title, content) {
        $("sheetTitle").textContent = title;
        $("sheetContent").innerHTML = content;
        if (!$("detailSheet").open) {
            $("detailSheet").showModal();
        }
        refreshIcons();
    }
    $("closeSheet").onclick = () =>
        $("detailSheet").close();
    $("languageButton").onclick = () => {
        showSheet(
            bi("Choose your language","اختر اللغة"),
            `
            <div class="sheet-actions">
                <button class="btn btn-light" data-language="ar">العربية</button>
                <button class="btn btn-light" data-language="en">English</button>
                ${[["de","Deutsch"],["fr","Français"],["es","Español"],["it","Italiano"],["ru","Русский"]].map(n=>`<button class="btn btn-light" data-language="${n[0]}">${n[1]}</button>`).join("")}
                
            </div>`
        );
    };
    /* GEOGRAPHICAL MAP */
    let map = null;
    let markerLayer = null;
    let facilityLayer = null;
    let shuttleLayer = null;
    let locationLayer = null;
    const markers = {};
    function initializeMap() {
        if (!window.L) {
            $("map").textContent = bi(
                "Map is temporarily unavailable.",
                "الخريطة غير متاحة مؤقتًا."
            );
            return;
        }
        map = L.map("map", {
            zoomControl: true,
            scrollWheelZoom: false
        }).setView([29.9755,31.1328],15);
        L.tileLayer(
            "https://tile.openstreetmap.org/{z}/{x}/{y}.png",
            {
                maxZoom: 19,
                attribution:
                 '&copy; <a href="https://www.openstreetmap.org/copyright">OpenStreetMap</a>'
            }
        ).addTo(map);
        markerLayer = L.layerGroup().addTo(map);
        facilityLayer = L.layerGroup().addTo(map);
        shuttleLayer = L.layerGroup().addTo(map);
        renderMapMarkers();
        try {
            const pts = Object.values(markers).map(m => m.getLatLng());
            if (pts.length) {
                map.fitBounds(L.latLngBounds(pts).pad(0.15), {maxZoom:16, animate:false});
                window.__home = {c: map.getCenter(), z: map.getZoom()};
            }
        } catch (e) {}
    }
    function getMarkerIcon(station) {
        const complete = state.completed.includes(station.id);
        const style = complete
            ? "completed"
            : state.selected === station.id ? "selected" : "";
        return L.divIcon({
            className: "",
            html: `<div class="map-marker-hit"><div class="map-marker ${style}">
                      ${complete ? "✓" : station.n}
                   </div></div>`,
            iconSize: [40,40],
            iconAnchor: [20,20]
        });
    }
    function renderMapMarkers() {
        if (!markerLayer) return;
        markerLayer.clearLayers();
        Object.keys(markers).forEach(key => delete markers[key]);
        stations.forEach(station => {
            if (!station.coordinates) return;
            // Return uses the same physical location
            // as the visitor center.
            if (station.id === "return") return;
            markers[station.id] = L.marker(
                station.coordinates,
                {icon: getMarkerIcon(station)}
            )
            .addTo(markerLayer)
            .bindTooltip(
                escapeHtml(stationName(station)),
                {direction:"top", offset:[0,-18]}
            )
            .on("click", () => openStation(station.id));
        });
    }
    function validCoordinates(value) {
        return Array.isArray(value)
            && value.length === 2
            && value.every(Number.isFinite)
            && Math.abs(value[0]) <= 90
            && Math.abs(value[1]) <= 180;
    }
    async function importVerifiedStations() {
        if (typeof adapter().getVerifiedStations !== "function") {
            return;
        }
        try {
            const records = await adapter().getVerifiedStations();
            if (!Array.isArray(records)) return;
            records.forEach(record => {
                const station = stations.find(s => s.id === record.id);
                if (station &&
                    record.verified === true &&
                    validCoordinates(record.coordinates)) {
                    station.coordinates = record.coordinates;
                }
            });
            renderMapMarkers();
        } catch {
            notify(bi("Station data unavailable.",
                      "بيانات المحطات غير متاحة."));
        }
    }
    const MAPSVC = {
        restrooms:["Restrooms","دورات المياه"], cafes:["Cafés","الكافيهات"],
        atm:["ATMs","ماكينات الصراف"], viewpoint:["Photo spots","نقاط التصوير"],
        shuttle:["Shuttle buses","الأتوبيسات"], water:["Drinking water","مياه الشرب"],
        rides:["Horse and camel rides","الخيل والجمال"]
    };
    let lastUser = null;
    function mapStatus(filter, count, nearest) {
        const el = $("mapStatus"); if (!el) return;
        if (!filter || filter === "monuments") { el.textContent = ""; return; }
        const n = MAPSVC[filter] || [filter, filter];
        const lab = bi(n[0], n[1]);
        el.textContent = (count && nearest)
          ? lab + ": " + bi("Nearest about", "أقرب نقطة حوالي") + " " + nearest + " " + bi("m", "م")
          : (count ? "" : lab + ": " + bi("no points to show on the map yet.", "لا توجد نقاط لعرضها على الخريطة بعد."));
    }
    async function showService(filter) {
        scrollToSection("exploreMap");
        if (filter === "water" || filter === "rides") {
            document.querySelectorAll(".map-filter").forEach(b => b.classList.remove("active"));
            if (map) { facilityLayer.clearLayers(); shuttleLayer.clearLayers(); }
            mapStatus(filter, 0);
            return;
        }
        await loadMapFilter(filter);
    }
    async function loadMapFilter(filter) {
        document.querySelectorAll(".map-filter")
            .forEach(btn => btn.classList.toggle(
                "active", btn.dataset.filter === filter
            ));
        if (!map) return;
        facilityLayer.clearLayers();
        shuttleLayer.clearLayers();
        if (filter === "monuments") {
            mapStatus("monuments", 0);
            if (!window.__home) window.__home = {c: map.getCenter(), z: map.getZoom()};
            else map.setView(window.__home.c, window.__home.z, {animate:false});
            return;
        }
        if (!window.__home) window.__home = {c: map.getCenter(), z: map.getZoom()};
        try {
            if (filter === "shuttle") {
                if (typeof adapter().getVerifiedShuttleRoutes
                    !== "function") {
                    throw new Error("No verified routes");
                }
                const routes =
                    await adapter().getVerifiedShuttleRoutes();
                let count = 0;
                (routes || []).forEach(route => {
                    if (route.verified !== true) return;
                    if (!Array.isArray(route.coordinates)) return;
                    if (!route.coordinates.every(validCoordinates)) return;
                    L.polyline(route.coordinates,{
                        color: route.color || "#287A52",
                        weight:5,
                        opacity:.85
                    }).addTo(shuttleLayer);
                    count++;
                });
                if (!count) throw new Error("No verified routes");
                return;
            }
            if (typeof adapter().getVerifiedFacilities
                !== "function") {
                throw new Error("No verified facilities");
            }
            const facilities =
                await adapter().getVerifiedFacilities(filter);
            let count = 0;
            (facilities || []).forEach(f => {
                if ((f.verified !== true && f.osm !== true) ||
                    !validCoordinates(f.coordinates)) return;
                const icon = L.divIcon({
                    className:"",
                    html:`<div class="map-marker-hit"><div class="map-marker"
                         style="background:#287A52;font-size:10px">
                         ${filter === "restrooms" ? "🚻" :
                           filter === "atm" ? "💵" : filter === "viewpoint" ? "📷" : "☕"}
                         </div></div>`,
                    iconSize:[40,40],
                    iconAnchor:[20,20]
                });
                L.marker(f.coordinates,{icon})
                 .addTo(facilityLayer)
                 .bindPopup(escapeHtml(
                     bi(f.nameEn || filter,
                        f.nameAr || filter)
                 ) + "");
                count++;
            });
            if (!count) throw new Error("No verified facilities");
            let nearest = 0;
            try {
                if (lastUser) {
                    let best = Infinity;
                    facilityLayer.eachLayer(l => { const d = map.distance(lastUser, l.getLatLng()); if (d < best) best = d; });
                    if (isFinite(best)) nearest = Math.round(best);
                }
            } catch {}
            mapStatus(filter, count, nearest);
            try {
                const pts = [];
                facilityLayer.eachLayer(l => pts.push(l.getLatLng()));
                if (pts.length) {
                    const b = L.latLngBounds(pts);
                    map.invalidateSize();
                    map.fitBounds(b.pad(0.4), {maxZoom:16, animate:false});
                }
            } catch {}
        } catch {
            mapStatus(filter, 0);
        }
    }
    let locationWatch = null;
    $("myLocation").onclick = () => {
        if (!navigator.geolocation || !map) {
            notify(bi("Location is unavailable.",
                      "تحديد الموقع غير متاح."));
            return;
        }
        if (locationWatch !== null) {
            navigator.geolocation.clearWatch(locationWatch);
        }
        let bestAccuracy = Infinity;
        locationWatch = navigator.geolocation.watchPosition(position => {
            const coordinates = [
                position.coords.latitude,
                position.coords.longitude
            ];
            const accuracy = Number(position.coords.accuracy);
            if (!validCoordinates(coordinates) || !Number.isFinite(accuracy)) return;
            if (locationLayer) map.removeLayer(locationLayer);
            locationLayer = L.layerGroup([
                L.circle(coordinates,{
                    radius: accuracy,
                    color:"#4285F4",
                    weight:1,
                    fillOpacity:.12
                }),
                L.circleMarker(coordinates,{
                    radius:7,
                    color:"#FFFFFF",
                    weight:3,
                    fillColor:"#4285F4",
                    fillOpacity:1
                })
            ]).addTo(map);
            lastUser = coordinates;
            if (accuracy < bestAccuracy) {
                bestAccuracy = accuracy;
                map.invalidateSize();
                map.setView(coordinates, Math.max(map.getZoom(), 17));
            }
        }, () => {
            if (locationWatch !== null) navigator.geolocation.clearWatch(locationWatch);
            locationWatch = null;
            notify(bi(
                "Please check your location permissions.",
                "يرجى مراجعة إذن الوصول للموقع."
            ));
        },{
            enableHighAccuracy:true,
            timeout:20000,
            maximumAge:0
        });
    };
    if ($("nearestWC")) $("nearestWC").onclick = () => showService("restrooms");
    $("returnGate").onclick = () => {
        openStation("return");
    };
    let mapExpanded = false;
    $("expandMap").onclick = () => {
        mapExpanded = !mapExpanded;
        $("map").style.height =
            mapExpanded ? "65dvh" : "370px";
        setTimeout(() => map?.invalidateSize(),100);
    };
    /* OPEN EXISTING STATIONS */
    async function openStation(id) {
        const station = stations.find(s => s.id === id);
        if (!station) { if (id === "tips" || /tip/i.test(id)) location.href = "reader.html#/tips"; return; }
        state.selected = id;
        saveStorage("fts-selected",id);
        renderStations();
        renderMapMarkers();
        if (map && station.coordinates) {
            map.panTo(station.coordinates);
        }
        if (false) {
            try {
                $("detailSheet").close();
                await adapter().openStation(
                    id, state.language, state.mode
                );
                return;
            } catch {
                notify(bi("Unable to open the existing station.",
                          "تعذر فتح المحطة الحالية."));
            }
        }
        const image =
            window.FTSGuideImages?.[id] || station.image;
        let OS = null;
        try { OS = await (await fetch("data/oldstations.json")).json(); } catch {}
        const os = OS && OS.st[String(station.n)];
        const ar = state.language === "ar";
        const facName = f => ar ? (OS.facAr[f] || f) : f;
        const oldBlock = os ? `
            ${os.photo ? `<figure style="margin:0 0 10px"><img class="sheet-cover" src="img/${os.photo.file}" alt="${escapeHtml(os.photo.alt)}"><figcaption class="muted" style="font-size:11px">${bi("Photo","صورة")}: ${escapeHtml(os.photo.credit)} · <a href="${escapeHtml(os.photo.href)}" target="_blank" rel="noopener noreferrer">${bi("Source","المصدر")}</a></figcaption></figure>` : ""}
            <p class="sheet-text">${escapeHtml(ar && os.ar ? os.ar.d : bi(os.en.d, ""))}</p>
            <div class="section-label">${bi("Services near this stop","الخدمات بالقرب من هذه المحطة")}</div>
            <div class="sheet-actions">${[["restrooms","Restrooms","دورات المياه"],["cafes","Cafés","كافيهات"],["atm","ATM","ماكينة صراف"],["viewpoint","Photo spots","أماكن تصوير"]].map(c=>`<button class="btn btn-light" data-svc="${c[0]}">${bi(c[1],c[2])}</button>`).join("")}</div>
            <div class="section-label">${bi("Tip","نصيحة")}</div>
            <p class="sheet-text">${escapeHtml(ar && os.ar ? os.ar.t : bi(os.en.t, ""))}</p>` : "";
        showSheet(stationName(station), `
            ${os && os.photo ? "" : (image
              ? `<img class="sheet-cover"
                      src="${escapeHtml(image)}"
                      alt="${escapeHtml(stationName(station))}">`
              : "")}
            <div class="section-label">
                ${bi("STOP","المحطة")} ${station.n} / 7
            </div>
            ${oldBlock || `<p class="sheet-text">
                ${escapeHtml(bi(station.descEn,station.descAr))}
            </p>`}
            <div class="sheet-actions">
                <a class="btn btn-dark" href="reader.html#/s/${station.sec}"><i data-lucide="headphones"></i> ${bi("Listen to this stop's recordings","استمع إلى تسجيلات هذه المحطة")}</a>
                
                <button class="btn btn-light"
                        data-complete="${id}">
                    <i data-lucide="check-circle"></i>
                    ${bi("Mark station as visited",
                         "تحديد المحطة كمحطة تمت زيارتها")}
                </button>
                <button class="btn btn-light"
                        data-open="tips">
                    <i data-lucide="lightbulb"></i>
                    ${bi("Visitor tips","نصائح الزائر")}
                </button>
                
            </div>
        `);
    }
    function markComplete(id) {
        if (!state.completed.includes(id)) {
            state.completed.push(id);
        }
        saveStorage("fts-completed", state.completed);
        renderProgress();
        renderStations();
        renderMapMarkers();
        $("detailSheet").close();
        notify(bi("Station completed!","تم تسجيل زيارة المحطة."));
    }
    /* EXISTING FEATURES */
    const helpMessages = {
        restrooms: [
            "Ask site staff for the nearest available restroom.",
            "اسأل موظفي الموقع عن أقرب دورة مياه متاحة."
        ],
        water: [
            "Take regular breaks and use official visitor service points.",
            "خذ فترات راحة منتظمة واستخدم نقاط الخدمات الرسمية."
        ],
        shuttle: [
            "Confirm your destination with shuttle staff before boarding.",
            "تأكد من وجهتك مع موظفي الأتوبيسات قبل الركوب."
        ],
        rides: [
            "Confirm the total price, currency, duration and return journey before accepting any ride.",
            "اتفق على السعر الإجمالي والعملة والمدة والعودة قبل الركوب."
        ],
        photography: [
            "Agree on any photography fees in advance. Never climb monuments.",
            "اتفق مسبقًا على تكلفة التصوير ولا تتسلق الآثار."
        ],
        driver: [
            "Check your booking confirmation for the driver's telephone number and meeting point.",
            "راجع تأكيد حجزك لمعرفة رقم السائق ونقطة الالتقاء."
        ],
        accessibility: [
            "Ask site staff about verified accessible facilities and routes.",
            "اسأل موظفي الموقع عن المرافق والمسارات المناسبة لاحتياجاتك."
        ],
        assistance: [
            "Ask official site staff or tourist police for assistance.",
            "اطلب المساعدة من موظفي الموقع أو شرطة السياحة."
        ]
    };
    Object.assign(helpMessages, {"enter": ["Your entry ticket does not include going inside.", "تذكرة دخولك لا تشمل الدخول إلى الداخل."], "offers": ["You are always free to say no, thank you.", "من حقك دائمًا أن تقول: لا، شكرًا."], "shop": ["No verified information has been added yet.", "لم تُضف معلومات مؤكدة بعد."], "heat": ["Drink water regularly, rest in the shade when you can, and go slowly. See Travel tips for more.", "اشرب الماء بانتظام، واسترح في الظل عندما تستطيع، وامشِ ببطء. راجع نصائح السفر للمزيد."], "kids": ["No verified information has been added yet.", "لم تُضف معلومات مؤكدة بعد."], "seniors": ["No verified information has been added yet.", "لم تُضف معلومات مؤكدة بعد."], "aid": ["First aid locations are not verified yet. If someone needs help, ask site staff. Emergency numbers in Egypt: ambulance 123, tourist police 126 (Egypt Tourism Authority, GOV.UK).", "مواقع الإسعافات الأولية لم يتم التحقق منها بعد. لو أحد محتاج مساعدة، اسأل موظفي الموقع. أرقام الطوارئ في مصر: الإسعاف 123، شرطة السياحة 126 (هيئة تنشيط السياحة المصرية، GOV.UK)."], "vc": ["Selects stop 1. The position is not on the map yet, so this is not navigation.", "يحدد المحطة 1. الموقع ليس على الخريطة بعد، لذا هذا ليس توجيهًا."], "ftscontact": ["No verified contact details have been added yet.", "لم تُضف بيانات تواصل مؤكدة بعد."]});
    async function openSection(section) {
        if (typeof adapter().openSection === "function") {
            try {
                $("detailSheet").close();
                await adapter().openSection(
                    section, state.language
                );
                return;
            } catch {}
        }
        if (section === "emergency") {
            showSheet(
                bi("Emergency assistance","مساعدة الطوارئ"),
                `
                <div class="sheet-actions">
                    <a class="btn btn-dark" href="tel:123">
                        <i data-lucide="ambulance"></i>
                        ${bi("Ambulance","الإسعاف")} · 123
                    </a>
                    <a class="btn btn-light" href="tel:126">
                        <i data-lucide="shield-check"></i>
                        ${bi("Tourist police","شرطة السياحة")} · 126
                    </a>
                    <a class="btn btn-light" href="tel:122">
                        <i data-lucide="shield"></i>
                        ${bi("Police","النجدة")} · 122
                    </a>
                    <a class="btn btn-light" href="tel:19654">
                        <i data-lucide="headset"></i>
                        ${bi("Tourism hotline","الخط الساخن للسياحة")}
                        · 19654
                    </a>
                </div>`
            );
            return;
        }
        if (section === "tickets") {
            showSheet(
                bi("Ticket information","معلومات التذاكر"),
                `
                <p class="sheet-text">
                    ${bi(
                    "General admission does not automatically include entry to pyramid interiors.",
                    "تذكرة دخول المنطقة لا تشمل تلقائيًا الدخول إلى الأهرامات من الداخل."
                    )}
                </p>
                <a class="btn btn-dark btn-full"
                   href="https://egymonuments.gov.eg/archaeological-sites/giza-plateau/"
                   target="_blank"
                   rel="noopener noreferrer">
                   ${bi("Official visitor information",
                        "معلومات الزيارة الرسمية")}
                </a>`
            );
            return;
        }
        if (section === "audio") {
            await openAudioLibrary(null);
            return;
        }
        if (section === "facilities") {
            scrollToSection("exploreMap");
            return;
        }
        if (section === "vc") { try { $("detailSheet").close(); } catch {} openStation("gate"); return; }
        const svcMap = {restrooms:"restrooms", cafes:"cafes", atm:"atm", photography:"viewpoint", shuttle:"shuttle", water:"water", rides:"rides"};
        if (svcMap[section]) {
            try { $("detailSheet").close(); } catch {}
            await showService(svcMap[section]);
            return;
        }
        if (section === "ftscontact") {
            const C = {
                ar: ["اتصل بـ FTS Travels","واتساب","الخط الساخن"],
                en: ["Call FTS Travels","WhatsApp","Hotline"],
                de: ["FTS Travels anrufen","WhatsApp","Hotline"],
                fr: ["Appeler FTS Travels","WhatsApp","Ligne directe"],
                es: ["Llamar a FTS Travels","WhatsApp","Línea directa"],
                it: ["Chiama FTS Travels","WhatsApp","Linea diretta"],
                ru: ["Позвонить в FTS Travels","WhatsApp","Горячая линия"]
            }[state.language] || ["Call FTS Travels","WhatsApp","Hotline"];
            showSheet(
                bi("Contact FTS Travels","التواصل مع FTS Travels"),
                `<p class="sheet-text" style="margin-bottom:6px">${C[2]}</p>
                <p class="sheet-text" dir="ltr" style="font-size:20px;font-weight:700;text-align:${isArabic() ? "right" : "left"};margin-top:0">+20 128 125 5556</p>
                <div class="sheet-actions">
                    <a class="btn btn-dark" href="tel:+201281255556"><i data-lucide="phone"></i> ${C[0]}</a>
                    <a class="btn btn-light" href="https://wa.me/201000479285" target="_blank" rel="noopener noreferrer"><i data-lucide="message-circle"></i> ${C[1]}</a>
                </div>`
            );
            return;
        }
        const help = helpMessages[section];
        if (help) {
            const item = helpItems.find(i => i[0] === section);
            showSheet(
                item ? bi(item[2],item[3]) :
                    bi("Visitor help","مساعدة الزائر"),
                `<p class="sheet-text">
                    ${escapeHtml(bi(help[0],help[1]))}
                 </p>`
            );
            return;
        }
        showSheet(
            bi("Discover more","اكتشف المزيد"),
            `<p class="sheet-text">
                ${bi(
                    "Connect this section to its existing application component.",
                    "يتم ربط هذا القسم بالواجهة الموجودة بالفعل داخل التطبيق."
                )}
             </p>`
        );
    }
    /* PERSISTENT AUDIO PLAYER */
    const audio = $("audioPlayer");
    let availableTracks = [];
    function safeMediaURL(url) {
        try {
            const parsed = new URL(url,location.href);
            if (!["https:","http:"].includes(parsed.protocol)) {
                return null;
            }
            return parsed.href;
        } catch {
            return null;
        }
    }
    var openAudioLibrary = async function (stationId) {
        const station = stations.find(s => s.id === stationId);
        availableTracks = [];
        if (typeof adapter().getAudioTracks === "function") {
            try {
                const tracks = await adapter().getAudioTracks(
                    stationId, state.language
                );
                availableTracks = (tracks || []).filter(
                    track => track.audioUrl &&
                             safeMediaURL(track.audioUrl)
                );
            } catch {}
        }
        showSheet(
            station ? stationName(station) :
                      bi("Audio guide","الدليل الصوتي"),
            availableTracks.length
            ? `<div class="sheet-actions">
                ${availableTracks.map((track,i) => `
                    <button class="btn btn-light"
                            data-play-track="${i}">
                        <i data-lucide="play"></i>
                        ${escapeHtml(track.title)}
                    </button>
                `).join("")}
               </div>`
            : `<p class="sheet-text">
                 ${bi(
                     "No audio recordings are connected for this station and language yet.",
                     "لا توجد تسجيلات صوتية مرتبطة بهذه المحطة واللغة حاليًا."
                 )}
               </p>`
        );
    }
    async function playTrack(index) {
        const track = availableTracks[index];
        if (!track) return;
        const url = safeMediaURL(track.audioUrl);
        if (!url) return;
        state.track = track;
        audio.src = url;
        $("playerTitle").textContent =
            track.title || "FTS Audio Guide";
        $("playerSubtitle").textContent =
            bi("Ready to play","جاهز للتشغيل");
        try {
            await audio.play();
            $("detailSheet").close();
        } catch {
            notify(bi("Unable to play this recording.",
                      "تعذر تشغيل التسجيل."));
        }
    }
    
    const PILOT = {
        id: "GIZA-02-08", sec: "panorama", lang: "ar",
        title: "GIZA-02-08 · تسجيل تجريبي (صوت اصطناعي)",
        audioUrl: "audio/GIZA-02-08-pilot.mp3"
    };
    const nodes = {};
    window.FTSGuide = {
        async getVerifiedFacilities(filter) {
            const kind = {restrooms:"toilets", cafes:"cafe", atm:"atm", viewpoint:"viewpoint"}[filter];
            if (!kind) return [];
            const r = await fetch("data/pois.json");
            const j = await r.json();
            return (j.facilities || []).filter(f => f.kind === kind).map(f => ({
                osm: true, verified: false,
                coordinates: [f.lat, f.lng],
                nameEn: f.name || ({toilets:"Restroom", cafe:"Café", atm:"ATM", viewpoint:"Photo spot"}[kind]),
                nameAr: f.name || ({toilets:"دورة مياه", cafe:"كافيه", atm:"ماكينة صراف", viewpoint:"نقطة تصوير"}[kind])
            }));
        },
        async getAudioTracks(stationId, language) {
            const all = [];
            if (language === "ar") all.push(PILOT);
            const st = stations.find(s => s.id === stationId);
            const m = {
                ar: {title: "GIZA-01-04 · من المصطبة إلى الهرم · تسجيل تجريبي (صوت اصطناعي)", audioUrl: "audio/GIZA-01-04.ar.mp3"},
                en: {title: "GIZA-01-04 · From the Mastaba to the Pyramid · AI-voice test", audioUrl: "audio/GIZA-01-04.en.mp3"}
            }[language];
            if (m) all.push(Object.assign({sec: "pre_arrival"}, m));
            return all.filter(t => !stationId || (st && st.sec === (t.sec || PILOT.sec)));
        },
        async openSection(section) {
            const go = {tips:"reader.html#/tips", kids:"reader.html#/kids", status:"reader.html#/status"}[section];
            if (!go) throw new Error("fallback");
            location.href = go;
        },
        setLanguage(l){ setLanguage(l); },
        setTourMode(m){ setMode(m); }
    };
    // audio library sheet: add the pending/older notes
    const origOpenAudio = openAudioLibrary;
    openAudioLibrary = async function (id) {
        await origOpenAudio(id);
        const c = $("sheetContent");
        c.innerHTML = `
          
          <div class="sheet-actions">
            <a class="btn btn-gold btn-full" href="reader.html#/">${bi("Open all stations with audio","افتح كل المحطات مع الصوت")}</a>
            <a class="btn btn-light btn-full" style="margin-top:8px" href="reader.html#/kids">${bi("Kids adventures","مغامرات الأطفال")}</a>
          </div>`;
        refreshIcons();
    };
    function setLanguage(l) {
        if (!["ar","en","de","fr","es","it","ru"].includes(l)) return;
        state.language = l; saveStorage("fts-language", l); try { localStorage.setItem("fts-textlang", l); } catch {}
        renderLanguage();
        try { $("detailSheet").close(); } catch {}
    }
    function setMode(m) {
        if (!["express","classic","explorer"].includes(m)) return;
        state.mode = m; saveStorage("fts-mode", m);
        renderModes(); renderStations(); renderProgress();
    }
    function setPlayIcon() {
        const b = $("playButton");
        b.innerHTML = `<i data-lucide="${audio.paused ? "play" : "pause"}"></i>`;
        refreshIcons();
    }
    $("playButton").onclick = async () => {
        if (!state.track) { startTour(); return; }
        try {
            if (audio.paused) { await audio.play(); } else { audio.pause(); }
        } catch {
            notify(bi("Unable to play this recording.","تعذر تشغيل التسجيل."));
        }
    };
    audio.addEventListener("play", setPlayIcon);
    audio.addEventListener("pause", setPlayIcon);
    audio.addEventListener("ended", () => {
        setPlayIcon();
        $("audioProgress").style.width = "0%";
        $("playerSubtitle").textContent = bi("Finished","انتهى التسجيل");
    });
    audio.addEventListener("playing", () => {
        $("playerSubtitle").textContent = bi("AI-voice pilot","تجربة بصوت اصطناعي");
    });
    audio.addEventListener("timeupdate", () => {
        if (audio.duration > 0)
            $("audioProgress").style.width = (100 * audio.currentTime / audio.duration) + "%";
    });
    audio.addEventListener("error", () => {
        if (state.track) notify(bi("Unable to load this recording.","تعذر تحميل التسجيل."));
    });
    $("back15").onclick = () => { if (state.track) audio.currentTime = Math.max(0, audio.currentTime - 15); };
    $("forward15").onclick = () => { if (state.track && audio.duration) audio.currentTime = Math.min(audio.duration, audio.currentTime + 15); };


    (function(){
        const R=[1,1.25,1.5,0.75];
        let rate=parseFloat(localStorage.getItem("fts-lib-rate"))||1;
        if(R.indexOf(rate)<0) rate=1;
        const apply=()=>{audio.defaultPlaybackRate=rate;audio.playbackRate=rate;$("rateBtn").textContent=rate+"x";try{localStorage.setItem("fts-lib-rate",String(rate))}catch(e){}};
        apply();
        audio.addEventListener("loadedmetadata",()=>{audio.playbackRate=rate});
        $("rateBtn").onclick=()=>{rate=R[(R.indexOf(rate)+1)%R.length];apply()};
        const hop=d=>{
            if(!availableTracks.length||!state.track){location.href="reader.html#/";return}
            const i=availableTracks.indexOf(state.track);
            const n=i+d;
            if(n<0||n>=availableTracks.length){notify(bi("No more recordings here. Open all stations for the full list.","لا توجد تسجيلات أخرى هنا. افتح كل المحطات للقائمة الكاملة."));return}
            playTrack(n);
        };
        $("prevTrack").onclick=()=>hop(-1);
        $("nextTrack").onclick=()=>hop(1);
    })();


    /* INSTALL: first-open prompt (no permanent button) */
    (function(){
        let ev = null, shown = false, ios = false;
        const KEY = "giza_install_dismissed";
        const dismissed = () => { try { return localStorage.getItem(KEY) === "1"; } catch { return false; } };
        const remember = () => { try { localStorage.setItem(KEY, "1"); } catch {} };
        const standalone = () => (window.matchMedia && matchMedia("(display-mode: standalone)").matches) || navigator.standalone === true;
        const isIos = () => /iphone|ipad|ipod/i.test(navigator.userAgent) || (navigator.platform === "MacIntel" && navigator.maxTouchPoints > 1);
        const close = () => { const d = $("installPrompt"); if (d) d.remove(); };
        function fill() {
            const d = $("installPrompt"); if (!d) return;
            d.querySelector("[data-ip=title]").textContent = bi("Install this guide", "تثبيت الدليل");
            d.querySelector("[data-ip=body]").textContent = ios
                ? bi("To install, tap the Share button, then \u201cAdd to Home Screen\u201d.", "للتثبيت: اضغط على زر المشاركة، ثم «إضافة إلى الشاشة الرئيسية».")
                : bi("Add it to your home screen to open it quickly.", "أضفه إلى الشاشة الرئيسية لفتحه بسرعة.");
            d.querySelector("[data-ip=yes]").textContent = bi("Install", "تثبيت");
            d.querySelector("[data-ip=no]").textContent = ios ? bi("Got it", "حسنًا") : bi("Not now", "ليس الآن");
            d.dir = isArabic() ? "rtl" : "ltr";
        }
        window.__instRefresh = fill;
        function show() {
            if (shown || dismissed() || standalone() || $("installPrompt")) return;
            if (!ev && !ios) return;
            shown = true;
            const d = document.createElement("div");
            d.id = "installPrompt"; d.setAttribute("role", "dialog");
            d.innerHTML = '<strong data-ip="title"></strong><p data-ip="body"></p><div class="ip-actions"><button type="button" class="btn btn-gold" data-ip="yes"></button><button type="button" class="btn btn-glass" data-ip="no"></button></div>';
            document.body.appendChild(d);
            d.querySelector("[data-ip=yes]").hidden = ios;
            fill();
            d.querySelector("[data-ip=no]").onclick = () => { remember(); close(); };
            d.querySelector("[data-ip=yes]").onclick = async () => { remember(); try { ev.prompt(); await ev.userChoice; } catch {} close(); };
        }
        window.addEventListener("beforeinstallprompt", e => { e.preventDefault(); ev = e; setTimeout(show, 1500); });
        window.addEventListener("appinstalled", () => { remember(); close(); });
        if (isIos() && !standalone()) { ios = true; setTimeout(show, 2500); }
    })();


    /* TIPS + OFFLINE */
    let TIPS = null, OFFM = null, offBusy = false;
    if ("serviceWorker" in navigator) navigator.serviceWorker.register("/pyramids/sw.js", {scope:"/pyramids/"}).catch(() => {});
    document.addEventListener("click", async (e) => {
        const b = e.target.closest && e.target.closest("[data-tipplay]");
        if (!b) return;
        const url = safeMediaURL(b.dataset.tipplay); if (!url) return;
        state.track = {title: b.dataset.tiptitle, audioUrl: url};
        audio.src = url;
        $("playerTitle").textContent = b.dataset.tiptitle;
        $("playerSubtitle").textContent = bi("Tip audio","تسجيل النصيحة");
        try { await audio.play(); } catch { notify(bi("Unable to play this recording.","تعذر تشغيل التسجيل.")); }
    });
    window.__renderTips = async function(){
        const l = state.language;
        try { if (!TIPS) TIPS = await (await fetch("data/tips.json")).json(); } catch { return; }
        $("tipsH").textContent = bi("Travel tips","نصائح السفر");
        const M = ["GIZA-TIP-02","GIZA-TIP-03","GIZA-TIP-16","GIZA-TIP-10","GIZA-TIP-15"];
        let AU = {}, CJ = {};
        try { AU = await (await fetch("i18n/audio.json")).json(); } catch {}
        if (l !== "ar") { try { CJ = await (await fetch("i18n/" + l + ".json")).json(); } catch {} }
        const LB = {
          ar:{n:"نصائح عملية قصيرة للزوار.",a:"التسجيل الصوتي: بالعربية",p:"تشغيل في المشغل الصوتي"},
          en:{n:"Short practical tips for visitors.",a:"Audio: English",p:"Play in the audio player"},
          de:{n:"Kurze praktische Tipps für Besucher.",a:"Audio: Deutsch",p:"Im Audioplayer abspielen"},
          fr:{n:"Courts conseils pratiques pour les visiteurs.",a:"Audio : français",p:"Écouter dans le lecteur audio"},
          es:{n:"Consejos prácticos y breves para los visitantes.",a:"Audio: español",p:"Reproducir en el reproductor de audio"},
          it:{n:"Brevi consigli pratici per i visitatori.",a:"Audio: italiano",p:"Riproduci nel lettore audio"},
          ru:{n:"Короткие практические советы для посетителей.",a:"Аудио: русский",p:"Слушать в аудиоплеере"}
        }[l] || {n:"",a:"",p:""};
        const rows = (TIPS[l] || TIPS.en).map((t,i) => {
            const id = M[i], au = (AU[id] || {})[l] || (l === "ar" ? t.au.ar : l === "en" ? t.au.en : "");
            const c = CJ[id], canon = !!(au && c && c.text);
            return {title: canon && c.title ? c.title : t.title, text: (canon ? c.text : t.text).replace(/\n+/g, " "), au};
        });
        $("tipsNote").textContent = LB.n;
        if (!$("tipsAll")) { const b=document.createElement("button"); b.id="tipsAll"; b.className="btn btn-light btn-full"; b.dataset.open="tips"; b.style.marginTop="10px"; $("tipsList").after(b); }
        $("tipsAll").textContent = bi("Visitor tips","نصائح الزائر");
        $("tipsList").innerHTML = rows.map((t,i) => `<details style="border-top:${i?1:0}px solid #e6dfd0;padding:8px 0"><summary style="font-weight:600;cursor:pointer">${escapeHtml(t.title)}</summary><p class="sheet-text" style="margin-top:6px">${escapeHtml(t.text)}</p>${t.au ? `<p style="margin-top:6px;font-size:13px">${escapeHtml(LB.a)}</p><button class="btn btn-light" data-tipplay="${t.au}" data-tiptitle="${escapeHtml(t.title)}" style="margin-top:4px">${escapeHtml(LB.p)}</button>` : ""}</details>`).join("");
    };
    const offList = () => { const l = state.language, re = new RegExp("\\."+l+"\\.mp3$"); const files = OFFM.files.filter(f => !/\.mp3$/.test(f.u) || re.test(f.u)); ["/pyramids/sw.js","/pyramids/library/gate.js"].forEach(function (u) { if (!files.some(function (f) { return f.u === u; })) files.push({u:u,s:0}); }); return files; };
    const offTotal = () => offList().reduce((a,f) => a + f.s, 0);
    window.__renderOff = async function(){
        $("offH").textContent = bi("Offline use","الاستخدام دون إنترنت");
        try { if (!OFFM) OFFM = await (await fetch("data/offline-manifest.json",{cache:"no-store"})).json(); } catch { return; }
        const mb = Math.round(offTotal()/1048576);
        $("offSize").textContent = bi("Download size: about","حجم التنزيل: حوالي") + " " + mb + " MB";
        $("offNote").textContent = ({fr:"Enregistre le guide, l'audio dans la langue choisie et les photos sur cet appareil. Pour utiliser une autre langue hors ligne, changez de langue et téléchargez à nouveau. Rien n'est téléchargé tant que vous n'appuyez pas sur le bouton. Utilisez le Wi-Fi si possible.",de:"Speichert den Guide, das Audio in der gewählten Sprache und die Fotos auf diesem Gerät. Für eine andere Sprache offline wechseln Sie die Sprache und laden erneut herunter. Es wird nichts heruntergeladen, bevor Sie die Taste drücken. Nutzen Sie nach Möglichkeit WLAN.",es:"Guarda la guía, el audio en el idioma elegido y las fotos en este dispositivo. Para usar otro idioma sin conexión, cambie el idioma y descargue de nuevo. No se descarga nada hasta que pulse el botón. Use Wi-Fi si puede.",it:"Vengono salvati la guida, l'audio nella lingua scelta e le foto su questo dispositivo. Per usare un'altra lingua offline, cambi la lingua e scarichi di nuovo. Non viene scaricato nulla finché non tocca il pulsante. Usi il Wi-Fi se possibile.",ru:"Сохраняет гид, аудио на выбранном языке и фотографии на этом устройстве. Чтобы использовать другой язык без интернета, смените язык и скачайте снова. Ничего не скачивается, пока вы не нажмёте кнопку. По возможности используйте Wi-Fi."})[state.language] || bi("Saves the guide, the audio in your selected language and photos on this device. To use another language offline, change the language and download again. Nothing downloads until you tap the button. Use Wi-Fi if you can.","يحفظ الدليل وتسجيلات اللغة المختارة والصور على هذا الجهاز. لاستخدام لغة أخرى دون إنترنت، غيّر اللغة ثم نزّل مرة أخرى. لا يتم تنزيل أي شيء قبل أن تضغط الزر. استخدم الواي فاي إن أمكن.");
        if (!offBusy) $("offBtn").textContent = bi("Download for offline use","تنزيل للاستخدام دون إنترنت") + " (" + mb + " MB)";
    };
    $("offBtn").onclick = async () => {
        if (offBusy) return;
        if (!("caches" in window)) { $("offMsg").textContent = bi("Offline download is not supported in this browser.","التنزيل دون إنترنت غير مدعوم في هذا المتصفح."); return; }
        const mb = Math.round(offTotal()/1048576);
        if (!window.confirm(bi("Download about","هل تريد تنزيل حوالي") + " " + mb + " MB?")) return;
        try { const e = await navigator.storage.estimate(); if (e.quota && e.quota - e.usage < offTotal()) { $("offMsg").textContent = bi("Not enough free storage on this device.","لا توجد مساحة كافية على هذا الجهاز."); return; } } catch {}
        try { await navigator.serviceWorker.register("/pyramids/sw.js", {scope:"/pyramids/"}); await navigator.serviceWorker.ready; } catch {}
        offBusy = true; $("offBtn").disabled = true; $("offBar").style.display = "block";
        const files = offList(), c = await caches.open("fts-giza-offline-v1"); let done = 0, failed = 0, i = 0;
        const worker = async () => { while (i < files.length) { const f = files[i++]; try { const r = await fetch(f.u, {cache:"reload"}); if (!r.ok) throw 0; await c.put(f.u, r); } catch { failed++; } done++; $("offFill").style.width = Math.round(done/files.length*100) + "%"; $("offMsg").textContent = bi("Downloading","جارٍ التنزيل") + " " + done + " " + bi("of","من") + " " + files.length + "…"; } };
        await Promise.all([worker(),worker(),worker()]);
        offBusy = false; $("offBtn").disabled = false;
        $("offMsg").textContent = failed ? bi("Download failed. Check your connection and try again.","فشل التنزيل. تحقق من الاتصال وحاول مرة أخرى.") : bi("Saved. The guide, audio and photos now work without internet on this device.","تم الحفظ. الدليل والتسجيلات والصور تعمل الآن دون إنترنت على هذا الجهاز.");
    };

    document.addEventListener("visibilitychange", () => { if (document.visibilityState !== "visible") return; try { const tl = localStorage.getItem("fts-textlang"); if (tl && tl !== state.language && ["ar","en","de","fr","es","it","ru"].includes(tl)) { state.language = tl; saveStorage("fts-language", tl); renderLanguage(); } } catch {} });
    window.addEventListener("pageshow", () => document.dispatchEvent(new Event("visibilitychange")));
    // delegated clicks
    document.addEventListener("click", e => {
        const t = e.target.closest("[data-open],[data-station],[data-mode],[data-language],[data-nav],[data-play-track],[data-complete],[data-audio-station],[data-svc],[data-starttour],.map-filter");
        if (!t) return;
        if (t.dataset.starttour) startTour();
        else if (t.dataset.svc) { try{document.getElementById("detailSheet").close();}catch{} showService(t.dataset.svc); }
        else if (t.dataset.open) openSection(t.dataset.open);
        else if (t.dataset.station) openStation(t.dataset.station);
        else if (t.dataset.mode) setMode(t.dataset.mode);
        else if (t.dataset.language) setLanguage(t.dataset.language);
        else if (t.dataset.playTrack !== undefined) playTrack(+t.dataset.playTrack);
        else if (t.dataset.complete) markComplete(t.dataset.complete);
        else if (t.dataset.audioStation) openAudioLibrary(t.dataset.audioStation);
        else if (t.classList.contains("map-filter")) loadMapFilter(t.dataset.filter);
        else if (t.dataset.nav) {
            document.querySelectorAll(".nav-item").forEach(n => n.classList.toggle("active", n === t));
            const n = t.dataset.nav;
            if (n === "explore") window.scrollTo({top:0,behavior:"smooth"});
            else if (n === "audio") openSection("audio");
            else if (n === "facilities") scrollToSection("moreTrips");
            else if (n === "kids") scrollToSection("kidsSection");
            else if (n === "help") scrollToSection("helpSection");
        }
    });
    $("startTour").onclick = () => scrollToSection("tour");
    $("heroMap").onclick = () => scrollToSection("exploreMap");
    $("resumeTour").onclick = () => startTour();

    renderLanguage();
    initializeMap();
    importVerifiedStations();
    if (window.lucide) lucide.createIcons();
}
if (document.readyState === "loading") document.addEventListener("DOMContentLoaded", startPyramidsGuide);
else startPyramidsGuide();
