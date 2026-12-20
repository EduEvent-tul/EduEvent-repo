import importlib
import logging

from fastapi import FastAPI
from fastapi.middleware.cors import CORSMiddleware

logger = logging.getLogger("eduevent")

app = FastAPI(
    title="EduEvent System API",
    description="Główny backend do zarządzania wydarzeniami na uczelni",
    version="1.0.0",
)

app.add_middleware(
    CORSMiddleware,
    allow_origins=["http://localhost:5173", "http://127.0.0.1:5173"],
    allow_credentials=True,
    allow_methods=["*"],
    allow_headers=["*"],
)

from identity.router import router as identity_auth_router
from identity.admin_router import router as identity_admin_router
from identity.categories_router import router as identity_categories_router
from identity.settings_router import router as identity_settings_router

app.include_router(identity_auth_router, prefix="/api")
app.include_router(identity_admin_router, prefix="/api")
app.include_router(identity_categories_router, prefix="/api")
app.include_router(identity_settings_router, prefix="/api")

MODULES = [
    ("events", "/api/events", "Events"),
    ("discovery", "/api/discovery", "Discovery"),
    ("enrollment", "/api/enrollment", "Enrollment"),
    ("attendance", "/api/attendance", "Attendance"),
    ("notifications", "/api/notifications", "Notifications"),
]

for module_name, prefix, tag in MODULES:
    try:
        importlib.import_module(f"{module_name}.models")
    except ModuleNotFoundError:
        pass

    router_module = importlib.import_module(f"{module_name}.router")
    router = getattr(router_module, "router", None)
    if router is None:
        logger.warning("Moduł '%s' nie ma jeszcze obiektu router - pomijam", module_name)
        continue
    app.include_router(router, prefix=prefix, tags=[tag])



@app.get("/")
def root():
    return {"message": "Welcome to API EduEvent!"}