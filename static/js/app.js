/**
 * FrameFit AI — Main Frontend Controller
 */

(function () {
  const ALL_FRAMES = [
    { name: "Rectangle", asset: "/static/frames/rectangle.svg" },
    { name: "Square", asset: "/static/frames/square.svg" },
    { name: "Round", asset: "/static/frames/round.svg" },
    { name: "Oval", asset: "/static/frames/oval.svg" },
    { name: "Aviator", asset: "/static/frames/aviator.svg" },
    { name: "Wayfarer", asset: "/static/frames/wayfarer.svg" },
    { name: "Geometric", asset: "/static/frames/geometric.svg" },
    { name: "Rimless", asset: "/static/frames/rimless.svg" },
    { name: "Cat Eye", asset: "/static/frames/cat-eye.svg" },
    { name: "Browline", asset: "/static/frames/browline.svg" },
    { name: "Oversized", asset: "/static/frames/oversized.svg" },
    { name: "Clubmaster", asset: "/static/frames/clubmaster.svg" },
    { name: "Navigator", asset: "/static/frames/navigator.svg" },
    { name: "Hexagonal", asset: "/static/frames/hexagonal.svg" },
  ];

  const LOADING_MESSAGES = [
    "Detecting facial landmarks...",
    "Measuring facial proportions...",
    "Finding your face shape...",
    "Choosing your frames...",
  ];

  // Sections
  const stepInput = document.getElementById("step-input");
  const stepCamera = document.getElementById("step-camera");
  const stepPreview = document.getElementById("step-preview");
  const stepLoading = document.getElementById("step-loading");
  const stepResults = document.getElementById("step-results");

  // Error banner
  const errorBanner = document.getElementById("error-banner");
  const errorText = document.getElementById("error-text");
  const errorDismiss = document.getElementById("error-dismiss");

  // Inputs & Media
  const fileInput = document.getElementById("file-input");
  const btnUseCamera = document.getElementById("btn-use-camera");
  const cameraVideo = document.getElementById("camera-video");
  const btnCapture = document.getElementById("btn-capture");
  const btnCancelCamera = document.getElementById("btn-cancel-camera");
  const previewImage = document.getElementById("preview-image");
  const btnAnalyze = document.getElementById("btn-analyze");
  const btnChooseAnother = document.getElementById("btn-choose-another");

  // Loading
  const loadingSub = document.getElementById("loading-sub");

  // Results
  const resFaceShape = document.getElementById("res-face-shape");
  const resMatchScore = document.getElementById("res-match-score");
  const resScoreBar = document.getElementById("res-score-bar");
  const resAltShape = document.getElementById("res-alt-shape");
  const resExplanation = document.getElementById("res-explanation");
  const mLengthWidth = document.getElementById("m-length-width");
  const mJawCheek = document.getElementById("m-jaw-cheek");
  const mForeheadCheek = document.getElementById("m-forehead-cheek");
  const mFitSize = document.getElementById("m-fit-size");
  const recsList = document.getElementById("recommendations-list");
  const frameSelector = document.getElementById("frame-selector");
  const colorSelector = document.getElementById("color-selector");
  const activeFrameLabel = document.getElementById("active-frame-label");
  const btnCompareTop3 = document.getElementById("btn-compare-top3");
  const btnAllFrames = document.getElementById("btn-all-frames");
  const singleCanvasWrap = document.getElementById("single-canvas-wrap");
  const compareSection = document.getElementById("compare-section");
  const compareSubtitle = document.getElementById("compare-subtitle");
  const compareGrid = document.getElementById("compare-grid");
  const btnDownloadAll = document.getElementById("btn-download-all");
  const printReportEl = document.getElementById("print-report");
  const btnToggleAnalysis = document.getElementById("btn-toggle-analysis");
  const analysisLegend = document.getElementById("analysis-legend");
  const btnResetPosition = document.getElementById("btn-reset-position");
  const btnDownload = document.getElementById("btn-download");
  const btnPrintReport = document.getElementById("btn-print-report");
  const btnRestart = document.getElementById("btn-restart");
  const dropZone = document.getElementById("drop-zone");
  const stepIndicators = document.querySelectorAll("[data-step-ind]");

  let selectedBlob = null;
  let previewObjectUrl = null;
  let cameraStream = null;
  let loadingTimer = null;
  let activeAsset = null;
  let currentRecommendations = [];
  let lastAnalysisData = null;
  let gridMode = "single"; // "single" | "top3" | "all"

  function updateStepper(stepNum) {
    stepIndicators.forEach((el) => {
      const idx = parseInt(el.dataset.stepInd, 10);
      el.classList.toggle("active", idx === stepNum);
      el.classList.toggle("done", idx < stepNum);
    });
  }

  function showStep(target) {
    [stepInput, stepCamera, stepPreview, stepLoading, stepResults].forEach((el) => {
      el.classList.toggle("hidden", el !== target);
    });
    if (target === stepInput || target === stepCamera) updateStepper(1);
    else if (target === stepPreview || target === stepLoading) updateStepper(2);
    else if (target === stepResults) updateStepper(3);
  }

  function showError(msg) {
    errorText.textContent = msg;
    errorBanner.classList.remove("hidden");
  }

  function clearError() {
    errorBanner.classList.add("hidden");
    errorText.textContent = "";
  }

  function stopCamera() {
    if (cameraStream) {
      cameraStream.getTracks().forEach((track) => track.stop());
      cameraStream = null;
    }
    cameraVideo.srcObject = null;
  }

  function setSelectedPhoto(blob) {
    clearError();
    if (previewObjectUrl) {
      URL.revokeObjectURL(previewObjectUrl);
    }
    selectedBlob = blob;
    previewObjectUrl = URL.createObjectURL(blob);
    previewImage.src = previewObjectUrl;
    showStep(stepPreview);
  }

  function startLoadingMessages() {
    let idx = 0;
    loadingSub.textContent = LOADING_MESSAGES[0];
    clearInterval(loadingTimer);
    loadingTimer = setInterval(() => {
      idx = (idx + 1) % LOADING_MESSAGES.length;
      loadingSub.textContent = LOADING_MESSAGES[idx];
    }, 1100);
  }

  function stopLoadingMessages() {
    clearInterval(loadingTimer);
    loadingTimer = null;
  }

  function selectFrame(name, asset) {
    activeAsset = asset;
    activeFrameLabel.textContent = `Trying on: ${name}`;
    window.FrameFitTryOn.setFrame(asset);

    frameSelector.querySelectorAll(".frame-chip").forEach((chip) => {
      chip.classList.toggle("active", chip.dataset.asset === asset);
    });
    recsList.querySelectorAll(".rec-item").forEach((card) => {
      card.classList.toggle("active", card.dataset.asset === asset);
    });
  }

  function renderFrameSelector(recommendedList) {
    const recAssets = new Set(recommendedList.map((r) => r.asset));
    const ordered = [
      ...recommendedList.map((r) => ({ name: r.name, asset: r.asset })),
      ...ALL_FRAMES.filter((f) => !recAssets.has(f.asset)),
    ];

    frameSelector.innerHTML = "";
    ordered.forEach((frame) => {
      const btn = document.createElement("button");
      btn.type = "button";
      btn.className = "frame-chip";
      btn.dataset.asset = frame.asset;
      btn.innerHTML = `
        <img src="${frame.asset}" alt="${frame.name}">
        <span>${frame.name}</span>
      `;
      btn.addEventListener("click", () => selectFrame(frame.name, frame.asset));
      frameSelector.appendChild(btn);
    });
  }

  function renderResults(data) {
    lastAnalysisData = data;
    resFaceShape.textContent = data.face_shape;
    resMatchScore.textContent = `${data.match_score}% Match`;
    if (resScoreBar) {
      resScoreBar.style.width = `${Math.max(0, Math.min(100, data.match_score))}%`;
    }
    resAltShape.textContent = `Secondary similarity: ${data.alternative_shape} (heuristic geometric score)`;
    resExplanation.textContent = data.explanation;

    mLengthWidth.textContent = Number(data.measurements.face_length_width_ratio).toFixed(2);
    mJawCheek.textContent = Number(data.measurements.jaw_cheekbone_ratio).toFixed(2);
    mForeheadCheek.textContent = Number(data.measurements.forehead_cheekbone_ratio).toFixed(2);
    if (mFitSize) {
      mFitSize.textContent = data.measurements.fit_size || "Medium";
    }

    currentRecommendations = data.recommendations || [];
    setGridMode("single");

    recsList.innerHTML = "";
    data.recommendations.forEach((rec, idx) => {
      const rank = rec.rank || idx + 1;
      const score = rec.suitability_score || Math.max(78, 95 - idx * 4);
      const item = document.createElement("div");
      item.className = "rec-item";
      item.dataset.asset = rec.asset;
      item.innerHTML = `
        <div class="rec-info">
          <img class="rec-thumb" src="${rec.asset}" alt="${rec.name}">
          <div>
            <div style="display:flex;align-items:center;gap:6px;flex-wrap:wrap;margin-bottom:2px;">
              <span style="background:#000042;color:#fff;font-size:11px;font-weight:700;padding:2px 7px;border-radius:999px;">#${rank}</span>
              <p class="rec-name" style="margin:0;">${rec.name}</p>
              <span style="background:#e6f9fa;color:#007a82;border:1px solid #99e6eb;font-size:11px;font-weight:700;padding:2px 7px;border-radius:999px;">${score}% Suit</span>
            </div>
            <p class="rec-reason">${rec.reason}</p>
          </div>
        </div>
        <div style="display:flex;gap:6px;flex-shrink:0;">
          <button type="button" class="btn btn-outline btn-sm">Try On</button>
          <a href="https://www.lenskart.com/search?q=${encodeURIComponent(rec.name + ' eyeglasses')}" target="_blank" rel="noopener noreferrer" class="btn btn-primary btn-sm" style="text-decoration:none;display:inline-flex;align-items:center;">Buy &#8599;</a>
        </div>
      `;
      item.querySelector("button").addEventListener("click", () => selectFrame(rec.name, rec.asset));
      recsList.appendChild(item);
    });

    renderFrameSelector(data.recommendations);

    btnToggleAnalysis.setAttribute("aria-pressed", "false");
    btnToggleAnalysis.textContent = "Show Analysis";
    if (analysisLegend) analysisLegend.classList.add("hidden");

    window.FrameFitTryOn.setPhoto(previewImage, data.try_on, data.overlay);
    window.FrameFitTryOn.setShowAnalysis(false);

    if (data.recommendations.length > 0) {
      const first = data.recommendations[0];
      selectFrame(first.name, first.asset);
    }

    showStep(stepResults);
  }

  // Event Listeners
  errorDismiss.addEventListener("click", clearError);

  fileInput.addEventListener("change", (e) => {
    const file = e.target.files && e.target.files[0];
    if (!file) return;
    if (file.size > 10 * 1024 * 1024) {
      showError("Please upload an image smaller than 10 MB.");
      fileInput.value = "";
      return;
    }
    setSelectedPhoto(file);
  });

  btnUseCamera.addEventListener("click", async () => {
    clearError();
    if (!navigator.mediaDevices || !navigator.mediaDevices.getUserMedia) {
      showError("Camera is not supported in this browser. You can upload a photo instead.");
      return;
    }
    try {
      cameraStream = await navigator.mediaDevices.getUserMedia({
        video: { facingMode: "user", width: { ideal: 1280 }, height: { ideal: 960 } },
        audio: false,
      });
      cameraVideo.srcObject = cameraStream;
      showStep(stepCamera);
    } catch (_err) {
      showError("Camera access was denied. You can upload a photo instead.");
    }
  });

  btnCapture.addEventListener("click", () => {
    const w = cameraVideo.videoWidth;
    const h = cameraVideo.videoHeight;
    if (!w || !h) {
      showError("Camera is still initializing. Please try capturing again.");
      return;
    }
    const tempCanvas = document.createElement("canvas");
    tempCanvas.width = w;
    tempCanvas.height = h;
    const tCtx = tempCanvas.getContext("2d");
    tCtx.drawImage(cameraVideo, 0, 0, w, h);

    stopCamera();
    tempCanvas.toBlob(
      (blob) => {
        if (!blob) {
          showError("Could not capture photo. Please try again.");
          showStep(stepInput);
          return;
        }
        setSelectedPhoto(blob);
      },
      "image/jpeg",
      0.92
    );
  });

  btnCancelCamera.addEventListener("click", () => {
    stopCamera();
    showStep(stepInput);
  });

  btnChooseAnother.addEventListener("click", () => {
    clearError();
    fileInput.value = "";
    selectedBlob = null;
    showStep(stepInput);
  });

  btnRestart.addEventListener("click", () => {
    clearError();
    fileInput.value = "";
    selectedBlob = null;
    activeAsset = null;
    showStep(stepInput);
  });

  btnAnalyze.addEventListener("click", async () => {
    if (!selectedBlob) return;
    clearError();
    showStep(stepLoading);
    startLoadingMessages();

    try {
      const formData = new FormData();
      formData.append("image", selectedBlob, "photo.jpg");

      const response = await fetch("/api/analyze", {
        method: "POST",
        body: formData,
      });
      const data = await response.json();

      stopLoadingMessages();

      if (!response.ok || !data.success) {
        showStep(stepPreview);
        showError(data.error || "Something went wrong during analysis. Please try again.");
        return;
      }

      renderResults(data);
    } catch (_err) {
      stopLoadingMessages();
      showStep(stepPreview);
      showError("Something went wrong during analysis. Please try again.");
    }
  });

  // Try-on controls
  document.querySelectorAll("[data-adjust]").forEach((btn) => {
    btn.addEventListener("click", () => {
      const key = btn.dataset.adjust;
      const delta = parseFloat(btn.dataset.delta);
      window.FrameFitTryOn.adjust(key, delta);
    });
  });

  btnResetPosition.addEventListener("click", () => {
    window.FrameFitTryOn.resetAdjustments(true);
  });

  btnDownload.addEventListener("click", () => {
    window.FrameFitTryOn.downloadPng();
  });

  // Side-by-side frame comparison
  const btnPinCompare = document.getElementById("btn-pin-compare");
  const btnClearCompare = document.getElementById("btn-clear-compare");
  const comparePanel = document.getElementById("compare-panel");
  const pinCompareGrid = document.getElementById("pin-compare-grid");
  let pinnedLooks = [];

  function renderCompareGrid() {
    if (!comparePanel || !pinCompareGrid) return;
    if (pinnedLooks.length === 0) {
      comparePanel.classList.add("hidden");
      pinCompareGrid.innerHTML = "";
      return;
    }
    comparePanel.classList.remove("hidden");
    pinCompareGrid.innerHTML = pinnedLooks
      .map(
        (item, idx) => `
        <div style="border: 1px solid #e5e7eb; border-radius: 10px; overflow: hidden; background: #fff; text-align: center;">
          <img src="${item.dataUrl}" alt="${item.name}" style="width: 100%; display: block; object-fit: cover;">
          <div style="display: flex; justify-content: space-between; align-items: center; padding: 6px 8px; font-size: 12px; font-weight: 600;">
            <span>${item.name}</span>
            <button type="button" data-remove-compare="${idx}" style="border: none; background: none; cursor: pointer; font-size: 14px; color: #6b7280;" aria-label="Remove">&times;</button>
          </div>
        </div>`
      )
      .join("");

    pinCompareGrid.querySelectorAll("[data-remove-compare]").forEach((btn) => {
      btn.addEventListener("click", () => {
        const idx = parseInt(btn.dataset.removeCompare, 10);
        pinnedLooks.splice(idx, 1);
        renderCompareGrid();
      });
    });
  }

  if (btnPinCompare) {
    btnPinCompare.addEventListener("click", () => {
      const canvas = document.getElementById("tryon-canvas");
      if (!canvas) return;
      const activeChip = document.querySelector(".frame-chip.active span");
      const name = activeChip ? activeChip.textContent.trim() : "Custom Frame";
      pinnedLooks.push({ name, dataUrl: canvas.toDataURL("image/png") });
      renderCompareGrid();
    });
  }

  if (btnClearCompare) {
    btnClearCompare.addEventListener("click", () => {
      pinnedLooks = [];
      renderCompareGrid();
    });
  }

  if (dropZone) {
    ["dragenter", "dragover"].forEach((evt) => {
      dropZone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropZone.classList.add("drag-over");
      });
    });
    ["dragleave", "drop"].forEach((evt) => {
      dropZone.addEventListener(evt, (e) => {
        e.preventDefault();
        dropZone.classList.remove("drag-over");
      });
    });
    dropZone.addEventListener("drop", (e) => {
      const file = e.dataTransfer && e.dataTransfer.files && e.dataTransfer.files[0];
      if (!file) return;
      if (file.size > 10 * 1024 * 1024) {
        showError("Please upload an image smaller than 10 MB.");
        return;
      }
      setSelectedPhoto(file);
    });
  }

  function getOrderedFrames() {
    const recAssets = new Set(currentRecommendations.map((r) => r.asset));
    return [
      ...currentRecommendations.map((r) => ({ name: r.name, asset: r.asset })),
      ...ALL_FRAMES.filter((f) => !recAssets.has(f.asset)),
    ];
  }

  function setGridMode(mode) {
    gridMode = mode;
    const isTop3 = mode === "top3";
    const isAll = mode === "all";
    const isGrid = isTop3 || isAll;

    if (btnCompareTop3) {
      btnCompareTop3.setAttribute("aria-pressed", String(isTop3));
      btnCompareTop3.textContent = isTop3 ? "Single View" : "Compare Top 3";
    }
    if (btnAllFrames) {
      btnAllFrames.setAttribute("aria-pressed", String(isAll));
      btnAllFrames.textContent = isAll ? "Single View" : "All Frames Grid";
    }

    if (singleCanvasWrap) singleCanvasWrap.classList.toggle("hidden", isGrid);
    if (compareSection) compareSection.classList.toggle("hidden", !isGrid);

    if (isGrid) {
      const list = isTop3 ? currentRecommendations.slice(0, 3) : getOrderedFrames();
      if (compareSubtitle) {
        compareSubtitle.textContent = isTop3
          ? "Top 3 recommended frames side-by-side"
          : `All ${list.length} frames rendered on your photo`;
      }
      window.FrameFitTryOn.renderComparison(list, compareGrid, (name, asset) => {
        setGridMode("single");
        selectFrame(name, asset);
      });
    }
  }

  if (colorSelector) {
    colorSelector.querySelectorAll(".color-chip").forEach((chip) => {
      chip.addEventListener("click", async () => {
        colorSelector.querySelectorAll(".color-chip").forEach((c) => c.classList.remove("active"));
        chip.classList.add("active");
        await window.FrameFitTryOn.setFrameColor(chip.dataset.color);
        if (gridMode !== "single") {
          setGridMode(gridMode);
        }
      });
    });
  }

  if (btnCompareTop3) {
    btnCompareTop3.addEventListener("click", () => {
      setGridMode(gridMode === "top3" ? "single" : "top3");
    });
  }

  if (btnAllFrames) {
    btnAllFrames.addEventListener("click", () => {
      setGridMode(gridMode === "all" ? "single" : "all");
    });
  }

  if (btnDownloadAll) {
    btnDownloadAll.addEventListener("click", () => {
      window.FrameFitTryOn.downloadAllFromGrid(compareGrid);
    });
  }

  if (btnPrintReport) {
    btnPrintReport.addEventListener("click", () => {
      if (!lastAnalysisData || !printReportEl) {
        window.print();
        return;
      }
      const snapshot = window.FrameFitTryOn.getSnapshotDataUrl();
      const d = lastAnalysisData;
      const m = d.measurements;
      const recsHtml = (d.recommendations || [])
        .map((r) => `<li><strong>${r.name}:</strong> ${r.reason}</li>`)
        .join("");

      printReportEl.innerHTML = `
        <div class="pr-header">
          <h1>FrameFit AI — Facial Analysis Report</h1>
          <span>${new Date().toLocaleDateString()}</span>
        </div>
        <div class="pr-grid">
          <div>
            ${snapshot ? `<img class="pr-photo" src="${snapshot}" alt="Virtual Try-On">` : ""}
          </div>
          <div>
            <div class="pr-box">
              <h2>Face Shape</h2>
              <p class="pr-shape">${d.face_shape} (${d.match_score}% Match)</p>
              <p style="margin:0 0 6px;font-size:12px;color:#475569;">Secondary similarity: ${d.alternative_shape}</p>
              <p style="margin:0;font-size:13px;">${d.explanation}</p>
            </div>
            <div class="pr-box">
              <h3>Facial Proportions</h3>
              <div class="pr-metrics">
                <div><strong>Length / Width:</strong> ${Number(m.face_length_width_ratio).toFixed(2)}</div>
                <div><strong>Jaw / Cheekbones:</strong> ${Number(m.jaw_cheekbone_ratio).toFixed(2)}</div>
                <div><strong>Forehead / Cheekbones:</strong> ${Number(m.forehead_cheekbone_ratio).toFixed(2)}</div>
                <div><strong>Suggested Fit:</strong> ${m.fit_size || "Medium"}</div>
              </div>
            </div>
            <div class="pr-box">
              <h3>Recommended Frames</h3>
              <ul class="pr-recs">${recsHtml}</ul>
            </div>
          </div>
        </div>
        <p class="pr-disclaimer">
          Face-shape classification is based on geometric heuristics and may vary with camera angle,
          hairstyle, lighting and facial expression. Eyewear recommendations are aesthetic suggestions
          and are not professional optical fitting advice.
        </p>
      `;
      printReportEl.classList.remove("hidden");
      setTimeout(() => {
        window.print();
      }, 150);
    });
  }

  btnToggleAnalysis.addEventListener("click", () => {
    const isPressed = btnToggleAnalysis.getAttribute("aria-pressed") === "true";
    const next = !isPressed;
    btnToggleAnalysis.setAttribute("aria-pressed", String(next));
    btnToggleAnalysis.textContent = next ? "Hide Analysis" : "Show Analysis";
    if (analysisLegend) analysisLegend.classList.toggle("hidden", !next);
    window.FrameFitTryOn.setShowAnalysis(next);
  });
})();
