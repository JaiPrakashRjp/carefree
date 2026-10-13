from app.routes.admin_routes import router as admin_router
from app.routes.auth_routes import router as auth_router
from app.routes.details_routes import router as details_router
from app.routes.family_routes import router as family_router
from app.routes.health_routes import router as health_router
from app.routes.legal_routes import router as legal_router
from app.routes.signup_routes import router as signup_router
from app.routes.usage_routes import router as usage_router
from app.routes.user_routes import router as user_router
from app.routes.webhook_routes import router as webhook_router

__all__ = ["admin_router", "auth_router", "details_router", "family_router", "health_router", "legal_router", "signup_router", "usage_router", "user_router", "webhook_router"]
