package com.ssafy.api.service;

import java.util.List;

import org.springframework.beans.factory.annotation.Autowired;
import org.springframework.security.crypto.password.PasswordEncoder;
import org.springframework.stereotype.Service;
import org.springframework.transaction.annotation.Transactional;

import com.ssafy.api.request.UserRegisterPostReq;
import com.ssafy.api.request.UserUpdatePatchReq;
import com.ssafy.db.entity.Conference;
import com.ssafy.db.entity.User;
import com.ssafy.db.repository.ConferenceHistoryRepository;
import com.ssafy.db.repository.ConferenceRepository;
import com.ssafy.db.repository.UserConferenceRepository;
import com.ssafy.db.repository.UserRepository;
import com.ssafy.db.repository.UserRepositorySupport;

/**
 *	유저 관련 비즈니스 로직 처리를 위한 서비스 구현 정의.
 */
@Service("userService")
public class UserServiceImpl implements UserService {
	@Autowired
	UserRepository userRepository;

	@Autowired
	UserRepositorySupport userRepositorySupport;

	@Autowired
	ConferenceRepository conferenceRepository;

	@Autowired
	UserConferenceRepository userConferenceRepository;

	@Autowired
	ConferenceHistoryRepository conferenceHistoryRepository;

	@Autowired
	PasswordEncoder passwordEncoder;

	@Override
	public User createUser(UserRegisterPostReq userRegisterInfo) {
		User user = new User();
		user.setDepartment(userRegisterInfo.getDepartment());
		user.setPosition(userRegisterInfo.getPosition());
		user.setName(userRegisterInfo.getName());
		user.setUserId(userRegisterInfo.getUserId());
		// 보안을 위해서 유저 패스워드 암호화 하여 디비에 저장.
		user.setPassword(passwordEncoder.encode(userRegisterInfo.getPassword()));
		return userRepository.save(user);
	}

	@Override
	public User getUserByUserId(String userId) {
		// 디비에 유저 정보 조회 (userId 를 통한 조회).
		User user = userRepositorySupport.findUserByUserId(userId).orElse(null);
		return user;
	}

	@Override
	@Transactional
	public User updateUser(User user, UserUpdatePatchReq userUpdateInfo) {
		user.setDepartment(userUpdateInfo.getDepartment());
		user.setPosition(userUpdateInfo.getPosition());
		user.setName(userUpdateInfo.getName());
		return userRepository.save(user);
	}

	@Override
	@Transactional
	public void deleteUser(User user) {
		conferenceHistoryRepository.deleteAllByUser(user);
		userConferenceRepository.deleteAllByUser(user);

		List<Conference> conferences = conferenceRepository.findAllByOwner(user);
		for (Conference conference : conferences) {
			conferenceHistoryRepository.deleteAllByConference(conference);
			userConferenceRepository.deleteAllByConference(conference);
		}
		conferenceRepository.deleteAll(conferences);

		userRepository.delete(user);
	}
}
