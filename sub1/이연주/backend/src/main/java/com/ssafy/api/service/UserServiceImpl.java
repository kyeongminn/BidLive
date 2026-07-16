package com.ssafy.api.service;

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
import com.ssafy.db.repository.UserRepository;
import com.ssafy.db.repository.UserRepositorySupport;
import com.ssafy.db.repository.UserConferenceRepository;

import java.util.List;
import java.util.stream.Collectors;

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
	PasswordEncoder passwordEncoder;

	@Autowired
	ConferenceRepository conferenceRepository;

	@Autowired
	UserConferenceRepository userConferenceRepository;

	@Autowired
	ConferenceHistoryRepository conferenceHistoryRepository;
	
	@Override
	@Transactional
	public User createUser(UserRegisterPostReq userRegisterInfo) {
		User user = new User();
		user.setUserId(userRegisterInfo.getId());
		user.setDepartment(userRegisterInfo.getDepartment());
		user.setPosition(userRegisterInfo.getPosition());
		user.setName(userRegisterInfo.getName());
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
	@Transactional(readOnly = true)
	public boolean existsByUserId(String userId) {
		return userRepository.existsByUserId(userId);
	}

	@Override
	@Transactional
	public User updateUser(String userId, UserUpdatePatchReq updateInfo) {
		User user = userRepository.findByUserId(userId).orElse(null);
		if (user == null) return null;
		if (updateInfo.getDepartment() != null) user.setDepartment(updateInfo.getDepartment());
		if (updateInfo.getPosition() != null) user.setPosition(updateInfo.getPosition());
		if (updateInfo.getName() != null) user.setName(updateInfo.getName());
		return userRepository.save(user);
	}

	@Override
	@Transactional
	public void deleteUser(String userId) {
		User user = userRepository.findByUserId(userId).orElse(null);
		if (user == null) return;

		List<Long> ownedConferenceIds = conferenceRepository.findAllByOwnerId(user.getId())
				.stream().map(Conference::getId).collect(Collectors.toList());
		if (!ownedConferenceIds.isEmpty()) {
			userConferenceRepository.deleteAllByConferenceIdIn(ownedConferenceIds);
		}
		userConferenceRepository.deleteAllByUserId(user.getId());
		conferenceHistoryRepository.deleteAllByUserId(user.getId());
		conferenceRepository.deleteAllByOwnerId(user.getId());
		userRepository.delete(user);
	}
}
