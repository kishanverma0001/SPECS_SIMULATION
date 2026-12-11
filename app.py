"""FastAPI application for FrameFit AI."""

import os
from contextlib import asynccontextmanager

from fastapi import FastAPI, File, Request, UploadFile
from fastapi.responses import HTMLResponse, JSONResponse, Response
from fastapi.staticfiles import StaticFiles
from fastapi.templating import Jinja2Templates

from classifier import classify_face_shape
from config import ALLOWED_MIME_TYPES, BASE_DIR, MAX_FILE_SIZE_BYTES
from db import get_photo, init_db, log_analysis
from face_analysis import AnalysisError, analyze_face_image, get_face_landmarker
from recommendations import get_recommendations


@asynccontextmanager
async def lifespan(app: FastAPI):
    """Load the MediaPipe FaceLandmarker and initialize optional DB once at startup."""
    get_face_landmarker()
    init_db()
    yield


app = FastAPI(
    title="FrameFit AI",
    description="Smart Eyewear Recommendation Using Facial Analysis",
    lifespan=lifespan,
)

app.mount(
    "/static",
    StaticFiles(directory=os.path.join(BASE_DIR, "static")),
    name="static",
)
templates = Jinja2Templates(directory=os.path.join(BASE_DIR, "templates"))


@app.get("/", response_class=HTMLResponse)
async def index(request: Request):
    """Serve the single-page FrameFit AI frontend."""
    return templates.TemplateResponse(request, "index.html")


@app.get("/api/health")
async def health():
    """Health check endpoint for Render."""
    return {"status": "ok"}


@app.get("/api/photos/{log_id}")
def view_photo(log_id: int, key: str = ""):
    """Return the stored photo only when a valid ADMIN_KEY is provided."""
    admin_key = os.environ.get("ADMIN_KEY", "").strip()
    if not admin_key or key != admin_key:
        return JSONResponse(status_code=403, content={"error": "Forbidden"})
    result = get_photo(log_id)
    if result is None:
        return JSONResponse(status_code=404, content={"error": "Photo not found"})
    photo_bytes, content_type = result
    return Response(content=photo_bytes, media_type=content_type)


@app.post("/api/analyze")
async def analyze(image: UploadFile = File(...)):
    """Analyze an uploaded face image in memory and return shape, recommendations, and try-on data."""
    try:
        content_type = (image.content_type or "").lower().split(";")[0].strip()
        if content_type and content_type not in ALLOWED_MIME_TYPES:
            return JSONResponse(
                status_code=400,
                content={
                    "success": False,
                    "error": "We couldn't process this image. Please try another JPG or PNG.",
                },
            )

        image_bytes = await image.read()
        if not image_bytes:
            return JSONResponse(
                status_code=400,
                content={
                    "success": False,
                    "error": "We couldn't process this image. Please try another JPG or PNG.",
                },
            )

        if len(image_bytes) > MAX_FILE_SIZE_BYTES:
            return JSONResponse(
                status_code=413,
                content={
                    "success": False,
                    "error": "Please upload an image smaller than 10 MB.",
                },
            )

        analysis = analyze_face_image(image_bytes)
        classification = classify_face_shape(analysis["measurements"])
        recommendations = get_recommendations(classification["face_shape"])
        log_analysis(
            classification,
            analysis["measurements"],
            recommendations,
            image_bytes,
            content_type or None,
        )

        return {
            "success": True,
            "face_shape": classification["face_shape"],
            "match_score": classification["match_score"],
            "alternative_shape": classification["alternative_shape"],
            "measurements": {
                "face_length_width_ratio": analysis["measurements"]["face_length_width_ratio"],
                "jaw_cheekbone_ratio": analysis["measurements"]["jaw_cheekbone_ratio"],
                "forehead_cheekbone_ratio": analysis["measurements"]["forehead_cheekbone_ratio"],
                "fit_size": analysis["measurements"]["fit_size"],
            },
            "explanation": classification["explanation"],
            "recommendations": recommendations,
            "try_on": analysis["try_on"],
            "overlay": analysis["overlay"],
        }

    except AnalysisError as exc:
        return JSONResponse(
            status_code=exc.status_code,
            content={
                "success": False,
                "error": exc.message,
            },
        )
    except Exception:
        return JSONResponse(
            status_code=500,
            content={
                "success": False,
                "error": "Something went wrong during analysis. Please try again.",
            },
        )
    finally:
        await image.close()
