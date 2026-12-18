import pytest
from sqlalchemy import create_engine
from sqlalchemy.orm import sessionmaker
from sqlalchemy.pool import StaticPool

from database import Base
from identity.contracts import AuthenticationError, CategoryDto, IAuthApi, ICategoriesApi, UserContext
from identity.models import Category
from identity.security import create_access_token
from identity.services import CategoryService, IdentityService
from identity.models import User
from identity.security import hash_password


@pytest.fixture()
def session_factory():
    engine = create_engine("sqlite://", connect_args={"check_same_thread": False}, poolclass=StaticPool)
    Base.metadata.create_all(bind=engine)
    yield sessionmaker(bind=engine, autocommit=False, autoflush=False, expire_on_commit=False)
    Base.metadata.drop_all(bind=engine)
    engine.dispose()


def _make_user(session_factory, **overrides):
    values = dict(email="ctx@example.com", password_hash=hash_password("Password123"),
                  first_name="Ctx", last_name="User", role="ORGANIZER", is_active=True)
    values.update(overrides)
    with session_factory() as db:
        user = User(**values)
        db.add(user)
        db.commit()
        db.refresh(user)
        return user.id


def test_services_implement_contracts(session_factory):
    with session_factory() as db:
        assert isinstance(IdentityService(db), IAuthApi)
        assert isinstance(CategoryService(db), ICategoriesApi)


def test_get_current_user_returns_context(session_factory):
    user_id = _make_user(session_factory)
    token, _ = create_access_token(user_id, "ORGANIZER")
    with session_factory() as db:
        ctx = IdentityService(db).get_current_user(token)
    assert ctx == UserContext(user_id=user_id, role="ORGANIZER", is_active=True)


def test_get_current_user_rejects_bad_token_and_inactive_user(session_factory):
    user_id = _make_user(session_factory, is_active=False)
    token, _ = create_access_token(user_id, "ORGANIZER")
    with session_factory() as db:
        api: IAuthApi = IdentityService(db)
        with pytest.raises(AuthenticationError):
            api.get_current_user("not-a-jwt")
        with pytest.raises(AuthenticationError):
            api.get_current_user(token)


def test_get_categories_returns_sorted_dtos(session_factory):
    with session_factory() as db:
        db.add_all([Category(name="Workshop"), Category(name="Conference")])
        db.commit()
        categories = CategoryService(db).get_categories()
    assert categories == [CategoryDto(id=categories[0].id, name="Conference"),
                          CategoryDto(id=categories[1].id, name="Workshop")]
