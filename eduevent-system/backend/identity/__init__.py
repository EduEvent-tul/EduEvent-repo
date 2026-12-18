"""Identity & Administration component.

Public API for other modules: IAuthApi, ICategoriesApi, IReportingMetricsApi,
UserContext, CategoryDto, AuthenticationError.
"""

from .contracts import (
    AuthenticationError,
    CategoryDto,
    IAuthApi,
    ICategoriesApi,
    IReportingMetricsApi,
    UserContext,
)

__all__ = [
    "AuthenticationError",
    "CategoryDto",
    "IAuthApi",
    "ICategoriesApi",
    "IReportingMetricsApi",
    "UserContext",
]
