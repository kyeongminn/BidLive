package com.ssafy.api.service;

import com.ssafy.api.request.UserUpdatePatchReq;
import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.User;
import com.ssafy.db.repository.ConferenceHistoryRepository;
import com.ssafy.db.repository.ConferenceRepository;
import com.ssafy.db.repository.UserConferenceRepository;
import com.ssafy.db.repository.UserRepository;
import com.ssafy.db.repository.UserRepositorySupport;
import org.junit.jupiter.api.BeforeEach;
import org.junit.jupiter.api.Test;
import org.springframework.security.crypto.password.PasswordEncoder;

import java.util.Collections;
import java.util.Optional;

import static org.junit.jupiter.api.Assertions.assertEquals;
import static org.junit.jupiter.api.Assertions.assertSame;
import static org.mockito.Mockito.inOrder;
import static org.mockito.Mockito.mock;
import static org.mockito.Mockito.verify;
import static org.mockito.Mockito.when;

class UserServiceImplTest {
    private UserServiceImpl service;
    private UserRepository userRepository;
    private ConferenceRepository conferenceRepository;
    private UserConferenceRepository userConferenceRepository;
    private ConferenceHistoryRepository conferenceHistoryRepository;

    @BeforeEach
    void setUp() {
        service = new UserServiceImpl();
        userRepository = mock(UserRepository.class);
        conferenceRepository = mock(ConferenceRepository.class);
        userConferenceRepository = mock(UserConferenceRepository.class);
        conferenceHistoryRepository = mock(ConferenceHistoryRepository.class);
        service.userRepository = userRepository;
        service.userRepositorySupport = mock(UserRepositorySupport.class);
        service.passwordEncoder = mock(PasswordEncoder.class);
        service.conferenceRepository = conferenceRepository;
        service.userConferenceRepository = userConferenceRepository;
        service.conferenceHistoryRepository = conferenceHistoryRepository;
    }

    @Test
    void updatesOnlyProfileFields() {
        User user = user(1L, "test-1");
        UserUpdatePatchReq request = new UserUpdatePatchReq();
        request.setDepartment("SSAFY");
        request.setPosition("교육생");
        request.setName("홍길동");
        when(userRepository.findByUserId("test-1")).thenReturn(Optional.of(user));
        when(userRepository.save(user)).thenReturn(user);

        User result = service.updateUser("test-1", request);

        assertSame(user, result);
        assertEquals("SSAFY", result.getDepartment());
        assertEquals("교육생", result.getPosition());
        assertEquals("홍길동", result.getName());
    }

    @Test
    void deletesOwnedRoomsMembershipsHistoryAndUserInOrder() {
        User user = user(1L, "test-1");
        Conference conference = new Conference();
        conference.setId(10L);
        when(userRepository.findByUserId("test-1")).thenReturn(Optional.of(user));
        when(conferenceRepository.findAllByOwnerId(1L)).thenReturn(Collections.singletonList(conference));

        service.deleteUser("test-1");

        verify(userConferenceRepository).deleteAllByConferenceIdIn(Collections.singletonList(10L));
        org.mockito.InOrder order = inOrder(userConferenceRepository, conferenceHistoryRepository,
                conferenceRepository, userRepository);
        order.verify(userConferenceRepository).deleteAllByUserId(1L);
        order.verify(conferenceHistoryRepository).deleteAllByUserId(1L);
        order.verify(conferenceRepository).deleteAllByOwnerId(1L);
        order.verify(userRepository).delete(user);
    }

    private User user(Long id, String userId) {
        User user = new User();
        user.setId(id);
        user.setUserId(userId);
        return user;
    }
}
