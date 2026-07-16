package com.ssafy.api.service;

import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.UserConference;

public interface ConferenceParticipationService {
    Conference createConference(Conference conference, String webrtcSessionId, String socketSessionId);
    UserConference joinConference(Long conferenceId, String userId, String webrtcSessionId, String socketSessionId);
    void leaveConference(Long conferenceId, String userId);
}
