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
  const recsList = document.getElementById("recommendations-list");
  const frameSelector = document.getElementById("frame-selector");
  const activeFrameLabel = document.getElementById("active-frame-label");
  const btnToggleAnalysis = document.getElementById("btn-toggle-analysis");
  const analysisLegend = document.getElementById("analysis-legend");
  const btnResetPosition = document.getElementById("btn-reset-position");
  const btnDownload = document.getElementById("btn-download");
  const btnRestart = document.getElementById("btn-restart");
  const dropZone = document.getElementById("drop-zone");
  const stepIndicators = document.querySelectorAll("[data-step-ind]");

  let selectedBlob = null;
  let previewObjectUrl = null;
  let cameraStream = null;
  let loadingTimer = null;
  let activeAsset = null;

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

    recsList.innerHTML = "";
    data.recommendations.forEach((rec) => {
      const item = document.createElement("div");
      item.className = "rec-item";
      item.dataset.asset = rec.asset;
      item.innerHTML = `
        <div class="rec-info">
          <img class="rec-thumb" src="${rec.asset}" alt="${rec.name}">
          <div>
            <p class="rec-name">${rec.name}</p>
            <p class="rec-reason">${rec.reason}</p>
          </div>
        </div>
        <button type="button" class="btn btn-outline btn-sm">Try On</button>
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
  const compareGrid = document.getElementById("compare-grid");
  let pinnedLooks = [];

  function renderCompareGrid() {
    if (!comparePanel || !compareGrid) return;
    if (pinnedLooks.length === 0) {
      comparePanel.classList.add("hidden");
      compareGrid.innerHTML = "";
      return;
    }
    comparePanel.classList.remove("hidden");
    compareGrid.innerHTML = pinnedLooks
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

    compareGrid.querySelectorAll("[data-remove-compare]").forEach((btn) => {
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
      const activePill = document.querySelector(".frame-pill.active");
      const name = activePill ? activePill.textContent.trim() : "Custom Frame";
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

  // Custom frame image upload for try-on (auto-removes white/light background & trims)
  function processUploadedFrame(dataUrl, callback) {
    const img = new Image();
    img.onload = () => {
      const canvas = document.createElement("canvas");
      canvas.width = img.width;
      canvas.height = img.height;
      const ctx = canvas.getContext("2d");
      ctx.drawImage(img, 0, 0);

      const imgData = ctx.getImageData(0, 0, canvas.width, canvas.height);
      const d = imgData.data;
      let minX = canvas.width, minY = canvas.height, maxX = 0, maxY = 0;

      for (let i = 0; i < d.length; i += 4) {
        const r = d[i], g = d[i + 1], b = d[i + 2], a = d[i + 3];
        if (a === 0) continue;
        const brightness = (r + g + b) / 3;
        const maxDiff = Math.max(Math.abs(r - g), Math.abs(g - b), Math.abs(r - b));
        // Remove near-white/light-gray background pixels
        if (brightness > 235 && maxDiff < 18) {
          d[i + 3] = 0;
        } else if (brightness > 210 && maxDiff < 18) {
          d[i + 3] = Math.round(((235 - brightness) / 25) * a);
        }

        if (d[i + 3] > 20) {
          const px = (i / 4) % canvas.width;
          const py = Math.floor(i / 4 / canvas.width);
          if (px < minX) minX = px;
          if (px > maxX) maxX = px;
          if (py < minY) minY = py;
          if (py > maxY) maxY = py;
        }
      }
      ctx.putImageData(imgData, 0, 0);

      if (maxX > minX && maxY > minY) {
        const trimW = maxX - minX + 1;
        const trimH = maxY - minY + 1;
        const trimmed = document.createElement("canvas");
        trimmed.width = trimW;
        trimmed.height = trimH;
        trimmed.getContext("2d").drawImage(canvas, minX, minY, trimW, trimH, 0, 0, trimW, trimH);
        callback(trimmed.toDataURL("image/png"));
      } else {
        callback(canvas.toDataURL("image/png"));
      }
    };
    img.src = dataUrl;
  }

  const customFrameInput = document.getElementById("custom-frame-input");
  if (customFrameInput) {
    customFrameInput.addEventListener("change", (e) => {
      const file = e.target.files && e.target.files[0];
      if (!file) return;
      const reader = new FileReader();
      reader.onload = () => {
        document.querySelectorAll(".frame-pill.active").forEach((el) => el.classList.remove("active"));
        processUploadedFrame(reader.result, (cleanDataUrl) => {
          window.FrameFitTryOn.setFrame(cleanDataUrl);
        });
      };
      reader.readAsDataURL(file);
      customFrameInput.value = "";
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

  btnToggleAnalysis.addEventListener("click", () => {
    const isPressed = btnToggleAnalysis.getAttribute("aria-pressed") === "true";
    const next = !isPressed;
    btnToggleAnalysis.setAttribute("aria-pressed", String(next));
    btnToggleAnalysis.textContent = next ? "Hide Analysis" : "Show Analysis";
    if (analysisLegend) analysisLegend.classList.toggle("hidden", !next);
    window.FrameFitTryOn.setShowAnalysis(next);
  });
})();
