"""Adapter for Team Identity's public API."""

from identity.contracts import AuthenticationError, IAuthApi

from .schemas import JWT, AuthContext


class IdentityAuthClient:
    """Translate the public Identity contract into the module's AuthContext."""

    def __init__(self, auth: IAuthApi):
        self.auth = auth

    def verifyToken(self, token: JWT) -> AuthContext | None:
        """Return the verified user ID and roles, or None for an invalid or inactive session."""
        if not token:
            return None
        try:
            user = self.auth.get_current_user(token)
        except AuthenticationError:
            return None
        if not user.is_active:
            return None
        return AuthContext(userId=user.user_id, roles=[user.role])
