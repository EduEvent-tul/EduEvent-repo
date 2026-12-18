from datetime import datetime
from typing import Optional
from pydantic import BaseModel, ConfigDict, Field, field_validator, model_validator


class EventBase(BaseModel):
    title: str = Field(min_length=3, max_length=255)
    description: str = Field(min_length=3, max_length=255)
    start_time: datetime
    end_time: datetime
    location: str = Field(min_length=1, max_length=255)
    max_capacity: int = Field(gt=0)
    category_id: int

    @field_validator("title", mode="before")
    @classmethod
    def check_title(cls, value):
        if not isinstance(value, str):
            return value
        value = value.strip()
        if len(value) < 3:
            raise ValueError("title must contain at least 3 characters")
        if len(value) > 255:
            raise ValueError("title must contain at most 255 characters")
        return value

    @field_validator("description", mode="before")
    @classmethod
    def check_description(cls, value):
        if not isinstance(value, str):
            return value
        value = value.strip()
        if len(value) < 3:
            raise ValueError("description must contain at least 3 characters")
        if len(value) > 255:
            raise ValueError("description must contain at most 255 characters")
        return value

    @model_validator(mode="after")
    def check_dates(self):
        if self.end_time <= self.start_time:
            raise ValueError("end_time must be after start_time")
        return self

    @field_validator("max_capacity")
    @classmethod
    def check_capacity(cls, value):
        if value <= 0:
            raise ValueError("max_capacity must be greater than zero")
        return value


class EventCreate(EventBase):
    organizer_id: Optional[int] = None


class EventUpdate(EventBase):
    pass


class EventResponse(EventBase):
    id: int
    organizer_id: int
    status: str
    model_config = ConfigDict(from_attributes=True)


class CategoryResponse(BaseModel):
    id: int
    name: str
    model_config = ConfigDict(from_attributes=True)