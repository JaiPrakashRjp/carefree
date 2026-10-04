import uuid

from app.dao.base_dao import BaseDAO
from app.models import Profile


class ProfileDAO(BaseDAO[Profile]):
    model = Profile

    def upsert(self, parent_id: uuid.UUID, profile_json: dict) -> Profile:
        profile = self.get(parent_id)
        if profile is None:
            return self.add(Profile(parent_id=parent_id, profile_json=profile_json))
        profile.profile_json = profile_json
        return profile
