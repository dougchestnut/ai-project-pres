document.addEventListener("DOMContentLoaded", function () {
    // Initialize impress.js engine
    var api = impress();
    api.init();

    var steps = Array.prototype.slice.call(document.querySelectorAll(".step"));
    var totalSteps = steps.length;
    var currentCounter = document.getElementById("navCurrent");
    var totalCounter = document.getElementById("navTotal");
    var progressBar = document.getElementById("navProgressBar");

    if (totalCounter) {
        totalCounter.textContent = totalSteps;
    }

    function updateNavToStep(stepEl) {
        var idx = steps.indexOf(stepEl);
        if (idx !== -1) {
            var stepNum = idx + 1;
            if (currentCounter) currentCounter.textContent = stepNum;
            if (progressBar) progressBar.style.width = ((stepNum / totalSteps) * 100) + "%";
        }
    }

    // Set initial active slide index
    var initialActive = document.querySelector(".step.active") || steps[0];
    if (initialActive) {
        updateNavToStep(initialActive);
    }

    // Listen on impress root for stepenter
    document.getElementById("impress").addEventListener("impress:stepenter", function (e) {
        var targetStep = e.target || (e.detail && e.detail.step);
        if (targetStep) {
            updateNavToStep(targetStep);
        }
    });

    // Navigation buttons handler
    var prevBtn = document.getElementById("navPrev");
    var nextBtn = document.getElementById("navNext");
    var overviewBtn = document.getElementById("navOverview");

    if (prevBtn) {
        prevBtn.addEventListener("click", function () {
            api.prev();
        });
    }

    if (nextBtn) {
        nextBtn.addEventListener("click", function () {
            api.next();
        });
    }

    if (overviewBtn) {
        overviewBtn.addEventListener("click", function () {
            api.goto("overview");
        });
    }

    // Interactive Vector Space Diagram Engine
    initVectorCanvas();

    // Live MCP Sandbox Controller
    initMCPSandbox();

    // Prompt Recipe Switcher (Slide 19)
    initPromptRecipeSwitcher();

    // HooHelper Query Copy Handler (Slide 21)
    initHooQueryCopyHandlers();

    // Staff deck: live toolbox, "Try it" sandbox, flow walk-through
    initLiveToolbox();
    initAskSandbox();
    initHowFlow();

    // Smart Auto-Pacer & Auto-Advance Controller
    initSmartAutoPacer(api, totalSteps);
});

/* Smart Auto-Pacer & Dynamic Auto-Advance Engine */
function initSmartAutoPacer(api, totalSteps) {
    var toggleBtn = document.getElementById("pacerToggleBtn");
    var icon = document.getElementById("pacerIcon");
    var btnText = document.getElementById("pacerBtnText");
    var totalTimeEl = document.getElementById("pacerTotalTime");
    var slideCountdownEl = document.getElementById("pacerSlideCountdown");
    var statusPill = document.getElementById("pacerStatusPill");
    var statusText = document.getElementById("pacerStatusText");
    var durationSelect = document.getElementById("pacerDurationSelect");

    var state = {
        active: false,
        totalAllottedSeconds: 1800, // default 30 mins for 30-35m talk
        startTime: null,
        currentSlideIndex: 1,
        slideSecondsRemaining: 90,
        slideTargetSeconds: 90,
        timerId: null
    };

    if (durationSelect) {
        state.totalAllottedSeconds = parseInt(durationSelect.value, 10) || 1800;
        durationSelect.addEventListener("change", function () {
            state.totalAllottedSeconds = parseInt(this.value, 10) || 1800;
            recalculatePacer();
            updateUI();
        });
    }

    function formatMMSS(seconds) {
        var sec = Math.max(0, Math.floor(seconds));
        var m = Math.floor(sec / 60);
        var s = sec % 60;
        return (m < 10 ? "0" + m : m) + ":" + (s < 10 ? "0" + s : s);
    }

    function recalculatePacer() {
        if (!state.startTime) return;
        var elapsedTotal = (Date.now() - state.startTime) / 1000;
        var totalRemaining = Math.max(0, state.totalAllottedSeconds - elapsedTotal);

        // Slide steps left, including current slide
        var remainingSlides = Math.max(1, totalSteps - state.currentSlideIndex + 1);

        // Calculate dynamic slide allocation
        var perSlideSeconds = Math.max(5, Math.round(totalRemaining / remainingSlides));
        state.slideTargetSeconds = perSlideSeconds;
        state.slideSecondsRemaining = perSlideSeconds;
    }

    function updateUI() {
        var elapsedTotal = state.startTime ? (Date.now() - state.startTime) / 1000 : 0;
        var totalRemaining = Math.max(0, state.totalAllottedSeconds - elapsedTotal);

        if (totalTimeEl) {
            totalTimeEl.textContent = formatMMSS(totalRemaining);
        }

        var slideBarEl = document.getElementById("pacerSlideBar");
        if (slideBarEl) {
            var pct = state.slideTargetSeconds > 0 
                ? Math.max(0, Math.min(100, (state.slideSecondsRemaining / state.slideTargetSeconds) * 100))
                : 100;
            slideBarEl.style.width = pct + "%";

            if (pct <= 20) {
                slideBarEl.style.background = "linear-gradient(90deg, #f43f5e, #fb7185)";
            } else if (pct <= 45) {
                slideBarEl.style.background = "linear-gradient(90deg, #f59e0b, #fbbf24)";
            } else {
                slideBarEl.style.background = "linear-gradient(90deg, var(--accent-cyan), var(--accent-emerald))";
            }
        }

        if (statusPill && statusText) {
            var target = state.slideTargetSeconds;
            statusPill.className = "pacer-status-pill";
            if (!state.active) {
                statusPill.classList.add("on-track");
                statusText.textContent = Math.round(state.totalAllottedSeconds / 60) + "m Pace";
            } else if (target >= 60) {
                statusPill.classList.add("on-track");
                statusText.textContent = "🟢 On Track (" + target + "s/slide)";
            } else if (target >= 35) {
                statusPill.classList.add("tight");
                statusText.textContent = "🟡 Move Along (" + target + "s/slide)";
            } else {
                statusPill.classList.add("speed-up");
                statusText.textContent = "🔴 Speed Up (" + target + "s/slide)";
            }
        }
    }

    function tick() {
        if (!state.active) return;

        state.slideSecondsRemaining -= 1;

        if (state.slideSecondsRemaining <= 0) {
            // Auto advance to next slide
            if (state.currentSlideIndex < totalSteps) {
                api.next();
            } else {
                // End of presentation
                stopPacer();
                if (statusText) statusText.textContent = "🏁 Complete!";
                return;
            }
        }

        updateUI();
    }

    function startPacer() {
        state.active = true;
        if (!state.startTime) {
            state.startTime = Date.now();
        }
        recalculatePacer();

        if (toggleBtn) {
            toggleBtn.classList.add("active");
            if (icon) icon.className = "fa-solid fa-pause";
            if (btnText) btnText.textContent = "Pacing On";
        }

        if (state.timerId) clearInterval(state.timerId);
        state.timerId = setInterval(tick, 1000);
        updateUI();
    }

    function stopPacer() {
        state.active = false;
        if (state.timerId) clearInterval(state.timerId);
        state.timerId = null;

        if (toggleBtn) {
            toggleBtn.classList.remove("active");
            if (icon) icon.className = "fa-solid fa-play";
            if (btnText) btnText.textContent = "Auto Pacer";
        }
        updateUI();
    }

    function togglePacer() {
        if (state.active) {
            stopPacer();
        } else {
            startPacer();
        }
    }

    if (toggleBtn) {
        toggleBtn.addEventListener("click", togglePacer);
    }

    // Keyboard Shortcut 'P' to toggle pacer
    document.addEventListener("keydown", function (e) {
        if (e.key === "p" || e.key === "P") {
            if (["INPUT", "TEXTAREA", "SELECT"].indexOf(document.activeElement.tagName) === -1) {
                togglePacer();
            }
        }
    });

    // Step change hook: whenever impress changes step
    var steps = document.querySelectorAll(".step");
    steps.forEach(function (step, index) {
        step.addEventListener("impress:stepenter", function () {
            state.currentSlideIndex = index + 1;
            if (state.active) {
                recalculatePacer();
                updateUI();
            } else {
                state.slideTargetSeconds = Math.round(state.totalAllottedSeconds / totalSteps);
                state.slideSecondsRemaining = state.slideTargetSeconds;
                updateUI();
            }
        });
    });

    updateUI();
}

/* Canvas 2D Vector Space Simulation with High DPI & Collision-Free Labels */
function initVectorCanvas() {
    var canvas = document.getElementById("vectorCanvas");
    if (!canvas) return;

    var container = canvas.parentElement;

    function renderCanvas() {
        var dpr = window.devicePixelRatio || 2;
        var width = container.clientWidth || 800;
        var height = container.clientHeight || 350;

        canvas.width = width * dpr;
        canvas.height = height * dpr;
        canvas.style.width = width + 'px';
        canvas.style.height = height + 'px';

        var ctx = canvas.getContext("2d");
        ctx.scale(dpr, dpr);

        var origin = { x: width * 0.45, y: height * 0.82 };

        // Query Presets
        var queries = {
            'car': {
                text: 'Query: "vintage car in front of building"',
                angle: -40,
                length: 210,
                simText: '0.52 (52% cosine sim)',
                matchedCategory: 'car'
            },
            'dog': {
                text: 'Query: "dog"',
                angle: -80,
                length: 210,
                simText: '0.88 (88% cosine sim)',
                matchedCategory: 'dog'
            },
            'inu': {
                text: 'Query: "犬" (Japanese Dog)',
                angle: -72,
                length: 210,
                simText: '0.85 (85% cosine sim)',
                matchedCategory: 'dog'
            },
            'bird': {
                text: 'Query: "sketches of birds"',
                angle: -135,
                length: 210,
                simText: '0.79 (79% cosine sim)',
                matchedCategory: 'bird'
            }
        };

        // All Vector Nodes in Space with distinct non-overlapping positions & label offsets
        var allNodes = [
            {
                id: 'n_car_1',
                title: '1920s Automobile - Chicago',
                score: '52%',
                angle: -48,
                length: 215,
                category: 'car',
                align: 'right',
                offsetY: 22
            },
            {
                id: 'n_car_2',
                title: 'Antique Coupe - Freetown',
                score: '51%',
                angle: -30,
                length: 225,
                category: 'car',
                align: 'right',
                offsetY: -6
            },
            {
                id: 'n_dog_1',
                title: 'Hounds in Meadow',
                score: '88%',
                angle: -88,
                length: 215,
                category: 'dog',
                align: 'left',
                offsetY: -10
            },
            {
                id: 'n_dog_2',
                title: 'Shiba Inu Woodblock Print',
                score: '85%',
                angle: -70,
                length: 205,
                category: 'dog',
                align: 'right',
                offsetY: -10
            },
            {
                id: 'n_bird_1',
                title: 'Audubon Avian Sketch',
                score: '79%',
                angle: -140,
                length: 205,
                category: 'bird',
                align: 'left',
                offsetY: -10
            },
            {
                id: 'n_bird_2',
                title: 'Falcon Line Illustration',
                score: '75%',
                angle: -125,
                length: 220,
                category: 'bird',
                align: 'left',
                offsetY: 12
            }
        ];

        var activeKey = window.currentVectorQueryKey || 'car';

        ctx.clearRect(0, 0, width, height);

        // Draw Subdued Grid Background
        ctx.strokeStyle = "rgba(255, 255, 255, 0.05)";
        ctx.lineWidth = 1;
        for (var x = 0; x < width; x += 40) {
            ctx.beginPath();
            ctx.moveTo(x, 0);
            ctx.lineTo(x, height);
            ctx.stroke();
        }
        for (var y = 0; y < height; y += 40) {
            ctx.beginPath();
            ctx.moveTo(0, y);
            ctx.lineTo(width, y);
            ctx.stroke();
        }

        // Draw Axes
        ctx.strokeStyle = "rgba(255, 255, 255, 0.2)";
        ctx.lineWidth = 1.5;
        ctx.beginPath();
        ctx.moveTo(origin.x, 20);
        ctx.lineTo(origin.x, height - 20);
        ctx.moveTo(40, origin.y);
        ctx.lineTo(width - 40, origin.y);
        ctx.stroke();

        // Origin Label
        ctx.fillStyle = "#64748b";
        ctx.font = "11px Fira Code";
        ctx.fillText("(0,0) Vector Origin", origin.x - 55, origin.y + 20);

        var qData = queries[activeKey];
        var qRad = qData.angle * (Math.PI / 180);
        var qEnd = {
            x: origin.x + qData.length * Math.cos(qRad),
            y: origin.y + qData.length * Math.sin(qRad)
        };

        // Draw Image Embedding Vectors & Node Badges
        allNodes.forEach(function (node) {
            var nRad = node.angle * (Math.PI / 180);
            var nEnd = {
                x: origin.x + node.length * Math.cos(nRad),
                y: origin.y + node.length * Math.sin(nRad)
            };

            var isMatched = node.category === qData.matchedCategory;

            // Vector Ray Line
            ctx.strokeStyle = isMatched ? "rgba(0, 240, 255, 0.6)" : "rgba(255, 255, 255, 0.12)";
            ctx.lineWidth = isMatched ? 2 : 1;
            ctx.setLineDash(isMatched ? [] : [3, 3]);

            ctx.beginPath();
            ctx.moveTo(origin.x, origin.y);
            ctx.lineTo(nEnd.x, nEnd.y);
            ctx.stroke();
            ctx.setLineDash([]);

            // Distance similarity connector between query vector and matched image
            if (isMatched) {
                ctx.strokeStyle = "rgba(168, 85, 247, 0.5)";
                ctx.lineWidth = 1.5;
                ctx.setLineDash([4, 4]);
                ctx.beginPath();
                ctx.moveTo(qEnd.x, qEnd.y);
                ctx.lineTo(nEnd.x, nEnd.y);
                ctx.stroke();
                ctx.setLineDash([]);
            }

            // Draw Node Circle Point
            ctx.fillStyle = isMatched ? "#00f0ff" : "#475569";
            ctx.shadowColor = isMatched ? "#00f0ff" : "transparent";
            ctx.shadowBlur = isMatched ? 10 : 0;
            ctx.beginPath();
            ctx.arc(nEnd.x, nEnd.y, isMatched ? 6 : 4, 0, Math.PI * 2);
            ctx.fill();
            ctx.shadowBlur = 0;

            // Render Crisp Pill Badge Label
            drawNodeLabel(ctx, node.title, node.score, nEnd.x, nEnd.y, node.align, node.offsetY, isMatched);
        });

        // Draw Query Vector Arrow (Cyan Glowing Line)
        ctx.strokeStyle = "#00f0ff";
        ctx.lineWidth = 3;
        ctx.shadowColor = "#00f0ff";
        ctx.shadowBlur = 12;

        ctx.beginPath();
        ctx.moveTo(origin.x, origin.y);
        ctx.lineTo(qEnd.x, qEnd.y);
        ctx.stroke();
        ctx.shadowBlur = 0;

        // Arrow Endpoint Node
        ctx.fillStyle = "#00f0ff";
        ctx.beginPath();
        ctx.arc(qEnd.x, qEnd.y, 7, 0, Math.PI * 2);
        ctx.fill();

        // Draw Query Label Pill
        drawQueryLabel(ctx, qData.text, qEnd.x, qEnd.y - 14);
    }

    window.currentVectorQueryKey = 'car';
    renderCanvas();

    window.addEventListener("resize", renderCanvas);

    // Preset Buttons Handler
    var selectorBtns = document.querySelectorAll(".vector-preset-btn");
    selectorBtns.forEach(function (btn) {
        btn.addEventListener("click", function () {
            selectorBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            var qKey = btn.dataset.query;
            window.currentVectorQueryKey = qKey;
            renderCanvas();

            var simLabel = document.getElementById("vectorSimScore");
            if (simLabel) {
                var scores = {
                    'car': '0.52 (52% cosine sim)',
                    'dog': '0.88 (88% cosine sim)',
                    'inu': '0.85 (85% cosine sim)',
                    'bird': '0.79 (79% cosine sim)'
                };
                simLabel.textContent = scores[qKey] || '0.50';
            }
        });
    });
}

/* Helper to render crisp node labels with background dark pill box */
function drawNodeLabel(ctx, title, score, x, y, align, offsetY, isMatched) {
    ctx.save();
    ctx.font = isMatched ? "bold 12px Inter" : "11px Inter";

    var titleWidth = ctx.measureText(title).width;
    var badgeText = "[" + score + "]";
    ctx.font = "bold 10px Fira Code";
    var scoreWidth = ctx.measureText(badgeText).width;

    var paddingX = 8;
    var paddingY = 5;
    var totalWidth = titleWidth + scoreWidth + 14;
    var height = 22;

    var rectX = align === 'left' ? x - totalWidth - 10 : x + 10;
    var rectY = y - height / 2 + offsetY;

    // Draw dark glass pill background
    ctx.fillStyle = isMatched ? "rgba(15, 23, 42, 0.92)" : "rgba(15, 23, 42, 0.75)";
    ctx.strokeStyle = isMatched ? "rgba(0, 240, 255, 0.6)" : "rgba(255, 255, 255, 0.15)";
    ctx.lineWidth = 1;

    ctx.beginPath();
    ctx.roundRect(rectX, rectY, totalWidth + paddingX, height, 6);
    ctx.fill();
    ctx.stroke();

    // Draw Title Text
    ctx.fillStyle = isMatched ? "#ffffff" : "#94a3b8";
    ctx.font = isMatched ? "bold 11px Inter" : "11px Inter";
    ctx.fillText(title, rectX + paddingX, rectY + 15);

    // Draw Score Badge Text
    if (isMatched) {
        ctx.fillStyle = "#00f0ff";
        ctx.font = "bold 10px Fira Code";
        ctx.fillText(score, rectX + paddingX + titleWidth + 6, rectY + 14);
    }

    ctx.restore();
}

/* Helper to render glowing query label pill */
function drawQueryLabel(ctx, text, x, y) {
    ctx.save();
    ctx.font = "bold 12px Fira Code";

    var textWidth = ctx.measureText(text).width;
    var paddingX = 10;
    var height = 24;
    var rectX = x - textWidth / 2 - paddingX;
    var rectY = y - height - 12;

    ctx.fillStyle = "rgba(0, 240, 255, 0.15)";
    ctx.strokeStyle = "#00f0ff";
    ctx.lineWidth = 1.5;

    ctx.beginPath();
    ctx.roundRect(rectX, rectY, textWidth + paddingX * 2, height, 8);
    ctx.fill();
    ctx.stroke();

    ctx.fillStyle = "#00f0ff";
    ctx.fillText(text, rectX + paddingX, rectY + 16);
    ctx.restore();
}

/* Multi-Tool MCP Sandbox Execution Controller */
function initMCPSandbox() {
    var btnRun = document.getElementById("btnRunMCP");
    var reqOutput = document.getElementById("mcpReqOutput");
    var resOutput = document.getElementById("mcpResOutput");
    var tabBtns = document.querySelectorAll(".mcp-tab-btn");

    if (!btnRun) return;

    var endpoint = "https://occupancy-reporting-gateway-mohw8c1jug.gateway.bedrock-agentcore.us-east-1.amazonaws.com/mcp";

    var toolPresets = {
        catalog: {
            name: "VirgoCatalogRuntime___search_catalog",
            args: {
                query: "artificial intelligence in education",
                pool: "uva_library",
                rows: 2
            },
            simulated: {
                jsonrpc: "2.0",
                id: 1,
                result: {
                    content: [
                        {
                            type: "text",
                            text: "### Search Results for *\"artificial intelligence in education\"* (pool: uva_library)\n\n" +
                                  "1. **Teaching with AI : a practical guide to a new frontier in education**\n" +
                                  "   - **Author**: Bowen, José Antonio; Watson, C. Edward\n" +
                                  "   - **Status**: 🟢 **On shelf**\n" +
                                  "   - **Location**: Clemons Library (Stacks)\n" +
                                  "   - **Call Number**: `LB1028.43 .B69 2024`\n" +
                                  "   - **Virgo Link**: https://search.lib.virginia.edu/catalog/u10394821\n\n" +
                                  "2. **Artificial intelligence in higher education : a critical introduction**\n" +
                                  "   - **Author**: Knox, Jeremy\n" +
                                  "   - **Status**: 🌐 **Online access**\n" +
                                  "   - **Online URL**: https://doi.org/10.4324/9781003456789\n" +
                                  "   - **Virgo Link**: https://search.lib.virginia.edu/catalog/u9832711"
                        }
                    ]
                }
            }
        },
        images: {
            name: "BedrockKBRuntime___search_virgo_image_suggestions",
            args: {
                query: "Rotunda on fire 1895",
                count: 2
            },
            simulated: {
                jsonrpc: "2.0",
                id: 1,
                result: {
                    content: [
                        {
                            type: "text",
                            text: "### Visual History & Images for *\"Rotunda on fire 1895\"*\n\n" +
                                  "1. **Ruins of the Rotunda after the fire of October 27, 1895**\n" +
                                  "   - **Collection**: UVA Prints and Photographs Collection\n" +
                                  "   - **Identifier**: `uva-lib:2162721`\n" +
                                  "   - **IIIF Image URL**: `https://iiif.lib.virginia.edu/iiif/uva-lib:2162721/full/!300,300/0/default.jpg`\n" +
                                  "   - **Virgo Image Page**: https://search.lib.virginia.edu/sources/images/items/uva-lib:2162721\n\n" +
                                  "2. **Rotunda Annex burning during the 1895 fire**\n" +
                                  "   - **Collection**: Albert and Shirley Small Special Collections Library\n" +
                                  "   - **Identifier**: `uva-lib:2162394`\n" +
                                  "   - **IIIF Image URL**: `https://iiif.lib.virginia.edu/iiif/uva-lib:2162394/full/!300,300/0/default.jpg`\n" +
                                  "   - **Virgo Image Page**: https://search.lib.virginia.edu/sources/images/items/uva-lib:2162394"
                        }
                    ]
                }
            }
        },
        hours: {
            name: "OccupancyReportingRuntime___get_library_hours",
            args: {
                library: "Shannon",
                start_date: "2026-09-23",
                end_date: "2026-09-25"
            },
            simulated: {
                jsonrpc: "2.0",
                id: 1,
                result: {
                    content: [
                        {
                            type: "text",
                            text: "### Operating Hours for **Edgar Shannon Library** (LibCal ID: 2090)\n\n" +
                                  "| Date | Day | Hours |\n" +
                                  "| :--- | :--- | :--- |\n" +
                                  "| 2026-09-23 | Wednesday | 8:00 AM – 12:00 AM |\n" +
                                  "| 2026-09-24 | Thursday | 8:00 AM – 12:00 AM |\n" +
                                  "| 2026-09-25 | Friday | 8:00 AM – 9:00 PM |\n\n" +
                                  "*Note: Scholars' Lab inside Shannon maintains separate makerspace hours (10:00 AM – 5:00 PM).*"
                        }
                    ]
                }
            }
        },
        occupancy: {
            method: "tools/call",
            name: "OccupancyReportingRuntime___get_occupancy_report",
            args: {
                library: "Clemons",
                start_date: "2026-09-01",
                end_date: "2026-09-07"
            },
            simulated: {
                jsonrpc: "2.0",
                id: 1,
                result: {
                    content: [
                        {
                            type: "text",
                            text: "### Occupancy & Traffic Report: **Clemons Library**\n" +
                                  "**Period**: 2026-09-01 to 2026-09-07 (7 open days, 100% camera coverage)\n\n" +
                                  "- **Total Ingress (Entries)**: 28,410\n" +
                                  "- **Total Egress (Exits)**: 28,195\n" +
                                  "- **Combined Foot Traffic**: 56,605\n" +
                                  "- **Average Daily Ingress**: 4,058 visitors/day\n" +
                                  "- **Peak Hour**: 2:00 PM – 3:00 PM (Avg. 412 concurrent occupants)\n" +
                                  "- **Peak Day**: Tuesday, Sept 2 (5,120 entries)\n\n" +
                                  "| Doorway / Entrance | Entries | Exits | Total | Activity Share |\n" +
                                  "| :--- | ---: | ---: | ---: | ---: |\n" +
                                  "| 4th Floor Main Doors (Clemons-Shannon Connector) | 18,240 | 17,980 | 36,220 | 64.0% |\n" +
                                  "| 2nd Floor Courtyard Entrance | 10,170 | 10,215 | 20,385 | 36.0% |"
                        }
                    ]
                }
            }
        },
        prompt_occupancy: {
            method: "prompts/get",
            name: "OccupancyReportingRuntime___occupancy_analysis_template",
            args: {
                library: "Clemons",
                start_date: "2026-09-01",
                end_date: "2026-09-07"
            },
            simulated: {
                jsonrpc: "2.0",
                id: 1,
                result: {
                    description: "Template for conducting a complete foot traffic and peak occupancy analysis for a UVA library over a date range.",
                    messages: [
                        {
                            role: "user",
                            content: {
                                type: "text",
                                text: "Please analyze occupancy and foot traffic data for Clemons between 2026-09-01 and 2026-09-07.\n\n" +
                                      "Follow these steps using the available tools:\n" +
                                      "1. Call `get_library_hours(library='Clemons', start_date='2026-09-01', end_date='2026-09-07')` to verify scheduled open/closed hours.\n" +
                                      "2. Call `get_foot_traffic(library='Clemons', start_date='2026-09-01', end_date='2026-09-07')` to retrieve total entries, exits, and daily averages.\n" +
                                      "3. Call `get_occupancy_report(library='Clemons', start_date='2026-09-01', end_date='2026-09-07')` for detailed peak occupancy, hour-by-hour distribution, and data confidence metrics.\n\n" +
                                      "Synthesize these findings into an executive summary highlighting peak utilization times and trends."
                            }
                        }
                    ]
                }
            }
        },
        prompt_item: {
            method: "prompts/get",
            name: "VirgoCatalogRuntime___item_availability_lookup_template",
            args: {
                item_id_or_title: "Artificial intelligence : a modern approach"
            },
            simulated: {
                jsonrpc: "2.0",
                id: 1,
                result: {
                    description: "Template for finding which library has a title, shelf location, call number, checkout status, and digital access.",
                    messages: [
                        {
                            role: "user",
                            content: {
                                type: "text",
                                text: "Please check where the user can get 'Artificial intelligence : a modern approach' (checkout / online).\n\n" +
                                      "Steps:\n" +
                                      "1. If 'Artificial intelligence : a modern approach' is an item ID (starts with 'u'), call `get_item_details(item_id='...')`.\n" +
                                      "2. If it is a title, call `search_by_field(query='Artificial intelligence : a modern approach', field='title', rows=15)`.\n" +
                                      "3. Answer with:\n" +
                                      "   - Circulating copies currently On shelf (library building + location + call number)\n" +
                                      "   - Online copies with the Access URL when available\n" +
                                      "   - Request / checked out copies (mention request, not as available now)\n" +
                                      "   - Special Collections separately (Reading Room use, not standard checkout)\n" +
                                      "4. Prefer exact title matches to the work the user named over criticism/companion volumes when the user wants the book itself.\n" +
                                      "5. Include Virgo record links for the best options."
                            }
                        }
                    ]
                }
            }
        },
        prompt_visual: {
            method: "prompts/get",
            name: "BedrockKBRuntime___visual_and_author_discovery_template",
            args: {
                query: "Alderman Library 1938 construction"
            },
            simulated: {
                jsonrpc: "2.0",
                id: 1,
                result: {
                    description: "Template for discovering visual media, images, and author suggestions across Virgo Knowledge Bases.",
                    messages: [
                        {
                            role: "user",
                            content: {
                                type: "text",
                                text: "Please find visual media, image suggestions, and related creators/authors for 'Alderman Library 1938 construction'.\n\n" +
                                      "Steps to perform:\n" +
                                      "1. Search image suggestions via `search_virgo_image_suggestions(query='Alderman Library 1938 construction')`.\n" +
                                      "2. Search author and creator suggestions via `search_virgo_suggestions(query='Alderman Library 1938 construction')`.\n" +
                                      "3. Search item suggestions via `search_virgo_item_suggestions(query='Alderman Library 1938 construction')`.\n" +
                                      "4. Synthesize the recommendations into a guide with links/identifiers (embed IIIF stream URLs)."
                            }
                        }
                    ]
                }
            }
        },
        prompt_comparison: {
            method: "prompts/get",
            name: "OccupancyReportingRuntime___library_comparison_template",
            args: {
                library1: "Shannon",
                library2: "Clemons",
                start_date: "2026-09-01",
                end_date: "2026-09-07"
            },
            simulated: {
                jsonrpc: "2.0",
                id: 1,
                result: {
                    description: "Template for comparing foot traffic, occupancy patterns, and utilization between two UVA library locations.",
                    messages: [
                        {
                            role: "user",
                            content: {
                                type: "text",
                                text: "Please compare occupancy and visitor activity between Shannon and Clemons for the period 2026-09-01 to 2026-09-07.\n\n" +
                                      "Steps to perform:\n" +
                                      "1. Check LibCal open hours via `get_library_hours` to exclude scheduled holiday closures.\n" +
                                      "2. Retrieve foot traffic totals for Shannon using `get_foot_traffic(library='Shannon', start_date='2026-09-01', end_date='2026-09-07')`.\n" +
                                      "3. Retrieve foot traffic totals for Clemons using `get_foot_traffic(library='Clemons', start_date='2026-09-01', end_date='2026-09-07')`.\n" +
                                      "4. Obtain occupancy reports for both locations (`get_occupancy_report`) to compare peak hours.\n" +
                                      "5. Compare peak hours, average daily entry volumes, and relative utilization percentages."
                            }
                        }
                    ]
                }
            }
        }
    };

    var currentPresetKey = "catalog";
    var reqIdCounter = 1;

    function updateSandboxView() {
        var preset = toolPresets[currentPresetKey];
        if (!preset) return;

        var isPrompt = preset.method === "prompts/get";
        var payload = {
            jsonrpc: "2.0",
            id: reqIdCounter,
            method: preset.method || "tools/call",
            params: {
                name: preset.name,
                arguments: preset.args
            }
        };

        if (reqOutput) {
            reqOutput.textContent = JSON.stringify(payload, null, 2);
        }
        if (resOutput) {
            resOutput.textContent = isPrompt 
                ? "// Prompt Template Recipe ready.\n// Click 'Run MCP Request' to retrieve the structured workflow instructions."
                : "// Tool Call ready.\n// Click 'Run MCP Request' to execute against the live AgentCore Gateway.";
        }
    }

    tabBtns.forEach(function (btn) {
        btn.addEventListener("click", function () {
            tabBtns.forEach(b => b.classList.remove("active"));
            btn.classList.add("active");
            currentPresetKey = btn.dataset.tool || "catalog";
            updateSandboxView();
        });
    });

    btnRun.addEventListener("click", function () {
        var preset = toolPresets[currentPresetKey];
        if (!preset) return;

        var isPrompt = preset.method === "prompts/get";
        btnRun.disabled = true;
        btnRun.textContent = isPrompt ? "Fetching Prompt..." : "Calling JSON-RPC...";

        var currentId = reqIdCounter++;
        var payload = {
            jsonrpc: "2.0",
            id: currentId,
            method: preset.method || "tools/call",
            params: {
                name: preset.name,
                arguments: preset.args
            }
        };

        if (reqOutput) {
            reqOutput.textContent = JSON.stringify(payload, null, 2);
        }

        if (resOutput) {
            resOutput.textContent = "// POST " + endpoint + "\n// Awaiting response from AWS Bedrock AgentCore Runtime (" + payload.method + ")...";
        }

        var controller = new AbortController();
        var timer = setTimeout(function () { controller.abort(); }, 12000);

        fetch(endpoint, {
            method: "POST",
            headers: {
                "Content-Type": "application/json",
                "Accept": "application/json, text/event-stream"
            },
            body: JSON.stringify(payload),
            signal: controller.signal
        })
        .then(function (response) {
            clearTimeout(timer);
            return response.json();
        })
        .then(function (data) {
            btnRun.disabled = false;
            btnRun.textContent = isPrompt ? "Get Prompt Template" : "Run MCP Tool Request";
            if (resOutput) {
                resOutput.textContent = "// Live Gateway Response (200 OK):\n" + JSON.stringify(data, null, 2);
            }
        })
        .catch(function (err) {
            clearTimeout(timer);
            btnRun.disabled = false;
            btnRun.textContent = isPrompt ? "Get Prompt Template" : "Run MCP Tool Request";
            if (resOutput) {
                resOutput.textContent = "// Gateway Response (Simulated / CORS Fallback):\n" + JSON.stringify(preset.simulated, null, 2);
            }
        });
    });

    updateSandboxView();
}

/* Prompt Recipe Switcher for Slide 19 */
function initPromptRecipeSwitcher() {
    var recipeBtns = document.querySelectorAll(".prompt-recipe-btn");
    if (!recipeBtns.length) return;

    recipeBtns.forEach(function (btn) {
        btn.addEventListener("click", function () {
            var targetRecipe = btn.dataset.recipe;
            recipeBtns.forEach(function (b) { b.classList.remove("active"); });
            btn.classList.add("active");

            var panes = document.querySelectorAll(".prompt-recipe-pane");
            panes.forEach(function (pane) {
                pane.classList.remove("active");
            });

            var targetPane = document.getElementById("pane-recipe-" + targetRecipe);
            if (targetPane) {
                targetPane.classList.add("active");
            }
        });
    });
}

/* HooHelper Query Copy Handler for Slide 21 */
function initHooQueryCopyHandlers() {
    var cards = document.querySelectorAll(".hoo-query-card");
    if (!cards.length) return;

    cards.forEach(function (card) {
        card.addEventListener("click", function () {
            var query = card.getAttribute("data-query");
            if (!query) return;

            var copyHint = card.querySelector(".copy-hint");
            if (navigator.clipboard && navigator.clipboard.writeText) {
                navigator.clipboard.writeText(query).then(function () {
                    if (copyHint) {
                        var originalHtml = copyHint.innerHTML;
                        copyHint.innerHTML = '<i class="fa-solid fa-check" style="color: var(--accent-emerald);"></i> Copied!';
                        setTimeout(function () {
                            copyHint.innerHTML = originalHtml;
                        }, 2000);
                    }
                }).catch(function () {
                    if (copyHint) copyHint.textContent = "Copied!";
                });
            }
        });
    });
}


/* ==================== STAFF DECK: shared gateway helpers ==================== */
var GATEWAY_URL = "https://occupancy-reporting-gateway-mohw8c1jug.gateway.bedrock-agentcore.us-east-1.amazonaws.com/mcp";

function gatewayCall(method, params, timeoutMs) {
    var controller = new AbortController();
    var timer = setTimeout(function () { controller.abort(); }, timeoutMs || 15000);
    return fetch(GATEWAY_URL, {
        method: "POST",
        headers: { "Content-Type": "application/json", "Accept": "application/json, text/event-stream" },
        body: JSON.stringify({ jsonrpc: "2.0", id: Date.now(), method: method, params: params || {} }),
        signal: controller.signal
    }).then(function (r) {
        clearTimeout(timer);
        if (!r.ok) throw new Error("HTTP " + r.status);
        return r.json();
    }).then(function (data) {
        if (data.error) throw new Error(data.error.message || "gateway error");
        return data.result;
    });
}

/* Follow nextCursor so long lists come back whole. */
function gatewayList(method, key) {
    var all = [];
    function page(cursor) {
        return gatewayCall(method, cursor ? { cursor: cursor } : {}).then(function (res) {
            all = all.concat(res[key] || []);
            return res.nextCursor ? page(res.nextCursor) : all;
        });
    }
    return page(null);
}

function escapeHtml(s) {
    return String(s).replace(/[&<>"']/g, function (c) {
        return { "&": "&amp;", "<": "&lt;", ">": "&gt;", '"': "&quot;", "'": "&#39;" }[c];
    });
}

/* Just enough markdown for tool output: headings, bullets, bold, code, links, tables. */
function miniMarkdown(md) {
    var lines = String(md).split("\n");
    var html = [];
    var i = 0;
    function inline(t) {
        t = escapeHtml(t);
        t = t.replace(/\[([^\]]+)\]\((https?:[^)\s]+)\)/g, '<a href="$2" target="_blank">$1</a>');
        t = t.replace(/(^|[\s(])(https?:\/\/[^\s<)]+)/g, '$1<a href="$2" target="_blank">$2</a>');
        t = t.replace(/\*\*([^*]+)\*\*/g, "<strong>$1</strong>");
        t = t.replace(/`([^`]+)`/g, "<code>$1</code>");
        t = t.replace(/(^|\s)_([^_]+)_(?=\s|$)/g, "$1<em>$2</em>");
        return t;
    }
    while (i < lines.length) {
        var line = lines[i];
        if (/^\s*\|/.test(line)) {
            var rows = [];
            while (i < lines.length && /^\s*\|/.test(lines[i])) { rows.push(lines[i]); i++; }
            var cells = rows.filter(function (r) { return !/^\s*\|\s*:?-{2,}/.test(r); }).map(function (r) {
                return r.trim().replace(/^\||\|$/g, "").split("|").map(function (c) { return c.trim(); });
            });
            var t = "<table class='md-table'>";
            cells.forEach(function (row, ri) {
                var tag = ri === 0 ? "th" : "td";
                t += "<tr>" + row.map(function (c) { return "<" + tag + ">" + inline(c) + "</" + tag + ">"; }).join("") + "</tr>";
            });
            html.push(t + "</table>");
            continue;
        }
        var h = line.match(/^(#{1,4})\s+(.*)/);
        if (h) { html.push("<div class='md-h md-h" + h[1].length + "'>" + inline(h[2]) + "</div>"); i++; continue; }
        var b = line.match(/^(\s*)[-*]\s+(.*)/);
        if (b) { html.push("<div class='md-li' style='margin-left:" + (b[1].length * 6 + 4) + "px'>• " + inline(b[2]) + "</div>"); i++; continue; }
        var n = line.match(/^(\d+)\.\s+(.*)/);
        if (n) { html.push("<div class='md-li'>" + n[1] + ". " + inline(n[2]) + "</div>"); i++; continue; }
        if (line.trim() === "") { html.push("<div class='md-gap'></div>"); i++; continue; }
        html.push("<div>" + inline(line) + "</div>");
        i++;
    }
    return html.join("");
}

function isoDate(d) {
    var m = d.getMonth() + 1, day = d.getDate();
    return d.getFullYear() + "-" + (m < 10 ? "0" + m : m) + "-" + (day < 10 ? "0" + day : day);
}

function lastWeekRange() {
    var d = new Date();
    var dow = (d.getDay() + 6) % 7; // Monday = 0
    var thisMonday = new Date(d.getFullYear(), d.getMonth(), d.getDate() - dow);
    var lastMonday = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - 7);
    var lastSunday = new Date(thisMonday.getFullYear(), thisMonday.getMonth(), thisMonday.getDate() - 1);
    return [isoDate(lastMonday), isoDate(lastSunday)];
}

function onStepEnter(stepId, fn) {
    var el = document.getElementById(stepId);
    if (!el) return;
    var done = false;
    function once() {
        if (!done) { done = true; fn(); }
    }
    el.addEventListener("impress:stepenter", once);
    // Opened straight onto this slide: impress already fired stepenter.
    if (el.classList.contains("active")) once();
}

/* ==================== STAFF DECK: live counts + toolbox ==================== */
var TOOLBOX_SERVERS = [
    { prefix: "OccupancyReportingRuntime", label: "Hours, rooms, events & gate counts", icon: "fa-calendar-days", color: "var(--accent-amber)", source: "LibCal + door counters" },
    { prefix: "VirgoCatalogRuntime", label: "Catalog", icon: "fa-book", color: "var(--accent-cyan)", source: "Virgo" },
    { prefix: "BedrockKBRuntime", label: "Websites & digital images", icon: "fa-globe", color: "var(--accent-violet)", source: "Library sites + collections, searched by meaning" },
    { prefix: "UVATransitRuntime", label: "Buses", icon: "fa-bus", color: "var(--accent-rose)", source: "UTS live feed" }
];

/* Recorded 2026-10-19 so the slide still works offline. */
var RECORDED_TOOLS = {
    OccupancyReportingRuntime: ["get_library_hours", "get_libraries", "search_space_availability", "list_space_items", "get_space_item", "get_space_categories", "get_space_search_filters", "list_space_seats", "get_space_seat", "get_equipment_categories", "get_equipment_category", "list_equipment_items", "get_equipment_item", "list_events", "search_events", "get_event", "list_event_calendars", "get_foot_traffic", "get_traffic_by_period", "get_occupancy_report", "get_entrance_traffic", "list_library_entrances", "get_walking_directions", "get_accessible_routes_map"],
    VirgoCatalogRuntime: ["search_catalog", "search_by_field", "get_item_details"],
    BedrockKBRuntime: ["search_uvalib_web", "search_virgo_image_suggestions", "search_virgo_item_suggestions", "search_virgo_suggestions", "retrieve_knowledge_base"],
    UVATransitRuntime: ["find_bus_trip", "get_next_buses", "find_bus_stops", "get_bus_locations", "get_bus_route", "list_bus_routes"]
};

function renderToolbox(byServer, live) {
    var grid = document.getElementById("toolboxGroups");
    if (!grid) return;
    grid.innerHTML = TOOLBOX_SERVERS.map(function (s) {
        var tools = byServer[s.prefix] || [];
        return "<div class='toolbox-card' style='--c:" + s.color + "'>" +
            "<div class='toolbox-head'><i class='fa-solid " + s.icon + "'></i> " + s.label +
            "<span class='toolbox-count'>" + tools.length + "</span></div>" +
            "<div class='toolbox-source'>" + escapeHtml(s.source) + "</div>" +
            "<div class='toolbox-tools'>" + tools.map(function (t) { return "<code>" + escapeHtml(t) + "</code>"; }).join("") + "</div>" +
            "</div>";
    }).join("");
    var foot = document.getElementById("toolboxFoot");
    if (foot) {
        foot.textContent = live
            ? "Live from the gateway just now. These names (plus a plain-English description each) are exactly what the AI sees."
            : "Recorded " + (window.RECORDED_AT || "") + " (gateway unreachable). These names, plus a description each, are what the AI sees.";
    }
}

function initLiveToolbox() {
    renderToolbox(RECORDED_TOOLS, false);
    var badge = document.querySelector("[data-live-status]");

    function setBadge(ok, text) {
        if (!badge) return;
        badge.classList.toggle("ok", ok);
        badge.classList.toggle("offline", !ok);
        badge.querySelector("span").textContent = text;
    }

    function load() {
        Promise.all([
            gatewayList("tools/list", "tools"),
            gatewayList("prompts/list", "prompts"),
            gatewayList("resources/list", "resources")
        ]).then(function (res) {
            var counts = { tools: res[0].length, prompts: res[1].length, resources: res[2].length };
            Object.keys(counts).forEach(function (k) {
                document.querySelectorAll("[data-live-count='" + k + "']").forEach(function (el) { el.textContent = counts[k]; });
            });
            var byServer = {};
            res[0].forEach(function (t) {
                var parts = t.name.split("___");
                (byServer[parts[0]] = byServer[parts[0]] || []).push(parts[1] || t.name);
            });
            renderToolbox(byServer, true);
            setBadge(true, "live from gateway");
        }).catch(function () {
            setBadge(false, "recorded " + (window.RECORDED_AT || ""));
        });
    }

    onStepEnter("mcp-provides", load);
    onStepEnter("toolbox", function () {
        if (!badge || !badge.classList.contains("ok")) load();
    });
}

/* ==================== STAFF DECK: "Try it" sandbox ==================== */
function initAskSandbox() {
    var presetsEl = document.getElementById("askPresets");
    if (!presetsEl) return;
    var qEl = document.getElementById("askQuestion");
    var callEl = document.getElementById("askCall");
    var runBtn = document.getElementById("askRun");
    var rawToggle = document.getElementById("askRawToggle");
    var rawEl = document.getElementById("askRaw");
    var resultEl = document.getElementById("askResult");
    var sourceEl = document.getElementById("askSource");

    var week = lastWeekRange();
    var today = isoDate(new Date());

    var presets = [
        { key: "hours", icon: "fa-clock", label: "Hours", question: "When is Clemons open today?",
          kind: "Tool", method: "tools/call", name: "OccupancyReportingRuntime___get_library_hours",
          args: { library: "Clemons", start_date: today } },
        { key: "bus", icon: "fa-bus", label: "Buses", question: "How do I get from Shannon to Darden by bus?",
          kind: "Tool", method: "tools/call", name: "UVATransitRuntime___find_bus_trip",
          args: { from_place: "Shannon Library", to_place: "Darden" } },
        { key: "traffic", icon: "fa-chart-column", label: "Gate counts", question: "How busy was Shannon each day last week?",
          kind: "Tool", method: "tools/call", name: "OccupancyReportingRuntime___get_traffic_by_period",
          args: { library: "Shannon", start_date: week[0], end_date: week[1], period: "day" } },
        { key: "catalog", icon: "fa-book", label: "Catalog", question: "Do we have books about Jefferson's Rotunda?",
          kind: "Tool", method: "tools/call", name: "VirgoCatalogRuntime___search_catalog",
          args: { query: "Jefferson architecture Rotunda", rows: 3 } },
        { key: "web", icon: "fa-globe", label: "Website", question: "How do I renew a book?",
          kind: "Tool", method: "tools/call", name: "BedrockKBRuntime___search_uvalib_web",
          args: { query: "how do I renew a book", count: 2 } },
        { key: "events", icon: "fa-calendar-check", label: "Events", question: "What's happening at the library this week?",
          kind: "Tool", method: "tools/call", name: "OccupancyReportingRuntime___list_events",
          args: { days: 7, limit: 4 } },
        { key: "prompt", icon: "fa-scroll", label: "Template", question: "Recipe: check Shannon's hours for the next week",
          kind: "Prompt template", method: "prompts/get", name: "OccupancyReportingRuntime___operating_hours_check_template",
          args: { library: "Shannon", start_date: today, end_date: isoDate(new Date(Date.now() + 6 * 86400000)) } },
        { key: "resource", icon: "fa-file-lines", label: "Resource", question: "Reference: the accessibility map",
          kind: "Resource", method: "resources/read", uri: "uva://accessibility/central-grounds-ada-map" }
    ];
    var current = presets[0];

    function params(p) {
        return p.method === "resources/read" ? { uri: p.uri } : { name: p.name, arguments: p.args };
    }

    function friendlyCall(p) {
        var html = "<div class='ask-kind'>" + p.kind + "</div>";
        if (p.method === "resources/read") {
            return html + "<div class='ask-tool'>" + escapeHtml(p.uri) + "</div>";
        }
        html += "<div class='ask-tool'>" + escapeHtml(p.name.split("___")[1]) +
            "<span class='ask-server'>on " + escapeHtml(p.name.split("___")[0].replace("Runtime", "")) + "</span></div>";
        html += "<div class='ask-args'>" + Object.keys(p.args).map(function (k) {
            return "<span><em>" + escapeHtml(k.replace(/_/g, " ")) + "</em> " + escapeHtml(String(p.args[k])) + "</span>";
        }).join("") + "</div>";
        return html;
    }

    function textOf(result) {
        if (!result) return "";
        if (result.content) return result.content.map(function (c) { return c.text || ""; }).join("\n");
        if (result.messages) return result.messages.map(function (m) { return (m.content && m.content.text) || ""; }).join("\n");
        if (result.contents) return result.contents.map(function (c) { return c.text || c.uri || ""; }).join("\n");
        return JSON.stringify(result, null, 2);
    }

    function show(p) {
        current = p;
        presetsEl.querySelectorAll("button").forEach(function (b) { b.classList.toggle("active", b.dataset.key === p.key); });
        qEl.textContent = "“" + p.question + "”";
        callEl.innerHTML = friendlyCall(p);
        rawEl.textContent = JSON.stringify({ jsonrpc: "2.0", id: 1, method: p.method, params: params(p) }, null, 2);
        sourceEl.textContent = "";
        sourceEl.className = "ask-source";
        resultEl.innerHTML = "<p style='color: var(--text-muted);'>Press <strong>Ask the gateway</strong> to send this for real.</p>";
    }

    presetsEl.innerHTML = presets.map(function (p) {
        return "<button class='mcp-tab-btn' data-key='" + p.key + "'><i class='fa-solid " + p.icon + "'></i> " + p.label + "</button>";
    }).join("");
    presetsEl.querySelectorAll("button").forEach(function (b) {
        b.addEventListener("click", function () {
            show(presets.filter(function (p) { return p.key === b.dataset.key; })[0]);
        });
    });

    rawToggle.addEventListener("change", function () { rawEl.hidden = !rawToggle.checked; });

    runBtn.addEventListener("click", function () {
        var p = current;
        var started = Date.now();
        runBtn.disabled = true;
        runBtn.innerHTML = "<i class='fa-solid fa-spinner fa-spin'></i> Asking…";
        resultEl.innerHTML = "<p style='color: var(--text-muted);'>Waiting for the library's MCP server…</p>";
        gatewayCall(p.method, params(p), 20000).then(function (result) {
            if (p !== current) return;
            sourceEl.textContent = "live · " + ((Date.now() - started) / 1000).toFixed(1) + "s";
            sourceEl.className = "ask-source ok";
            resultEl.innerHTML = miniMarkdown(textOf(result));
        }).catch(function () {
            if (p !== current) return;
            var rec = (window.RECORDED_RESPONSES || {})[p.key];
            sourceEl.textContent = "offline · recorded " + (window.RECORDED_AT || "");
            sourceEl.className = "ask-source offline";
            resultEl.innerHTML = rec ? miniMarkdown(rec) : "<p>No connection and no recording for this one.</p>";
        }).then(function () {
            runBtn.disabled = false;
            runBtn.innerHTML = "<i class='fa-solid fa-play'></i> Ask the gateway";
        });
    });

    show(presets[0]);
}

/* ==================== STAFF DECK: "What happens when you ask" walk-through ==================== */
function initHowFlow() {
    var flow = document.getElementById("howFlow");
    if (!flow) return;
    var steps = Array.prototype.slice.call(flow.querySelectorAll(".flow-step"));
    var timer = null;

    function light(n) {
        steps.forEach(function (s, i) {
            s.classList.toggle("lit", i < n);
            s.classList.toggle("current", i === n - 1);
        });
    }

    function play() {
        clearInterval(timer);
        var n = 0;
        light(0);
        timer = setInterval(function () {
            n++;
            light(n);
            if (n >= steps.length) clearInterval(timer);
        }, 1400);
    }

    steps.forEach(function (s, i) {
        s.addEventListener("click", function () { clearInterval(timer); light(i + 1); });
    });

    var step = document.getElementById("how-it-works");
    step.addEventListener("impress:stepenter", play);
    if (step.classList.contains("active")) play();
    step.addEventListener("impress:stepleave", function () { clearInterval(timer); });
}
