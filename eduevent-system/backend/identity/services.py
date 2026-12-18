"""Business-logic layer for authentication and administration."""

from sqlalchemy.exc import IntegrityError
from sqlalchemy.orm import Session

from .contracts import AuthenticationError, CategoryDto, IAuthApi, ICategoriesApi, UserContext
from .models import Category, SystemSetting, User
from .repositories import CategoryRepository, SettingRepository, UserRepository
from .security import create_access_token, decode_access_token, hash_password, verify_password


class ConflictError(Exception):
    pass


class NotFoundError(Exception):
    pass


class IdentityService(IAuthApi):
    """User context lookup for other modules (implements the public IAuthApi contract)."""

    def __init__(self, db: Session):
        self.db = db
        self.users = UserRepository(db)

    def authenticate(self, token: str) -> User:
        try:
            claims = decode_access_token(token)
            user_id = int(claims["sub"])
        except (ValueError, TypeError, KeyError):
            raise AuthenticationError("Invalid or expired token")
        user = self.users.find_by_id(user_id)
        if user is None or not user.is_active:
            raise AuthenticationError("Invalid or expired token")
        return user

    def get_context(self, user_id: int) -> UserContext:
        user = self.users.find_by_id(user_id)
        if user is None:
            raise NotFoundError("User not found")
        return UserContext(user_id=user.id, role=user.role, is_active=user.is_active)

    def get_current_user(self, token: str) -> UserContext:
        user = self.authenticate(token)
        return UserContext(user_id=user.id, role=user.role, is_active=user.is_active)

    def get_context_from_token(self, token: str) -> UserContext:
        """Backward-compatible alias for get_current_user."""
        return self.get_current_user(token)


class AuthService:
    def __init__(self, db: Session):
        self.db = db
        self.users = UserRepository(db)

    def register(self, payload) -> User:
        if self.users.find_by_email(payload.email):
            raise ConflictError("An account with this email already exists")
        try:
            user = self.users.create(
                email=payload.email,
                password_hash=hash_password(payload.password),
                first_name=payload.first_name,
                last_name=payload.last_name,
                role="PARTICIPANT",
                is_active=True,
            )
            self.db.commit()
            self.db.refresh(user)
        except IntegrityError:
            self.db.rollback()
            raise ConflictError("An account with this email already exists")
        return user

    def login(self, email: str, password: str) -> tuple[str, int, User]:
        user = self.users.find_by_email(email)
        if user is None or not verify_password(password, user.password_hash):
            raise AuthenticationError("Incorrect email or password")
        if not user.is_active:
            raise AuthenticationError("This account is deactivated")
        token, expires_in = create_access_token(user.id, user.role)
        return token, expires_in, user

    def update_profile(self, user: User, payload) -> User:
        values = payload.model_dump(exclude_unset=True)
        for field, value in values.items():
            setattr(user, field, value)
        self.db.commit()
        self.db.refresh(user)
        return user

    def change_password(self, user: User, current_password: str, new_password: str) -> None:
        if not verify_password(current_password, user.password_hash):
            raise AuthenticationError("Current password is incorrect")
        user.password_hash = hash_password(new_password)
        self.db.commit()


class AdminService:
    """User and role administration."""

    def __init__(self, db: Session):
        self.db = db
        self.users = UserRepository(db)

    def list_users(self, search: str | None = None, offset: int = 0, limit: int = 100) -> list[User]:
        return self.users.find_all(search=search, offset=offset, limit=limit)

    def get_user(self, user_id: int) -> User:
        user = self.users.find_by_id(user_id)
        if user is None:
            raise NotFoundError("User not found")
        return user

    def change_role(self, user_id: int, role: str, actor: User) -> User:
        user = self.get_user(user_id)
        if user.id == actor.id and role != "ADMIN":
            raise ConflictError("You cannot remove your own administrator role")
        user.role = role
        self.db.commit()
        self.db.refresh(user)
        return user

    def set_active(self, user_id: int, is_active: bool, actor: User) -> User:
        user = self.get_user(user_id)
        if user.id == actor.id and not is_active:
            raise ConflictError("You cannot deactivate your own account")
        user.is_active = is_active
        self.db.commit()
        self.db.refresh(user)
        return user


class CategoryService(ICategoriesApi):
    """CRUD operations for the identity-owned event category dictionary.

    Also implements the public ICategoriesApi contract for other modules.
    """

    def __init__(self, db: Session):
        self.db = db
        self.categories = CategoryRepository(db)

    def get_categories(self) -> list[CategoryDto]:
        return [CategoryDto(id=c.id, name=c.name) for c in self.categories.find_all()]

    def create_category(self, name: str) -> Category:
        if self.categories.find_by_name(name):
            raise ConflictError("A category with this name already exists")
        try:
            category = self.categories.create(name=name)
            self.db.commit()
            self.db.refresh(category)
        except IntegrityError:
            self.db.rollback()
            raise ConflictError("A category with this name already exists")
        return category

    def update_category(self, category_id: int, name: str) -> Category:
        category = self.categories.find_by_id(category_id)
        if category is None:
            raise NotFoundError("Category not found")
        existing = self.categories.find_by_name(name)
        if existing and existing.id != category.id:
            raise ConflictError("A category with this name already exists")
        category.name = name
        try:
            self.db.commit()
            self.db.refresh(category)
        except IntegrityError:
            self.db.rollback()
            raise ConflictError("A category with this name already exists")
        return category

    def delete_category(self, category_id: int) -> None:
        category = self.categories.find_by_id(category_id)
        if category is None:
            raise NotFoundError("Category not found")
        self.categories.delete(category)
        try:
            self.db.commit()
        except IntegrityError:
            self.db.rollback()
            raise ConflictError("Category is in use and cannot be deleted")


class SettingService:
    """CRUD operations for identity-owned system settings."""

    def __init__(self, db: Session):
        self.db = db
        self.settings = SettingRepository(db)

    def get_all_settings(self) -> list[SystemSetting]:
        return self.settings.get_all()

    def create_setting(self, key: str, value: str) -> SystemSetting:
        if self.settings.get(key):
            raise ConflictError("A setting with this key already exists")
        try:
            setting = self.settings.create(key, value)
            self.db.commit()
            self.db.refresh(setting)
        except IntegrityError:
            self.db.rollback()
            raise ConflictError("A setting with this key already exists")
        return setting

    def update_setting(self, key: str, value: str) -> SystemSetting:
        setting = self.settings.get(key)
        if setting is None:
            raise NotFoundError("Setting not found")
        setting = self.settings.update(setting, value)
        self.db.commit()
        self.db.refresh(setting)
        return setting

    def delete_setting(self, key: str) -> None:
        setting = self.settings.get(key)
        if setting is None:
            raise NotFoundError("Setting not found")
        self.settings.delete(setting)
        self.db.commit()