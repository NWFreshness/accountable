"""Request bodies. Responses are plain dicts built in the routes."""

from datetime import date, datetime
from typing import Annotated, ClassVar, Literal

from pydantic import BaseModel, ConfigDict, Field, StringConstraints, model_validator

Name = Annotated[str, StringConstraints(strip_whitespace=True, min_length=1, max_length=200)]
Text = Annotated[str, StringConstraints(strip_whitespace=True, max_length=5000)]
Description = Annotated[
    str, StringConstraints(strip_whitespace=True, min_length=1, max_length=5000)
]
Stage = Literal["New", "Qualified", "Proposal", "Negotiation", "Won", "Lost"]
Status = Literal["lead", "qualified", "customer"]
ActivityType = Literal["note", "call", "email"]
Value = Annotated[int, Field(ge=0, le=1_000_000_000)]
Probability = Annotated[int, Field(ge=0, le=100)]


class Body(BaseModel):
    model_config = ConfigDict(extra="forbid")
    # Fields an edit may leave out but may not clear.
    not_null: ClassVar[tuple[str, ...]] = ()

    @model_validator(mode="after")
    def _required_not_cleared(self):
        for name in type(self).not_null:
            if name in self.model_fields_set and getattr(self, name) is None:
                raise ValueError(f"{name} cannot be empty")
        return self

    def values(self) -> dict:
        """The fields the client sent, with empty optional text saved as null."""
        return {k: (None if v == "" else v) for k, v in self.model_dump(exclude_unset=True).items()}


class OrganizationIn(Body):
    name: Name
    website: Text | None = None
    industry: Text | None = None
    notes: Text | None = None


class OrganizationPatch(Body):
    not_null: ClassVar[tuple[str, ...]] = ("name",)
    name: Name | None = None
    website: Text | None = None
    industry: Text | None = None
    notes: Text | None = None


class ContactIn(Body):
    name: Name
    status: Status = "lead"
    email: Text | None = None
    phone: Text | None = None
    job_title: Text | None = None
    organization_id: int | None = None


class ContactPatch(Body):
    not_null: ClassVar[tuple[str, ...]] = ("name", "status")
    name: Name | None = None
    status: Status | None = None
    email: Text | None = None
    phone: Text | None = None
    job_title: Text | None = None
    organization_id: int | None = None


class DealIn(Body):
    name: Name
    stage: Stage = "New"
    value: Value
    probability: Probability | None = None
    close_date: date | None = None
    organization_id: int | None = None
    contact_id: int | None = None


class DealPatch(Body):
    not_null: ClassVar[tuple[str, ...]] = ("name", "stage", "value", "probability")
    name: Name | None = None
    stage: Stage | None = None
    value: Value | None = None
    probability: Probability | None = None
    close_date: date | None = None
    organization_id: int | None = None
    contact_id: int | None = None


class Move(Body):
    stage: Stage
    index: Annotated[int, Field(ge=0)]


class ActivityIn(Body):
    type: ActivityType
    description: Description
    happened_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool = False
    contact_id: int | None = None
    deal_id: int | None = None


class ActivityPatch(Body):
    not_null: ClassVar[tuple[str, ...]] = ("type", "description", "happened_at", "done")
    type: ActivityType | None = None
    description: Description | None = None
    happened_at: datetime | None = None
    follow_up_date: date | None = None
    done: bool | None = None
