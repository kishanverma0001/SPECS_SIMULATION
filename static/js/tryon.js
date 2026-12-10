/**
 * Virtual Glasses Try-On & Facial Landmark Overlay (HTML5 Canvas)
 */

window.FrameFitTryOn = (function () {
  const canvas = document.getElementById("tryon-canvas");
  const ctx = canvas.getContext("2d");

  const state = {
    photoImg: null,
    frameImg: null,
    frameAsset: null,
    tryOn: null,
    overlay: null,
    showAnalysis: false,
    adjust: {
      scale: 1.0,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
    },
  };

  function setPhoto(imgElement, tryOnData, overlayData) {
    state.photoImg = imgElement;
    state.tryOn = tryOnData;
    state.overlay = overlayData || null;
    resetAdjustments(false);

    const maxDim = 960;
    let w = imgElement.naturalWidth || imgElement.width;
    let h = imgElement.naturalHeight || imgElement.height;
    if (Math.max(w, h) > maxDim) {
      const ratio = maxDim / Math.max(w, h);
      w = Math.round(w * ratio);
      h = Math.round(h * ratio);
    }
    canvas.width = w;
    canvas.height = h;
    render();
  }

  function setFrame(assetUrl) {
    if (!assetUrl) return;
    state.frameAsset = assetUrl;
    const img = new Image();
    img.onload = function () {
      if (state.frameAsset === assetUrl) {
        state.frameImg = img;
        render();
      }
    };
    img.src = assetUrl;
  }

  function setShowAnalysis(enabled) {
    state.showAnalysis = Boolean(enabled);
    render();
  }

  function adjust(key, delta) {
    if (key === "scale") {
      state.adjust.scale = Math.max(0.5, Math.min(1.8, state.adjust.scale + delta));
    } else if (key === "offsetX") {
      state.adjust.offsetX += delta;
    } else if (key === "offsetY") {
      state.adjust.offsetY += delta;
    } else if (key === "rotation") {
      state.adjust.rotation = Math.max(-30, Math.min(30, state.adjust.rotation + delta));
    }
    render();
  }

  function resetAdjustments(shouldRender = true) {
    state.adjust = {
      scale: 1.0,
      offsetX: 0,
      offsetY: 0,
      rotation: 0,
    };
    if (shouldRender) render();
  }

  function drawLine(p1, p2, w, h, color, dash = []) {
    ctx.save();
    ctx.strokeStyle = color;
    ctx.lineWidth = Math.max(2, w * 0.003);
    ctx.setLineDash(dash);
    ctx.beginPath();
    ctx.moveTo(p1.x * w, p1.y * h);
    ctx.lineTo(p2.x * w, p2.y * h);
    ctx.stroke();
    ctx.restore();
  }

  function drawPoint(pt, w, h, color) {
    ctx.save();
    ctx.fillStyle = color;
    ctx.beginPath();
    ctx.arc(pt.x * w, pt.y * h, Math.max(3.5, w * 0.0055), 0, Math.PI * 2);
    ctx.fill();
    ctx.restore();
  }

  function drawAnalysisOverlay(w, h) {
    if (!state.overlay) return;
    const ov = state.overlay;

    // Facial outline
    if (Array.isArray(ov.face_oval) && ov.face_oval.length > 2) {
      ctx.save();
      ctx.strokeStyle = "rgba(37, 99, 235, 0.78)";
      ctx.lineWidth = Math.max(2, w * 0.003);
      ctx.beginPath();
      ov.face_oval.forEach((pt, idx) => {
        const px = pt.x * w;
        const py = pt.y * h;
        if (idx === 0) ctx.moveTo(px, py);
        else ctx.lineTo(px, py);
      });
      ctx.closePath();
      ctx.stroke();
      ctx.restore();
    }

    // Measurement lines
    if (ov.length_line && ov.length_line.length === 2) {
      drawLine(ov.length_line[0], ov.length_line[1], w, h, "rgba(16, 185, 129, 0.9)", [6, 4]);
    }
    if (ov.forehead_line && ov.forehead_line.length === 2) {
      drawLine(ov.forehead_line[0], ov.forehead_line[1], w, h, "rgba(245, 158, 11, 0.9)");
    }
    if (ov.cheekbone_line && ov.cheekbone_line.length === 2) {
      drawLine(ov.cheekbone_line[0], ov.cheekbone_line[1], w, h, "rgba(59, 130, 246, 0.95)");
    }
    if (ov.jaw_line && ov.jaw_line.length === 2) {
      drawLine(ov.jaw_line[0], ov.jaw_line[1], w, h, "rgba(236, 72, 153, 0.9)");
    }

    // Eye points
    if (ov.left_eye) drawPoint(ov.left_eye, w, h, "#22c55e");
    if (ov.right_eye) drawPoint(ov.right_eye, w, h, "#22c55e");
  }

  function render() {
    if (!state.photoImg) return;
    const w = canvas.width;
    const h = canvas.height;

    ctx.clearRect(0, 0, w, h);
    ctx.drawImage(state.photoImg, 0, 0, w, h);

    if (state.showAnalysis) {
      drawAnalysisOverlay(w, h);
    }

    if (state.frameImg && state.tryOn) {
      const le = state.tryOn.left_eye;
      const re = state.tryOn.right_eye;

      const leX = le.x * w;
      const leY = le.y * h;
      const reX = re.x * w;
      const reY = re.y * h;

      const eyeDist = Math.hypot(reX - leX, reY - leY);
      // SVG viewBox is 400x160 with lens centers at x=115 and x=285 (gap = 170 = 0.425 * 400)
      const frameWidth = (eyeDist / 0.425) * state.adjust.scale;
      const frameHeight = frameWidth * (160 / 400);

      const centerX = (leX + reX) / 2 + state.adjust.offsetX;
      const centerY = (leY + reY) / 2 + state.adjust.offsetY;
      const angleRad = (((state.tryOn.rotation || 0) + state.adjust.rotation) * Math.PI) / 180;

      ctx.save();
      ctx.translate(centerX, centerY);
      ctx.rotate(angleRad);
      ctx.drawImage(state.frameImg, -frameWidth / 2, -frameHeight / 2, frameWidth, frameHeight);
      ctx.restore();
    }
  }

  function downloadPng() {
    if (!state.photoImg) return;
    const link = document.createElement("a");
    link.download = "framefit-tryon.png";
    link.href = canvas.toDataURL("image/png");
    link.click();
  }

  return {
    setPhoto,
    setFrame,
    setShowAnalysis,
    adjust,
    resetAdjustments,
    downloadPng,
  };
})();
