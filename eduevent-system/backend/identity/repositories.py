"""Data-access layer for Identity-owned tables."""

from sqlalchemy import or_
from sqlalchemy.orm import Session

from .models import Category, SystemSetting, User


class UserRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, **values) -> User:
        user = User(**values)
        self.db.add(user)
        self.db.flush()
        return user

    def find_by_id(self, user_id: int) -> User | None:
        return self.db.query(User).filter(User.id == user_id).first()

    def find_by_email(self, email: str) -> User | None:
        return self.db.query(User).filter(User.email == email.lower()).first()

    def find_all(self, search: str | None = None, offset: int = 0, limit: int = 100) -> list[User]:
        query = self.db.query(User)
        if search:
            pattern = f"%{search.strip()}%"
            query = query.filter(
                or_(User.email.ilike(pattern), User.first_name.ilike(pattern), User.last_name.ilike(pattern), User.role.ilike(pattern))
            )
        return query.order_by(User.id.asc()).offset(offset).limit(limit).all()


class CategoryRepository:
    def __init__(self, db: Session):
        self.db = db

    def create(self, name: str) -> Category:
        category = Category(name=name)
        self.db.add(category)
        self.db.flush()
        return category

    def find_by_id(self, category_id: int) -> Category | None:
        return self.db.query(Category).filter(Category.id == category_id).first()

    def find_by_name(self, name: str) -> Category | None:
        return self.db.query(Category).filter(Category.name.ilike(name.strip())).first()

    def find_all(self) -> list[Category]:
        return self.db.query(Category).order_by(Category.name.asc()).all()

    def delete(self, category: Category) -> None:
        self.db.delete(category)


class SettingRepository:
    def __init__(self, db: Session):
        self.db = db

    def get_all(self) -> list[SystemSetting]:
        return self.db.query(SystemSetting).order_by(SystemSetting.key.asc()).all()

    def get(self, key: str) -> SystemSetting | None:
        return self.db.query(SystemSetting).filter(SystemSetting.key == key).first()

    def create(self, key: str, value: str) -> SystemSetting:
        setting = SystemSetting(key=key, value=value)
        self.db.add(setting)
        self.db.flush()
        return setting

    def update(self, setting: SystemSetting, value: str) -> SystemSetting:
        setting.value = value
        self.db.flush()
        return setting

    def delete(self, setting: SystemSetting) -> None:
        self.db.delete(setting)
