package com.ssafy.api.service;

import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.ConferenceHistory;
import com.ssafy.db.entity.User;
import com.ssafy.db.entity.UserConference;
import com.ssafy.db.repository.ConferenceHistoryRepository;
import com.ssafy.db.repository.ConferenceRepository;
import com.ssafy.db.repository.UserConferenceRepository;
import com.ssafy.db.repository.UserRepository;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import java.time.LocalDateTime;

@Service
public class ConferenceParticipationServiceImpl implements ConferenceParticipationService {
    private final ConferenceRepository conferenceRepository;
    private final UserRepository userRepository;
    private final UserConferenceRepository userConferenceRepository;
    private final ConferenceHistoryRepository conferenceHistoryRepository;

    public ConferenceParticipationServiceImpl(
            ConferenceRepository conferenceRepository,
            UserRepository userRepository,
            UserConferenceRepository userConferenceRepository,
            ConferenceHistoryRepository conferenceHistoryRepository) {
        this.conferenceRepository = conferenceRepository;
        this.userRepository = userRepository;
        this.userConferenceRepository = userConferenceRepository;
        this.conferenceHistoryRepository = conferenceHistoryRepository;
    }

    @Override
    @Transactional
    public Conference createConference(Conference conference, String webrtcSessionId, String socketSessionId) {
        Conference savedConference = conferenceRepository.save(conference);
        saveMembership(savedConference.getOwner(), savedConference, "OWNER", webrtcSessionId, socketSessionId);
        saveHistory(savedConference.getOwner(), savedConference, "CREATED", LocalDateTime.now(), null,
                webrtcSessionId, socketSessionId);
        return savedConference;
    }

    @Override
    @Transactional
    public UserConference joinConference(Long conferenceId, String userId, String webrtcSessionId, String socketSessionId) {
        Conference conference = conferenceRepository.findById(conferenceId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 회의입니다."));
        User user = userRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 계정입니다."));
        UserConference existing = userConferenceRepository.findByUserIdAndConferenceId(user.getId(), conferenceId)
                .orElse(null);
        if (existing != null) return existing;

        UserConference membership = saveMembership(user, conference, "PARTICIPANT", webrtcSessionId, socketSessionId);
        saveHistory(user, conference, "JOINED", membership.getJoinedAt(), null,
                webrtcSessionId, socketSessionId);
        return membership;
    }

    @Override
    @Transactional
    public void leaveConference(Long conferenceId, String userId) {
        User user = userRepository.findByUserId(userId)
                .orElseThrow(() -> new IllegalArgumentException("존재하지 않는 계정입니다."));
        UserConference membership = userConferenceRepository.findByUserIdAndConferenceId(user.getId(), conferenceId)
                .orElseThrow(() -> new IllegalArgumentException("참여 중인 회의가 아닙니다."));
        Conference conference = membership.getConference();
        saveHistory(user, conference, "LEFT", membership.getJoinedAt(), LocalDateTime.now(),
                membership.getWebrtcSessionId(), membership.getSocketSessionId());
        userConferenceRepository.delete(membership);
    }

    private UserConference saveMembership(User user, Conference conference, String role,
                                          String webrtcSessionId, String socketSessionId) {
        UserConference membership = new UserConference();
        membership.setUser(user);
        membership.setConference(conference);
        membership.setRole(role);
        membership.setWebrtcSessionId(webrtcSessionId);
        membership.setSocketSessionId(socketSessionId);
        membership.setJoinedAt(LocalDateTime.now());
        return userConferenceRepository.save(membership);
    }

    private void saveHistory(User user, Conference conference, String action,
                             LocalDateTime joinedAt, LocalDateTime leftAt,
                             String webrtcSessionId, String socketSessionId) {
        ConferenceHistory history = new ConferenceHistory();
        history.setUser(user);
        history.setConferenceId(conference.getId());
        history.setConferenceTitle(conference.getTitle());
        history.setAction(action);
        history.setJoinedAt(joinedAt);
        history.setLeftAt(leftAt);
        history.setWebrtcSessionId(webrtcSessionId);
        history.setSocketSessionId(socketSessionId);
        conferenceHistoryRepository.save(history);
    }
}
